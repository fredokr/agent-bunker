# Contributing

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

## Before you start

- **Bugs and small fixes:** open a pull request directly.
- **Bigger changes** (a new feature, a new theme, a change to the server or the protocol):
  open an issue first, so we can agree on the approach before you put in the work.
- **Security problems:** do not open a public issue. See [SECURITY.md](SECURITY.md).

## Setup

Node 22.18 or newer.

```bash
npm install
npm run dev          # server + Vite with hot reload
```

Open the page with `?demo=auto` to get simulated operators without running any agent.

## Before you open a pull request

```bash
npm run typecheck
npm run build
```

CI runs both, plus a short server test, on every pull request. A first-time contributor's
run waits for a maintainer's approval: that is GitHub's default, not a judgement.

## What we look for

- **One change per pull request.** Unrelated fixes go in separate ones; they are easier to
  review and to revert.
- **The bunker stays the default** and keeps looking and behaving as it does on `main`.
- **Privacy by design.** BUNKER never sends anything anywhere: no analytics, no telemetry,
  no fonts or scripts from a CDN, no external images. Everything is generated in the browser.
- **Agent output is untrusted.** Messages, tool calls and paths come from the agents: show
  them with `textContent`, or escape them before they go into HTML.
- **Screenshots use simulated data** (`?demo`), never your real sessions, file paths or
  project names. Check them for embedded metadata.
- **Original art and text only:** no real brands, teams, people, logos or trademarks.
- **Zero runtime dependencies besides `ws`.** A new dependency needs a good reason.
- **Style:** follow the code around you. Comments explain why, in plain English.

## Review and merge

A maintainer reviews every pull request, may ask for changes, and merges with
**Squash and merge**: your pull request becomes one commit on `main`, credited to you.

By contributing, you agree that your work is released under the [MIT License](LICENSE).
