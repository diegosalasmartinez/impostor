/**
 * Conexión del celular con la sala: reconecta sola, vuelve a entrar con el token
 * guardado y avisa cada vez que llega una vista nueva.
 */
import type { ClientMessage, RoomView, ServerMessage } from './protocol';

const tokenKey = (code: string) => `impostor_online_${code}`;
const NAME_KEY = 'impostor_online_name';

export function savedToken(code: string): string | null {
  try {
    return localStorage.getItem(tokenKey(code));
  } catch {
    return null;
  }
}

function saveToken(code: string, token: string | null): void {
  try {
    if (token) localStorage.setItem(tokenKey(code), token);
    else localStorage.removeItem(tokenKey(code));
  } catch {
    // modo privado
  }
}

export function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // modo privado
  }
}

export type ConnectionStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';

export interface RoomClientEvents {
  onView: (view: RoomView) => void;
  onError: (message: string, fatal: boolean, extra?: { title?: string; rejoin?: boolean }) => void;
  onStatus: (status: ConnectionStatus) => void;
  /** El servidor pidió nombre (no hay token o no sirvió). */
  onNeedName: () => void;
  /** Ya hay alguien con ese nombre: "Soy yo" o cambiar de nombre. */
  onNameTaken: (name: string) => void;
  /** "Soy yo" esperando a quien arma la partida. */
  onClaimPending: (name: string, hostName: string) => void;
  /** "Soy yo" terminó sin entrar. */
  onClaimEnded: (message: string) => void;
  /** Aviso para todos (no es un error). */
  onNotice: (message: string) => void;
}

export class RoomClient {
  private socket: WebSocket | null = null;
  private retries = 0;
  private pingTimer: number | undefined;
  private retryTimer: number | undefined;
  private stopped = false;
  private joined = false;
  private pendingName: string | null = null;
  /** Nombre del lugar pedido con "Soy yo", para volver a pedirlo si se corta la conexión. */
  private claimName: string | null = null;

  constructor(
    private readonly code: string,
    private readonly events: RoomClientEvents,
  ) {}

  connect(): void {
    this.stopped = false;
    this.events.onStatus(this.retries === 0 ? 'connecting' : 'reconnecting');
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(`${protocol}//${location.host}/api/rooms/${this.code}/ws`);
    this.socket = socket;

    socket.addEventListener('open', () => {
      this.retries = 0;
      this.events.onStatus('open');
      const token = savedToken(this.code);
      if (token) this.send({ type: 'join', name: this.pendingName ?? '', token });
      else if (this.claimName) this.send({ type: 'claim', name: this.claimName });
      else if (this.pendingName) this.send({ type: 'join', name: this.pendingName });
      else this.events.onNeedName();
      window.clearInterval(this.pingTimer);
      this.pingTimer = window.setInterval(() => socket.readyState === WebSocket.OPEN && socket.send('ping'), 25_000);
    });

    socket.addEventListener('message', (event) => {
      if (event.data === 'pong') return;
      let message: ServerMessage;
      try {
        message = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (message.type === 'joined') {
        this.joined = true;
        this.claimName = null;
        saveToken(this.code, message.token);
      } else if (message.type === 'nameTaken') {
        this.events.onNameTaken(message.name);
      } else if (message.type === 'claimPending') {
        this.events.onClaimPending(message.name, message.hostName);
      } else if (message.type === 'claimEnded') {
        this.claimName = null;
        this.events.onClaimEnded(message.message);
      } else if (message.type === 'notice') {
        this.events.onNotice(message.message);
      } else if (message.type === 'state') {
        this.events.onView(message.view);
      } else if (message.type === 'error') {
        if (message.fatal) {
          this.stopped = true;
          saveToken(this.code, null);
        }
        // Un token viejo que ya no sirve: pedir nombre otra vez.
        if (!this.joined && !message.fatal) this.events.onNeedName();
        this.events.onError(message.message, !!message.fatal, { title: message.title, rejoin: message.rejoin });
      }
    });

    socket.addEventListener('close', () => {
      window.clearInterval(this.pingTimer);
      this.joined = false;
      if (this.stopped) {
        this.events.onStatus('closed');
        return;
      }
      this.retries += 1;
      this.events.onStatus('reconnecting');
      const delay = Math.min(10_000, 500 * 2 ** Math.min(this.retries, 5));
      window.clearTimeout(this.retryTimer);
      this.retryTimer = window.setTimeout(() => this.connect(), delay);
    });
  }

  /** Volver a intentar ya (al volver a la pestaña o recuperar la red). */
  wake(): void {
    if (this.stopped || this.socket?.readyState === WebSocket.OPEN || this.socket?.readyState === WebSocket.CONNECTING) return;
    window.clearTimeout(this.retryTimer);
    this.connect();
  }

  join(name: string): void {
    this.pendingName = name;
    saveName(name);
    this.send({ type: 'join', name });
  }

  /** "Soy yo": pedir el lugar de quien ya tiene ese nombre en la sala. */
  claim(name: string): void {
    this.claimName = name;
    this.send({ type: 'claim', name });
  }

  cancelClaim(): void {
    this.claimName = null;
    this.send({ type: 'claimCancel' });
  }

  send(message: ClientMessage): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }

  leave(): void {
    this.send({ type: 'leave' });
    this.stopped = true;
    saveToken(this.code, null);
    this.socket?.close();
  }
}
