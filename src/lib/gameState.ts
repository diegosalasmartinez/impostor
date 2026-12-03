import { getRandomCategory, getRandomWord } from '../data/words';

export interface Player {
  id: string;
  name: string;
  isImpostor: boolean;
  hasSeenWord: boolean;
}

export interface PlayerScore {
  id: string;
  name: string;
  wins: number;
  impostorWins: number;
}

export type GamePhase = 'reveal' | 'discussion' | 'voting' | 'results' | 'final';

export interface GameState {
  /** Jugadores en el orden en que ven su palabra (aleatorio cada ronda). */
  players: Player[];
  playerScores: PlayerScore[];
  category: string;
  word: string;
  /** Cuántos impostores hay por ronda (1 a jugadores - 2). */
  impostorCount: number;
  impostorIds: string[];
  currentPlayerIndex: number;
  phase: GamePhase;
  /** Expulsados en esta ronda, en orden. Se sigue votando hasta atrapar a todos los impostores o expulsar a un inocente. */
  ejectedIds: string[];
  round: number;
  selectedCategories: string[];
  /** Quien da la primera pista en la discusion. */
  starterId: string;
  /** Se cambio la palabra a mitad de ronda: todos deben volver a verla. */
  wordChanged: boolean;
  /** Palabras ya jugadas en esta partida, para no repetirlas. */
  usedWords: string[];
}

export interface SavedSetup {
  players: string[];
  categories: string[];
  impostors?: number;
}

export const MIN_PLAYERS = 3;

const GAME_STATE_KEY = 'impostor_game_state';
const SETUP_KEY = 'impostor_setup';

/** Siempre al menos 1 impostor y al menos 2 jugadores que no lo son. */
export function maxImpostors(playerCount: number): number {
  return Math.max(1, playerCount - 2);
}

export function clampImpostors(count: number, playerCount: number): number {
  return Math.min(Math.max(1, Math.floor(count) || 1), maxImpostors(playerCount));
}

function readJson<T>(key: string): T | null {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Modo privado o almacenamiento lleno: el juego sigue funcionando en memoria.
  }
}

function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function randomItem<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

/** Elige una palabra que no se haya jugado en esta partida (si quedan). */
function pickWord(selectedCategories: string[], usedWords: string[]) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const category = getRandomCategory(selectedCategories);
    const fresh = category.words.filter((w) => !usedWords.includes(w));
    if (fresh.length > 0) return { category: category.category, word: randomItem(fresh) };
  }
  const category = getRandomCategory(selectedCategories);
  return { category: category.category, word: getRandomWord(category) };
}

/** Arma una ronda nueva: palabra, impostores, orden de revelacion y quien empieza. */
function dealRound(scores: PlayerScore[], selectedCategories: string[], usedWords: string[], impostorCount: number) {
  const { category, word } = pickWord(selectedCategories, usedWords);
  const count = clampImpostors(impostorCount, scores.length);
  const impostorIds = shuffleArray(scores.map((s) => s.id)).slice(0, count);

  const players: Player[] = shuffleArray(
    scores.map((score) => ({
      id: score.id,
      name: score.name,
      isImpostor: impostorIds.includes(score.id),
      hasSeenWord: false,
    })),
  );

  return {
    players,
    category,
    word,
    usedWords: [...usedWords, word],
    impostorIds,
    starterId: randomItem(players).id,
    currentPlayerIndex: 0,
    phase: 'reveal' as const,
    ejectedIds: [],
  };
}

export function createGame(playerNames: string[], selectedCategories: string[] = [], impostorCount = 1): GameState {
  const playerScores: PlayerScore[] = playerNames.map((name) => ({
    id: crypto.randomUUID(),
    name,
    wins: 0,
    impostorWins: 0,
  }));
  const count = clampImpostors(impostorCount, playerNames.length);

  const gameState: GameState = {
    ...dealRound(playerScores, selectedCategories, [], count),
    playerScores,
    impostorCount: count,
    round: 1,
    selectedCategories,
    wordChanged: false,
  };

  saveGameState(gameState);
  saveSetup({ players: playerNames, categories: selectedCategories, impostors: count });
  return gameState;
}

export function startNewRound(state: GameState): GameState {
  const newState: GameState = {
    ...state,
    ...dealRound(state.playerScores, state.selectedCategories, state.usedWords, state.impostorCount),
    round: state.round + 1,
    wordChanged: false,
  };
  saveGameState(newState);
  return newState;
}

/** Cambia la palabra (y los impostores) sin sumar ronda. Todos deben volver a mirar. */
export function skipRound(state: GameState): GameState {
  const newState: GameState = {
    ...state,
    ...dealRound(state.playerScores, state.selectedCategories, state.usedWords, state.impostorCount),
    wordChanged: true,
  };
  saveGameState(newState);
  return newState;
}

export function saveGameState(state: GameState): void {
  writeJson(GAME_STATE_KEY, state);
}

type LegacyState = GameState & { impostorId?: string; ejectedPlayerId?: string | null };

export function loadGameState(): GameState | null {
  const state = readJson<LegacyState>(GAME_STATE_KEY);
  if (!state || !Array.isArray(state.players) || !Array.isArray(state.playerScores)) {
    return null;
  }

  // Migracion de partidas guardadas con versiones anteriores.
  for (const score of state.playerScores as (PlayerScore & { odj?: string })[]) {
    if (!score.id && score.odj) score.id = score.odj;
    delete score.odj;
  }
  state.starterId ??= state.players[0]?.id;
  state.wordChanged ??= false;
  state.usedWords ??= state.word ? [state.word] : [];
  state.impostorIds ??= state.impostorId ? [state.impostorId] : state.players.filter((p) => p.isImpostor).map((p) => p.id);
  state.impostorCount ??= Math.max(1, state.impostorIds.length);
  state.ejectedIds ??= state.ejectedPlayerId ? [state.ejectedPlayerId] : [];
  delete state.impostorId;
  delete state.ejectedPlayerId;

  return state;
}

export function clearGameState(): void {
  try {
    localStorage.removeItem(GAME_STATE_KEY);
  } catch {
    // ignorar
  }
}

export function saveSetup(setup: SavedSetup): void {
  writeJson(SETUP_KEY, setup);
}

export function loadSetup(): SavedSetup | null {
  const setup = readJson<SavedSetup>(SETUP_KEY);
  if (!setup || !Array.isArray(setup.players) || !Array.isArray(setup.categories)) {
    return null;
  }
  return setup;
}

export function markPlayerSeen(state: GameState, playerId: string): GameState {
  const playerIndex = state.players.findIndex((p) => p.id === playerId);
  if (playerIndex !== -1) {
    state.players[playerIndex].hasSeenWord = true;
    state.currentPlayerIndex = playerIndex + 1;
    state.wordChanged = false;

    if (state.players.every((p) => p.hasSeenWord)) {
      state.phase = 'discussion';
    }
  }

  saveGameState(state);
  return state;
}

export function startVoting(state: GameState): GameState {
  state.phase = 'voting';
  saveGameState(state);
  return state;
}

/** Impostores que siguen en juego esta ronda. */
export function remainingImpostors(state: GameState): string[] {
  return state.impostorIds.filter((id) => !state.ejectedIds.includes(id));
}

/**
 * Expulsa a un jugador. Si era inocente, ganan los impostores. Si era impostor y
 * quedan otros, se sigue votando (la fase queda en 'voting'). Si era el último, ganan los jugadores.
 */
export function ejectPlayer(state: GameState, playerId: string): GameState {
  if (state.ejectedIds.includes(playerId)) return state;
  state.ejectedIds.push(playerId);

  const caughtImpostor = state.impostorIds.includes(playerId);
  if (caughtImpostor && remainingImpostors(state).length > 0) {
    saveGameState(state);
    return state;
  }

  state.phase = 'results';
  const impostorsWon = !caughtImpostor;
  for (const score of state.playerScores) {
    const isImpostor = state.impostorIds.includes(score.id);
    if (isImpostor && impostorsWon) {
      score.wins++;
      score.impostorWins++;
    } else if (!isImpostor && !impostorsWon) {
      score.wins++;
    }
  }

  saveGameState(state);
  return state;
}

/** Cierra la partida y deja el ranking final a la vista. */
export function endGame(state: GameState): GameState {
  state.phase = 'final';
  saveGameState(state);
  return state;
}

export interface RankedScore extends PlayerScore {
  /** Puesto compartido en empates: 1, 1, 3... */
  rank: number;
}

/** Puntajes de mayor a menor; los empatados comparten puesto. */
export function rankScores(scores: PlayerScore[]): RankedScore[] {
  const sorted = [...scores].sort((a, b) => b.wins - a.wins);
  const ranked: RankedScore[] = [];
  sorted.forEach((score, index) => {
    const previous = ranked[index - 1];
    const rank = previous && previous.wins === score.wins ? previous.rank : index + 1;
    ranked.push({ ...score, rank });
  });
  return ranked;
}

/** Al cerrar la ronda: ganaron los impostores si el último expulsado era inocente. */
export function didImpostorWin(state: GameState): boolean {
  const last = state.ejectedIds[state.ejectedIds.length - 1];
  return !last || !state.impostorIds.includes(last);
}

/** Jugadores en el orden de la discusion, empezando por quien abre. */
export function getDiscussionOrder(state: GameState): Player[] {
  const start = Math.max(0, state.players.findIndex((p) => p.id === state.starterId));
  return [...state.players.slice(start), ...state.players.slice(0, start)];
}
