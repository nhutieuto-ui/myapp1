# myapp1 — Language Learning Quiz App

Web app for tutors and learners of Chinese, Japanese and English. Tutors author quizzes (multiple choice, sentence rearrangement, flashcards), publish or share them, and learners play them and get instant feedback and scoring.

## Tech stack

- **App & API:** Next.js (App Router), React 19, TypeScript
- **Styling:** Tailwind CSS v4, shadcn/ui
- **Database:** Neon serverless Postgres via Drizzle ORM
- **Auth:** Auth.js (NextAuth v5) with the Drizzle adapter — email/password (credentials) and GitHub OAuth
- **E2E tests:** Playwright
- **Deployment:** Vercel

> This project uses a Next.js version with breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing framework-level code (see [AGENTS.md](AGENTS.md)).

## Features

| Area | What works today |
| --- | --- |
| Accounts | Sign up / sign in with role (tutor or learner) and age band, onboarding, password reset (simplified) |
| Authoring | Create, delete and manage draft quizzes; add, delete and reorder MCQ, sentence-rearrangement and flashcard questions; import flashcards from `.xlsx` |
| Publishing & sharing | Publish a quiz publicly, share via invitation link (join code) and QR code |
| Discovery & play | Home page and `/discover` listing of public quizzes, join by code, play with instant MCQ feedback, auto-scored attempts, flashcard review |

Not built yet: guardian consent for minors, image/audio attachments, response review for tutors, collections, reporting and take-down, catalogue search/filter, personalized dashboard. Product docs live in [working-artifacts/](working-artifacts/) (vision and scope, user stories, test cases).

## Getting started

### Prerequisites

- Node.js 20+ and npm
- A [Neon](https://console.neon.tech) Postgres database
- Optionally, a GitHub OAuth app for GitHub sign-in

### Setup

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run db:migrate
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

Defined in `.env.local` (never commit it); documented in [.env.example](.env.example).

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string |
| `AUTH_SECRET` | Auth.js secret — generate with `npx auth secret` |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | GitHub OAuth app credentials |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | Run ESLint |
| `npm run db:generate` | Generate a migration from `src/lib/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:push` | Push the schema directly (development only) |
| `npm run db:studio` | Open Drizzle Studio |
| `npm run test:e2e` | Run Playwright tests (starts `npm run dev` if it is not already running) |

## Project structure

```
src/
  app/          Routes: login, signup, onboarding, forgot-password, quizzes, join, play, discover
  components/   Shared UI (shadcn/ui under components/ui)
  lib/
    db/         Drizzle client (index.ts) and all tables (schema.ts)
    import/     .xlsx quiz parsing
    validation/ zod schemas
drizzle/        Generated SQL migrations
e2e/            Playwright tests (page objects, fixtures, test data, functional specs)
docs/           Development plans
working-artifacts/  Vision, user stories, test cases and analysis reports
```

## Conventions

- Never query the database from client components; use server components, server actions or route handlers.
- Define all tables in `src/lib/db/schema.ts`, then run `npm run db:generate` and `npm run db:migrate`.
- Import the db client from `@/lib/db`; do not create new Neon clients.
- Read the session with `auth()` from `@/auth` on the server; never trust a client-supplied user id.
- Validate all external input with zod at the route handler / server action boundary.
- Document new environment variables in `.env.example`.

## Testing

Playwright tests live in `e2e/` and run with `npm run test:e2e`. The config loads `.env.local`, so tests that seed data use the same database as the dev server; use a dedicated Neon branch or database for testing.

## Deployment

Deploy to [Vercel](https://vercel.com) and set the environment variables above in the project settings. Run `npm run db:migrate` against the production database before the first deploy.
