/**
 * Worker de Impostor: sirve el sitio estático (dist/) y las salas online.
 *   POST /api/rooms              crea una sala y devuelve su código
 *   GET  /api/rooms/:code        si la sala existe
 *   GET  /api/rooms/:code/ws     WebSocket de la sala
 *   GET  /sala/:code             la página de la sala (el código se lee en el navegador)
 */
import { CODE_ALPHABET, CODE_LENGTH, isRoomCode } from '../src/lib/online/protocol';

export { Room } from './room';

interface Env {
  ASSETS: Fetcher;
  ROOMS: DurableObjectNamespace;
}

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

const roomStub = (env: Env, code: string) => env.ROOMS.get(env.ROOMS.idFromName(code));

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/api/rooms' && request.method === 'POST') {
      for (let attempt = 0; attempt < 8; attempt++) {
        const code = randomCode();
        const response = await roomStub(env, code).fetch(`https://room/init?code=${code}`, { method: 'POST' });
        if (response.ok) return Response.json({ code });
      }
      return Response.json({ error: 'No se pudo crear la sala. Intenta de nuevo.' }, { status: 503 });
    }

    const api = path.match(/^\/api\/rooms\/([A-Za-z]+)(\/ws)?$/);
    if (api) {
      const code = api[1].toUpperCase();
      if (!isRoomCode(code)) return Response.json({ exists: false }, { status: 404 });
      const stub = roomStub(env, code);
      if (api[2]) return stub.fetch(new Request('https://room/ws', request));
      return stub.fetch('https://room/info');
    }

    // /sala/ABCDE muestra la misma página; el código se lee en el navegador.
    if (/^\/sala\/[^/]+\/?$/.test(path)) {
      return env.ASSETS.fetch(new Request(new URL('/sala/', url), request));
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
