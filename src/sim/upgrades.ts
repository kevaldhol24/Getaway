import type { Card, Run, UpgradeId, WeaponId } from './state';
import { UPGRADE_MAX_LEVEL } from './Tuning';

/** What each upgrade is called and what it does, for the level-up cards. */
export const UPGRADES: Record<UpgradeId, { name: string; kind: 'weapon' | 'boost'; about: string; perLevel: string; colour: string; icon: string }> = {
  gun: { name: 'Roof gun', kind: 'weapon', about: 'Shoots the nearest police car', perLevel: 'Faster, harder; twin barrels at level 3', colour: '#ffb020', icon: 'G' },
  oil: { name: 'Oil slick', kind: 'weapon', about: 'Drops oil behind; police spin out', perLevel: 'Bigger slicks, dropped more often', colour: '#3a3f55', icon: 'O' },
  mines: { name: 'Mines', kind: 'weapon', about: 'Drops mines that pop chasers into scrap', perLevel: 'Bigger blasts, more mines out', colour: '#e8463c', icon: 'M' },
  emp: { name: 'EMP pulse', kind: 'weapon', about: 'Stuns every police car near you', perLevel: 'Wider, longer, more often', colour: '#3fb8ff', icon: 'E' },
  armour: { name: 'Armour', kind: 'boost', about: 'Take 10% less damage per level', perLevel: '-10% damage taken', colour: '#8c96a8', icon: 'A' },
  magnet: { name: 'Magnet', kind: 'boost', about: 'Grab coin bags from further away', perLevel: '+30% pickup range', colour: '#c46bff', icon: 'U' },
  turbo: { name: 'Turbo', kind: 'boost', about: 'Higher top speed', perLevel: '+6% speed', colour: '#30d07a', icon: 'T' },
};

export const ALL_UPGRADES = Object.keys(UPGRADES) as UpgradeId[];
export const WEAPON_IDS: WeaponId[] = ['gun', 'oil', 'mines', 'emp'];

/** Three cards for a level-up: new weapons more likely early, upgrades of owned ones more likely later. */
export function dealCards(run: Run): Card[] {
  const pool = ALL_UPGRADES.filter((id) => (run.owned[id] ?? 0) < UPGRADE_MAX_LEVEL);
  const weights = pool.map((id) => {
    const lvl = run.owned[id] ?? 0;
    const isNew = lvl === 0;
    const weapon = UPGRADES[id].kind === 'weapon';
    if (isNew) return weapon ? (run.level < 6 ? 3 : 1.5) : 1.2;
    return 1 + run.level * 0.15;
  });
  const cards: Card[] = [];
  for (let n = 0; n < 3 && pool.length; n++) {
    const total = weights.reduce((a, b) => a + b, 0);
    let pick = run.rng() * total;
    let i = 0;
    while (pick > weights[i] && i < pool.length - 1) pick -= weights[i++];
    const id = pool.splice(i, 1)[0];
    weights.splice(i, 1);
    cards.push({ id, level: (run.owned[id] ?? 0) + 1 });
  }
  return cards;
}

/** Takes a card: owns or levels up that upgrade, then deals the next level-up's cards if another is waiting. */
export function chooseCard(run: Run, index: number): void {
  if (run.mode !== 'levelup') return;
  const card = run.cards[index];
  if (!card) return;
  run.owned[card.id] = card.level;
  run.pendingLevels--;
  if (run.pendingLevels > 0) run.cards = dealCards(run);
  else {
    run.cards = [];
    run.mode = 'playing';
  }
}
