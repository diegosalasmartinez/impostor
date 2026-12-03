/**
 * Reglas compartidas por el modo de un celular (gameState.ts) y el modo online
 * (el Durable Object en worker/). Sin DOM ni almacenamiento: solo lógica.
 */
import { getRandomCategory, getRandomWord } from '../data/words';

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

/** Elige una palabra que no se haya jugado en esta partida (si quedan). */
export function pickWord(selectedCategories: string[], usedWords: string[]) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const category = getRandomCategory(selectedCategories);
    const fresh = category.words.filter((w) => !usedWords.includes(w));
    if (fresh.length > 0) return { category: category.category, word: randomItem(fresh) };
  }
  const category = getRandomCategory(selectedCategories);
  return { category: category.category, word: getRandomWord(category) };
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
