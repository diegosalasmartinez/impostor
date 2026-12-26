/**
 * Una sala = un Durable Object. Guarda la sala, recibe los mensajes de cada
 * celular por WebSocket (con hibernación) y manda a cada uno su propia vista.
 */
import { DurableObject } from 'cloudflare:workers';
import * as logic from '../src/lib/online/logic';
import type { Room as RoomState } from '../src/lib/online/logic';
import type { ClientMessage, ServerMessage } from '../src/lib/online/protocol';

/** Cuánto esperar a quien arma la partida antes de pasarle el mando a otro. */
const HOST_GRACE_MS = 20_000;
/**
 * Una sala donde nadie hace una jugada en este tiempo se cierra y se borra.
 * Conectarse o desconectarse no cuenta como jugada.
 */
const IDLE_TTL_MS = 15 * 60 * 1000;
const EXPIRED_MESSAGE = 'La sala se cerró porque nadie jugó en 15 minutos. Creen una nueva para seguir.';
/** Alcanza para el historial de palabras que manda quien empieza la partida. */
const MAX_MESSAGE_BYTES = 16_384;

interface Attachment {
  playerId: string | null;
  /** Solicitud de "Soy yo" pendiente de este celular. */
  claimId?: string | null;
}

const newId = () => crypto.randomUUID();

export class Room extends DurableObject {
  private room: RoomState | null = null;

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get<RoomState>('room');
      this.room = saved ? logic.upgradeRoom(saved) : null;
    });
    // El "ping" del celular se contesta sin despertar a la sala.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/init' && request.method === 'POST') {
      if (this.room) return new Response('exists', { status: 409 });
      const code = url.searchParams.get('code') ?? '';
      this.room = logic.createRoom(code);
      await this.save();
      return new Response('ok');
    }

    if (url.pathname === '/info') {
      if (!this.room) return Response.json({ exists: false });
      return Response.json({ exists: true, phase: this.room.phase, players: this.room.players.length });
    }

    if (url.pathname === '/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected websocket', { status: 426 });
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ playerId: null } satisfies Attachment);
      if (!this.room) {
        this.send(server, { type: 'error', message: 'Esta sala no existe o ya se cerró.', fatal: true });
        server.close(4404, 'not found');
      }
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not found', { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (!this.room) return;
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE_BYTES) return;
    let message: ClientMessage;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }

    const room = this.room;
    const attachment = ws.deserializeAttachment() as Attachment;

    if (message.type === 'join') {
      const playersBefore = room.players.length;
      const result = logic.join(room, message.name, message.token, newId);
      if ('error' in result) {
        this.send(ws, { type: 'error', message: result.error });
        return;
      }
      if ('taken' in result) {
        this.send(ws, { type: 'nameTaken', name: result.taken.name });
        return;
      }
      ws.serializeAttachment({ playerId: result.player.id } satisfies Attachment);
      this.send(ws, { type: 'joined', playerId: result.player.id, token: result.player.token });
      // Volvió alguien: puede destrabar la revelación o la votación, o recuperar el mando.
      logic.advance(room, this.connected());
      // Volver a conectarse no es una jugada; que entre alguien nuevo, sí.
      await this.commit(undefined, room.players.length > playersBefore);
      return;
    }

    if (message.type === 'claim') {
      if (attachment.playerId) return;
      if (attachment.claimId) logic.cancelClaim(room, attachment.claimId);
      const claimId = newId();
      const result = logic.requestClaim(room, String(message.name), claimId, this.connected(), Date.now(), newId);
      if ('error' in result) {
        ws.serializeAttachment({ playerId: null } satisfies Attachment);
        this.send(ws, { type: 'claimEnded', message: result.error });
      } else if ('claim' in result) {
        ws.serializeAttachment({ playerId: null, claimId } satisfies Attachment);
      } else {
        // No había nadie conectado que pudiera decidir: entra directo.
        this.seat(ws, result.player);
      }
      await this.commit(undefined, false);
      return;
    }

    if (message.type === 'claimCancel') {
      if (attachment.claimId) logic.cancelClaim(room, attachment.claimId);
      ws.serializeAttachment({ playerId: attachment.playerId } satisfies Attachment);
      await this.commit(undefined, false);
      return;
    }

    const by = attachment.playerId;
    if (!by || !room.players.some((p) => p.id === by)) {
      this.send(ws, { type: 'error', message: 'Primero entra a la sala.' });
      return;
    }

    if (message.type === 'claimAnswer') {
      const claimId = String(message.claimId);
      const requester = this.socketOfClaim(claimId);
      if (room.hostId !== by) {
        this.send(ws, { type: 'error', message: 'Solo quien arma la partida puede dejar entrar a alguien.' });
        return;
      }
      if (!requester) {
        // El celular que pidió ya se fue: no cambiar el token de nadie.
        logic.cancelClaim(room, claimId);
        this.send(ws, { type: 'error', message: 'Esa persona ya no está esperando.' });
      } else {
        const result = logic.answerClaim(room, by, claimId, message.allow === true, Date.now(), newId);
        if ('error' in result) {
          this.send(ws, { type: 'error', message: result.error });
        } else if ('rejected' in result) {
          requester.serializeAttachment({ playerId: null } satisfies Attachment);
          this.send(requester, { type: 'claimEnded', message: `No te dejaron entrar como ${result.rejected.name}.` });
        } else {
          this.seat(requester, result.allowed);
        }
      }
      await this.commit(undefined, false);
      return;
    }

    const connected = this.connected();
    let result: { error: string } | void = undefined;
    switch (message.type) {
      case 'settings':
        result = logic.updateSettings(room, by, message.categories, message.impostorCount);
        break;
      case 'start':
        result = logic.start(room, by, message.played);
        break;
      case 'ready':
        result = logic.markReady(room, by, connected, message.deal);
        break;
      case 'changeWord':
        result = logic.changeWord(room, by, message.deal);
        break;
      case 'toVoting':
        result = logic.toVoting(room, by);
        break;
      case 'vote':
        result = logic.vote(room, by, String(message.target), connected, message.deal);
        break;
      case 'nextRound':
        result = logic.nextRound(room, by);
        break;
      case 'endGame':
        result = logic.endGame(room, by);
        break;
      case 'playAgain':
        result = logic.playAgain(room, by);
        break;
      case 'remove':
        result = logic.removePlayer(room, by, String(message.playerId), connected);
        this.closeSocketsOf(String(message.playerId));
        break;
      case 'leave':
        logic.leave(room, by, connected);
        ws.serializeAttachment({ playerId: null } satisfies Attachment);
        ws.close(1000, 'left');
        break;
      default:
        return;
    }

    if (result && 'error' in result) {
      this.send(ws, { type: 'error', message: result.error });
      return;
    }
    await this.commit();
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.onDisconnect(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.onDisconnect(ws);
  }

  private async onDisconnect(ws: WebSocket): Promise<void> {
    if (!this.room) return;
    const attachment = ws.deserializeAttachment() as Attachment | null;
    if (attachment?.claimId) logic.cancelClaim(this.room, attachment.claimId);
    const connected = this.connected(ws);
    // Alguien que faltaba se fue: quizá ya están todos listos o ya votaron todos.
    logic.advance(this.room, connected);
    if (this.room.hostId && !connected.has(this.room.hostId)) {
      await this.ctx.storage.setAlarm(Date.now() + HOST_GRACE_MS);
    }
    await this.commit(ws, false);
  }

  async alarm(): Promise<void> {
    if (!this.room) return;
    const lastActivity = (await this.ctx.storage.get<number>('lastActivity')) ?? this.room.createdAt;
    if (Date.now() - lastActivity >= IDLE_TTL_MS) {
      for (const socket of this.ctx.getWebSockets()) {
        this.send(socket, { type: 'error', message: EXPIRED_MESSAGE, fatal: true });
        socket.close(4410, 'expired');
      }
      await this.ctx.storage.deleteAll();
      this.room = null;
      return;
    }
    if (logic.transferHostIfGone(this.room, this.connected())) await this.commit(undefined, false);
    await this.ctx.storage.setAlarm(lastActivity + IDLE_TTL_MS);
  }

  /** Ids de jugadores con al menos un socket abierto (sin contar `closing`). */
  private connected(closing?: WebSocket): Set<string> {
    const ids = new Set<string>();
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === closing || socket.readyState !== WebSocket.OPEN) continue;
      const attachment = socket.deserializeAttachment() as Attachment | null;
      if (attachment?.playerId) ids.add(attachment.playerId);
    }
    return ids;
  }

  private closeSocketsOf(
    playerId: string,
    message = 'Quien arma la partida te quitó de la sala.',
    extra: { title?: string; rejoin?: boolean } = { title: 'Te sacaron de la sala' },
  ): void {
    for (const socket of this.ctx.getWebSockets()) {
      const attachment = socket.deserializeAttachment() as Attachment | null;
      if (attachment?.playerId === playerId) {
        socket.serializeAttachment({ playerId: null } satisfies Attachment);
        this.send(socket, { type: 'error', message, fatal: true, ...extra });
        socket.close(4403, 'removed');
      }
    }
  }

  private socketOfClaim(claimId: string): WebSocket | undefined {
    return this.ctx.getWebSockets().find((socket) => {
      const attachment = socket.deserializeAttachment() as Attachment | null;
      return socket.readyState === WebSocket.OPEN && attachment?.claimId === claimId;
    });
  }

  /**
   * Este celular pasa a ser `player` (lo dejaron entrar con "Soy yo"). El celular
   * que tenía ese lugar queda fuera, y todos se enteran para que nadie lo haga a escondidas.
   */
  private seat(ws: WebSocket, player: RoomState['players'][number]): void {
    if (!this.room) return;
    this.closeSocketsOf(
      player.id,
      `Alguien entró como ${player.name} desde otro celular. Si no fuiste tú, avísale a quien arma la partida y vuelve a entrar.`,
      { title: 'Tu lugar lo tomó otro celular', rejoin: true },
    );
    ws.serializeAttachment({ playerId: player.id } satisfies Attachment);
    this.send(ws, { type: 'joined', playerId: player.id, token: player.token });
    for (const socket of this.ctx.getWebSockets()) {
      const attachment = socket.deserializeAttachment() as Attachment | null;
      if (socket === ws || !attachment?.playerId) continue;
      this.send(socket, { type: 'notice', message: `${player.name} volvió a entrar desde otro celular.` });
    }
    // Volvió alguien: puede destrabar la revelación o la votación.
    logic.advance(this.room, this.connected());
  }

  /** `played`: fue una jugada (cuenta para no cerrar la sala por inactividad). */
  private async save(played = true): Promise<void> {
    const now = Date.now();
    await this.ctx.storage.put(played ? { room: this.room, lastActivity: now } : { room: this.room });
    const alarm = await this.ctx.storage.getAlarm();
    if (alarm === null) await this.ctx.storage.setAlarm(now + IDLE_TTL_MS);
  }

  /** Guarda y manda a cada celular su vista. */
  private async commit(closing?: WebSocket, played = true): Promise<void> {
    await this.save(played);
    const room = this.room;
    if (!room) return;
    const connected = this.connected(closing);
    const hostName = room.players.find((p) => p.id === room.hostId)?.name ?? '';
    for (const socket of this.ctx.getWebSockets()) {
      if (socket === closing || socket.readyState !== WebSocket.OPEN) continue;
      const attachment = socket.deserializeAttachment() as Attachment | null;
      if (attachment?.claimId) {
        // Celulares esperando un "Soy yo": a quién esperan, o que ya no hay nada que esperar.
        const claim = room.claims.find((c) => c.id === attachment.claimId);
        const player = claim && room.players.find((p) => p.id === claim.playerId);
        if (player) {
          this.send(socket, { type: 'claimPending', name: player.name, hostName });
        } else {
          socket.serializeAttachment({ playerId: null } satisfies Attachment);
          this.send(socket, { type: 'claimEnded', message: 'Esa persona ya no está en la sala. Puedes entrar con tu nombre.' });
        }
        continue;
      }
      if (!attachment?.playerId) continue;
      this.send(socket, { type: 'state', view: logic.viewFor(room, attachment.playerId, connected) });
    }
  }

  private send(socket: WebSocket, message: ServerMessage): void {
    try {
      socket.send(JSON.stringify(message));
    } catch {
      // socket cerrado
    }
  }
}
