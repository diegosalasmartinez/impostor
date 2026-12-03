# CLAUDE.md

## Project Overview

**Impostor** is a Spanish-language social deduction party game for 3 or more players (no upper limit). Players receive a secret word (category + word), except the impostor who only sees the category. Through rounds of giving word clues, the group tries to identify the impostor while the impostor tries to blend in.

## Tech Stack

- **Framework**: Astro
- **Styling**: Tailwind CSS 4 with design tokens in `src/styles/global.css` (dark + light themes)
- **Language**: TypeScript
- **Persistence**: localStorage (works offline)

## Project Structure

```
src/
├── data/words.ts        # Categories and Spanish words
├── lib/gameState.ts     # Game logic and state management
├── lib/html.ts          # escapeHtml / initial helpers
├── lib/tones.ts         # Rotating player tones (bg-tone-0..3)
├── components/          # Wordmark, ThemeToggle, CardsArt
├── layouts/Layout.astro # Main layout
├── pages/
│   ├── index.astro      # Home - add players
│   └── game.astro       # Game - all phases
└── styles/global.css    # Tailwind styles
```

## Game Phases

1. **Setup**: Add player names (3+) and pick impostors (1 by default, max players - 2)
2. **Word Phase**: Pass device, each player sees their word (impostor sees only category)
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
pnpm preview   # Preview production build
```

## Current State

- Core game mechanics implemented
- Multiple rounds with scoreboard
- Spanish word categories
- Category selection before game start (collapsible UI with select all/none)
- Last players and categories are remembered (`impostor_setup` in localStorage)
- Reveal screen looks identical for impostor and players (only text changes) so onlookers can't tell
- Random discussion starter + turn order; short suspense countdown before results
- Words don't repeat within a game (`usedWords`)
- Any user text inserted via `innerHTML` must go through `escapeHtml` (`src/lib/html.ts`)
- `pnpm images` regenerates `og-image.png` / `apple-touch-icon.png` from the SVGs in `public/`

## Available Categories

- Defined in src/data/words.ts

## UI

UI: follow `.claude/ui-profile.md` and the ui-kit skills; record design decisions in its log.
