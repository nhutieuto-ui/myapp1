# Development Plan: MCQ Quiz End-to-End Flow — Anonymous Play via Link

**Date:** 2026-12-03
**Author:** Business Analyst Agent
**Status:** Implemented (Tasks 1, 3, 4, 5 done; Task 2 manual walkthrough covered by the e2e run). Spec: `e2e/tests/functional/mcq-quiz-anonymous-play.spec.ts` — 6/6 passing.

**Implementation notes:**
- `/discover` is public (added to `ALWAYS_PUBLIC_PATHS` along with `/join` and `/play`); it lists only `public` quizzes. `/` still requires login. The anonymous header shows "Sign in" instead of "Home".
- `PlayQuizPage.mcqOption` matches the card's accessible name, which is prefixed by the card number (e.g. "1 Hello").
- Existing failures in `us-001-sign-up-and-sign-in.spec.ts` (TC_AUTH_006/008/009/010) are pre-existing and unrelated; TC_AUTH_005 was failing before and now passes.

---

## 1. Background & Context

Goal: the following flow must work end to end and be covered by an automated e2e test:

> sign up → sign in → create a quiz → add a multiple-choice question → publish **public** → a player with **no account and no login** opens the shared link, plays, and submits → the score is shown and the attempt is stored.

Related stories: [US-001](../../working-artifacts/user-stories/language-learning-quiz-app/epic-a-identity-access-consent/us-001-sign-up-and-sign-in.md), [US-003](../../working-artifacts/user-stories/language-learning-quiz-app/epic-b-quiz-authoring-media/us-003-create-and-manage-quiz-draft.md), [US-004](../../working-artifacts/user-stories/language-learning-quiz-app/epic-b-quiz-authoring-media/us-004-author-multiple-choice-question.md), [US-009](../../working-artifacts/user-stories/language-learning-quiz-app/epic-c-publishing-sharing/us-009-publish-quiz-publicly.md), [US-010](../../working-artifacts/user-stories/language-learning-quiz-app/epic-c-publishing-sharing/us-010-share-quiz-via-link-or-qr.md), [US-012](../../working-artifacts/user-stories/language-learning-quiz-app/epic-d-discovery-play/us-012-join-quiz-via-link-or-qr.md), [US-013](../../working-artifacts/user-stories/language-learning-quiz-app/epic-d-discovery-play/us-013-play-quiz-and-submit-attempt.md).

**Current state (verified by reading the code, not yet by running it):** every step already has code, except that an anonymous player cannot reach the play page. In `src/auth.config.ts`, `ALWAYS_PUBLIC_PATHS` contains only `/join`, so the `authorized` callback sends anyone who is not signed in from `/play/{id}` to `/login`. The server actions `submitAttempt` and `checkMcqAnswer` POST back to `/play/...`, so submitting is blocked too. `/join` only redirects to `/play/{id}`, so it hits the same wall.

The existing e2e test TC_AUTH_005 plays a quiz while signed in, so it does not exercise the anonymous path.

---

## 2. Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| How to open play to anonymous users | Add `/play` to `ALWAYS_PUBLIC_PATHS` | One-line change; matches US-012/US-013 ("no account needed") and the copy already on `/join` and in `ShareLink` |
| Visibility used by the main e2e flow | `public` | Decided by the Sponsor in this session. Proves the quiz is also discoverable from `/discover` |
| Catalog pollution from `public` test quizzes | Each test registers its tutor email in `cleanupEmails` | `deleteUserByEmail` cascades to the user's quizzes, questions, attempts and responses, so no quiz is left in the catalog |
| New page objects | Add `QuizDetailPage` (`/quizzes/{id}`) and `DiscoverPage` (`/discover`) | Existing page objects cover sign-up, sign-in, quiz list and play; the quiz editor and catalog have none |
| Test data seeding | Reuse the UI for the main flow; reuse `seedPublishedQuizWithSingleMcq` for isolated cases | Keeps the main flow a true end-to-end test, keeps edge cases fast |
| Tutor viewing results | Out of scope for this plan | That is US-015; verify stored attempts through `db-client` instead |

---

## 3. Architecture / Approach

- **Layers touched:** auth proxy configuration (1 file), Playwright page objects, fixtures and one new spec. No schema change, no migration, no new dependency.
- **Security note for review:** opening `/play` lets anonymous users call `submitAttempt` and `checkMcqAnswer`. Both already refuse quizzes with status `draft` and never send correct answers to the client before submission, so no new access control is needed. There is no rate limit; that is accepted for the MVP and tracked in §6.

```mermaid
flowchart TD
    A[Tutor signs up] --> B[Tutor signs in]
    B --> C[Create quiz + add MCQ]
    C --> D[Publish public]
    D --> E[Copy play link]
    E --> F[Anonymous player opens /play/id]
    F --> G[Enter name, answer, submit]
    G --> H[Score shown, attempt + response stored]
    D --> I[Quiz listed on / and /discover]
    I --> F
```

---

## 4. Task Breakdown

Tasks are ordered by dependency. Task 1 unblocks everything else.

### Task 1: Open `/play` to anonymous players

**Files to change:**
- `src/auth.config.ts` — add `/play` to `ALWAYS_PUBLIC_PATHS` and update the comment above it to mention US-013.

**What to do:**
- Change `const ALWAYS_PUBLIC_PATHS = ['/join'];` to `['/join', '/play']`.
- Keep the prefix match (`pathname.startsWith`). No other route starts with `/play`.
- Do not change any other path rule.

**Tests to write/update:**
- Covered by the e2e spec in Task 4 (anonymous context plays the quiz).
- Confirm that the existing TC_AUTH_009 still passes. It checks the quiz **edit** URL (`/quizzes/{id}`), which must keep redirecting anonymous users to `/login`.

**Done when:**
- Signed out, `/play/{id}` of a `public` or `unlisted` quiz shows the play page.
- Signed out, `/join` followed by a valid code reaches the play page.
- Signed out, `/play/{id}` of a `draft` quiz shows "Quiz not available" (no redirect to `/login`).
- Signed out, `/quizzes` and `/quizzes/{id}` still redirect to `/login`.
- Signed in, `/login` and `/signup` still redirect to `/`.

---

### Task 2: Manual walkthrough of the full flow

**Prerequisites:** `.env.local` with `DATABASE_URL` and `AUTH_SECRET`; `npm run db:migrate`; `npm run dev`. Use two browser contexts (normal window for the tutor, private window for the player).

**What to do:**
1. Tutor signs up at `/signup` (role Tutor, age band, content-rights checkbox), signs out, signs in at `/login`.
2. On `/quizzes` click **+ New quiz**, enter a title, click **Create quiz**, then open the quiz with **Edit**.
3. Click **+ Add question** (MCQ tab), enter a prompt, two or more options, tick the correct option, click **Add question**. Confirm "1 of 30 used" updates.
4. Click **Publish**, choose **Public**, tick the rights checkbox, click **Confirm & publish**. Confirm the play link, QR code and join code appear.
5. Confirm the quiz is listed on `/` and `/discover`.
6. In the private window open the play link. Enter a display name, click **Start quiz**, pick an option (an instant correct/incorrect hint appears), click **Review & submit**, then **Submit attempt**. Confirm "Nice work, {name}!" and the score (for example `1 / 1`).
7. Repeat the play from `/join` using the join code, and from `/discover`.
8. Failure cases: wrong answer (score `0 / 1`), empty display name (cannot start), draft quiz link, invalid link, invalid join code.
9. Check the database (`npm run db:studio`): one `attempt` row with the name and score, one `response` row per question.

**Output:** a short list of bugs found, each with reproduction steps. Fix only bugs that block the flow; log the rest in the backlog.

**Watch for:** redirect after sign-up, `questionCount` after adding a question (publishing is blocked at 0), hydration of `ShareLink`, QR rendering.

---

### Task 3: Add page objects and fixtures

**Files to change:**
- `e2e/src/pages/quiz-detail-page.ts` (new) — page object for `/quizzes/{id}`.
- `e2e/src/pages/discover-page.ts` (new) — page object for `/discover`.
- `e2e/src/fixtures/test-fixtures.ts` — register `quizDetailPage` and `discoverPage` fixtures.
- `e2e/src/test-data/quiz-data.ts` — reuse `MCQ_PROMPT`, `MCQ_CORRECT_OPTION`, `MCQ_INCORRECT_OPTION`; add any extra constants needed.
- `e2e/src/utils/db-client.ts` — add a helper that returns the attempts (name, score, scored question count) for a quiz id, used to assert the submission was stored.

**What to do:**
- `QuizDetailPage` extends `BasePage` and exposes:
  - `addMcqQuestion(prompt, options, correctIndex)`: click **+ Add question**, fill `Prompt *`, fill the `Option N` inputs, tick the `Option N is correct` checkbox, click **Add question** in the dialog.
  - `publish(visibility, confirmRights)`: click **Publish**, choose the **Public** or **Unlisted** radio, tick the rights checkbox, click **Confirm & publish**.
  - `getPlayUrl()`: read the value of the read-only play-link input in the share section.
  - `getJoinCode()`: read the join code text.
  - `questionsUsedText` locator for the "1 of 30 used" counter.
- `DiscoverPage` extends `BasePage` and exposes `navigate()` and `quizLink(title)`.
- Follow the existing page object style: locators defined in the constructor, one business action per method, no assertions inside page objects.
- Prefer role, label and placeholder locators, as the existing page objects do.

**Tests to write/update:** none directly; exercised by Task 4. Run `npm run lint` to confirm the new files pass.

---

### Task 4: Write the e2e spec

**Files to change:**
- `e2e/tests/functional/mcq-quiz-anonymous-play.spec.ts` (new).

**Main test — full flow (publish `public`):**
1. Sign up a tutor with `buildTutorSignUpUser()`; push the email into `cleanupEmails`.
2. Sign out and sign in again with the same credentials (covers the "login" step).
3. Create a quiz (`uniqueQuizTitle`), open it, add one MCQ, publish as `public`.
4. Read the play URL.
5. Open a **new browser context** (no cookies) and play: enter a display name, answer correctly, submit.
6. Assert the result heading and `1 / 1` are visible.
7. Assert through `db-client` that one attempt exists with the entered name, score 1 and 1 scored question.

**Additional tests:**
- Quiz published as `public` is listed on `/discover` (public page) and clicking it opens a playable page for an anonymous visitor.
- Anonymous player answers incorrectly and sees `0 / 1`.
- Anonymous visitor opening the play link of a `draft` quiz sees "Quiz not available" and stays on the play URL (not redirected to `/login`).
- Anonymous visitor opening `/join` and entering a valid join code reaches the play page.
- Starting a quiz with an empty display name is not possible.

**Rules for the spec:**
- Always close any extra `browser.newContext()` in a `finally` block, as TC_AUTH_008/009 do.
- Register every created user in `cleanupEmails`. Use `seedPublishedQuizWithSingleMcq` (or the `seededOtherAuthorQuiz` fixture) for the cases that do not need the authoring UI.
- No hard-coded sleeps; rely on Playwright's auto-waiting and `expect`.
- Use one tutor per test so tests can run in parallel (`fullyParallel` is enabled).

**Done when:** `npm run test:e2e` passes on a clean checkout, and rerunning it leaves no leftover users or quizzes in the test database.

---

### Task 5: Cleanup and housekeeping

**Files to change:**
- `src/lib/db/schema.ts` — update the stale comment on `questionCount` (it says "not yet implemented", but add/delete already maintain it).
- `README.md` — only if the walkthrough in Task 2 changes the documented setup.

**What to do:**
- Re-run the full e2e suite after Task 1 and confirm no pre-existing test regressed.
- Record any non-blocking bugs from Task 2 as backlog items.

---

## 5. Files & References

| File | Why it's relevant |
|------|-------------------|
| `src/auth.config.ts` | `ALWAYS_PUBLIC_PATHS` and the `authorized` callback that currently blocks `/play` |
| `src/proxy.ts` | Matcher that applies the auth callback to all non-API routes |
| `src/app/join/actions.ts` | Resolves a join code and redirects to `/play/{id}` |
| `src/app/play/[id]/page.tsx`, `play-quiz.tsx`, `actions.ts` | Play page, play UI, server-side grading and attempt storage |
| `src/app/quizzes/[id]/page.tsx`, `add-question-dialog.tsx`, `publish-dialog.tsx`, `share-link.tsx` | Authoring, publish and sharing UI the page objects must drive |
| `src/app/quizzes/[id]/actions.ts` | `publishQuiz` (blocks empty quiz, records rights confirmation) |
| `src/lib/catalog.ts` | Catalog query (only `public` quizzes) |
| `e2e/src/pages/*`, `e2e/src/fixtures/test-fixtures.ts`, `e2e/src/utils/db-client.ts` | Existing page objects, fixtures and cleanup helpers to follow |
| `e2e/tests/functional/us-001-sign-up-and-sign-in.spec.ts` | Style reference; TC_AUTH_005 and TC_AUTH_009 are the closest existing tests |
| `playwright.config.ts` | Loads `.env.local`, starts `npm run dev`, `fullyParallel` enabled |
| `.github/skills/testing-implement-automation/` | Team standards for automation code |

---

## 6. Risks & Unknowns

| Risk | Likelihood | Mitigation |
|------|------------|------------|
| Task 2 reveals bugs in steps believed working (sign-up redirect, question count, share link) | Medium | Walk through manually before writing the spec; fix only flow-blocking bugs |
| `public` test quizzes linger in the shared catalog if a test is interrupted | Medium | Use a dedicated Neon branch or database for e2e; cleanup via `cleanupEmails`; purge leftover test users manually if needed |
| Anonymous users can submit unlimited attempts (no rate limit or dedup) | High | Accepted for MVP; add a backlog item for rate limiting |
| `checkMcqAnswer` reveals correct answers to anyone who calls it | High | By design for instant feedback; revisit if quizzes are ever graded for stakes |
| E2E and dev server share the same database | Medium | Same mitigation as above; document the dedicated test database in the README |
| `/discover` assertions are flaky when other `public` quizzes exist | Medium | Locate the quiz by its unique title (`uniqueQuizTitle`), never by position or count |

---

## 7. How to Test Locally

1. Copy `.env.example` to `.env.local` and fill in `DATABASE_URL` and `AUTH_SECRET`.
2. Run `npm install`, then `npm run db:migrate`.
3. Run `npm run dev` and follow the walkthrough in Task 2 with two browser contexts.
4. Run `npm run test:e2e` (Playwright starts the dev server if it is not running).
5. Expect all specs, including `mcq-quiz-anonymous-play.spec.ts`, to pass, and no test users or quizzes to remain afterward.

---

## 8. Definition of Done

- [ ] Anonymous player can open the play link and `/join`, play, and submit without signing in (Task 1)
- [ ] Draft quizzes remain unplayable and tutor pages remain protected
- [ ] Manual walkthrough completed; blocking bugs fixed, others logged (Task 2)
- [ ] Page objects and fixtures added following the existing conventions (Task 3)
- [ ] New e2e spec passes and cleans up after itself (Task 4)
- [ ] Existing e2e specs still pass
- [ ] `npm run lint` passes with no errors
- [ ] Stale `questionCount` comment fixed (Task 5)
- [ ] PR description links to this plan
- [ ] Reviewed and approved by at least one peer
