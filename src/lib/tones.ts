// Tonos de marca que rotan entre jugadores para que nada sea monocromo.
// Las clases deben estar escritas completas: Tailwind solo genera las que encuentra literales.
const TONE_CLASSES = ['bg-tone-0', 'bg-tone-1', 'bg-tone-2', 'bg-tone-3'] as const;

/** Clase de fondo del tono para el jugador en esa posicion (texto: text-on-tone). */
export const tone = (index: number): string => TONE_CLASSES[((index % TONE_CLASSES.length) + TONE_CLASSES.length) % TONE_CLASSES.length];
