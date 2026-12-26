/**
 * Reglas de una sala online. Funciones puras sobre un objeto Room: el Durable
 * Object (worker/room.ts) las llama, guarda la sala y manda las vistas.
 * Quién está conectado lo sabe el Durable Object y llega como `connected`.
 */
import { getCategoryNames } from '../../data/words';
import {
  MIN_PLAYERS,
  awardRound,
  clampImpostors,
  pickImpostors,
  pickWord,
  randomItem,
  shuffleArray,
  addPlayed,
} from '../deck';
import { MAX_NAME, MAX_ROOM_PLAYERS, type BallotView, type OnlinePhase, type RoomView } from './protocol';

export interface RoomPlayer {
  id: string;
  name: string;
  token: string;
  waiting: boolean;
  ready: boolean;
  wins: number;
  impostorWins: number;
}

/** Un celular que dijo "Soy yo" y espera que lo dejen entrar como ese jugador. */
export interface Claim {
  id: string;
  playerId: string;
}

/** Si quien arma la partida dice que no, ese lugar no se puede volver a pedir por este tiempo. */
export const CLAIM_COOLDOWN_MS = 30_000;

export interface Room {
  code: string;
  createdAt: number;
  phase: OnlinePhase;
  round: number;
  /** Cuántas veces se repartieron cartas en esta sala. */
  deal: number;
  wordChangedBy: string | null;
  hostId: string | null;
  players: RoomPlayer[];
  settings: { categories: string[]; impostorCount: number };
  category: string;
  word: string;
  usedWords: string[];
  impostorIds: string[];
  /** Orden de pistas, empezando por quien abre. */
  order: string[];
  candidates: string[];
  votes: Record<string, string>;
  tieBreak: boolean;
  lastBallot: BallotView | null;
  ejectedIds: string[];
  impostorsWon: boolean | null;
  claims: Claim[];
  /** playerId -> hasta cuándo no se puede pedir su lugar (después de un "no"). */
  claimBlockedUntil: Record<string, number>;
}

export type Connected = ReadonlySet<string>;
type Result = { error: string } | void;

export function createRoom(code: string, now = Date.now()): Room {
  return {
    code,
    createdAt: now,
    phase: 'lobby',
    round: 0,
    deal: 0,
    wordChangedBy: null,
    hostId: null,
    players: [],
    settings: { categories: getCategoryNames(), impostorCount: 1 },
    category: '',
    word: '',
    usedWords: [],
    impostorIds: [],
    order: [],
    candidates: [],
    votes: {},
    tieBreak: false,
    lastBallot: null,
    ejectedIds: [],
    impostorsWon: null,
    claims: [],
    claimBlockedUntil: {},
  };
}

/** Salas guardadas antes de que existieran "Soy yo" o cambiar la palabra. */
export function upgradeRoom(room: Room): Room {
  room.claims ??= [];
  room.claimBlockedUntil ??= {};
  room.deal ??= room.round;
  room.wordChangedBy ??= null;
  return room;
}

export function cleanName(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME);
}

const inGame = (room: Room) => room.phase !== 'lobby' && room.phase !== 'final';
const isHost = (room: Room, playerId: string) => room.hostId === playerId;
const roundPlayers = (room: Room) => room.players.filter((p) => !p.waiting);
const findPlayer = (room: Room, playerId: string) => room.players.find((p) => p.id === playerId);
const findByName = (room: Room, name: string) => room.players.find((p) => p.name.toLowerCase() === name.toLowerCase());

/**
 * Entra a la sala. Con token: vuelve el mismo jugador. Con un nombre que ya está
 * en la sala: `taken`, y el celular elige entre "Soy yo" (requestClaim) o cambiar de nombre.
 */
export function join(
  room: Room,
  rawName: string,
  token: string | undefined,
  makeId: () => string,
): { player: RoomPlayer } | { taken: RoomPlayer } | { error: string } {
  const byToken = token ? room.players.find((p) => p.token === token) : undefined;
  if (byToken) return { player: byToken };

  const name = cleanName(rawName);
  if (!name) return { error: 'Escribe tu nombre.' };

  const sameName = findByName(room, name);
  if (sameName) return { taken: sameName };

  if (room.players.length >= MAX_ROOM_PLAYERS) return { error: 'La sala está llena.' };

  const player: RoomPlayer = {
    id: makeId(),
    name,
    token: makeId(),
    waiting: inGame(room),
    ready: false,
    wins: 0,
    impostorWins: 0,
  };
  room.players.push(player);
  room.hostId ??= player.id;
  return { player };
}

export function updateSettings(room: Room, by: string, categories: unknown, impostorCount: unknown): Result {
  if (!isHost(room, by)) return { error: 'Solo quien arma la partida puede cambiar esto.' };
  if (inGame(room)) return { error: 'La ronda ya empezó.' };
  const known = getCategoryNames();
  const picked = Array.isArray(categories) ? known.filter((c) => categories.includes(c)) : [];
  if (picked.length === 0) return { error: 'Elige al menos una categoría.' };
  room.settings = {
    categories: picked,
    impostorCount: clampImpostors(Number(impostorCount), room.players.length),
  };
}

function dealRound(room: Room): void {
  for (const player of room.players) {
    player.waiting = false;
    player.ready = false;
  }
  const ids = room.players.map((p) => p.id);
  const { category, word } = pickWord(room.settings.categories, room.usedWords);
  room.category = category;
  room.word = word;
  room.usedWords = addPlayed(room.usedWords, [word]);
  room.impostorIds = pickImpostors(ids, room.settings.impostorCount);
  const shuffled = shuffleArray(ids);
  const start = shuffled.indexOf(randomItem(shuffled));
  room.order = [...shuffled.slice(start), ...shuffled.slice(0, start)];
  room.candidates = [];
  room.votes = {};
  room.tieBreak = false;
  room.lastBallot = null;
  room.ejectedIds = [];
  room.impostorsWon = null;
  room.deal += 1;
  room.wordChangedBy = null;
  room.phase = 'reveal';
}

/** `played`: palabras que ya jugó el celular de quien arma la partida (se ignora lo que no sea del mazo). */
export function start(room: Room, by: string, played: unknown = []): Result {
  if (!isHost(room, by)) return { error: 'Solo quien arma la partida puede empezar.' };
  if (room.phase !== 'lobby') return { error: 'La partida ya empezó.' };
  if (room.players.length < MIN_PLAYERS) return { error: `Hacen falta al menos ${MIN_PLAYERS} jugadores.` };
  room.usedWords = addPlayed(played, room.usedWords);
  room.settings.impostorCount = clampImpostors(room.settings.impostorCount, room.players.length);
  room.round += 1;
  dealRound(room);
}

/**
 * Cambia la palabra (y los impostores) sin sumar ronda, al ver las cartas o en
 * la votación. Solo quien arma la partida, para que un impostor no la cambie para zafar.
 * `deal`: la carta que tenía delante. Si ya se cambió, no se cambia dos veces.
 */
export function changeWord(room: Room, by: string, deal: unknown): Result {
  if (!isHost(room, by)) return { error: 'Solo quien arma la partida puede cambiar la palabra.' };
  if (room.phase !== 'reveal' && room.phase !== 'voting') return;
  if (deal !== room.deal) return;
  dealRound(room);
  room.wordChangedBy = by;
}

export function markReady(room: Room, by: string, connected: Connected, deal?: unknown): Result {
  // Vio la carta anterior: la palabra cambió mientras llegaba el mensaje.
  if (deal !== undefined && deal !== room.deal) return;
  const player = findPlayer(room, by);
  if (room.phase !== 'reveal' || !player || player.waiting) return;
  player.ready = true;
  advance(room, connected);
}

export function toVoting(room: Room, by: string): Result {
  if (!isHost(room, by)) return { error: 'Solo quien arma la partida pasa a votar.' };
  if (room.phase !== 'discussion') return;
  openBallot(room, aliveIds(room), false);
}

function aliveIds(room: Room): string[] {
  return roundPlayers(room)
    .map((p) => p.id)
    .filter((id) => !room.ejectedIds.includes(id));
}

function openBallot(room: Room, candidates: string[], tieBreak: boolean): void {
  room.phase = 'voting';
  room.candidates = candidates;
  room.votes = {};
  room.tieBreak = tieBreak;
}

/** Quienes tienen que votar: juegan la ronda, no fueron expulsados y están conectados. */
function voters(room: Room, connected: Connected): string[] {
  return aliveIds(room).filter((id) => connected.has(id));
}

export function vote(room: Room, by: string, target: string, connected: Connected, deal?: unknown): Result {
  if (room.phase !== 'voting') return;
  // Voto de un reparto anterior (quien vota estaba sin conexión cuando cambió la palabra).
  if (deal !== undefined && deal !== room.deal) return;
  if (!aliveIds(room).includes(by)) return { error: 'No votas en esta ronda.' };
  if (target === by) return { error: 'No puedes votar por ti.' };
  if (!room.candidates.includes(target)) return { error: 'Esa persona no está en la votación.' };
  room.votes[by] = target;
  advance(room, connected);
}

/** Pasa de fase si ya están todos (revelación) o ya votaron todos (votación). */
export function advance(room: Room, connected: Connected): void {
  if (room.phase === 'reveal') {
    const pending = roundPlayers(room).filter((p) => connected.has(p.id) && !p.ready);
    const anyoneHere = roundPlayers(room).some((p) => connected.has(p.id));
    if (anyoneHere && pending.length === 0) room.phase = 'discussion';
    return;
  }
  if (room.phase === 'voting') {
    const required = voters(room, connected);
    if (required.length > 0 && required.every((id) => room.votes[id])) closeBallot(room);
  }
}

function closeBallot(room: Room): void {
  const counts = new Map<string, number>();
  for (const target of Object.values(room.votes)) {
    if (room.candidates.includes(target)) counts.set(target, (counts.get(target) ?? 0) + 1);
  }
  const top = Math.max(0, ...counts.values());
  const tied = room.candidates.filter((id) => (counts.get(id) ?? 0) === top && top > 0);
  const votes = { ...room.votes };

  if (tied.length > 1 && !room.tieBreak) {
    room.lastBallot = { votes, tiedIds: tied, byLuck: false, ejectedId: null };
    openBallot(room, tied, true);
    return;
  }

  const byLuck = tied.length !== 1;
  const ejectedId = byLuck ? randomItem(tied.length ? tied : room.candidates) : tied[0];
  room.lastBallot = { votes, tiedIds: byLuck ? tied : [], byLuck, ejectedId };
  room.ejectedIds.push(ejectedId);

  const caught = room.impostorIds.includes(ejectedId);
  const remaining = room.impostorIds.filter((id) => !room.ejectedIds.includes(id));
  if (caught && remaining.length > 0) {
    openBallot(room, aliveIds(room), false);
    return;
  }

  room.phase = 'results';
  room.impostorsWon = !caught;
  room.candidates = [];
  room.votes = {};
  awardRound(room.players, room.impostorIds, room.impostorsWon);
}

export function nextRound(room: Room, by: string): Result {
  if (!isHost(room, by)) return { error: 'Solo quien arma la partida reparte otra ronda.' };
  if (room.phase !== 'results') return;
  if (room.players.length < MIN_PLAYERS) return { error: `Hacen falta al menos ${MIN_PLAYERS} jugadores.` };
  room.settings.impostorCount = clampImpostors(room.settings.impostorCount, room.players.length);
  room.round += 1;
  dealRound(room);
}

export function endGame(room: Room, by: string): Result {
  if (!isHost(room, by)) return { error: 'Solo quien arma la partida puede terminarla.' };
  if (room.phase !== 'results') return;
  room.phase = 'final';
}

/** Vuelve a la sala de espera con los mismos jugadores y los puntos en cero. */
export function playAgain(room: Room, by: string): Result {
  if (!isHost(room, by)) return { error: 'Solo quien arma la partida puede empezar otra.' };
  if (room.phase !== 'final') return;
  for (const player of room.players) {
    player.wins = 0;
    player.impostorWins = 0;
    player.waiting = false;
    player.ready = false;
  }
  room.round = 0;
  // usedWords se queda: "Jugar otra vez" no repite las palabras de la partida anterior.
  room.phase = 'lobby';
}

/** Quitar a alguien: solo antes de empezar o al terminar, para no romper una ronda. */
export function removePlayer(room: Room, by: string, playerId: string, connected: Connected): Result {
  if (!isHost(room, by)) return { error: 'Solo quien arma la partida puede quitar jugadores.' };
  if (playerId === by) return;
  if (inGame(room)) return { error: 'Espera a que termine la ronda.' };
  dropPlayer(room, playerId, connected);
}

export function leave(room: Room, by: string, connected: Connected): void {
  // En plena ronda solo se desconecta; puede volver con su token.
  if (inGame(room)) return;
  dropPlayer(room, by, connected);
}

function dropPlayer(room: Room, playerId: string, connected: Connected): void {
  room.players = room.players.filter((p) => p.id !== playerId);
  room.claims = room.claims.filter((c) => c.playerId !== playerId);
  delete room.claimBlockedUntil[playerId];
  room.settings.impostorCount = clampImpostors(room.settings.impostorCount, room.players.length);
  if (room.hostId === playerId) {
    room.hostId = (room.players.find((p) => connected.has(p.id)) ?? room.players[0])?.id ?? null;
  }
}

/**
 * "Soy yo": pide el lugar del jugador con ese nombre. Lo decide quien arma la
 * partida. Si no hay nadie conectado que pueda decidir, entra directo.
 */
export function requestClaim(
  room: Room,
  rawName: string,
  claimId: string,
  connected: Connected,
  now: number,
  makeId: () => string,
): { claim: Claim; player: RoomPlayer } | { player: RoomPlayer } | { error: string } {
  const player = findByName(room, cleanName(rawName));
  if (!player) return { error: 'Ya no hay nadie con ese nombre en la sala. Entra con tu nombre.' };
  if (![...connected].some((id) => findPlayer(room, id))) {
    player.token = makeId();
    return { player };
  }
  if (room.claims.some((c) => c.playerId === player.id)) {
    return { error: `Alguien más está pidiendo entrar como ${player.name}. Espera un momento.` };
  }
  if ((room.claimBlockedUntil[player.id] ?? 0) > now) {
    return { error: `No te dejaron entrar como ${player.name}. Espera un poco antes de volver a pedir.` };
  }
  const claim = { id: claimId, playerId: player.id };
  room.claims.push(claim);
  return { claim, player };
}

export function cancelClaim(room: Room, claimId: string): void {
  room.claims = room.claims.filter((c) => c.id !== claimId);
}

/**
 * Quien arma la partida responde una solicitud. Si la deja entrar, el jugador
 * recibe un token nuevo y el celular de antes queda fuera.
 */
export function answerClaim(
  room: Room,
  by: string,
  claimId: string,
  allow: boolean,
  now: number,
  makeId: () => string,
): { allowed: RoomPlayer } | { rejected: RoomPlayer } | { error: string } {
  if (!isHost(room, by)) return { error: 'Solo quien arma la partida puede dejar entrar a alguien.' };
  const claim = room.claims.find((c) => c.id === claimId);
  const player = claim && findPlayer(room, claim.playerId);
  cancelClaim(room, claimId);
  if (!claim || !player) return { error: 'Esa solicitud ya no está.' };
  for (const [id, until] of Object.entries(room.claimBlockedUntil)) {
    if (until <= now) delete room.claimBlockedUntil[id];
  }
  if (!allow) {
    room.claimBlockedUntil[player.id] = now + CLAIM_COOLDOWN_MS;
    return { rejected: player };
  }
  player.token = makeId();
  return { allowed: player };
}

/** Si quien arma la partida se fue, pasa a la primera persona conectada. */
export function transferHostIfGone(room: Room, connected: Connected): boolean {
  if (room.hostId && connected.has(room.hostId)) return false;
  const next = room.players.find((p) => connected.has(p.id));
  if (!next || next.id === room.hostId) return false;
  room.hostId = next.id;
  return true;
}

/** Lo que ve cada celular. La palabra solo va a quien juega y no es impostor. */
export function viewFor(room: Room, playerId: string, connected: Connected): RoomView {
  const me = findPlayer(room, playerId);
  const playing = !!me && !me.waiting;
  const roundOn = room.phase === 'reveal' || room.phase === 'discussion' || room.phase === 'voting';
  const afterReveal = room.phase === 'discussion' || room.phase === 'voting' || room.phase === 'results';

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    deal: room.deal,
    wordChangedBy: room.phase === 'reveal' ? room.wordChangedBy : null,
    you: playerId,
    hostId: room.hostId ?? '',
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      connected: connected.has(p.id),
      waiting: p.waiting,
      ready: p.ready,
      voted: room.phase === 'voting' && !!room.votes[p.id],
      ejected: room.ejectedIds.includes(p.id),
      wins: p.wins,
      impostorWins: p.impostorWins,
    })),
    settings: room.settings,
    card:
      roundOn && playing
        ? {
            category: room.category,
            word: room.impostorIds.includes(playerId) ? null : room.word,
            impostorCount: room.impostorIds.length,
          }
        : null,
    category: afterReveal ? room.category : null,
    order: afterReveal ? room.order : [],
    voting:
      room.phase === 'voting'
        ? { candidates: room.candidates, myVote: room.votes[playerId] ?? null, tieBreak: room.tieBreak }
        : null,
    lastBallot: room.phase === 'voting' || room.phase === 'results' ? room.lastBallot : null,
    ejectedIds: room.phase === 'voting' || room.phase === 'results' ? room.ejectedIds : [],
    results:
      room.phase === 'results'
        ? {
            impostorsWon: !!room.impostorsWon,
            impostorIds: room.impostorIds,
            word: room.word,
            category: room.category,
          }
        : null,
    claims: isHost(room, playerId) ? room.claims.filter((c) => findPlayer(room, c.playerId)) : [],
  };
}
