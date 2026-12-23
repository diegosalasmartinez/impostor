import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CLAIM_COOLDOWN_MS,
  advance,
  answerClaim,
  createRoom,
  endGame,
  join,
  leave,
  markReady,
  nextRound,
  playAgain,
  removePlayer,
  requestClaim,
  start,
  toVoting,
  transferHostIfGone,
  updateSettings,
  viewFor,
  vote,
} from './logic';

beforeEach(() => {
  vi.spyOn(Math, 'random').mockReturnValue(0.75);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function lobby() {
  const room = createRoom('ABCDE', 0);
  const connected = new Set<string>();
  let counter = 0;
  const makeId = () => `id-${++counter}`;

  function addPlayer(name: string) {
    const result = join(room, name, undefined, makeId);
    if (!('player' in result)) throw new Error(`No pudo entrar ${name}`);
    connected.add(result.player.id);
    return result.player;
  }

  const ana = addPlayer('Ana').id;
  const beto = addPlayer('Beto').id;
  const carla = addPlayer('Carla').id;
  const dani = addPlayer('Dani').id;
  return { room, connected, makeId, addPlayer, ana, beto, carla, dani };
}

function round(impostorCount = 1) {
  const game = lobby();
  const { room, ana, beto, carla } = game;
  room.settings.impostorCount = impostorCount;
  start(room, ana);
  room.impostorIds = impostorCount === 1 ? [beto] : [beto, carla];
  return game;
}

function voting(impostorCount = 1) {
  const game = round(impostorCount);
  const { room, connected, ana, beto, carla, dani } = game;
  for (const id of connected) markReady(room, id, connected);
  toVoting(room, ana);

  function cast(by: string, target: string) {
    return vote(room, by, target, connected);
  }

  function tie() {
    cast(ana, beto);
    cast(beto, ana);
    cast(carla, ana);
    cast(dani, beto);
  }

  function catchBeto() {
    cast(ana, beto);
    cast(beto, ana);
    cast(carla, beto);
    cast(dani, beto);
  }

  return { ...game, cast, tie, catchBeto };
}

describe('Vista de cada jugador', () => {
  it.each(['reveal', 'discussion', 'voting'] as const)('oculta la palabra al impostor en %s', (phase) => {
    const { room, connected, addPlayer, beto } = round();
    room.phase = phase;
    const eva = addPlayer('Eva');

    expect(room.word).not.toBe('');
    expect(room.category).not.toBe('');
    for (const id of connected) {
      const view = viewFor(room, id, connected);
      expect(view.results).toBeNull();
      if (id === eva.id) {
        expect(view.card).toBeNull();
      } else {
        expect(view.card).toMatchObject({ category: room.category, word: id === beto ? null : room.word });
      }
    }
  });

  it('revela la palabra a todos en resultados, incluso a quien espera', () => {
    const { room, connected, addPlayer, catchBeto } = voting();
    addPlayer('Eva');
    catchBeto();

    for (const id of connected) {
      const view = viewFor(room, id, connected);
      expect(view.card).toBeNull();
      expect(view.results?.word).toBe(room.word);
    }
  });

  it('solo muestra las solicitudes al anfitrión', () => {
    const { room, connected, makeId, ana, beto } = lobby();
    requestClaim(room, 'Beto', 's1', connected, 0, makeId);

    expect(viewFor(room, ana, connected).claims).toEqual([{ id: 's1', playerId: beto }]);
    expect(viewFor(room, beto, connected).claims).toEqual([]);
  });

  it('oculta el destino de los votos hasta el cierre', () => {
    const { room, connected, cast, ana, beto } = voting();
    cast(ana, beto);

    expect(viewFor(room, ana, connected).voting?.myVote).toBe(beto);
    const other = viewFor(room, beto, connected);
    expect(other.voting?.myVote).toBeNull();
    expect(other.players.find((p) => p.id === ana)?.voted).toBe(true);
    expect(other.lastBallot).toBeNull();
  });
});

describe('Votación', () => {
  it('expulsa por mayoría simple con dos votos contra uno y uno', () => {
    const { room, cast, ana, beto, carla, dani } = voting();
    cast(ana, beto);
    cast(beto, ana);
    cast(carla, beto);
    cast(dani, carla);

    expect(room.phase).toBe('results');
    expect(room.ejectedIds).toEqual([beto]);
    expect(room.lastBallot).toMatchObject({ ejectedId: beto, byLuck: false });
    expect(room.impostorsWon).toBe(false);
  });

  it('repite la votación solo entre los empatados', () => {
    const { room, tie, ana, beto, carla, dani } = voting();
    tie();

    expect(room.phase).toBe('voting');
    expect(room.tieBreak).toBe(true);
    expect(room.candidates).toEqual([ana, beto]);
    expect(room.votes).toEqual({});
    expect(room.lastBallot).toEqual({
      votes: { [ana]: beto, [beto]: ana, [carla]: ana, [dani]: beto },
      tiedIds: [ana, beto],
      byLuck: false,
      ejectedId: null,
    });
  });

  it('resuelve el segundo empate por sorteo entre los empatados', () => {
    const { room, tie, ana, beto } = voting();
    tie();
    tie();

    expect(room.phase).toBe('results');
    expect(room.lastBallot?.byLuck).toBe(true);
    expect([ana, beto]).toContain(room.lastBallot?.ejectedId);
    expect(room.ejectedIds).toEqual([room.lastBallot?.ejectedId]);
  });

  it('impide votar por uno mismo', () => {
    const { room, cast, ana } = voting();
    expect(cast(ana, ana)).toHaveProperty('error');
    expect(room.votes).toEqual({});
  });

  it('rechaza votos fuera del desempate', () => {
    const { room, tie, cast, ana, carla } = voting();
    tie();
    expect(cast(ana, carla)).toHaveProperty('error');
    expect(room.votes).toEqual({});
  });

  it('cierra al desconectarse el último votante pendiente', () => {
    const { room, connected, cast, ana, beto, carla, dani } = voting();
    cast(ana, beto);
    cast(beto, ana);
    cast(carla, beto);
    expect(room.phase).toBe('voting');

    connected.delete(dani);
    advance(room, connected);
    expect(room.phase).toBe('results');
    expect(room.ejectedIds).toEqual([beto]);
  });

  it('no decide una expulsión sin votantes conectados', () => {
    const { room } = voting();
    advance(room, new Set());
    expect(room.phase).toBe('voting');
    expect(room.ejectedIds).toEqual([]);
  });

  it('reabre sin el primer impostor atrapado', () => {
    const { room, catchBeto, cast, ana, beto, carla, dani } = voting(2);
    catchBeto();

    expect(room.phase).toBe('voting');
    expect(room.ejectedIds).toEqual([beto]);
    expect(room.candidates).toEqual([ana, carla, dani]);
    expect(room.tieBreak).toBe(false);
    expect(room.impostorsWon).toBeNull();
    expect(cast(beto, ana)).toHaveProperty('error');
    expect(room.votes).toEqual({});
  });

  it('ganan ambos impostores si después expulsan a un inocente', () => {
    const { room, catchBeto, cast, ana, carla, dani } = voting(2);
    catchBeto();
    cast(ana, carla);
    cast(carla, ana);
    cast(dani, ana);

    expect(room.phase).toBe('results');
    expect(room.impostorsWon).toBe(true);
    expect(room.players.map((p) => p.impostorWins)).toEqual([0, 1, 1, 0]);
  });

  it('ganan los inocentes al atrapar a los dos impostores', () => {
    const { room, catchBeto, cast, ana, beto, carla, dani } = voting(2);
    catchBeto();
    cast(ana, carla);
    cast(carla, ana);
    cast(dani, carla);

    expect(room.phase).toBe('results');
    expect(room.ejectedIds).toEqual([beto, carla]);
    expect(room.impostorsWon).toBe(false);
    expect(room.players.map((p) => p.wins)).toEqual([1, 0, 0, 1]);
  });
});

describe('Reconexión y «Soy yo»', () => {
  it('recupera al mismo jugador con su token guardado', () => {
    const { room, makeId } = lobby();
    const player = room.players[1];
    const result = join(room, '', player.token, makeId);

    expect('player' in result && result.player).toBe(player);
    expect(room.players).toHaveLength(4);
  });

  it('devuelve taken aunque cambien mayúsculas y espacios', () => {
    const { room, makeId } = lobby();
    expect(join(room, '  bEtO ', undefined, makeId)).toEqual({ taken: room.players[1] });
    expect(room.players).toHaveLength(4);
  });

  it('al aceptar cambia el token e invalida el anterior', () => {
    const { room, connected, makeId, ana } = lobby();
    const player = room.players[1];
    const oldToken = player.token;
    requestClaim(room, player.name, 's1', connected, 0, makeId);

    expect(answerClaim(room, ana, 's1', true, 1, makeId)).toEqual({ allowed: player });
    expect(room.claims).toEqual([]);
    expect(player.token).not.toBe(oldToken);
    expect(join(room, player.name, oldToken, makeId)).toEqual({ taken: player });
    expect(join(room, '', player.token, makeId)).toEqual({ player });
  });

  it('bloquea el lugar desde el rechazo hasta cumplir el plazo', () => {
    const { room, connected, makeId, ana, beto } = lobby();
    const rejectedAt = 500;
    const until = rejectedAt + CLAIM_COOLDOWN_MS;
    requestClaim(room, 'Beto', 's1', connected, 0, makeId);
    expect(answerClaim(room, ana, 's1', false, rejectedAt, makeId)).toHaveProperty('rejected');
    expect(room.claims).toEqual([]);

    expect(requestClaim(room, 'Beto', 's2', connected, until - 1, makeId)).toHaveProperty('error');
    expect(requestClaim(room, 'Beto', 's3', connected, until, makeId)).toMatchObject({
      claim: { id: 's3', playerId: beto },
    });
  });

  it('admite una sola solicitud por lugar a la vez', () => {
    const { room, connected, makeId, beto, carla } = lobby();
    requestClaim(room, 'Beto', 's1', connected, 0, makeId);
    expect(requestClaim(room, 'BETO', 's2', connected, 1, makeId)).toHaveProperty('error');
    requestClaim(room, 'Carla', 's3', connected, 2, makeId);

    expect(room.claims).toEqual([
      { id: 's1', playerId: beto },
      { id: 's3', playerId: carla },
    ]);
  });

  it('entra directo con token nuevo si no hay nadie conectado', () => {
    const { room, makeId } = lobby();
    const player = room.players[1];
    const oldToken = player.token;

    expect(requestClaim(room, player.name, 's1', new Set(), 0, makeId)).toEqual({ player });
    expect(player.token).not.toBe(oldToken);
    expect(room.claims).toEqual([]);
  });

  it('solo el anfitrión puede responder', () => {
    const { room, connected, makeId, beto, carla } = lobby();
    requestClaim(room, 'Beto', 's1', connected, 0, makeId);

    expect(answerClaim(room, carla, 's1', true, 1, makeId)).toHaveProperty('error');
    expect(room.claims).toEqual([{ id: 's1', playerId: beto }]);
  });
});

describe('Cambio de anfitrión', () => {
  it('elige al primer conectado en orden de entrada', () => {
    const { room, carla, dani } = lobby();
    expect(transferHostIfGone(room, new Set([dani, carla]))).toBe(true);
    expect(room.hostId).toBe(carla);
  });

  it('conserva al anfitrión si sigue conectado', () => {
    const { room, ana, carla } = lobby();
    room.hostId = carla;
    expect(transferHostIfGone(room, new Set([ana, carla]))).toBe(false);
    expect(room.hostId).toBe(carla);
  });

  it('conserva al anfitrión si no queda nadie conectado', () => {
    const { room, ana } = lobby();
    expect(transferHostIfGone(room, new Set())).toBe(false);
    expect(room.hostId).toBe(ana);
  });

  it('al salir del lobby da preferencia a quien sigue conectado', () => {
    const { room, ana, carla } = lobby();
    leave(room, ana, new Set([carla]));
    expect(room.hostId).toBe(carla);
    expect(room.players.map((p) => p.id)).not.toContain(ana);
  });

  it('al salir del lobby sin conectados elige al primero que queda', () => {
    const { room, ana, beto } = lobby();
    leave(room, ana, new Set());
    expect(room.hostId).toBe(beto);
  });

  it('salir en plena ronda conserva el lugar y el anfitrión', () => {
    const { room, connected, ana } = round();
    const ids = room.players.map((p) => p.id);
    connected.delete(ana);
    leave(room, ana, connected);
    expect(room.players.map((p) => p.id)).toEqual(ids);
    expect(room.hostId).toBe(ana);
  });
});

describe('Rondas y permisos', () => {
  it('exige al menos tres jugadores para empezar', () => {
    const { room, ana, beto, carla, dani } = lobby();
    const connected = new Set([ana, beto]);
    leave(room, carla, connected);
    leave(room, dani, connected);
    expect(start(room, ana)).toHaveProperty('error');
    expect(room.phase).toBe('lobby');
    expect(room.round).toBe(0);
  });

  it('reduce los impostores al salir un jugador', () => {
    const { room, connected, ana, dani } = lobby();
    updateSettings(room, ana, room.settings.categories, 2);
    expect(room.settings.impostorCount).toBe(2);

    connected.delete(dani);
    leave(room, dani, connected);
    expect(room.settings.impostorCount).toBe(1);
  });

  it('espera a que estén listos todos los conectados de la ronda', () => {
    const { room, connected, ana, beto, carla, dani, addPlayer } = round();
    connected.delete(dani);
    addPlayer('Eva');
    markReady(room, ana, connected);
    markReady(room, beto, connected);
    expect(room.phase).toBe('reveal');

    markReady(room, carla, connected);
    expect(room.phase).toBe('discussion');
  });

  it('quien llega tarde juega desde la siguiente ronda', () => {
    const { room, connected, ana, addPlayer, cast, catchBeto } = voting();
    const eva = addPlayer('Eva');
    expect(eva.waiting).toBe(true);
    expect(cast(eva.id, ana)).toHaveProperty('error');
    catchBeto();

    const word = room.word;
    nextRound(room, ana);
    expect(room.phase).toBe('reveal');
    expect(room.round).toBe(2);
    expect(room.word).not.toBe(word);
    expect(eva.waiting).toBe(false);
    expect(room.order).toContain(eva.id);
    expect(viewFor(room, eva.id, connected).card).not.toBeNull();
  });

  // Bug: al ganar los inocentes, closeBallot pasa a awardRound también a quienes están esperando.
  it.fails('quien espera no suma puntos por una ronda que no jugó', () => {
    const { addPlayer, catchBeto } = voting();
    const eva = addPlayer('Eva');
    catchBeto();
    expect(eva.wins).toBe(0);
  });

  it('jugar otra vez reinicia los puntos y conserva las palabras usadas', () => {
    const { room, cast, ana, beto, carla, dani } = voting();
    cast(ana, beto);
    cast(beto, ana);
    cast(carla, ana);
    cast(dani, ana);
    expect(room.players[1]).toMatchObject({ wins: 1, impostorWins: 1 });
    const word = room.word;
    endGame(room, ana);
    playAgain(room, ana);

    expect(room.phase).toBe('lobby');
    expect(room.round).toBe(0);
    expect(room.players.map((p) => p.id)).toEqual([ana, beto, carla, dani]);
    for (const player of room.players) {
      expect(player).toMatchObject({ wins: 0, impostorWins: 0 });
    }
    expect(room.usedWords).toEqual([word]);
    start(room, ana);
    expect(room.word).not.toBe(word);
  });

  it('solo el anfitrión puede empezar', () => {
    const { room, beto } = lobby();
    expect(start(room, beto)).toHaveProperty('error');
    expect(room.phase).toBe('lobby');
  });

  it('solo el anfitrión puede abrir la votación', () => {
    const { room, beto } = round();
    room.phase = 'discussion';
    expect(toVoting(room, beto)).toHaveProperty('error');
    expect(room.phase).toBe('discussion');
  });

  it('solo el anfitrión puede repartir otra ronda', () => {
    const { room, beto, catchBeto } = voting();
    catchBeto();
    expect(nextRound(room, beto)).toHaveProperty('error');
    expect(room.phase).toBe('results');
  });

  it('solo el anfitrión puede quitar jugadores del lobby', () => {
    const { room, connected, ana, beto, carla } = lobby();
    expect(removePlayer(room, beto, carla, connected)).toHaveProperty('error');
    expect(room.players.map((p) => p.id)).toContain(carla);
    removePlayer(room, ana, carla, connected);
    expect(room.players.map((p) => p.id)).not.toContain(carla);
  });

  it('ni el anfitrión puede quitar jugadores durante una ronda', () => {
    const { room, connected, ana, beto } = round();
    expect(removePlayer(room, ana, beto, connected)).toHaveProperty('error');
    expect(room.players.map((p) => p.id)).toContain(beto);
  });
});
