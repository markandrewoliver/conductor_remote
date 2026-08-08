# Conductor Console

A browser console for [Conductor](https://www.conductor.build) — manage your
projects, workspaces and agent chats, and schedule messages to send later. It
talks directly to the [Conductor v0 API](https://www.conductor.build/docs/api)
from your browser and ships as a static site you can host on **GitHub Pages**.

- 🔑 Sign in with your Conductor API key (with in-app instructions for finding it)
- 🗂️ Browse **projects → workspaces → chats** in a sidebar, chat on the right
- 💬 Send prompts to agents and stream their replies (via polling)
- 🕑 Schedule a message to be sent at a set time, in your timezone
- ⚙️ A profile to update your API key, timezone, and default agent/model
- 🆕 Create new workspaces and chats (pick agent, model, and effort)

There is **no backend**. Everything runs in your browser; your API key and
settings are stored in `localStorage` and sent only to Conductor.

## Screenshot layout

```
┌───────────────────────────────────────────────────────────┐
│ 🎼 Conductor Console            🕑 Scheduled   ⚙️ Profile   │
├──────────────┬────────────────────────────────────────────┤
│ Projects     │  project / workspace                        │
│ ▾ 📁 acme    │  my-chat                    [Idle]          │
│  ▾ 🗂 fix-bug │  ┌──────────────────────────────────────┐  │
│    💬 chat 1  │  │  agent · Aug 8, 2:14 PM               │  │
│    💬 chat 2  │  │  Here's the plan…                     │  │
│  ▸ 🗂 feature │  └──────────────────────────────────────┘  │
│ ▸ 📁 website │  [ message the agent…            ] [Send]   │
└──────────────┴────────────────────────────────────────────┘
```

## Getting started (local)

Requires Node 18+.

```bash
npm install
npm run dev      # start the dev server (http://localhost:5173)
npm run build    # type-check + production build into dist/
npm run preview  # preview the production build
```

Then open the app and paste your Conductor API key. You can create one at
[app.conductor.build/users/api-keys](https://app.conductor.build/users/api-keys)
(a Conductor Pro account is required).

## Deploying to GitHub Pages

This repo includes a GitHub Actions workflow
(`.github/workflows/deploy.yml`) that builds the app and publishes it to
GitHub Pages on every push to `main`.

1. Push this repository to GitHub.
2. In the repo, go to **Settings → Pages** and set **Source** to
   **GitHub Actions**.
3. Push to `main` (or run the workflow manually from the **Actions** tab).

The build uses a relative asset base (`base: "./"` in `vite.config.ts`), so it
works at any Pages URL — `https://<user>.github.io/<repo>/` — without extra
configuration.

## How it maps to the Conductor API

The client (`src/api/conductor.ts`) targets `https://api.conductor.build/v0`
and authenticates with `Authorization: Bearer <key>`.

| UI                         | Endpoint(s)                                             |
| -------------------------- | ------------------------------------------------------- |
| Sign in / profile identity | `GET /me`                                               |
| Projects list              | `GET /projects`                                         |
| Workspaces under a project | `GET /projects/{id}/workspaces`                         |
| Chats under a workspace    | `GET /workspaces/{id}/sessions`                         |
| Open a chat / transcript   | `GET /sessions/{id}/messages` (paged, polled with `after`) |
| Agent status pill          | `GET /sessions/{id}/status` (`idle` / `working` / `error`) |
| Send / schedule a message  | `POST /sessions/{id}/messages`                          |
| Stop the agent             | `POST /sessions/{id}/cancel`                            |
| New workspace              | `POST /workspaces` (with `agent` + `model`)             |
| New chat                   | `POST /sessions`                                        |

Agents (`claude`, `codex`, `cursor`, `acp`) and their model ids are enumerated
from the OpenAPI contract in `src/lib/models.ts`; a model must match its agent
or the API returns a 400. The transcript renderer is deliberately defensive —
message `content` is unspecified in the beta contract, so it extracts text
from the common shapes and falls back to raw JSON for anything unexpected.

## Design notes & limitations

This app is intentionally **static / browser-only** so it can live on GitHub
Pages with zero infrastructure. That comes with trade-offs you should know:

- **Your API key lives in the browser.** It's kept in `localStorage` and sent
  only to `api.conductor.build`. Sign out to erase it from the device. Don't
  use this on a shared/public computer.
- **Scheduling runs only while the app is open.** With no server there's no
  cron; the in-app scheduler sends due messages while a tab is open. Anything
  that came due while the app was closed is sent the next time you open it.
- **CORS.** A static page can only call the Conductor API if the API allows
  the page's origin. If your browser blocks the request, set a **CORS proxy
  prefix** in the login screen or your profile (it's prepended to every API
  URL). If you need guaranteed scheduling and no CORS worries, host the static
  frontend but route API calls through a small proxy/serverless function.

The Conductor API is in **beta** and response shapes may change; if a field
moves, the defensive rendering keeps the app usable while you update the types
in `src/types.ts`.

## Project structure

```
src/
  api/conductor.ts        Typed Conductor v0 API client (defensive errors)
  state/AppContext.tsx    Auth, profile, and schedules (localStorage-backed)
  hooks/useScheduler.ts   In-browser scheduler loop
  lib/                    models, timezones, storage, error helpers
  components/             Login, Sidebar, ChatView, Composer, modals, Profile
```

## License

[MIT](./LICENSE)
