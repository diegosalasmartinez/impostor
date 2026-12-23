<div align="center">

<img src="public/favicon.svg" width="72" alt="">

# Impostor

**¿Quién no sabe la palabra?**<br>
Un juego de palabras para jugar en persona con amigos, en español.

### [Jugar en impostor.diegosalas.dev](https://impostor.diegosalas.dev)

<sub>[English below](#english)</sub>

</div>

<table>
  <tr>
    <td align="center"><img src=".github/screenshots/inicio.png" width="200" alt="Inicio con los jugadores y la cantidad de impostores"><br><sub>Agregan jugadores</sub></td>
    <td align="center"><img src=".github/screenshots/carta.png" width="200" alt="Carta con la categoría y la palabra secreta"><br><sub>Cada uno ve su carta</sub></td>
    <td align="center"><img src=".github/screenshots/sala.png" width="200" alt="Sala online con código y QR"><br><sub>O juegan online con QR</sub></td>
    <td align="center"><img src=".github/screenshots/resultados.png" width="200" alt="Resultados con votos y puntaje"><br><sub>Votan y ven quién era</sub></td>
  </tr>
</table>

## Cómo se juega

Todos reciben la misma palabra secreta menos el impostor, que solo sabe la categoría. Por turnos, cada uno dice una pista en voz alta. Los jugadores quieren mostrar que conocen la palabra sin regalársela al impostor; el impostor escucha e intenta pasar desapercibido. Después votan a quién expulsar.

- **Ganan los jugadores** si expulsan al impostor.
- **Gana el impostor** si expulsan a un inocente.
- Cada ronda trae una palabra nueva y un impostor al azar. Al terminar, el ranking muestra quién ganó más rondas.
- Hay 26 categorías para elegir. Cada celular recuerda las palabras que ya salieron, así que las partidas siguientes no las repiten hasta agotar las categorías elegidas.

Se juega desde 3 personas, sin límite. Por defecto hay 1 impostor y pueden poner más, siempre que queden al menos 2 jugadores que sepan la palabra. Con varios impostores se sigue votando hasta atraparlos a todos; si expulsan a un inocente, ganan los impostores.

### Dos formas de jugar

**Con un solo celular.** Se pasan el celular y cada uno mira su carta a solas. No necesita cuenta, y recuerda los jugadores y las categorías de la última partida.

**Online, cada uno con su celular.** Alguien crea una sala y los demás entran con el QR o el código de 5 letras. Cada celular muestra solo su carta, la votación es secreta y se revela cuando votaron todos. Si hay empate, se vuelve a votar entre los empatados. Una sala se cierra sola si nadie juega en 15 minutos.

## Desarrollo

Necesitas Node 24 o más nuevo y pnpm.

```bash
pnpm install
pnpm dev          # solo el sitio, en http://localhost:4321
pnpm dev:online   # sitio y salas online, en http://localhost:8787
pnpm check        # revisa los tipos
pnpm test         # corre los tests de las reglas
pnpm build        # revisa los tipos y compila
```

El sitio es estático (Astro). Las salas online corren en un Worker de Cloudflare con un Durable Object por sala.

### Publicar

```bash
pnpm deploy
```

Compila y publica el Worker en `impostor.diegosalas.dev`. Hacer push a `main` no publica nada.

Para publicarlo en tu propia cuenta de Cloudflare, cambia el dominio de `routes` en `wrangler.jsonc` por uno tuyo, o borra `routes` y pon `"workers_dev": true` para usar una dirección `*.workers.dev`.

### Estructura

```
src/
├── data/words.ts        Categorías y palabras
├── lib/deck.ts          Reglas compartidas: palabra, impostores, puntaje, ranking
├── lib/gameState.ts     Partida con un solo celular (se guarda en localStorage)
├── lib/online/          Partida online: mensajes, reglas de la sala y conexión
└── pages/               Inicio, partida, /online y /sala/CODIGO
worker/
├── index.ts             Rutas: /api/rooms, WebSocket de cada sala y archivos estáticos
└── room.ts              Durable Object de cada sala
```

Hecho con [Astro](https://astro.build), [Tailwind CSS](https://tailwindcss.com) y [Cloudflare Workers](https://developers.cloudflare.com/workers/).

## Licencia

El código está bajo la [licencia MIT](LICENSE). Las palabras, los íconos y las imágenes son propios del proyecto y van con la misma licencia. La fuente [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) es de Mathieu Triay, se instala con npm y tiene su propia licencia, la SIL Open Font License 1.1.

---

## English

**Impostor** is a party word game in Spanish for 3 or more people in the same room. **[Play at impostor.diegosalas.dev](https://impostor.diegosalas.dev)**.

Everyone gets the same secret word except the impostor, who only sees the category. Taking turns, each player says one clue out loud: enough to show they know the word, not enough to give it away. Then everyone votes on who to kick out. The players win if they catch the impostor; the impostor wins if an innocent player is voted out.

You can play by passing one phone around, or online with one phone each: someone creates a room and the others join with a QR code or a 5-letter code. Words and the interface are in Spanish only.

Run it locally (Node 24 or newer, pnpm):

```bash
pnpm install
pnpm dev          # site only, http://localhost:4321
pnpm dev:online   # site and online rooms, http://localhost:8787
pnpm test         # rule tests
```

The site is static (Astro). Online rooms run on a Cloudflare Worker with one Durable Object per room. Code under the [MIT License](LICENSE).
