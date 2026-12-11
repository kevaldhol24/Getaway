# Getaway ops Worker

A Cloudflare Worker with one SQLite Durable Object (`Ops`), adapted from Fart Rafting's relay:

- `POST /events`: anonymous play statistics from the game (`src/core/Telemetry.ts`; event list in `src/net/telemetry.ts`).
- `POST /forget`: deletes one install's statistics (`{ id, key }`), the game's Settings → Privacy → Delete my stats.
- `GET /config`: the live tuning in use (`src/net/config.ts`), cached a minute. The game applies it between runs.
- `/admin`: the admin page (Overview, Runs, Economy, Tech, Tuning, History). Its API needs the `ADMIN_KEY` secret.

## Deploy (from the cloud, no local tools)

`.github/workflows/ops-deploy.yml` runs on a push to the `deploy/ops` branch (`git push origin HEAD:deploy/ops`) or
from the Actions tab. It needs three repository secrets (Settings → Secrets and variables → Actions):

- `CLOUDFLARE_API_TOKEN`: a token with "Workers Scripts: Edit" (the same kind Fart Rafting uses);
- `CLOUDFLARE_ACCOUNT_ID`;
- `ADMIN_KEY`: the admin page's password, 16+ characters.

The game sends to `https://getaway-ops.keval-dhol08.workers.dev` (`src/core/ops.ts`; `VITE_OPS_URL` overrides it).

Free-plan budget: events are capped per install and per day (`TEL_PER_INSTALL_DAY`, `TEL_ALL_DAY`) and kept
`TEL_KEEP_DAYS` days.
