import { GAME_NAME, STUDIO } from '../core/brand';

/**
 * Credits for Settings → Credits: every third-party track, sound, model and font in the game, with its author and
 * licence. CC-BY and CC-BY-SA need exactly this (title, author, licence, link). Keep it in step with
 * `public/CREDITS.txt` whenever an asset is added or swapped.
 */
type Credit = [what: string, title: string, author: string, licence: string, url: string];

const OGA = 'https://opengameart.org/content/';

const MUSIC: Credit[] = [
  ['Chase music', 'Chase!', 'Wolfgang_', 'CC0', `${OGA}chase`],
  ['Chase music', 'Cyber Runner', 'Luis Zuno (ansimuz)', 'CC0', `${OGA}cyber-runner-music`],
  ['Chase music', 'Vice Police', 'Tausdei', 'CC-BY 3.0', `${OGA}vice-police`],
  ['Garage music', 'Lunar Strings', 'Fato_Shadow_Music', 'CC-BY 4.0', `${OGA}lunar-strings-chill-trance`],
];

const SOUNDS: Credit[] = [
  ['Buttons', 'Interface Sounds', 'Kenney', 'CC0', `${OGA}interface-sounds`],
  ['Settings clicks', '51 UI sound effects', 'Kenney', 'CC0', `${OGA}51-ui-sound-effects-buttons-switches-and-clicks`],
  ['Buy, cash', '12 Coin Sound Effects', 'StarNinjas', 'CC0', `${OGA}12-coin-sound-effects`],
  ['Crash, takedown', 'Crash Collision', 'qubodup', 'CC0', `${OGA}crash-collision`],
  ['Hits, pebble bumps', '75 CC0 breaking / falling / hit sfx', 'rubberduck', 'CC0', `${OGA}75-cc0-breaking-falling-hit-sfx`],
  ['Takedown, bomb, power-up', '50 CC0 retro / synth SFX', 'rubberduck', 'CC0', `${OGA}50-cc0-retro-synth-sfx`],
  ['Splash', '40 CC0 water / splash / slime SFX', 'rubberduck', 'CC0', `${OGA}40-cc0-water-splash-slime-sfx`],
  ['Drift squeal', 'Car tire squeal skid loop', 'qubodup', 'CC-BY 3.0', `${OGA}car-tire-squeal-skid-loop`],
  ['Engines', 'racing car engine sound loops', 'domasx2', 'CC0', `${OGA}racing-car-engine-sound-loops`],
  ['Helicopter', 'Helicopter Sounds', 'aquinn', 'CC0', `${OGA}helicopter-sounds`],
  ['Police siren', 'Sirens and Alarm Noise', 'aquinn', 'CC0', `${OGA}sirens-and-alarm-noise`],
  ['Crate smash', '35 wooden cracks/hits/destructions', 'Independent.nu', 'CC0', `${OGA}35-wooden-crackshitsdestructions`],
  ['Level up', 'Level up sound effects ("glassbell")', 'bart', 'CC-BY 3.0', `${OGA}level-up-sound-effects`],
  ['New checkpoint', 'Stunt Rally sounds ("lap")', 'Calinou and the Stunt Rally team', 'CC-BY-SA 3.0', `${OGA}stunt-rally-sounds`],
];

const ART: Credit[] = [
  ['Cars, cones, debris', 'Car Kit', 'Kenney (kenney.nl)', 'CC0', 'https://kenney.nl/assets/car-kit'],
  ['Trees, rocks, plants', 'Nature Kit', 'Kenney (kenney.nl)', 'CC0', 'https://kenney.nl/assets/nature-kit'],
  ['Font', 'Saira Condensed', 'The Saira Project Authors (Omnibus-Type)', 'SIL Open Font License 1.1', 'https://fonts.google.com/specimen/Saira+Condensed'],
  ['Police radio voices', 'eSpeak NG with the MBROLA us2 / us3 voices', 'eSpeak NG authors; Faculté Polytechnique de Mons / BaBel Technology', 'GPL (eSpeak NG)', 'https://github.com/espeak-ng/espeak-ng'],
];

const LICENCE_URL: Record<string, string> = {
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC-BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC-BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC-BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'SIL Open Font License 1.1': 'https://openfontlicense.org',
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function list(items: Credit[]): string {
  return `<ul>${items
    .map(([what, title, author, licence, url]) => {
      const lic = LICENCE_URL[licence] ? `<a href="${LICENCE_URL[licence]}">${esc(licence)}</a>` : esc(licence);
      return `<li><b>${esc(what)}:</b> <a href="${url}">${esc(title)}</a> by ${esc(author)} (${lic})</li>`;
    })
    .join('')}</ul>`;
}

export function creditsHtml(): string {
  return `
<p class="pp-lead">${GAME_NAME} is made by ${STUDIO}. Thanks to everyone who shares their work for free.</p>
<h2>Music</h2>${list(MUSIC)}
<h2>Sound effects</h2>${list(SOUNDS)}
<p>Sounds and music cut, trimmed and levelled for the game. Our cut of the new-checkpoint sound is shared under
CC-BY-SA 3.0 too. The turbo, spikes, star, busted, jump, shield and missed-checkpoint sounds are made in code for this game.</p>
<h2>Art and voices</h2>${list(ART)}
<p>Models repainted in code for this game. Everything else (the world, icons, effects) is made in code for this game.</p>`;
}
