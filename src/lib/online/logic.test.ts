import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { wordCategories } from '../../data/words';
import {
  CLAIM_COOLDOWN_MS,
  advance,
  answerClaim,
  changeWord,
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
  upgradeRoom,
  viewFor,
  vote,
} from './logic';
import { MAX_NAME, MAX_ROOM_PLAYERS } from './protocol';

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

describe('Entrada a la sala', () => {
  it('rechaza nombres vacíos o de solo espacios', () => {
    const { room, makeId } = lobby();
    expect(join(room, '', undefined, makeId)).toHaveProperty('error');
    expect(join(room, '   ', undefined, makeId)).toHaveProperty('error');
    expect(room.players).toHaveLength(4);
  });

  it('junta los espacios antes de recortar el nombre', () => {
    const { addPlayer } = lobby();
    const apellido = 'a'.repeat(MAX_NAME);
    const player = addPlayer(`  Eva   ${apellido}  `);
    expect(player.name).toBe(`Eva ${apellido}`.slice(0, MAX_NAME));
  });

  it('rechaza a otro jugador cuando la sala está llena', () => {
    const { room, makeId, addPlayer } = lobby();
    for (let i = room.players.length; i < MAX_ROOM_PLAYERS; i++) addPlayer(`Jugador ${i}`);

    expect(join(room, 'Eva', undefined, makeId)).toHaveProperty('error');
    expect(room.players).toHaveLength(MAX_ROOM_PLAYERS);
  });
});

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

  it('muestra en cada carta cuántos impostores hay', () => {
    const { room, connected } = round(2);
    for (const id of connected) {
      expect(viewFor(room, id, connected).card?.impostorCount).toBe(2);
    }
  });

  it.each(['lobby', 'final'] as const)('oculta los datos de la ronda en %s', (phase) => {
    const { room, connected, ana, catchBeto } = voting();
    catchBeto();
    endGame(room, ana);
    if (phase === 'lobby') playAgain(room, ana);

    expect(room.phase).toBe(phase);
    expect(viewFor(room, ana, connected)).toMatchObject({ card: null, category: null, order: [], results: null });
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
    expect(room.lastBallot).toMatchObject({ tiedIds: [ana, beto], byLuck: true, ejectedId: beto });
    expect(room.ejectedIds).toEqual([beto]);
  });

  it('sortea solo entre quienes siguen empatados', () => {
    const { room, cast, tie, ana, beto, carla, dani } = voting();
    cast(ana, beto);
    cast(beto, carla);
    cast(carla, dani);
    cast(dani, ana);
    expect(room.tieBreak).toBe(true);
    expect(room.candidates).toEqual([ana, beto, carla, dani]);

    tie();
    expect(room.phase).toBe('results');
    // Con 0.75, el índice es 1 entre los dos empatados (Beto) y sería 3 entre los cuatro (Dani).
    expect(room.lastBallot).toEqual({
      votes: { [ana]: beto, [beto]: ana, [carla]: ana, [dani]: beto },
      tiedIds: [ana, beto],
      byLuck: true,
      ejectedId: beto,
    });
    expect(room.ejectedIds).toEqual([beto]);
  });

  it('resuelve el desempate por mayoría sin sorteo', () => {
    const { room, tie, catchBeto, beto } = voting();
    tie();
    catchBeto();

    expect(room.phase).toBe('results');
    expect(room.lastBallot).toMatchObject({ tiedIds: [], byLuck: false, ejectedId: beto });
    expect(room.ejectedIds).toEqual([beto]);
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

  it('vuelve a desempatar tras atrapar al primer impostor', () => {
    const { room, tie, catchBeto, cast, ana, beto, carla, dani } = voting(2);
    tie();
    catchBeto();
    cast(ana, carla);
    cast(carla, dani);
    cast(dani, ana);

    expect(room.phase).toBe('voting');
    expect(room.ejectedIds).toEqual([beto]);
    expect(room.tieBreak).toBe(true);
    expect(room.candidates).toEqual([ana, carla, dani]);
    expect(room.votes).toEqual({});
    expect(room.lastBallot).toMatchObject({ tiedIds: [ana, carla, dani], byLuck: false, ejectedId: null });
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

  it('recupera su lugar y su carta al volver en plena votación', () => {
    const { room, connected, makeId, carla } = voting();
    const player = room.players[2];
    const token = player.token;
    const card = viewFor(room, carla, connected).card;
    expect(card?.word).toBe(room.word);
    connected.delete(carla);
    advance(room, connected);

    const result = join(room, '', token, makeId);
    expect('player' in result && result.player).toBe(player);
    expect(player).toMatchObject({ id: carla, waiting: false });
    expect(room.players).toHaveLength(4);
    connected.add(carla);
    advance(room, connected);
    expect(viewFor(room, carla, connected).card).toEqual(card);
  });

  it.each(['lobby', 'voting'] as const)('da prioridad al token sobre otro nombre en %s', (phase) => {
    const { room, makeId } = phase === 'lobby' ? lobby() : voting();
    const player = room.players[1];
    expect(join(room, 'Ana', player.token, makeId)).toEqual({ player });
    expect(player.name).toBe('Beto');
    expect(room.players).toHaveLength(4);
  });

  it.each(['lobby', 'voting'] as const)('devuelve taken con un token desconocido en %s', (phase) => {
    const { room, makeId } = phase === 'lobby' ? lobby() : voting();
    expect(join(room, 'Beto', 'desconocido', makeId)).toEqual({ taken: room.players[1] });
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

  it('conserva el token original al rechazar la solicitud', () => {
    const { room, connected, makeId, ana } = lobby();
    const player = room.players[1];
    const token = player.token;
    requestClaim(room, player.name, 's1', connected, 0, makeId);

    expect(answerClaim(room, ana, 's1', false, 1, makeId)).toEqual({ rejected: player });
    expect(player.token).toBe(token);
    expect(join(room, '', token, makeId)).toEqual({ player });
  });

  it('da error al responder una solicitud inexistente', () => {
    const { room, makeId, ana } = lobby();
    expect(answerClaim(room, ana, 's1', true, 0, makeId)).toHaveProperty('error');
  });

  it('da error si el jugador de la solicitud ya no está', () => {
    const { room, connected, makeId, ana, beto } = lobby();
    requestClaim(room, 'Beto', 's1', connected, 0, makeId);
    room.players = room.players.filter((p) => p.id !== beto);

    expect(answerClaim(room, ana, 's1', true, 1, makeId)).toHaveProperty('error');
    expect(room.claims).toEqual([]);
  });

  it('rechaza solicitudes con un nombre ajeno a la sala', () => {
    const { room, connected, makeId } = lobby();
    expect(requestClaim(room, 'Eva', 's1', connected, 0, makeId)).toHaveProperty('error');
    expect(room.claims).toEqual([]);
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

  // Comportamiento actual: sin jugadores conectados, la entrada directa se salta el bloqueo de 30 s.
  it('entra directo tras un rechazo si todos se desconectan', () => {
    const { room, connected, makeId, ana, beto } = lobby();
    const player = room.players[1];
    const oldToken = player.token;
    requestClaim(room, 'Beto', 's1', connected, 0, makeId);
    answerClaim(room, ana, 's1', false, 1, makeId);
    expect(room.claimBlockedUntil[beto]).toBe(1 + CLAIM_COOLDOWN_MS);
    connected.clear();

    expect(requestClaim(room, 'Beto', 's2', connected, 2, makeId)).toEqual({ player });
    expect(player.token).not.toBe(oldToken);
  });

  // Comportamiento actual: entrar directo no cancela la solicitud anterior. Aceptarla deja fuera a quien entró.
  it('cambia otra vez el token al aceptar la solicitud pendiente', () => {
    const { room, connected, makeId, ana, beto } = lobby();
    const player = room.players[1];
    const oldToken = player.token;
    requestClaim(room, 'Beto', 's1', connected, 0, makeId);
    connected.clear();

    expect(requestClaim(room, 'Beto', 's2', connected, 1, makeId)).toEqual({ player });
    const directToken = player.token;
    expect(directToken).not.toBe(oldToken);
    expect(room.claims).toEqual([{ id: 's1', playerId: beto }]);

    connected.add(beto);
    connected.add(ana);
    expect(answerClaim(room, ana, 's1', true, 2, makeId)).toEqual({ allowed: player });
    expect(player.token).not.toBe(directToken);
    expect(join(room, 'Beto', directToken, makeId)).toEqual({ taken: player });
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
  it('asigna el puesto al único conectado si no hay anfitrión', () => {
    const { room, carla } = lobby();
    room.hostId = null;
    expect(transferHostIfGone(room, new Set([carla]))).toBe(true);
    expect(room.hostId).toBe(carla);
  });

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

  // Comportamiento actual: results es la pausa entre rondas de la misma partida, así que salir
  // solo desconecta (como en plena ronda). Si el anfitrión no vuelve, transferHostIfGone pasa el puesto.
  it('salir en resultados conserva el lugar y el anfitrión', () => {
    const { room, connected, ana, catchBeto } = voting();
    catchBeto();
    const ids = room.players.map((p) => p.id);
    connected.delete(ana);
    leave(room, ana, connected);

    expect(room.players.map((p) => p.id)).toEqual(ids);
    expect(room.hostId).toBe(ana);
  });

  it('al salir en la pantalla final deja el puesto y su lugar', () => {
    const { room, connected, ana, beto, catchBeto } = voting();
    catchBeto();
    endGame(room, ana);
    leave(room, ana, connected);

    expect(room.hostId).toBe(beto);
    expect(room.players.map((p) => p.id)).not.toContain(ana);
  });

  it('deja la sala sin anfitrión al salir el último jugador', () => {
    const { room, connected } = lobby();
    for (const id of connected) {
      leave(room, id, connected);
      connected.delete(id);
    }
    expect(room.players).toEqual([]);
    expect(room.hostId).toBeNull();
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

describe('Cambiar palabra', () => {
  it('quien arma la partida la cambia al ver las cartas, sin sumar ronda', () => {
    const { room, connected, ana, beto } = round();
    markReady(room, beto, connected);
    const { word, deal } = room;

    expect(changeWord(room, ana, deal)).toBeUndefined();
    expect(room).toMatchObject({ phase: 'reveal', round: 1, deal: deal + 1, wordChangedBy: ana });
    expect(room.word).not.toBe(word);
    expect(room.usedWords).toContain(word);
    expect(room.players.every((p) => !p.ready)).toBe(true);
    expect(viewFor(room, beto, connected)).toMatchObject({ deal: deal + 1, wordChangedBy: ana });
  });

  it('no la cambia dos veces con el mismo pedido repetido', () => {
    const { room, ana } = round();
    const { deal } = room;
    changeWord(room, ana, deal);
    const { word } = room;
    changeWord(room, ana, deal);
    expect(room).toMatchObject({ word, deal: deal + 1 });
  });

  it('ignora un "listo" de la carta anterior', () => {
    const { room, connected, ana } = round();
    const { deal } = room;
    changeWord(room, ana, deal);
    markReady(room, ana, connected, deal);
    expect(room.players[0].ready).toBe(false);
    markReady(room, ana, connected, room.deal);
    expect(room.players[0].ready).toBe(true);
  });

  it('ignora un voto del reparto anterior', () => {
    const { room, connected, ana, beto } = voting();
    vote(room, ana, beto, connected, room.deal - 1);
    expect(room.votes).toEqual({});
    vote(room, ana, beto, connected, room.deal);
    expect(room.votes).toEqual({ [ana]: beto });
  });

  it('en la votación solo quien arma la partida, y se borra lo votado', () => {
    const { room, catchBeto, ana, carla } = voting(2);
    catchBeto();
    expect(changeWord(room, carla, room.deal)).toHaveProperty('error');
    expect(room.phase).toBe('voting');

    expect(changeWord(room, ana, room.deal)).toBeUndefined();
    expect(room).toMatchObject({ phase: 'reveal', round: 1, ejectedIds: [], votes: {}, lastBallot: null, candidates: [] });
    expect(room.players.map((p) => p.wins)).toEqual([0, 0, 0, 0]);
  });

  it('no puede nadie más al ver las cartas', () => {
    const { room, beto } = round();
    const { word, deal } = room;
    expect(changeWord(room, beto, deal)).toHaveProperty('error');
    expect(room).toMatchObject({ word, deal, wordChangedBy: null });
  });

  it('quien esperaba la próxima ronda entra al cambiarla', () => {
    const { room, addPlayer, ana } = round();
    const eva = addPlayer('Eva');
    changeWord(room, ana, room.deal);
    expect(eva.waiting).toBe(false);
  });

  it('no hace nada en las demás fases', () => {
    const { room, catchBeto, ana } = voting();
    catchBeto();
    const { word } = room;
    changeWord(room, ana, room.deal);
    expect(room).toMatchObject({ phase: 'results', word });
  });

  it('la ronda siguiente ya no avisa del cambio', () => {
    const { room, connected, ana } = round();
    changeWord(room, ana, room.deal);
    room.phase = 'results';
    nextRound(room, ana);
    expect(room.round).toBe(2);
    expect(viewFor(room, ana, connected).wordChangedBy).toBeNull();
  });

  it('completa las salas guardadas antes de este cambio', () => {
    const { room } = round();
    const old = structuredClone(room) as Partial<typeof room>;
    delete old.deal;
    delete old.wordChangedBy;
    expect(upgradeRoom(old as typeof room)).toMatchObject({ deal: 1, wordChangedBy: null });
  });
});

describe('Rondas y permisos', () => {
  it('solo el anfitrión puede cambiar los ajustes', () => {
    const { room, beto } = lobby();
    const settings = structuredClone(room.settings);
    expect(updateSettings(room, beto, [settings.categories[0]], 2)).toHaveProperty('error');
    expect(room.settings).toEqual(settings);
  });

  it('impide cambiar los ajustes en plena ronda', () => {
    const { room, ana } = round();
    const settings = structuredClone(room.settings);
    expect(updateSettings(room, ana, [settings.categories[0]], 2)).toHaveProperty('error');
    expect(room.settings).toEqual(settings);
  });

  it('ignora las categorías desconocidas', () => {
    const { room, ana } = lobby();
    const category = room.settings.categories[0];
    updateSettings(room, ana, ['desconocida', category], 2);
    expect(room.settings).toEqual({ categories: [category], impostorCount: 2 });
  });

  it('exige al menos una categoría válida', () => {
    const { room, ana } = lobby();
    const settings = structuredClone(room.settings);
    expect(updateSettings(room, ana, ['desconocida'], 2)).toHaveProperty('error');
    expect(room.settings).toEqual(settings);
  });

  it('recuerda solo palabras del mazo y reparte una nueva', () => {
    const { room, ana } = lobby();
    const { category, words } = wordCategories[0];
    const played = words.slice(1);
    updateSettings(room, ana, [category], 1);
    start(room, ana, [...played, 'fuera del mazo']);

    expect(room.word).toBe(words[0]);
    expect(room.usedWords).toEqual([...played, room.word]);
  });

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

  it('ignora el aviso de listo de quien espera', () => {
    const { room, connected, addPlayer } = round();
    const eva = addPlayer('Eva');
    markReady(room, eva.id, connected);

    expect(eva).toMatchObject({ waiting: true, ready: false });
    expect(room.phase).toBe('reveal');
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

  it('el anfitrión no puede quitarse a sí mismo', () => {
    const { room, connected, ana } = lobby();
    removePlayer(room, ana, ana, connected);
    expect(room.players.map((p) => p.id)).toContain(ana);
    expect(room.hostId).toBe(ana);
  });

  it('al quitar a un jugador borra solo su solicitud y su bloqueo', () => {
    const { room, connected, makeId, ana, beto, carla } = lobby();
    requestClaim(room, 'Beto', 's1', connected, 0, makeId);
    requestClaim(room, 'Carla', 's2', connected, 0, makeId);
    room.claimBlockedUntil = { [beto]: 100, [carla]: 200 };

    removePlayer(room, ana, beto, connected);
    expect(room.claims).toEqual([{ id: 's2', playerId: carla }]);
    expect(room.claimBlockedUntil).toStrictEqual({ [carla]: 200 });
  });

  it('ni el anfitrión puede quitar jugadores durante una ronda', () => {
    const { room, connected, ana, beto } = round();
    expect(removePlayer(room, ana, beto, connected)).toHaveProperty('error');
    expect(room.players.map((p) => p.id)).toContain(beto);
  });
});
