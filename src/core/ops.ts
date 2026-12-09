/**
 * The ops Worker (`server/`, deployed to Cloudflare by `.github/workflows/ops-deploy.yml`): anonymous play statistics
 * go to its `/events`, the live tuning comes from its `/config`, and the admin page is its `/admin`.
 * `VITE_OPS_URL` overrides the address (empty string = no ops at all).
 */
export const OPS_URL: string = (import.meta.env.VITE_OPS_URL as string | undefined) ?? 'https://getaway-ops.keval-dhol08.workers.dev';
