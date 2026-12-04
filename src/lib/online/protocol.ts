/**
 * Mensajes entre los celulares y la sala (Durable Object). La sala manda a cada
 * celular su propia vista: la palabra secreta solo viaja a quien le toca verla.
 */

export type OnlinePhase = 'lobby' | 'reveal' | 'discussion' | 'voting' | 'results' | 'final';

export interface PlayerView {
  id: string;
  name: string;
  connected: boolean;
  /** Entró con la ronda empezada: juega desde la próxima. */
  waiting: boolean;
  /** Ya vio su carta (fase de revelación). */
  ready: boolean;
  /** Ya votó en la votación actual (no dice por quién). */
  voted: boolean;
  /** Expulsado en esta ronda (impostor atrapado, sigue mirando). */
  ejected: boolean;
  wins: number;
  impostorWins: number;
}

export interface CardView {
  category: string;
  /** null para los impostores. */
  word: string | null;
  impostorCount: number;
}

/** Resultado de una votación ya cerrada: quién votó a quién. */
export interface BallotView {
  votes: Record<string, string>;
  /** Empate: se vuelve a votar entre estos. */
  tiedIds: string[];
  /** Hubo empate dos veces seguidas y se eligió al azar. */
  byLuck: boolean;
  /** A quién expulsó esta votación (vacío si hubo empate). */
  ejectedId: string | null;
}

export interface RoomView {
  code: string;
  phase: OnlinePhase;
  round: number;
  you: string;
  hostId: string;
  players: PlayerView[];
  settings: { categories: string[]; impostorCount: number };
  /** Solo durante la ronda y solo para quien juega. */
  card: CardView | null;
  category: string | null;
  /** Orden de pistas, empezando por quien abre. */
  order: string[];
  voting: {
    candidates: string[];
    myVote: string | null;
    /** Esta votación es el desempate. */
    tieBreak: boolean;
  } | null;
  /** La última votación cerrada en esta ronda. */
  lastBallot: BallotView | null;
  ejectedIds: string[];
  results: {
    impostorsWon: boolean;
    impostorIds: string[];
    word: string;
    category: string;
  } | null;
}

export type ClientMessage =
  | { type: 'join'; name: string; token?: string }
  | { type: 'settings'; categories: string[]; impostorCount: number }
  /** `played`: palabras que ya jugó este celular, para no repetirlas en esta sala. */
  | { type: 'start'; played?: string[] }
  | { type: 'ready' }
  | { type: 'toVoting' }
  | { type: 'vote'; target: string }
  | { type: 'nextRound' }
  | { type: 'endGame' }
  | { type: 'playAgain' }
  | { type: 'remove'; playerId: string }
  | { type: 'leave' };

export type ServerMessage =
  | { type: 'joined'; playerId: string; token: string }
  | { type: 'state'; view: RoomView }
  | { type: 'error'; message: string; fatal?: boolean };

export const MAX_NAME = 20;
/** Tope de seguridad por sala; en la práctica nadie llega. */
export const MAX_ROOM_PLAYERS = 50;
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 5;

export function isRoomCode(value: string): boolean {
  return new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`).test(value);
}

export function normalizeCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, CODE_LENGTH);
}
