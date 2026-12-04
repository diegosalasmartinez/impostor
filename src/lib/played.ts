/**
 * Palabras ya jugadas en este celular, en las dos formas de jugar. Sirve para
 * que una partida nueva no repita las palabras de las anteriores.
 */
import { addPlayed } from './deck';

const PLAYED_KEY = 'impostor_played_words';

export function loadPlayed(): string[] {
  try {
    return addPlayed(JSON.parse(localStorage.getItem(PLAYED_KEY) ?? '[]'), []);
  } catch {
    return [];
  }
}

export function rememberPlayed(word: string): void {
  try {
    localStorage.setItem(PLAYED_KEY, JSON.stringify(addPlayed(loadPlayed(), [word])));
  } catch {
    // Modo privado: solo se evita repetir dentro de la partida.
  }
}
