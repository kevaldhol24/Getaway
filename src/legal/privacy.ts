import { CONTACT_EMAIL, GAME_NAME, PRIVACY_URL, STUDIO } from '../core/brand';
import { TEL_KEEP_DAYS } from '../net/telemetry';

/**
 * The privacy policy, written once and shown in two places: Settings → Privacy in the game, and the public page
 * `privacy.html` (filled in at build time by vite.config.ts, so it's plain HTML for the Play Store and portals).
 * Keep it true to what the game does: `src/core/Telemetry.ts` (what's sent), `src/net/telemetry.ts` (the events),
 * `server/` (what's kept and for how long). Change the date when the words change.
 */
export const PRIVACY_UPDATED = '11 December 2026';

export function privacyHtml(): string {
  const mail = CONTACT_EMAIL ? `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>` : '';
  return `
<p class="pp-lead">${GAME_NAME} is a game by ${STUDIO}. You don't need an account to play, and we never ask for your name,
email or anything else about you. This policy says what the game keeps, what it sends and how to turn it off or delete it.</p>
<p class="pp-date">Last updated ${PRIVACY_UPDATED}</p>

<h2>The short version</h2>
<ul>
<li>Your progress and settings stay on your device.</li>
<li>The game sends anonymous play statistics (how runs go, how smoothly it runs, errors) to help us balance and fix it.
They are tied to a random number the game makes up, never to you. You can turn them off and delete them in Settings → Privacy.</li>
<li>No ads, no in-app purchases, no tracking, no selling or sharing of data.</li>
</ul>

<h2>What stays on your device</h2>
<p>Your progress (cash, level, cars, upgrades, worlds, missions), your settings, the latest game tuning, a random stats ID
and any statistics waiting to be sent. They are kept in your browser's or the app's local storage and are deleted when you
clear the site's data or uninstall the app. Settings → Progress → Start over wipes your progress.</p>

<h2>Anonymous play statistics</h2>
<p>When "Share anonymous play stats" is on (Settings → Game; on by default), the game sends these to our server:</p>
<ul>
<li>A random install ID and session ID that the game makes up. They are not your device ID, advertising ID or any account.</li>
<li>The game's version, where it's played (web, Android or a game site), and your level and cash.</li>
<li>What happens in the game: runs started and ended (how long, how they ended, checkpoints, score), power-ups taken,
cash earned and spent, levels reached, cars and worlds picked, settings changed.</li>
<li>How well it runs: whether the screen is touch, screen size, the graphics chip's name, rough memory and processor
count, the graphics setting and the frame rate.</li>
<li>Error reports: the error message and where in the game's code it happened.</li>
</ul>
<p>The game never sends your name, email, contacts, location, photos, advertising ID, device identifiers or anything you type.</p>
<p>We use them only to make the game better: to find what's too hard or too easy, fix crashes and keep it smooth on phones.
We don't sell them, use them for advertising or share them with anyone.</p>

<h2>Where it's kept and for how long</h2>
<p>Statistics are kept on our server at Cloudflare and deleted automatically after ${TEL_KEEP_DAYS} days. Like every website,
our server and the web hosting (GitHub Pages) see your internet (IP) address when the game talks to them; we don't keep it with
your statistics. Everything is sent over an encrypted connection (HTTPS).</p>
<p>The game also downloads a small tuning file from our server when it starts (prices and balance numbers). That request
carries nothing about you.</p>

<h2>Your choices</h2>
<ul>
<li><b>Turn it off:</b> Settings → Game → Share anonymous play stats → Off. Nothing more is sent, and statistics waiting on your device are deleted.</li>
<li><b>Delete it:</b> Settings → Privacy → Delete my stats removes everything our server keeps for your stats ID, and the game
starts a new, unlinked ID.${mail ? ` You can also email us your stats ID (shown in Settings → Privacy) and we'll delete it.` : ''}</li>
</ul>

<h2>Game sites</h2>
<p>If you play ${GAME_NAME} on a game website (such as CrazyGames, Poki or Playgama), that website may collect its own data
and show its own ads under its own privacy policy, which applies to you there as well as this one.</p>

<h2>Children</h2>
<p>${GAME_NAME} is made for everyone. Because it collects no personal information, it collects none from children either.
If you're a parent and want your child's statistics deleted, use Delete my stats in the game${mail ? ' or email us' : ''}.</p>

<h2>Changes</h2>
<p>If the game starts collecting anything new (for example if we add ads), we'll update this policy before that version
comes out and change the date above. The latest version is always at <a href="${PRIVACY_URL}">${PRIVACY_URL}</a>.</p>

<h2>Contact</h2>
<p>${mail ? `${STUDIO}: ${mail}` : `${STUDIO}: write to us through the store page or game site where you got ${GAME_NAME}.`}</p>
`;
}
