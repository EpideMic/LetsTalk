# Let’s Talk

> Good conversations start with a question.

**Let’s Talk** is a digital conversation card game for two or more people who are physically together and share one device. It shows one question at a time from five categories. Players answer out loud, and answers are never collected. There are no accounts, scores, winners, timers or mandatory turns.

It is a client-only, installable, offline-capable Progressive Web App (React + TypeScript + Vite).

---

## Product overview

| Screen                 | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Home**               | Brand, tagline, _Start game_. If a game was interrupted, it shows _Resume game_ (with its position) and _New game_. Labelled icon buttons open _How to play_ and _Settings_.                                                                                                                                                                                                                                                                                                                               |
| **Category selection** | Five toggle cards (icon, name, question count, selection indicator). All are selected on first use, and later the last selection is restored. An _All / None_ button selects or clears every category. Players choose the game length (15 / 30 / all / endless, default 15); the choice is remembered. An endless game shows no total and starts a fresh deck (unseen questions first) when one runs out. Shows a live count of available questions, and _Let’s talk_ is disabled when none are available. |
| **Gameplay**           | Progress (“Question 3 of 15” + bar; in an endless game only “Question 3”), category label, a large question card (smaller type for long questions), _Back_ to the previous question and the main _Next question_. The header and progress stay in view. _End game_ asks for confirmation. Settings are reachable during play without losing progress.                                                                                                                                                      |
| **Completion**         | Shows how many questions were talked about (not a score). Offers _Play again_ (new shuffle), _Change categories_ and _Home_.                                                                                                                                                                                                                                                                                                                                                                               |
| **Settings**           | Language (English/Deutsch), appearance (System/Light/Dark), text size (Normal/Large/Extra large), privacy note, version.                                                                                                                                                                                                                                                                                                                                                                                   |
| **How to play**        | Six short instructions. Optional, never forced.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

The first question is two taps away: _Start game_, then _Let’s talk_.

### Categories

| ID                    | English             | Deutsch       | Accent     |
| --------------------- | ------------------- | ------------- | ---------- |
| `getting-to-know-you` | Getting to Know You | Kennenlernen  | Sage green |
| `personal`            | Personal            | Persönliches  | Muted rose |
| `what-if`             | What If             | Was wäre wenn | Lavender   |
| `discussion`          | Discussion          | Diskussion    | Muted blue |
| `humor`               | Humor               | Humor         | Warm amber |

There are 300 original questions, 60 per category, each in English and German.

---

## Getting started

Requirements: Node.js ≥ 20.19 (CI uses Node 22) and npm ≥ 10.

```sh
npm ci            # install exact locked dependencies
npm run dev       # start the dev server at http://localhost:5173
```

| Script                     | Purpose                                                              |
| -------------------------- | -------------------------------------------------------------------- |
| `npm run dev`              | Vite dev server (service worker disabled in dev)                     |
| `npm run lint`             | ESLint + Prettier check                                              |
| `npm run format`           | Apply Prettier formatting                                            |
| `npm run typecheck`        | TypeScript project check (`tsc -b --noEmit`)                         |
| `npm test`                 | Unit and component tests (Vitest + React Testing Library, jsdom)     |
| `npm run validate:catalog` | Content validation of the question catalog only                      |
| `npm run test:e2e`         | Playwright end-to-end tests (builds and serves the production build) |
| `npm run build`            | Type-check and build to `dist/`                                      |
| `npm run preview`          | Serve the production build locally                                   |
| `npm run icons`            | Regenerate the PWA icons in `public/icons/` (dependency-free script) |

Before the first E2E run, install the browser once with `npx playwright install chromium`. E2E tests serve the build on port 4317 (set `E2E_PORT` if it is taken). Locally an already running server on that port is reused.

## Testing

- **Unit** (`tests/unit`): game engine (filtering, disabled exclusion, Fisher–Yates integrity and distribution, no duplicates, transitions, back, progress, completion, termination, invalid transitions, empty/single pools, double-tap guard, catalog reconciliation), storage adapter and validation, app reducer and startup restoration, i18n, and **content validation** of the bundled catalog.
- **Component** (`tests/component`): category selection and count, disabled start, game rendering, progress, end/replace dialogs, language/theme switching, resume, notices for invalid or unavailable storage.
- **E2E** (`tests/e2e`, desktop Chrome and Pixel 7 viewports): full session, single and multiple categories, next without repeats, back to the previous question, refresh and resume, end and restart with a new shuffle, language change during play, theme persistence, invalid storage, double taps (also across screen changes), keyboard-only navigation, no horizontal overflow (including 320 px at 200 % text), and **offline play after the initial cache** (uses the real service worker).

Content CI checks for at least 150 enabled questions, at least 30 per category, unique and well-formed IDs, valid category references, non-empty translations, no exact duplicates in either language, question punctuation, no markup, and no closed yes/no openers in English. Semantic review (duplicates in meaning, tone) remains a manual task.

## Build and deployment

`npm run build` writes a static site to `dist/`. There is no server routing: the app is a single page with in-app navigation.

**GitHub Actions**

- `.github/workflows/ci.yml` runs on pull requests and pushes to `main`: install, lint, typecheck, catalog validation, unit/component tests, production dependency audit, build and E2E.
- `.github/workflows/deploy.yml` runs after a **successful CI run for a push to `main` of this repository** (or manually; pull requests, including ones from forks, never deploy) and deploys `dist/` with the official `actions/configure-pages`, `upload-pages-artifact` and `deploy-pages` actions.

**One-time setup:** in the repository settings, go to _Pages_, then _Build and deployment_, and set _Source_ to **GitHub Actions**.

**Base path:** GitHub Pages serves project sites from `/<repository>/`. The deploy workflow sets `BASE_PATH=/<repository name>/` automatically. For this repository (`EpideMic/LetsTalk`) the expected URL is `https://epidemic.github.io/LetsTalk/` (not verified). To serve from a custom domain or another path, set the repository variable `PAGES_BASE_PATH` (for example `/`). The manifest `scope`/`start_url`, asset URLs and the service worker all follow the base path. Locally you can try it with:

```sh
BASE_PATH=/LetsTalk/ npm run build && npm run preview
```

## Editing content

Questions live in [`src/data/questions.json`](src/data/questions.json) and categories in [`src/data/categories.json`](src/data/categories.json).

```json
{
  "id": "hum-031",
  "categoryId": "humor",
  "text": { "en": "…?", "de": "…?" },
  "enabled": true
}
```

Rules:

- **IDs are permanent.** Never change or reuse an ID for different content, because saved games reference questions by ID. New IDs continue the category prefix (`gtky`, `pers`, `wif`, `disc`, `hum`) and numbering.
- To retire a question, set `"enabled": false` instead of deleting it. Disabled questions are excluded from new games, and running games keep working.
- If a question must be deleted, running games skip the missing ID and progress is recalculated. If nothing playable is left, the saved game is discarded with a notice.
- Bump `catalogVersion` in `questions.json` whenever the content changes.
- Run `npm run validate:catalog` before committing.
- Write open questions (no yes/no), keep them original and inclusive, and make sure every question works in both languages. German uses the informal _du_.

## Localization

- UI strings are in [`src/i18n/en.json`](src/i18n/en.json) and [`src/i18n/de.json`](src/i18n/de.json) as flat keys. TypeScript enforces that German provides every English key, and a unit test checks that both files have the same keys and no empty values.
- Plurals use `.one` / `.other` key suffixes, selected with `Intl.PluralRules`.
- The first launch uses the browser language (German for `de-*`, otherwise English). A manual choice is persisted. `<html lang>` follows the active language.
- To add a language, add it to `LANGUAGES` in `src/domain/models.ts`, add a dictionary in `src/i18n/`, add a translation to every question and category, and extend `detectLanguage`.

## Architecture

```
src/
  domain/        Pure TypeScript, no React or browser APIs
    models.ts      Types: Question, Category, Catalog, GameSession, UserPreferences, Progress
    gameEngine.ts  createSession, getCurrentQuestion, nextQuestion, previousQuestion, endSession,
                   getProgress, isSessionComplete, shuffle (Fisher–Yates), reconcileSession
    validation.ts  Catalog validation, stored session/preferences parsing
  data/          Versioned static content (JSON) + catalog loader
  infrastructure/storage.ts   Local Storage adapter with in-memory fallback
  state/         appState.ts (pure reducer + startup restoration), AppContext.tsx (React provider,
                 persistence side effects)
  i18n/          Dictionaries and translate/plural/detect helpers
  screens/       Home, Category, Game, Completion, Settings, Instructions
  components/    Dialog, Notices, ScreenHeader, Icon, Logo, UpdatePrompt
  app/           App shell, document lang/theme handling
  styles/        Design tokens and global CSS (plain CSS, light + dark)
tests/{unit,component,e2e}
```

Key decisions:

- **One shuffle per game.** `createSession` filters enabled questions in the selected categories, de-duplicates, shuffles once with an injected RNG, and stores the full order. _Next_ moves forward and _Back_ returns to the previous question, so a question never repeats within a game except when you go back to it, and the stored order makes the game easy to restore exactly. There is no _Skip_: a question that doesn't fit is simply passed with _Next_.
- **State machine.** No session, then `active`, then `completed` (last question consumed) or `ended` (confirmed termination). Only active sessions advance. Engine functions are pure and return the same object for invalid transitions.
- **Unseen questions first.** Every question talked about with _Next_ is recorded in a device-only history (most recent last). A new game takes unseen questions first and fills up with the least recently seen ones, so _Play again_ doesn't repeat the last game. An unreadable history is simply started again.
- **Double-tap guard.** Every _Next_ or _Back_ carries the index and question ID it was meant for, and stale actions are ignored. The second click of a double click is ignored too, so a double tap on _Let’s talk_ or _Resume_ cannot also press _Next question_, which appears in the same place.
- **Persistence.** Versioned keys `lets-talk:session`, `lets-talk:preferences` and `lets-talk:history` are saved after every transition and preference change. On startup the data is validated (schema, bounds, duplicates) and reconciled with the catalog. Invalid data produces a visible notice and never a silent restart. If storage is unavailable or fails, the app continues in memory and shows a warning. When writes start failing, the last persisted session is removed so an outdated game cannot be resumed later.
- **PWA.** `vite-plugin-pwa` (Workbox `generateSW`) precaches the app shell, JS (including the question catalog and translations), CSS, icons and the Latin subsets of the self-hosted Inter font. Updates use **prompt mode**: a new version waits and is offered with _Update now_ / _Later_, but never while a game is active (also not on Settings opened mid-game). Otherwise it activates the next time the app is opened.
- **Privacy.** No backend, accounts, analytics, tracking, cookies or third-party requests (fonts are self-hosted). Only the game state and preferences are stored, locally. Question text is rendered as plain text.

### Accessibility

The app uses semantic landmarks and headings, and moves focus to the screen heading after navigation. Category toggles are `aria-pressed` buttons. The progress bar has accessible values, and new questions are announced through a polite live region. Progress (“Question 3 of 150”) is announced together with each new question. Dialogs are labelled, trap focus, start on the safe action, close with Escape and restore focus; Settings and How to play also close with Escape. Focus rings are visible, touch targets are at least 44 px, sizes are relative so text scales, layouts reflow down to 320 px at 200 % text without horizontal scrolling, question text is never auto-hyphenated (it is read aloud), motion is reduced when the user prefers it, and category colours are always paired with text labels.

## Known limitations

- **Browser back button:** navigation is in-app state, so the hardware or browser back button leaves the app instead of going to the previous screen. Game progress is still saved.
- **Installation** depends on the platform. On iOS, use Safari, then _Share_, then _Add to Home Screen_; there is no install prompt.
- **Offline:** the app works offline only after it has been loaded online once and the service worker has finished caching.
- **Storage:** clearing site data, or private browsing on some browsers, removes saved progress.
- **E2E coverage** runs on Chromium (desktop and mobile emulation). Firefox, Safari/WebKit and real devices have not been tested automatically.
- **Dev-only advisories:** `npm audit` reports moderate advisories in `workbox-build` → `minimatch`, a build-time dependency of `vite-plugin-pwa`. They do not affect the shipped app, and the production dependency audit is clean.
- **Several tabs or windows:** the app does not sync between tabs. If the same game is open twice (for example in the browser and as the installed app), the last one to act overwrites the saved game.
- **Preferences validation is all-or-nothing:** if one stored preference field is invalid, all preferences are reset to defaults (with a notice).
- **Deployed build:** E2E tests run against a build served from `/`; the GitHub Pages build under `/<repository>/` is only checked manually (see _Base path_).

## License

Let’s Talk is free for personal and other non-commercial use. It may not be used in commercial products.

- **Source code:** [PolyForm Noncommercial License 1.0.0](LICENSE)
- **Question catalog** (`src/data/questions.json`): [Creative Commons Attribution-NonCommercial-ShareAlike 4.0](LICENSE-CONTENT). You may share and adapt the questions for non-commercial purposes if you give credit and share your changes under the same license.

Versions up to and including 0.3.0 were released under the MIT License.
