# Feedbot: AI chatbot feedback forms

Admins describe in plain words what feedback they want. Feedbot turns that into a form with a
shareable **link and QR code**. Students or users who open it chat with an **AI assistant
(Google Gemini)**. It asks one question at a time, follows up on vague answers, and stores clean,
structured answers.

**Stack:** MongoDB · Express · React (Vite + Tailwind) · Node · Google Gemini (`@google/genai`)

## Features

- **Landing page:** explains how it works.
- **Admin accounts:** email and password login (JWT kept in an httpOnly cookie).
- **Dashboard:** every form with its completed and in-progress counts, and an open/closed toggle.
- **Create form:** type what you want to collect, e.g. *"Ask their name, rate the course 1-5,
  what to improve"*.
  - Gemini turns this into typed questions: text, rating, multiple choice, yes/no, or number.
  - You can edit, reorder, add or remove questions, then save.
  - Saving gives you a link and a QR code (PNG download).
- **Public chat** (`/f/:slug`):
  - Built mobile-first, with a progress bar.
  - Resumes the conversation after a page refresh.
  - Shows a thank-you screen at the end.
  - No login needed for respondents.
- **Form detail page:**
  - a responses table and full chat transcripts
  - CSV export
  - an AI summary of sentiment, themes and suggestions
  - editing and deleting the form
- **Server-side checks on answers:**
  - Answers are converted to the field type (ratings must be within the scale, yes/no is normalised).
  - A chat only completes once every required field has an answer.

## Getting started

Requirements: Node 20+ and MongoDB. MongoDB can run locally or on
[MongoDB Atlas](https://www.mongodb.com/atlas), which has a free tier.

```bash
npm run install:all          # installs root, server and client dependencies
cp server/.env.example server/.env
```

Edit `server/.env`:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | Mongo connection string |
| `JWT_SECRET` | Long random string |
| `GEMINI_API_KEY` | From [Google AI Studio](https://aistudio.google.com/apikey). Leave empty to use the built-in **mock bot** (no AI, asks the questions in order). |
| `GEMINI_MODEL` | Default `gemini-2.5-flash` |

```bash
npm run dev                  # API on :5000, web app on http://localhost:5173
```

No MongoDB yet? Set `MONGODB_URI=memory` to try the app with a throwaway in-memory database.
All data is lost when the server stops.

### Or: run everything with Docker

```bash
JWT_SECRET=some-long-random-string GEMINI_API_KEY=your-key docker compose up --build
```

Open http://localhost:5000. MongoDB runs in its own container and its data is kept in a volume.
Set `PUBLIC_URL` (e.g. `https://feedback.example.com`) when deploying, so QR codes point to the right
address. Set `COOKIE_SECURE=true` when you serve it over HTTPS.

### Testing on a phone
QR codes point to the address in your browser bar by default. On `localhost` a phone can't open them.
Set `VITE_PUBLIC_URL=http://<your-computer-LAN-IP>:5173` in `client/.env` and restart.

## Tests

```bash
npm test
```

- Unit tests cover answer handling and parsing.
- API tests cover auth, form CRUD with per-admin isolation, a full chat, CSV export and the summary.
- API tests start a throwaway in-memory MongoDB automatically. To use an existing server instead,
  set `MONGODB_TEST_URI`.
- Tests always use the mock AI, so they need no Gemini key.

End-to-end browser test (register → create form → student chat → results → close form):

```bash
npm run e2e:install   # first time only: downloads Chromium
npm run build
npm run e2e
```

GitHub Actions (`.github/workflows/ci.yml`) runs the server tests, the client build and the
end-to-end test on every push.

## Production

```bash
npm run build                # builds client/dist
NODE_ENV=production npm start  # Express serves the API and the built React app
```

In production, `JWT_SECRET` is required, and login cookies are marked secure (HTTPS only).
Hosting suggestions:
- **Render or Railway:** use the Dockerfile.
- **MongoDB Atlas:** for the database.

## Project layout

```
server/src/
  routes/       auth.js, forms.js (admin API), public.js (chat API)
  services/     gemini.js (all AI calls + mock), chatEngine.js (interview loop), fields.js
  models/       Admin, Form, Response
client/src/
  pages/        Landing, Auth, Dashboard, FormCreate, FormDetail, ChatPage
  components/   FieldEditor, ShareCard, AppLayout, ...
```

## API overview

| Method | Path | |
|---|---|---|
| POST | `/api/auth/register` · `/login` · `/logout`, GET `/api/auth/me` | admin auth |
| POST | `/api/forms/parse` | plain text → draft fields (Gemini) |
| GET/POST | `/api/forms` | list / create |
| GET/PATCH/DELETE | `/api/forms/:id` | read / update / delete |
| GET | `/api/forms/:id/responses` · `/export.csv` | results |
| POST | `/api/forms/:id/summary` | AI summary |
| GET | `/api/public/forms/:slug` | public form info |
| POST | `/api/public/forms/:slug/start` | start a chat |
| GET | `/api/public/forms/:slug/responses/:id` | resume a chat |
| POST | `/api/public/forms/:slug/responses/:id/messages` | send a message |
