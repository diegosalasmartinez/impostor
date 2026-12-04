/**
 * Reglas compartidas por el modo de un celular (gameState.ts) y el modo online
 * (el Durable Object en worker/). Sin DOM ni almacenamiento: solo lógica.
 */
import { wordCategories, type WordCategory } from '../data/words';

/** Las categorías elegidas, o todas si no eligieron ninguna válida. */
function categoriesFor(selected: string[]): WordCategory[] {
  const chosen = wordCategories.filter((c) => selected.includes(c.category));
  return chosen.length > 0 ? chosen : wordCategories;
}

export const MIN_PLAYERS = 3;

export interface Score {
  id: string;
  name: string;
  wins: number;
  impostorWins: number;
}

/** Siempre al menos 1 impostor y al menos 2 jugadores que no lo son. */
export function maxImpostors(playerCount: number): number {
  return Math.max(1, playerCount - 2);
}

export function clampImpostors(count: number, playerCount: number): number {
  return Math.min(Math.max(1, Math.floor(count) || 1), maxImpostors(playerCount));
}

export function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function randomItem<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

/**
 * Elige una palabra que no esté en `played` (palabras ya jugadas, de la más
 * vieja a la más nueva). Si ya se jugaron todas las de las categorías elegidas,
 * vuelve la que se jugó hace más tiempo.
 */
export function pickWord(selectedCategories: string[], played: string[]) {
  const pool = categoriesFor(selectedCategories);
  const seen = new Set(played);
  const withFresh = pool.filter((c) => c.words.some((w) => !seen.has(w)));
  if (withFresh.length > 0) {
    const category = randomItem(withFresh);
    return { category: category.category, word: randomItem(category.words.filter((w) => !seen.has(w))) };
  }
  const lastPlayed = new Map(played.map((word, index) => [word, index]));
  let oldest: { category: string; word: string; at: number } | null = null;
  for (const category of shuffleArray(pool)) {
    for (const word of shuffleArray(category.words)) {
      const at = lastPlayed.get(word) ?? -1;
      if (!oldest || at < oldest.at) oldest = { category: category.category, word, at };
    }
  }
  return oldest ?? { category: pool[0].category, word: pool[0].words[0] };
}

const ALL_WORDS = new Set(wordCategories.flatMap((c) => c.words));

/** Cuántas palabras jugadas se recuerdan: más de la mitad del mazo, para que no se repitan pronto. */
export const PLAYED_MEMORY = Math.floor(ALL_WORDS.size * 0.6);

/**
 * Suma `words` al final del historial de palabras jugadas (sin repetidas, la
 * más nueva al final) y lo recorta a `PLAYED_MEMORY`. Ignora lo que no sea una
 * palabra del juego.
 */
export function addPlayed(history: unknown, words: unknown, limit = PLAYED_MEMORY): string[] {
  const valid = (list: unknown) =>
    Array.isArray(list) ? list.filter((w): w is string => typeof w === 'string' && ALL_WORDS.has(w)) : [];
  const added = valid(words);
  const addedSet = new Set(added);
  const merged = [...valid(history).filter((w) => !addedSet.has(w)), ...added];
  return [...new Set(merged)].slice(-limit);
}

/** Elige `count` impostores al azar entre los ids (ya recortado al máximo permitido). */
export function pickImpostors(ids: string[], count: number): string[] {
  return shuffleArray(ids).slice(0, clampImpostors(count, ids.length));
}

/**
 * Suma puntos al cerrar una ronda. Si ganan los impostores, cada impostor suma 1
 * (y 1 como impostor); si ganan los jugadores, cada no impostor suma 1.
 */
export function awardRound(scores: Score[], impostorIds: string[], impostorsWon: boolean): void {
  for (const score of scores) {
    const isImpostor = impostorIds.includes(score.id);
    if (isImpostor && impostorsWon) {
      score.wins++;
      score.impostorWins++;
    } else if (!isImpostor && !impostorsWon) {
      score.wins++;
    }
  }
}

export type RankedScore<T extends Score = Score> = T & {
  /** Puesto compartido en empates: 1, 1, 3... */
  rank: number;
};

/** Puntajes de mayor a menor; los empatados comparten puesto. */
export function rankScores<T extends Score>(scores: T[]): RankedScore<T>[] {
  const sorted = [...scores].sort((a, b) => b.wins - a.wins);
  const ranked: RankedScore<T>[] = [];
  sorted.forEach((score, index) => {
    const previous = ranked[index - 1];
    const rank = previous && previous.wins === score.wins ? previous.rank : index + 1;
    ranked.push({ ...score, rank });
  });
  return ranked;
}

/** "Ana", "Ana y Beto", "Ana, Beto y Carla". */
export function listNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}
