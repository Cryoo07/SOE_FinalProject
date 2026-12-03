# 🍌 Banana Quiz

A browser-based puzzle game built as a three-tier application:

- **Presentation** – static HTML/CSS/vanilla JavaScript served by Express
- **Application** – Node.js + Express REST API (`/api/*`)
- **Data** – PostgreSQL (`users`, `scores`)

Players register, log in, and solve visual arithmetic puzzles fetched from the
[UoB Banana API](https://marcconrad.com/uob/banana/doc.php). Answers are verified
**on the server**, the running score is held in the session, and best scores feed
a public leaderboard. An admin-only section shows aggregate usage figures.

---

## Features

| Area | Detail |
|---|---|
| Accounts | Register / login, bcrypt password hashing (cost 12), duplicate-username handling |
| Sessions | Server-side session + `httpOnly` `SameSite=Lax` cookie, ID regenerated on login, 30-day "remember me" |
| Game | Start screen, then puzzle image + free-text answer, 30-second round, server-enforced round expiry |
| Scoring | Cumulative score kept in the session, one `scores` row written per completed round |
| Leaderboard | Top 10 players by best score |
| Profile | Account type, join date, best score, puzzles played, sign out |
| Admin | Role-gated (`requireAdmin`) overview: users, games, admins |
| Safety | Generic login errors, login rate limiting (5 attempts / 15 min), parameterised SQL, `express.json` body cap |

---

## Quick start

### 1. Prerequisites

- Node.js **18+** (the server uses the built-in `fetch`)
- PostgreSQL **13+** running locally

### 2. Install dependencies

```bash
cd FInalProject/banana-quiz
npm install
```

### 3. Create the database

```bash
psql -U postgres -c "CREATE DATABASE banana_quiz;"
npm run db:init
```

`db/schema.sql` is idempotent, so `npm run db:init` is also safe on an existing
database.

### 4. Configure environment variables

```bash
cp .env.example .env
```

Then edit `.env`:

```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=banana_quiz
DB_USER=postgres
DB_PASSWORD=your_postgres_password
SESSION_SECRET=some_long_random_string
PORT=3000
NODE_ENV=development
```

The server refuses to start if any of the six required variables are missing.

### 5. Run

```bash
npm start
```

Open <http://localhost:3000>.

> **Do not open the HTML files with Live Server or `file://`.**
> The pages call `/api/...`, which only exists on the Express server, and the
> session cookie is issued by it. Always use `npm start`.

### 6. Make yourself an administrator

Register normally, then promote the account once:

```bash
psql -U postgres -d banana_quiz -c "UPDATE users SET role = 'admin' WHERE username = 'yourname';"
```

Log out and back in, and the **Admin** link appears.

---

## Project structure

```
banana-quiz/
├── db/
│   └── schema.sql          # authoritative database definition
├── scripts/
│   └── init-db.js          # applies schema.sql (npm run db:init)
├── src/
│   └── server.js           # Express app, REST API, sessions, PostgreSQL pool
├── public/
│   ├── index.html          # login
│   ├── register.html       # registration
│   ├── game.html           # game
│   ├── leaderboard.html    # top 10
│   ├── admin.html          # role-gated overview
│   ├── css/style.css       # single stylesheet for every page
│   └── js/
│       ├── auth.js         # login/register form submission
│       ├── game.js         # round loop, timer, server-verified answers
│       ├── leaderboard.js  # leaderboard rendering
│       ├── profile.js      # shared profile dialog + nav state
│       └── admin.js        # admin overview
├── .env.example
└── package.json
```

---

## API reference

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/register` | – | Create an account (username ≤ 50, password 8–72 bytes) |
| `POST` | `/api/login` | – | Start a session; `{ remember: true }` extends the cookie to 30 days |
| `POST` | `/api/logout` | session | Destroy the session and clear the cookie |
| `GET` | `/api/me` | – | `{ loggedIn, username?, role?, score }` |
| `GET` | `/api/puzzle` | login | Fetches a puzzle from the Banana API, returns `{ token, image }` |
| `POST` | `/api/rounds` | login | `{ token, answer }` → `{ correct, solution, score }`; single-use token, 30 s expiry |
| `GET` | `/api/profile` | login | Username, role, join date, best score, games played |
| `GET` | `/api/leaderboard` | – | Top 10 by best score |
| `GET` | `/api/admin/overview` | admin | Aggregate user/game/admin counts |

The puzzle `solution` is **never sent to the browser before an answer is
submitted**, and the score is derived by the server, so a client cannot post an
arbitrary score.

---

## How the code maps to the four themes

**Version control** – Feature-branch workflow (`feature/*` → `develop` → `master`),
merge commits (`--no-ff`), release tags, per-area commits, `.gitignore` keeping
`.env` and `node_modules/` out of history, and a committed `.env.example` so the
contract between code and environment is versioned.

**Event-driven architecture** – Browser events (`submit`, `click`, `keydown`),
a 250 ms `setInterval` timer driving a 30-second deadline, `dialog.showModal()`,
`fetch` promise chains, `aria-live` regions announcing state changes, and a
server-side deadline that rejects late submissions.

**Interoperability** – HTTPS/JSON calls from the Express server to the Banana API,
with an `allorigins` proxy fallback for availability; PostgreSQL over TCP via
`pg` using parameterised SQL; a JSON REST contract between the browser and the
server.

**Virtual identity** – Usernames plus bcrypt hashes, server-side sessions
identified by an opaque `banana.sid` cookie (`httpOnly`, `SameSite=Lax`,
`secure` in production), session ID regeneration on login, role-based access
control for admin endpoints, and login throttling.

---

## Known limitations / next steps

- `express-session` uses the in-memory store; production should use
  `connect-pg-simple` so sessions survive restarts and scale horizontally.
- No CSRF token on state-changing requests (mitigated, not removed, by
  `SameSite=Lax` + JSON-only bodies).
- Scores are cumulative per session and only the best is published; a
  round-by-round audit table would allow full replay/verification.
- No automated test suite yet.

---

## Acknowledgements

See the header comments in each source file for the specific references. In
summary:

- Puzzle content: **UoB Banana API** – <https://marcconrad.com/uob/banana/doc.php>
- CORS fallback: **allorigins** – <https://api.allorigins.win>
- Libraries: Express, express-session, pg, bcryptjs, dotenv (see `package.json`)
- Assignment brief: CIS046-3 Software for Enterprise, University of Bedfordshire
- Generative AI assistance was used during development of parts of this code
  and is acknowledged here and in the source comments, as required by the brief.

## Licence

Coursework project – not licensed for redistribution.
