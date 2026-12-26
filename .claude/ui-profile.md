# UI profile: Impostor

The design decisions for this project. Every UI change follows it, and every
design correction from the owner is added to the decision log with its
reason. It overrides the generic ui-kit rules where they differ.

## Product and audience
- What it is: a Spanish word party game (social deduction) for 3 or more players (no upper limit), played in person.
- Who uses it, where, on what device: friends at a get-together, mostly at night, passing one phone around. They just want to play for a while.
- The one primary action (every screen is judged by it): start a game in seconds. Inside the game: the one next step of the current phase.
- What it is *best at* (copy leads with this, never with counts): starts in seconds, no sign-up, works offline, one phone is enough. Online mode (one phone each) is a secondary entry from the home.
- Nobody needs to be convinced. No marketing sections, no feature lists.

## Brand
Palette A "caja de juego" (navy box, saffron, paper card). Tokens live in `src/styles/global.css`.

| Token | Dark (default) | Light | Use | Contrast |
|---|---|---|---|---|
| surface | `#131B33` | `#E9EDF7` | page background (dot texture on a separate layer) | |
| panel / panel-2 | `#1E2848` / `#26315A` | `#FFFFFF` / `#DCE2F0` | panels, pressed states | |
| line / control-line | `#34416E` / `#6B78A8` | `#C9D0E3` / `#7A8199` | decorative borders / input and secondary button borders | control-line on surface: 4.0 / 3.3 |
| ink | `#F5F0E3` | `#131B33` | text | 15.0 / 14.5 |
| muted | `#B7BDD2` | `#3F4766` | secondary text | 9.1 / 7.8 on surface |
| primary | `#F4B63E` | same | primary button, card back, logo | on-primary `#1B1F33`: 9.0 |
| primary-ink | `#F4B63E` | `#9A6D00` | saffron as large text (suspense count) | 9.4 / 3.9 |
| danger | `#FF6B57` | `#B83222` | "Ganó el impostor" | 6.1 / 5.1 |
| success | `#6ED6AE` | `#176B49` | "Ganaron los jugadores" | 9.7 / 5.5 |
| paper / paper-ink / paper-muted | `#FBF3E2` / `#1B1F33` / `#5B5873` | same | the secret-word card | 14.7 / 6.2 |
| tone-0..3 | `#F4B63E` `#FF8A70` `#7CC0FF` `#6ED6AE` | same | one per player (chips, dots), `tone(i)` in `src/lib/tones.ts` | on-tone `#1B1F33` ≥ 7 |

- Font: Bricolage Grotesque, self-hosted (400/600/700/800).
- Type scale: 8 roles + `secret` (word on the card, shrunk by JS if a long word does not fit) + `count` (suspense countdown).
- Radii: control 12px / card 20px / pill.
- Theme: dark by default (played at night); selector cycles dark, light, system; applied in `<head>` before paint.
- Motion: card flip (0.45s) and the 3-2-1 suspense. Nothing endless. Reduced motion: no flip delay, "…" instead of the count.
- Visual idea: a board game. The secret is a paper card (striped saffron back, cream face), tilted -2deg. The home on desktop shows two cards as illustration (`CardsArt.astro`).
- One primary action per screen, full width, in a bottom action bar (sticky on phones). Secondary actions are underlined links.

## Voice
- Language and variety: Spanish for Latin America, Peruvian words are fine ("celular", "pásale").
- Words people use: jugadores, palabra, impostor, ronda, pista, votar, expulsar. Avoid "dispositivo", "host".
- Short lines that say whose turn it is and what to do.
- Never: em dashes, emojis as decoration, counts in titles ("500 palabras").

## Absolute rules
- The secret word never appears on a screen meant for more than one person.
- In pass-the-phone mode the impostor screen looks like the player screen (only the text changes). Owner decision, 2026-12-03.

## Owner defaults carried from other projects
Diego's preferences unless this project decides otherwise (see ui-principles):
text at full container width; adjacent sections never share a background;
nothing monochrome, nothing loud; even two-column grids; mascots never touch
an edge; brand identity kept through seasons; no prices or counts in titles;
preview on his phone before shipping.

Project exceptions: game screens are single focused moments, so a centered
phone-width column on desktop is fine for them.

## Decision log
| Date | Decision | Why | Applied to |
|---|---|---|---|
| 2026-12-03 | Impostor and player reveal screens look identical | Nobody can spot the impostor by glancing at the colors | pass-the-phone reveal |
| 2026-12-03 | Dark theme by default with dark/light/system selector | Played at night in dim rooms | whole site |
| 2026-12-03 | Palette A (navy, saffron, paper card) over B (felt green) | Owner's choice (Claude recommended it: navy reads calmer at night) | whole site |
| 2026-12-03 | Bricolage Grotesque replaces Space Grotesk | More board-game character, outside the Google top 10 | whole site |
| 2026-12-03 | "Terminar juego" opens a final screen with winner and ranking | It used to drop players on the home with nothing; the owner expected the ranking | game final phase |
| 2026-12-03 | No player limit; impostors 1 by default, up to players - 2, chosen with a stepper on the home | Owner: let groups pick, but always at least 2 non-impostors | home, game logic |
| 2026-12-03 | Online mode screens reuse the game system: QR on a paper tile, one action per screen, guests see who they wait for instead of a disabled button | One phone per player; the host drives the round | /online, /sala |
| 2026-12-03 | Name already in the room: screen with "Soy yo" (primary) and "Cambiar nombre" (link); the host gets an inline panel with "Dejar entrar" and "No" above the current phase; the phone that loses its seat sees "Tu lugar lo tomó otro celular" with "Volver a entrar" | Owner's flow; stops anyone from seeing someone else's card by typing their name, and everyone sees a notice when a seat changes phone | /sala |
| 2026-12-03 | Screen structure: one action per screen at the bottom, card metaphor for the secret, rules in a sheet, no header/footer chrome in game | Approved structure proposal; primary action is starting fast | home and every game phase |
| 2026-12-25 | Pass-the-phone: "Soy {nombre}" before "Ver mi carta", taps ignored for 0.6 s after each step, and the card itself does nothing until that name is confirmed | Owner: the next player's word could be seen while passing the phone (same button in the same place, one extra tap opened it) | pass-the-phone reveal |
| 2026-12-25 | Online also has "Cambiar palabra" (while seeing the cards) and "Repetir con otra palabra" (voting), both only for the host; everyone sees who changed it | Owner: offline had it and online did not. Owner chose host only, so an impostor cannot redeal to get out of the role | /sala reveal and voting |
