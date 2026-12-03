const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapa texto para insertarlo de forma segura dentro de HTML (contenido o atributos). */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

/** Primera letra en mayuscula, respetando emojis y caracteres compuestos. */
export function initial(name: string): string {
  return escapeHtml((Array.from(name.trim())[0] ?? '?').toUpperCase());
}
