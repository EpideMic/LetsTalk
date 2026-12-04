# Let’s Talk — Product and Technical Specification

Version 1.0 | Mobile-first PWA | MVP

## Product vision
A digital conversation card game for two or more people physically together, sharing one device. Encourage meaningful, entertaining and unexpected conversations. Answers are spoken, never collected. Tagline: Good conversations start with a question. No accounts, scores, winners, timers or mandatory turns. Prioritize conversation over screen time. Suitable for friends, couples, families, acquaintances, groups and travelers.

## Content
150 original enabled questions, at least 30 per category, each with English and German translations and a stable language-independent ID. Avoid commercial game copying, semantic duplicates, offensive assumptions and closed yes/no questions. Personal questions may be deep but always skippable.

| Category | Purpose | Example | Accent |
|---|---|---|---|
| Getting to Know You | Preferences and experiences | What small thing instantly improves your mood? | Sage green |
| Personal | Values, memories and emotions | What would you tell your younger self? | Muted rose |
| What If | Hypothetical and creative thinking | If you could master any skill overnight, what would it be? | Lavender |
| Discussion | Different perspectives | Is honesty always more important than consideration? | Muted blue |
| Humor | Funny stories | What useless competition would you probably win? | Warm amber |

## Functional requirements
All are MVP requirements unless marked optional.
- FR-01 Start without registration.
- FR-02 Select one or multiple categories; FR-03 all selected by default; FR-04 show available question count.
- FR-05 Randomize order; FR-06 no repeated questions in a session; FR-07 display one question at a time.
- FR-08 Next; FR-09 Skip; FR-10 category label; FR-11 progress indicator.
- FR-12 Manual termination; FR-13 confirmation; FR-14 pool exhaustion screen; FR-15 explicit restart with reshuffle.
- FR-16 Persist session locally; FR-17 resume interrupted session.
- FR-18 English/German; FR-19 light/dark/system theme; FR-20 offline after initial caching; FR-21 PWA installation; FR-22 persist preferences.
- FR-23 Game instructions (should); FR-24 revisit previous questions (could; excluded from core no-repeat flow).

## User journey and screens
1. Home: brand, tagline, Start game, Resume if active, settings, optional instructions. First question reachable within three primary interactions. No mandatory tutorial.
2. Category selection: five selectable cards with icon, label and selection indicator. Initially all selected, subsequently restore preferences. Live eligible question count. Disable start if zero questions. Back action. Start button: Let's talk.
3. Gameplay: header, End game, progress, category label, large central question card, Next question and Skip. Read aloud and discuss freely. No time limit. Players decide who answers. Both actions consume the question; Skip additionally records it. Categories locked during a session. Language/theme changes preserve progress.
4. End confirmation: Continue playing or End game. Cancel preserves state; confirm returns home and prevents resumption.
5. Completion: show answered/advanced and skipped counts (not a score); Play again, Change categories, Home. Never automatically repeat questions. Restart creates a new shuffled session; questions may recur across sessions.
6. Settings: English/German, System/Light/Dark, instructions, version. No session reset.
7. Returning user: restore exact order and current position after refresh/closure; offer Resume. Confirm before replacing an active session with a new one.

## UI and visual design
Premium conversation-card aesthetic, warm, minimal, generous whitespace, large typography, rounded cards, muted colors, subtle transitions. Question dominates the screen. Thumb-reachable controls. Avoid dashboards, competitive aesthetics and excessive animation.

Light theme tokens: background #F7F5F0; surface #FFFFFF; primary #345C50; text #202A26; secondary #68736D; border #E2E5DF; card radius 24px; button radius 16px; spacing base 8px; touch targets at least 44x44px. Inter or system sans-serif. Accessible dark equivalents. Category accents supplemented by text labels. Mobile portrait first; support landscape, tablets and desktop; centered max width approximately 640px; safe areas, dynamic viewport heights, vertical scrolling for long content, no horizontal overflow.

## Architecture and technology
Client-only React + TypeScript + Vite PWA. Plain CSS or CSS Modules. React Context/useReducer. Static versioned JSON content. Local Storage adapter. Service worker via vite-plugin-pwa. Vitest, React Testing Library, Playwright, ESLint, Prettier. GitHub Actions and GitHub Pages. Use compatible stable dependencies and commit lockfile. No backend, API, authentication or server database. Keep game engine independent of React/browser APIs; centralize state transitions, separate content and presentation, use typed interfaces and testable functions. Avoid unnecessary dependencies.

Suggested structure:
```
lets-talk/
  .github/workflows/{ci,deploy}.yml
  public/icons/
  src/app/
  src/components/
  src/screens/
  src/domain/{gameEngine,models}.ts
  src/state/
  src/data/{questions,categories}.json
  src/infrastructure/storage.ts
  src/i18n/{de,en}.json
  src/styles/
  src/main.tsx
  tests/{unit,e2e}/
  index.html
  package.json
  package-lock.json
  vite.config.ts
  tsconfig.json
  README.md
  LICENSE
```

## Data models
```ts
interface Question {
  id: string; categoryId: string;
  text: { en: string; de: string }; enabled: boolean;
}
interface Category {
  id: string; name: { en: string; de: string };
  icon: string; color: string;
}
interface GameSession {
  id: string; schemaVersion: number; catalogVersion: string;
  selectedCategoryIds: string[]; questionOrder: string[];
  currentIndex: number; skippedQuestionIds: string[];
  status: 'active' | 'completed' | 'ended';
  createdAt: string; updatedAt: string;
}
interface UserPreferences {
  schemaVersion: number; language: 'en' | 'de';
  theme: 'system' | 'light' | 'dark'; selectedCategoryIds: string[];
}
```
Unique stable IDs, valid category references, complete translations, disabled questions excluded from new sessions, no reused IDs for unrelated content. Validate catalog in CI. Session order contains no duplicates and index stays within bounds.

## Game engine
Expose createSession(config,catalog,random), getCurrentQuestion(session,catalog), nextQuestion(session), skipQuestion(session), endSession(session), getProgress(session), isSessionComplete(session). Filter enabled questions by selected categories, deduplicate IDs, Fisher–Yates shuffle once, persist full order and set index to zero. Inject RNG for deterministic tests. Do not select randomly on each click.

State machine: no session -> active -> completed (last consumed) or ended (confirmed termination). Next/Skip advance active sessions only. Restart creates a new ID and shuffle. Current question number = index+1 while active; total = order length; consumed = index; skipped = skipped IDs length; advanced = consumed minus skipped. On completion index equals order length. Guard rapid repeated actions.

## Persistence and localization
Versioned keys `lets-talk:session` and `lets-talk:preferences`. Save after each transition or preference change. Validate on startup. Restore exact order and current question. Handle invalid or incompatible data with user notice, never silently restart. Storage unavailable: continue in memory and warn. No answer storage or device sync. On catalog updates preserve valid session order; gracefully bypass missing IDs and reconcile progress, or discard with notice if unsafe. Browser language on first launch, fallback English; persist manual choice. Translate all UI and questions, set document lang, no hardcoded user-facing strings. Language changes retain current ID and progress.

## PWA
Manifest name/short name Let’s Talk, standalone display, theme/background colors, required icons including maskable. Cache app shell, question catalog and translations. Play offline after successful initial cache. Version caches; avoid interrupting active conversations with updates; activate on explicit acceptance or reopening. Installation depends on platform/browser support.

## Non-functional requirements
Fast mobile loading, instant local question transitions, optimized assets, no unnecessary background processing. WCAG 2.2 AA target: semantic HTML, keyboard support, visible focus, screen reader announcements, contrast, accessible dialogs, text scaling, reduced motion. Privacy: no accounts, analytics, tracking, answer recording or unnecessary permissions. HTTPS, no frontend secrets, render content as plain text, dependency vulnerability checks. Support current Chrome, Firefox, Safari, Edge, Android Chrome and iOS Safari. Handle missing content and prevent accidental double advancement.

## Edge cases
Zero categories or eligible questions: disable start and explain. One question: complete on consumption. Last question skipped: complete. Refresh/closure: restore. Invalid storage: recover with notice. Storage unavailable: in-memory fallback. Theme/language changes: preserve session. Catalog update: reconcile missing IDs. Offline: continue. Rapid taps: guard. Cancel termination: unchanged. New game while active: confirm replacement.

## Testing
Unit: filtering, disabled exclusion, shuffle integrity, no duplicates, transitions, skip, progress, completion, termination, invalid transitions, empty/single pools, storage and catalog validation.
Component: category selection/count, disabled start, rendering, progress, dialogs, language/theme, resume.
E2E: full session, single/multiple categories, skip without repeats, refresh/resume, end/restart, language during play, offline after caching, invalid storage, keyboard navigation; mobile and desktop viewports.
Content CI: >=150 enabled questions, >=30 per category, unique IDs, valid references, nonempty translations, no exact duplicates in either language. Manual semantic review.

## Acceptance criteria
- AC1 Given eligible categories, when starting, then create session and show first shuffled question.
- AC2 Given active session, when traversing the deck, then every question appears at most once in forward gameplay.
- AC3 Given selected categories, when creating session, then include only enabled questions in those categories.
- AC4 Given active question, when skipping, then consume it, increment skipped count and advance or complete.
- AC5 Given interrupted active session, when reopening and resuming, then restore order and position.
- AC6 Given final question, when next or skip, then mark completed and show completion screen.
- AC7 Given completed session, when Play again, then create a new shuffled session.
- AC8 Given successful initial caching, when offline, then start or continue a game.
- AC9 Given active session, when changing language, then translate current question without changing progress.
- AC10 Given active session, when confirming end, then mark ended, return home and prevent resumption.

## Build and deployment
Provide npm ci, npm run dev, lint, typecheck, test, test:e2e, build, preview. Build output dist. CI on PRs and main pushes: install, lint, typecheck, unit/component tests, catalog validation, build, E2E. Deploy successful main builds with official GitHub Pages actions. Configurable repository base path and correct PWA scope/assets; no server routing. Proposed repository lets-talk, proposed URL https://epidemic.github.io/lets-talk/ (not verified). README: product, UI overview, setup, tests, build, deployment, content editing, localization, architecture, limitations.

## Future extensions / out of scope
Future: custom questions/decks, intensity levels, audience modes, favorites/history, languages, themed decks, multi-device synchronization, text-to-speech, shareable decks, native packaging. MVP excludes accounts, backend, databases, online multiplayer, messaging, live AI generation, answer recording/analysis, scoring, leaderboards, payments, ads, social integration and admin interfaces.

## Architecture decisions
PWA for one codebase; client-only for simplicity; JSON for versioned content; independent engine for testing; Fisher–Yates for no-repeat randomization; Local Storage for small state; no authentication for accessibility; GitHub Pages for static hosting; stable IDs for localization/persistence; no answer collection for privacy.

## Implementation plan
1. Foundation: project, tooling, models, design tokens.
2. Content/engine: five categories, 150 bilingual original questions, validation, engine and unit tests.
3. UI: all screens, responsive layout and themes.
4. Persistence/PWA: restore, localization, manifest, icons, offline and updates.
5. Quality/deployment: E2E, accessibility, mobile checks, content review, workflows and README.

## Definition of done and implementing AI instructions
Deliver a complete working MVP, not mockups. All Must requirements and acceptance criteria pass; 150 original bilingual questions, five categories, no repeats, restoration, both languages/themes, responsive UI, offline and supported PWA installation. Include source files, icons, tests, workflows, documentation and lockfile. No placeholder content or nonfunctional controls. Run lint, typecheck, tests and build; fix failures and report unexecuted checks. Configure and verify deployment where access permits; never claim unverified deployment. No known critical defects. Document material deviations. Choose the simplest maintainable solution for unspecified details. Design tokens and repository name are proposed defaults. The question catalog itself must be authored during implementation. The application should facilitate conversations, not become the center of them.
