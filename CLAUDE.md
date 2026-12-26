# CLAUDE.md

## Project Overview

**Impostor** is a Spanish-language social deduction party game for 3 or more players (no upper limit). Players receive a secret word (category + word), except the impostor who only sees the category. Through rounds of giving word clues, the group tries to identify the impostor while the impostor tries to blend in.

## Tech Stack

- **Hosting**: one Cloudflare Worker (`worker/`) serves the static build (`dist/`) and the online rooms (Durable Objects, `wrangler.jsonc`) at https://impostor.diegosalas.dev. Production changes go live with `pnpm deploy`, not with a push. The old Pages project (impostor-6n5.pages.dev) still builds `main`, and that build only redirects everything to the new domain (`scripts/pages-redirect.mjs`).
- **Framework**: Astro
- **Styling**: Tailwind CSS 4 with design tokens in `src/styles/global.css` (dark + light themes)
- **Language**: TypeScript
- **Persistence**: localStorage (works offline)

## Project Structure

```
src/
├── data/words.ts        # Categories and Spanish words
├── lib/deck.ts          # Shared rules (word/impostor picks, scoring, ranking) for both modes
├── lib/gameState.ts     # Pass-the-phone game logic and localStorage state
├── lib/online/          # Online mode: protocol.ts (messages), logic.ts (pure room rules), client.ts (browser WebSocket)
├── lib/html.ts          # escapeHtml / initial helpers
├── lib/tones.ts         # Rotating player tones (bg-tone-0..3)
├── components/          # Wordmark, ThemeToggle, CardsArt
├── layouts/Layout.astro # Main layout
├── pages/
│   ├── index.astro      # Home - add players (pass-the-phone)
│   ├── game.astro       # Pass-the-phone game - all phases
│   ├── online.astro     # Online: create a room or join with a code
│   └── sala.astro       # Online room (/sala/CODE): lobby with QR, private card, secret voting
└── styles/global.css    # Tailwind styles
worker/
├── index.ts             # Routes: /api/rooms, /api/rooms/:code/ws, /sala/:code, static assets
└── room.ts              # Durable Object per room (hibernating WebSockets, host transfer, idle expiry)
```

## Game Phases

1. **Setup**: Add player names (3+) and pick impostors (1 by default, max players - 2)
2. **Word Phase**: Pass device; the next player taps "Soy {nombre}" and then "Ver mi carta" (taps right after covering a card are ignored, so nobody opens the next card by accident). Each player sees their word (impostor sees only category)
3. **Discussion Phase**: Players give one-word clues related to the secret word
4. **Voting Phase**: Group discusses and votes who to expel. With several impostors they keep expelling one at a time until all impostors are out (players win) or an innocent is expelled (impostors win)
5. **Result**: Reveal if expelled player was the impostor
6. **Final** ("Terminar juego"): winner or tie plus final ranking; "Jugar otra vez" restarts with the same players at zero

## Development Commands

```bash
pnpm install   # Install dependencies
pnpm dev       # Dev server
pnpm check     # Type check (astro check)
pnpm build     # Type check + production build
pnpm preview   # Preview production build (static only, no online rooms)
pnpm dev:online  # Build + wrangler dev: full site with online rooms on http://localhost:8787
pnpm deploy    # Build + wrangler deploy (needs the owner's OK)
```

## Online mode

- One phone per player. Host creates a room (5-letter code + QR to `/sala/CODE`); the first player in is the host ("Arma la partida").
- The Durable Object sends each phone its own view (`viewFor`); the secret word only goes to non-impostors in the round.
- Clues are said out loud; the app shows turn order. Voting is secret and simultaneous, revealed when all connected voters voted. A tie re-votes among the tied; a second tie is decided by luck.
- "Cambiar palabra" redeals without adding a round: only the host, while cards are being seen or during voting ("Repetir con otra palabra"). `deal` in the view identifies each deal, so phones cover the old card and late messages about it are ignored.
- Same multi-impostor rule as offline. A phone that loses connection comes back on its own with the token in localStorage. Typing a name already in the room shows "Soy yo" or "Cambiar nombre": "Soy yo" asks the host, who lets them in or not (the phone that had that seat is closed and everyone sees a notice); after a "no" that seat cannot be asked for again for 30 s; one request per seat at a time; if nobody connected can decide, they get in directly. Late joiners play from the next round.
- Rate limits per IP (Workers Rate Limiting, `ratelimits` in `wrangler.jsonc`): 10 rooms created and 300 lookups or connections per minute; above that the API answers 429 "Muchos intentos seguidos"
- Host disconnected for 20 s hands over to the first connected player. A room closes and is deleted after 15 min without a play (joining, reconnecting or disconnecting does not count); phones see "La sala se cerró…".

## Current State

- Core game mechanics implemented
- Multiple rounds with scoreboard
- Spanish word categories
- Category selection before game start (collapsible UI with select all/none)
- Last players and categories are remembered (`impostor_setup` in localStorage)
- Reveal screen looks identical for impostor and players (only text changes) so onlookers can't tell
- Random discussion starter + turn order; short suspense countdown before results
- Words don't repeat within a game (`usedWords`) nor across games on the same phone: `src/lib/played.ts` keeps the last 60% of the deck in localStorage (`impostor_played_words`); online, the host's phone sends its history on start and every phone remembers the word at results. When every word in the chosen categories was played, the oldest comes back
- Saved setup stores the categories that existed (`known`), so categories added later start checked
- Any user text inserted via `innerHTML` must go through `escapeHtml` (`src/lib/html.ts`)
- `pnpm images` regenerates `og-image.png` / `apple-touch-icon.png` from the SVGs in `public/`

## Available Categories

- Defined in src/data/words.ts

## UI

UI: follow `.claude/ui-profile.md` and the ui-kit skills; record design decisions in its log.
