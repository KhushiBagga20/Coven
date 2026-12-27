<div align="center">

# COVEN

**A clubhouse for your people.**

Make a space, make your card, and take a seat. Play, watch, listen and study with everyone at the same table.

</div>

---

COVEN is a redesign of [Huddle](https://github.com/tzxh45dhff-art/Huddle) and runs on its server, games and realtime code.

## Inside

- **Spaces** for friends, couples, study groups, families, project teams, gaming crews and creators. Private by default; an open one is listed under Open spaces.
- **Your card**: a chess piece on a playing card. Pick the piece, colours, robe and weave; it is saved to your account and is how friends see you everywhere.
- **Watch** YouTube, direct links and uploads in sync. **Listen** to a shared queue with timed lyrics. **Study** with a shared timer, documents, coding problems and whiteboards you all write on at once.
- **Chat, voice and video**, emotes, things to throw at each other, and a pet.

## The games

| Game | The idea |
| --- | --- |
| **Mafia** | Hidden roles, night moves, discussion, and votes in a cinematic mystery. |
| **Somewhere** | Explore a Street View location and guess where you are. Play classic rounds or a duel. |
| **Draw & Guess** | Draw a word while everyone races to guess it. Includes custom words and drawing tools. |
| **Pen Fight** | Flick your pen across a classroom desk. Challenge a friend, pass and play, or practise solo. |
| **Live Trivia** | Race through questions, use power-ups, and see the answers revealed together. |
| **Guess the Song** | Recognise tracks from short clips across different music categories. |
| **Truth or Dare** | Pick your comfort level and let the room take turns. |
| **How Well Do You Know Me?** | Predict a friend's answers and find out how well you know them. |

## Getting started

You need **Node.js 22.12 or newer**, npm, and a recent browser with WebGL support for the 3D scenes. The server uses SQLite through Prisma.

**1. Install both halves.**

```bash
npm run setup
```

**2. Create the backend configuration.**

```bash
cp backend/.env.example backend/.env
```

Set a fresh `JWT_SECRET` in `backend/.env` before exposing the app. The example also documents the database, port, allowed origins, and optional integrations. Keep `.env` files and credentials out of Git.

**3. Prepare the database and start both services.**

```bash
npm --prefix backend run generate
npm --prefix backend run db:push
npm run dev
```

Open **http://localhost:5173**. To have some company while you look around, `npm run seed` makes a few local test accounts and spaces, and `npm run seed -- --stay` keeps three friends in one of them. The API defaults to **http://localhost:4000**. Vite proxies the API and Socket.IO during local development.

> **Already running a server?** Use a separate port and a separate test database for experiments so you don't interrupt an existing room or overwrite its data.

## Configuration

Most integrations are optional and live in `backend/.env`; see [`backend/.env.example`](backend/.env.example) for the complete list. Features that require a provider need the corresponding credentials and may incur provider charges.

| Feature | Configuration | Where |
| --- | --- | --- |
| **Somewhere: map and Street View** | `VITE_GOOGLE_MAPS_API_KEY` | `frontend/.env`; browser key restricted to your website referrers and Maps JavaScript API. |
| **Somewhere: location lookup** | `GOOGLE_MAPS_SERVER_KEY` | `backend/.env`; separate server key restricted to Street View Static API. |
| **AI study tools** | `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY` and deployment settings | `backend/.env`; embeddings and speech can use separate resources. |
| **YouTube search** | `YOUTUBE_API_KEY` | `backend/.env`; pasted YouTube links work without search. |
| **Calls across networks** | `METERED_API_KEY` + `METERED_DOMAIN`, or `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` | `backend/.env`; a TURN relay helps when direct connections cannot be established. |
| **Cloud video storage** | `R2_*` settings | `backend/.env`; without R2, uploads are served locally. |
| **Split frontend/API** | `VITE_API_URL`, `CLIENT_ORIGIN`, and `CROSS_SITE` | Frontend and server environments; configure allowed origins and HTTPS deliberately. |

A browser Maps key is visible to the browser by design, so apply API and referrer restrictions. Never put a server key into frontend code or commit real credentials.

## How it works

```text
                  ┌───────────────────────────────────┐
                  │        React + Vite frontend      │
                  │ Watch · Listen · Play · Study     │
                  └───────────────┬───────────────────┘
                                  │ HTTPS + Socket.IO
                  ┌───────────────▼───────────────────┐
                  │       Express + TypeScript        │
                  │ Rooms · sync · games · services   │
                  └───────────────┬───────────────────┘
                                  │ Prisma
                  ┌───────────────▼───────────────────┐
                  │              SQLite               │
                  └───────────────────────────────────┘
```

- **Shared playback:** clients measure their clock offset against the server and correct drift so the room stays together.
- **Realtime games:** the server manages game state, turns, timers, and per-player views. Pen Fight shots are simulated on the server and replayed on each screen.
- **Study and coding:** study tools use configured AI services; Python and JavaScript can run in the browser, while other languages can use the configured judge.
- **Calls:** WebRTC carries media; the room socket handles signalling, with an optional TURN relay for difficult network paths.

## Pages and routes

| Address | What it shows |
| --- | --- |
| `/` | The front door |
| `/signin`, `/signup` | Sign in and create an account |
| `/r/:code` | An invite link. Lets you in, after signing in |
| `/dashboard` | Home: your spaces, and who is in them |
| `/games`, `/commons`, `/card` | All the games, open spaces, and your card |
| `/dashboard/:roomId` | Inside a space |
| `/dashboard/:roomId/:activity` | A space with Watch, Listen, Play or Study open |

The dashboard routes are nested inside a protected layout route (`RequireAuth`), and the room and activity are dynamic parts of the address.

## Testing

```bash
npm test                      # both
npm --prefix frontend test    # Jest + React Testing Library
npm --prefix backend test     # Node's test runner
```

- **Unit:** form validation, address building.
- **Component and UI:** the sign-in form and the number picker, driven by typing and clicking.
- **Integration:** the router, the sign-in guard and the dynamic routes together; the API client's success and failure paths.
- **Server:** game rules, sockets, rate limits, uploads and more.

## Project map

```text
frontend/                What people see. Deploy this folder to Vercel.
  src/features/          Rooms, games, watch, music, study, pets and more
  src/components/        Shared interface components
  src/lib/               API, socket, routes, configuration and shared helpers
  src/pages/             One component per route
  extension/             Companion browser extension
  tests/                 Frontend tests
backend/                 The server that keeps every room in step
  src/games/             Party-game rules and Pen Fight physics
  src/sockets/           Realtime gateways
  src/services/          Media, AI, judge, storage and room services
  prisma/                Database schema
  test/                  Backend tests
```

Pen Fight's rules are in `backend/src/games` and the page replays the same ones, through the `@backend` import.


## Running it for real

The frontend is on Vercel (project root: `frontend`). The backend needs a machine that stays on; `backend/start-server.sh` runs it on Linux.

**Taking over from Huddle, on the same machine.** Accounts, passwords, spaces and uploads carry over, and nobody is signed out.

1. Stop Huddle with Ctrl+C in its terminal.
2. Get COVEN next to it and bring the data across. Huddle's folder is only read, never changed.

   ```bash
   git clone https://github.com/KhushiBagga20/Coven.git
   cd Coven/backend
   ./move-from-huddle.sh /path/to/Huddle
   ./start-server.sh
   ```

3. In Vercel, set `VITE_API_URL` to the `https://` address the script prints, and redeploy.

To go back, stop COVEN and start Huddle again. Anything people did in COVEN in between stays in COVEN.

**Updating it.** Stop it, `git pull`, and run `./start-server.sh` again. It backs up the database and adds any new tables itself.

**A second drive.** If the machine has a small fast drive and a big slow one, put `COLD_DIR=/path/on/the/big/drive` in `backend/.env`. On its next start the script moves uploads, database backups and old logs there, checking each copy before removing the original, and leaves the database, code and caches on the fast drive. If the big drive is ever missing, the server says so and starts without it.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the frontend and backend together. |
| `npm run build` | Typecheck and build both. |
| `npm run lint` | Run Oxlint on the frontend. |
| `npm test` | Run every test. |
| `npm run seed` | Make local test accounts and spaces. |
| `npm --prefix frontend run size` | Check the first-load size budget after a build. |
| `npm --prefix backend run db:studio` | Open Prisma Studio. |
| `bash backend/start-server.sh` | Run the backend around the clock on Linux, with a tunnel. |

## Credits

The people are [Open Peeps](https://www.openpeeps.com) by Pablo Stanley (CC0), by way of
[react-peeps](https://github.com/CeamKrier/react-peeps) by Emre Çakır (MIT). The notice is in
`frontend/src/features/people/art/LICENSE.txt`.

---

<div align="center">

**Made for the people you want in the room.**

<sub>COVEN · Watch together. Listen together. Play together. Study together.</sub>

</div>
