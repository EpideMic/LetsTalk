# lets talk 0.1.0: product and user review

**Date:** 2026-12-04
**Reviewed by:** a product manager (PM) and five user personas (simulated sessions on the production build, mobile 375×812)

| Persona           | Context                                    |
| ----------------- | ------------------------------------------ |
| Lena, 29          | Third date at a bar, English               |
| The Wagner family | Parents with kids aged 11 and 14, German   |
| Tom, 45           | Team-offsite icebreaker, 8 people, English |
| Aylin & Max       | Couple, together 6 years, German           |
| Rita, 67          | Low vision, 200 % text, not tech-savvy     |

## Verdict

0.1 meets the MVP specification and is ready to ship. Its core value is a **calm, private, zero-setup prompt that gets people off their phones and talking**. The weakness is not quality but **staying power and fit**: 150 questions with one tone per category, no notion of audience or depth, and no reason to come back.

## Strengths to protect

1. **Two taps to the first question.** No onboarding or sign-up should ever go in front of it.
2. **The question card.** Large type, thumb-reach buttons and a good dark mode.
3. **No pressure.** No timer, turns or score.
4. **Privacy by design.** No backend, no tracking, self-hosted fonts.
5. **Reliability.** Resume, category memory and the confirm dialogs worked for every persona.

## Findings

The 26 raw observations from the review are merged into 12 findings, grouped by area. Severity: **High** = blocks or misleads most users, **Med** = noticeable friction for a user group, **Low** = polish. Each finding links to the suggestions (S-numbers) that address it.

### Gameplay and UX

| #   | Finding                                                                                                                                                                                                                                                                 | Severity | Raised by                | Addressed by |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------ | ------------ |
| F1  | **Category selection misleads.** All categories are preselected but the text says "Pick one or more", so users tap the topics they want and switch them off.                                                                                                            | High     | Lena, Wagners, Tom, Rita | S2           |
| F2  | **The game hint suggests one person answers.** "Whoever wants to can answer first" reads as one answer per question. Intended: every question is answered and discussed by everyone who wants to; no turns, no competition. Testers misread this as missing turn rules. | Med      | Tom, Wagners             | S8           |
| F3  | **Skip and Next look the same.** Both just advance; the difference only shows as a number at the end.                                                                                                                                                                   | Med      | Tom, Lena                | S9           |
| F4  | **Navigation doesn't match expectations.** The back button leaves the app, _End game_ sits where users expect Back, and the previous question can't be seen again (spec FR-24).                                                                                         | Med      | PM, Rita                 | S10, S11     |

### Content

| #   | Finding                                                                                                                                                                                                             | Severity | Raised by             | Addressed by |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------------------- | ------------ |
| F5  | **Questions don't fit the audience.** Light and heavy questions are mixed within categories; some don't suit dates, kids or work, and nothing is aimed at couples or close relationships.                           | High     | All personas          | S5, S6       |
| F6  | **Too much per game, too little over time.** A game runs through the whole deck ("Question 1 of 150" feels like homework), _Play again_ reshuffles the same questions, and a weekly group runs out in 3–6 evenings. | High     | Lena, Aylin & Max, PM | S3, S4, S5   |
| F7  | **Little variety and partial checks.** _Discussion_ overuses "X or Y, and why?", few questions involve the whole group, and German isn't checked for closed yes/no questions.                                       | Low      | PM, Tom               | S5, S7       |

### Accessibility and layout

| #   | Finding                                                                                                                                                                                           | Severity | Raised by | Addressed by |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------- | ------------ |
| F8  | **Hard to read and find.** The "?" and gear icons are small and unlabelled, grey secondary text has low contrast, and there's no text-size option in the app.                                     | Med      | Rita      | S12          |
| F9  | **Content gets hidden.** Part of the category list sits behind the sticky footer, a long question can run under the buttons on 320×568 screens, and with large text the game header scrolls away. | Med      | Rita, PM  | S13          |

### Distribution and brand

| #   | Finding                                                                                                                                                               | Severity | Raised by | Addressed by |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | --------- | ------------ |
| F10 | **Deployment unverified.** The GitHub Pages site (`/LetsTalk/`), installation and offline mode haven't been checked on real devices.                                  | High     | PM        | S1           |
| F11 | **Hard to install and share.** No install hint or iOS _Add to Home Screen_ guidance, and shared links have no preview (no Open Graph tags, English-only description). | Med      | PM        | S14          |
| F12 | **The name.** "lets talk" is hard to search for, and it's spelled differently from the "Let's talk" button.                                                           | Low      | PM, users | S15          |

### Questions flagged per context (F5)

- **Date:** gtky-013, disc-020, pers-010, pers-011, pers-025, pers-028
- **Kids:** disc-014, pers-009, pers-011, disc-001, disc-027, wif-019; wif-021 is too long to read aloud
- **Work:** pers-005, pers-011, pers-013, pers-025, disc-007, disc-013, disc-020, gtky-023, hum-008
- **Couples (too shallow):** disc-005, disc-016, disc-025, disc-029, disc-030
- **Older players:** gtky-013, gtky-022, gtky-030

## Suggested changes

Effort is S, M or L; impact is Low, Med or High.

| #   | Change                                                                                                       | Solves     | Effort | Impact  | Release |
| --- | ------------------------------------------------------------------------------------------------------------ | ---------- | ------ | ------- | ------- |
| S1  | Verify the GitHub Pages deploy, installation and offline mode on real iOS and Android                        | F10        | S      | High    | 0.2     |
| S2  | Category screen: clearer copy ("All topics are on – tap to turn off") plus an _All / None_ toggle            | F1         | S      | High    | 0.2     |
| S3  | Session length choice: 15 / 30 / all                                                                         | F6         | S      | High    | 0.2     |
| S4  | "Not seen yet" priority: new games favour questions not shown recently (on the device only)                  | F6         | S      | Med     | Next    |
| S5  | Grow the catalog to about 300, with couple, group and "about each other" questions; replace the flagged ones | F5, F6, F7 | M      | High    | Next    |
| S6  | Depth levels (light / deeper) and audience tags (kids-friendly, work-safe) as filters                        | F5         | M      | High    | Next    |
| S7  | Extend content validation to German (closed-question check, length limit)                                    | F7         | S      | Low     | Next    |
| S8  | Reword the game hint and How to play: everyone who wants to answers each question (no turns, no round mode)  | F2         | S      | Med     | 0.2     |
| S9  | Make Skip meaningful: put skipped questions at the end of the deck, or explain it in How to play             | F3         | S      | Med     | Next    |
| S10 | Back button navigates inside the app; move _End game_ away from the Back position                            | F4         | S      | Med     | 0.2     |
| S11 | One step back to the previous question                                                                       | F4         | S      | Low–Med | Next    |
| S12 | Accessibility pass: labelled icons, stronger secondary-text contrast, in-app text size                       | F8         | S      | Med     | 0.2     |
| S13 | Layout pass: all categories visible, question never under the buttons, game header stays in view             | F9         | S      | Med     | 0.2     |
| S14 | Open Graph tags, share image and German description; one-time install hint with iOS steps                    | F11        | S      | Med     | 0.2     |
| S15 | Decide on one name and spelling and use it everywhere                                                        | F12        | S      | Low     | 0.2     |

**Further ideas (Later):**

- Favourites, stored on the device only and playable as their own deck.
- Sharing a question through the phone's share menu.
- Themed packs, such as travel, dinner or family.
- Optional text-to-speech.
- Custom questions stored on the device.
- Decks shared through the link itself (no server).
- A third language.

**Avoid (conflicts with the specification's non-goals):**

- Accounts or cloud sync
- Streaks, badges or "answered" statistics
- Recording answers
- AI-generated questions
- Online multiplayer
- Social-network SDKs

## Learning without tracking

1. **Repository signals.** GitHub repository traffic and release downloads.
2. **Voluntary feedback.** A "Suggest or report a question" link in Settings that opens a pre-filled GitHub issue.
3. **Real-world play tests.** Five to eight evenings with real groups, noting where the conversation stalls, which questions are skipped and how many questions a group gets through.

## Decisions (2026-12-04)

| Finding | Decision                                                                                                                                                                                                                      | Status            |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| F1      | Keep all categories preselected; add an _All / None_ toggle. No extra explanatory text.                                                                                                                                       | Implemented       |
| F2      | Not a turn problem: every question is answered and discussed by everyone who wants to. Game hint now reads "Lest sie laut vor und diskutiert sie gemeinsam." / "Read it aloud and discuss it together."; How to play matches. | Implemented       |
| F3      | Superseded in 0.3: the _Skip_ button is removed entirely. A question that doesn't fit is passed with _Next_; a new _Back_ button shows the previous question (also resolves FR-24, part of F4).                               | Implemented (0.3) |
| F6      | Game length 15 / 30 / all (default 15), unseen questions first, catalog grown to 300 questions, endless mode.                                                                                                                 | Implemented (0.3) |
| F5      | Postponed.                                                                                                                                                                                                                    | Open              |
| F8      | Visible labels under the home icons ("How to play" / "Anleitung", "Settings" / "Einstellungen"). In 0.3 also stronger grey-text contrast (≥ 7:1) and a text size setting (100 / 115 / 130 %).                                 | Implemented       |
| F12     | The name is written "Let’s Talk" everywhere (title, manifest, home heading, texts, docs). Technical identifiers (repository, package name, storage keys) stay `lets-talk`.                                                    | Implemented (0.3) |
| F9      | Stronger fade above the bottom buttons, smaller type for questions over 90 characters, shorter question card on short screens, game header and progress stay at the top.                                                      | Implemented       |
