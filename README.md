# Mini Online Test

[![CI](https://github.com/Nidhi-Sharma-1612/mini-online-test/actions/workflows/ci.yml/badge.svg)](https://github.com/Nidhi-Sharma-1612/mini-online-test/actions/workflows/ci.yml)

A timed online MCQ test app built with **MongoDB, Express, React and Node.js**, written in TypeScript end to end.

Students sign up, take a 10-question test with a 10-minute timer, and review their results and past attempts. Admins manage the question bank. They don't take tests, because they can see the answers.

**Live demo:** **https://mini-online-test-6r4f.onrender.com**

> The free hosting plan sleeps when idle, so the **first** request can take 30–60 seconds. After that the app is fast.

### Demo accounts

| Role    | Email              | Password      |
| ------- | ------------------ | ------------- |
| Student | `student@demo.com` | `Student@123` |
| Admin   | `admin@demo.com`   | `Admin@123`   |

The login page also has **Demo student** and **Demo admin** buttons that fill these in. You can sign up with your own email too.

### Screenshots

**Desktop**

| Log in                                                                                                                                              | Student dashboard                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/desktop-login.png" width="420" alt="Login page: brand panel with feature highlights, login form and demo account cards"> | <img src="docs/screenshots/desktop-dashboard.png" width="420" alt="Student dashboard: how the test works, start button and progress panel"> |
| **Taking the test**                                                                                                                                 | **Result**                                                                                                                                  |
| <img src="docs/screenshots/desktop-test.png" width="420" alt="Test page: timer and progress bar, question with options, question panel">            | <img src="docs/screenshots/desktop-result.png" width="420" alt="Result page: score ring, correct, wrong and unanswered counts, review">     |

<img src="docs/screenshots/desktop-admin.png" width="420" alt="Admin question bank: search, numbered questions with the correct option marked, edit and delete">

**Phone**

| Log in                                                                                                        | Test                                                                                                                              | Result                                                                                                    | Answer review                                                                                                                       | Admin                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/mobile-login.png" width="160" alt="Login page on a phone with demo account cards"> | <img src="docs/screenshots/mobile-test.png" width="160" alt="Test on a phone: timer, question panel in one row, selected answer"> | <img src="docs/screenshots/mobile-result.png" width="160" alt="Result on a phone: score ring and counts"> | <img src="docs/screenshots/mobile-review.png" width="160" alt="Answer review on a phone: your wrong answer and the correct answer"> | <img src="docs/screenshots/mobile-admin.png" width="160" alt="Admin question list on a phone with the correct option marked"> |

---

## Features

| Requirement              | What the app does                                                                                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Sign up and login** | Email and password. Passwords are hashed with **bcrypt** (cost 12). The session is an **httpOnly, Secure, SameSite=Lax** cookie holding a signed JWT. Login and signup are rate-limited.                                              |
| **2. Test**              | 10 MCQs picked at random from the database, **one per screen**, with **Previous/Next** and a **question panel** showing answered, unanswered and current questions. You can jump to any question. Answers are **saved as you click**. |
| **3. Timer**             | 10-minute countdown that **auto-submits**. **Refreshing, closing or reopening the browser does not reset it**, because the server owns the deadline.                                                                                  |
| **4. Result**            | Score and percentage, correct / wrong / unanswered counts, time taken, and every question with **your answer and the correct answer**, with filters.                                                                                  |
| **5. History**           | Past attempts, newest first, with **score, date and time taken**, plus best and average score. Each attempt links to its full result.                                                                                                 |
| **6. Admin**             | **Add, edit and delete** questions, with validation: exactly 4 different options and one correct answer. Includes search. Admins go straight to the question bank, and the server blocks them from taking tests (`403`).              |

## How the three tested requirements are met

### 1. Correct answers are never visible before submitting, including in DevTools

The answer key never leaves the server until the test is submitted, and four separate layers enforce that.

- **Hidden at the model level:** `correctIndex` is declared with `select: false` on both the [Question](server/src/models/Question.ts) and the per-attempt question copy in [Attempt](server/src/models/Attempt.ts). MongoDB doesn't return it unless the code explicitly asks with `.select('+correctIndex')`, so a forgotten projection can't leak it.
- **Responses are built field by field:** [attempts.mapper.ts](server/src/modules/attempts/attempts.mapper.ts) copies only `id`, `text` and `options` for an active test. Even if a query loaded the answer, it couldn't reach the browser.
- **Results are locked to submitted tests:** the result query includes `status: 'submitted'`, so answers can only be loaded for a finished test. A test in progress returns `409 NOT_SUBMITTED`.
- **Scoring happens on the server:** the browser never needs the answers to show a score.

This is tested at three levels:

- **API tests:** they check that no student response contains `correctIndex`.
- **Mutation check:** I deliberately added `correctIndex` to the response and confirmed the tests fail.
- **End-to-end test:** it records **every API response** the browser receives during a real test and fails if any contains `correctIndex` or `isCorrect`.

### 2. A test cannot be submitted twice

- **One atomic operation:** submit is a single conditional `findOneAndUpdate` that only matches `{ _id, user, status: 'in_progress' }`. MongoDB applies it atomically, so if several submits race, exactly one matches. The rest get **`409 ALREADY_SUBMITTED`**.
- **Scored in the same operation:** the score is computed inside that update, using an aggregation pipeline over the stored answers. Answers can't change between scoring and submitting.
- **No late answers:** once submitted, saving an answer also returns `409`.
- **One test at a time:** a partial unique index allows at most **one in-progress test per student**, so two "Start test" clicks at once still create one test.
- **The UI also blocks double-taps,** but the server is the real guarantee.

This is tested with **10 simultaneous submits** (exactly one succeeds), concurrent starts, and an end-to-end test that sends a second submit directly to the API.

### 3. The timer survives refresh and reopening the browser

- **The server owns the deadline:** starting a test stores `expiresAt` in the database. Refreshing, or opening the app on another tab or after closing the browser, **resumes the same test** with the same questions, saved answers and deadline.
- **Countdown from the server's clock:** the browser computes `expiresAt − (now + clock offset)` on every tick. The offset comes from the server's `serverNow` timestamp, so a wrong phone clock, a sleeping phone or a throttled background tab can't change the time left. See [useCountdown.ts](client/src/features/test/useCountdown.ts).
- **Auto-submit, even with the browser closed:** at 0 the browser auto-submits. If the browser was closed, the server **finalizes the expired test** the next time the student opens the app. Answers arriving more than 5 seconds after the deadline are rejected.

### Works well on mobile

- **Mobile-first layout:** the timer bar sticks to the top, the question panel shows as one row under it, Previous/Next stick to the bottom, and touch targets are at least 44px.
- **Checked on a real browser:** every page was screenshotted at phone width (390px) and the issues found were fixed. The end-to-end suite runs on an emulated **Pixel 7**.
- **Accessibility:** an automated **axe-core WCAG 2.2 AA** audit runs in CI. Keyboard navigation and screen-reader labels work, and the question panel doesn't rely on colour alone.

## Design and user experience

- **Clear roles:** students land on a dashboard that explains the rules and shows their progress. Admins land straight on the question bank. The header shows who is logged in (with an **Admin** badge) and stays at the top while you scroll.
- **Built for phones first:**
  - the timer and question panel stay at the top, Previous/Next stay at the bottom
  - touch targets are at least 44px
  - the selected answer is shown by colour, a filled letter and bold text, not colour alone
- **Feedback at every step:** "Saving… / All answers saved" status, a progress bar, the timer turns amber at 1 minute and red at 30 seconds, a confirmation before submitting that says how many questions are unanswered, and a result message that matches the score.
- **Subtle animations** that explain what changed rather than decorate:
  - pages rise in and lists cascade
  - the question slides in from the side you moved towards
  - the chosen answer's letter pops
  - the score ring fills up to your score
  - dialogs scale into place

  All of it is plain CSS. It is **switched off automatically** when the device asks for reduced motion (`prefers-reduced-motion`).

- **Accessible:**
  - keyboard navigation and visible focus rings
  - screen-reader labels, and timer announcements only at milestones (5 min, 1 min, 30 sec)
  - an automated **axe-core WCAG 2.2 AA** audit in CI
- **Consistent look:** one set of colour, spacing and shadow tokens in [index.css](client/src/index.css), the Inter font served from the app itself (no third-party requests), and a small set of inline SVG icons.

## Tech stack

| Layer    | Choices                                                                                                                                       |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | React 19, Vite, React Router, TanStack Query, React Hook Form, plain CSS (mobile-first, CSS animations)                                       |
| Backend  | Node.js, Express 5, Mongoose 9, Zod, bcrypt, JSON Web Tokens, Helmet (security headers and Content Security Policy), express-rate-limit, pino |
| Shared   | One `shared` package with Zod schemas and types, used by **both** the forms and the API                                                       |
| Testing  | Vitest, Supertest, mongodb-memory-server, Testing Library, Playwright, axe-core                                                               |
| Tooling  | TypeScript (strict), ESLint, Prettier, Husky + lint-staged, GitHub Actions                                                                    |
| Hosting  | Render (one web service) and MongoDB Atlas                                                                                                    |

## Architecture

```
            Browser (React)
                  │  same origin: /api/* and the app
                  ▼
   ┌───────────── Express (one service) ─────────────┐
   │  helmet · compression · JSON body · cookies      │
   │  /api/auth          signup · login · logout · me │
   │  /api/attempts      start/resume · answers ·     │
   │                     submit · result · history    │
   │  /api/admin/questions   CRUD (admin only)        │
   │  everything else → built React app (index.html)  │
   └──────────────────────┬──────────────────────────┘
                          ▼
              MongoDB: users · questions · attempts
```

- **Layers on the server:** each feature in `server/src/modules/` has `routes → controller → service`. Routes do validation and auth, controllers handle HTTP, and services hold the business rules.
- **One validation source:** the Zod schemas in `shared/` validate both the React forms and the API requests, so the rules can't drift apart.
- **Tests keep their own copy of questions:** each attempt stores a snapshot of its questions. Admins can edit or delete questions without changing a test in progress or a past result.
- **Pages load on demand:** each page is code-split, so the first load is about 160 kB gzipped, and students never download the admin code.

```
client/   React app       src/features/{auth,dashboard,test,results,admin}
server/   Express API     src/{config,models,modules,middleware,lib,seed}
shared/   Zod schemas and TypeScript types used by both
e2e/      Playwright end-to-end tests (run on a phone viewport)
docs/     Deployment guide and screenshots
```

### API

All endpoints are under `/api`. Errors use one format: `{ "error": { "code", "message", "details?" } }`.

| Method           | Path                                | Who     | Description                                                                |
| ---------------- | ----------------------------------- | ------- | -------------------------------------------------------------------------- |
| POST             | `/auth/signup`                      | public  | Create a student account and log in                                        |
| POST             | `/auth/login`                       | public  | Log in (sets the session cookie)                                           |
| POST             | `/auth/logout`                      | public  | Clear the session                                                          |
| GET              | `/auth/me`                          | public  | The current user, or `null`                                                |
| POST             | `/attempts`                         | student | Start a test, or resume the one in progress                                |
| GET              | `/attempts/active`                  | student | Test in progress (questions **without** answers, `expiresAt`, `serverNow`) |
| PUT              | `/attempts/:id/answers/:questionId` | student | Save or clear an answer                                                    |
| POST             | `/attempts/:id/submit`              | student | Submit once (`409` if already submitted)                                   |
| GET              | `/attempts/:id/result`              | student | Result with correct answers (only after submitting)                        |
| GET              | `/attempts`                         | student | History                                                                    |
| GET, POST        | `/admin/questions`                  | admin   | List and create questions                                                  |
| GET, PUT, DELETE | `/admin/questions/:id`              | admin   | Read, update and delete a question                                         |
| GET              | `/health`                           | public  | Health check (includes database status)                                    |

## Running locally

**You need:** Node.js 20.11+ (22 recommended), and MongoDB. MongoDB can be local via Docker (`docker compose up -d`) or a free Atlas cluster.

```bash
git clone https://github.com/Nidhi-Sharma-1612/mini-online-test.git
cd mini-online-test
npm install

cp .env.example .env
# Edit .env:
#   MONGO_URI  - mongodb://localhost:27017/mini-online-test (Docker) or your Atlas URI
#   JWT_SECRET - any random string of 32+ characters, e.g. generate one with:
#                node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"

docker compose up -d   # only if using local MongoDB
npm run seed           # demo users + 15 sample questions (safe to re-run)
npm run dev            # API on :4000, app on http://localhost:5173
```

**Tip:** set `TEST_DURATION_SEC=30` in `.env` to see auto-submit without waiting 10 minutes.

### Scripts

| Command                              | What it does                                                                |
| ------------------------------------ | --------------------------------------------------------------------------- |
| `npm run dev`                        | Starts the API and the React dev server together                            |
| `npm run seed`                       | Seeds the demo users and sample questions (idempotent)                      |
| `npm test`                           | Unit and API tests (server and client)                                      |
| `npm run e2e`                        | Builds the app and runs the Playwright end-to-end tests on a phone viewport |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript checks                                                  |
| `npm run build` / `npm start`        | Production build / start (the API also serves the app)                      |

## Testing

| Suite                                          | Count | What it covers                                                                                                                                                                                |
| ---------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server (Vitest + Supertest, in-memory MongoDB) | 81    | Auth, access control, validation, answer secrecy, single and concurrent submit, concurrent start, timer expiry and grace period, auto-finalize, snapshots, history, static serving            |
| Client (Vitest + Testing Library)              | 62    | Route guards, forms, test page (saving, panel, refresh restore, server clock skew, double-tap, auto-submit), results, history, admin                                                          |
| End-to-end (Playwright, Pixel 7)               | 7     | Full student flow against the **production build**, refresh and reopen keep the timer, auto-submit, admin CRUD, admins blocked from taking tests, student access control, accessibility audit |

**CI** ([GitHub Actions](.github/workflows/ci.yml)) runs lint, formatting, typecheck, all unit and API tests and the end-to-end suite on every push. The end-to-end tests also **fail on any browser console error**.

**Tests checked against bugs:** for the critical checks, I broke the code on purpose and confirmed the tests fail:

- removing the double-submit guard
- leaking `correctIndex`
- ignoring the server clock offset
- removing the client-side submit guard

## Deployment

The app deploys to **Render** as a single web service from [`render.yaml`](render.yaml), with **MongoDB Atlas** as the database. Step-by-step instructions are in **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

## Design decisions and trade-offs

- **httpOnly cookie, not localStorage:** JavaScript can't read the token, which limits the damage from an XSS bug. Because the app and API share one origin, there's no CORS setup. `SameSite=Lax` plus JSON-only APIs protect against CSRF.
- **The server owns the timer:** a timer kept in the browser can be paused, edited or reset. Keeping `expiresAt` in the database makes refreshes, multiple tabs and closed browsers behave correctly.
- **Lazy finalization instead of a background job:** expired tests are finalized the next time the student uses the app. This needs no scheduler and works on a free host that sleeps. The trade-off is that an abandoned test shows as "in progress" in the database until the student returns, though its score is already fixed by the deadline.
- **Separate roles:** tests are for students only. An admin can see every correct answer, so a score from an admin would mean nothing. The server enforces this (`requireRole('student')` on `/api/attempts`), and the app sends admins to the question bank.
- **Seed on start in production:** Render's free plan has no shell, so the idempotent seed runs on boot. The demo logins always work, and the sample questions are restored if a reviewer deletes them. The trade-off is that edits to sample questions are reverted on restart; questions an admin adds are kept.
- **Out of scope for this assignment:**
  - password reset and email verification
  - refresh-token rotation
  - question categories and per-test settings
  - randomized option order
  - proctoring

  These would be my next steps.
