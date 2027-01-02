import { controls, requestGyro, setControls } from './economy';
import { XP_PER_LEVEL } from './economy';
import { MAX_ACCOUNTS } from './types';
import {
  BUNDLES, CASES, CATALOG, GOLD_PASS_PRICE, MAX_STICKERS, PASS_LEVELS, PASS_NAME, PASS_ONLY_CASES, QUESTS, SKINS, isBound, passRewards, canStatTrak, caseContents, customPromos, formatPattern, getSkin, itemTitle, levelReward, marketRefreshIn, odds,
  patternTransform, priceDeltaOf, priceOf, rewardLabel, skinTitle, stockOf,
} from './economy';
import type { Bundle, Economy, PassItem, PassTrack, QuestId } from './economy';
import { redeemCode } from './dev';
import {
  AVATARS, FRAMES, NICKNAME_MAX, SEASONS,
  BUY_COLUMNS, BUY_GRENADES, CHARMS, CRAFT_COST, CROSSHAIR_COLORS, DISMANTLE_YIELD, FRAGMENT_PRICES, GRENADES, HUD_BUTTONS, KILL_FLAG_LABELS, KIND_LABELS,
  LAYOUT_SCALE, MODES, RANKED_MODES, PATTERN_STYLE_LABELS, RARITIES, RARITY_COLORS, SIDES, WEAPONS, kdRatio, sideOfTeam,
} from './types';
import type { AvatarId, FrameId, SeasonId } from './types';
import type {
  ButtonLayout, CaseDef, CaseResult, CharmId, CharmShape, Crosshair, CrosshairColor, GameMode, GrenadeId,
  HudButtonId, HudLayout, Item, KillEvent, KillFlag, ModeDef, PatternStyle, Quality, Rarity, Side, Skin, WeaponId,
  Slot,
} from './types';

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

export interface HudState {
  hp: number;
  ammo: number;
  reserve: number;
  weapon: WeaponId;
  scoreA: number;
  scoreB: number;
  time: number;
}

/** срабатывает в момент касания, не дожидаясь click (на iPhone он теряется, пока другой палец на джойстике) */
function onPress(el: HTMLElement, fn: () => void): void {
  el.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    fn();
  });
  // без touchend по умолчанию iOS не пришлёт второй «призрачный» click
  el.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
}

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** участник матча для меню паузы и закупки */
export interface RosterEntry {
  name: string;
  side: Side;
  you: boolean;
  alive: boolean;
  kills: number;
  weapon: WeaponId;
}

// ---------- иконки ----------
/** [корпус, узор, тёмные детали] */
const SHAPES: Record<WeaponId, [string, string, string]> = {
  akr: ['M4 16L24 14H68V23H40L36 25H24L6 30Z', 'M27 16H39V21H27ZM52 16H66V21H52Z', 'M68 16H96V19H68ZM46 23H55Q57 31 64 35L56 38Q48 32 46 23ZM32 24H39L36 34H29Z'],
  akr12: ['M3 14H22L26 13H70V23H26L22 26H6Z', 'M30 15H44V21H30ZM52 15H68V21H52Z', 'M70 16H97V19H70ZM44 23H53L60 37L51 39ZM30 23H37L34 34H27ZM40 9H58V13H40Z'],
  m4: ['M4 15H22L26 13H66V23H26L22 21L6 27Z', 'M48 15H66V21H48ZM8 17H20V20H8Z', 'M66 16H96V19H66ZM32 9H52V13H32ZM42 23H51V37H42ZM30 23H37L34 33H27Z'],
  m4a1: ['M4 15H22L26 13H62V23H26L22 21L6 27Z', 'M44 15H60V21H44Z', 'M62 14H92V21H62ZM42 23H51V36H42ZM30 23H37L34 33H27ZM34 9H48V13H34Z'],
  m16: ['M2 15L24 13H74V22H26L4 27Z', 'M50 15H72V20H50Z', 'M74 16H99V19H74ZM34 8H60L64 13H30ZM44 22H52L55 34H47ZM30 23H37L34 33H27Z'],
  val: ['M4 15L26 13H52V23H28L24 28L6 30Z', 'M30 15H50V20H30Z', 'M52 13H96V22H52ZM40 23H50V33H40ZM30 23H37L34 34H27ZM32 7H52V13H32Z'],
  awm: ['M2 17L26 15H66V23H34L30 31H22L24 24L3 31Z', 'M8 20L22 18V22L8 25ZM42 17H62V21H42Z', 'M66 17H99V20H66ZM28 6H62V12H28ZM36 12H40V15H36ZM52 12H56V15H52ZM42 23H52V30H42Z'],
  deagle: ['M22 9H80V20H22Z', 'M27 11H52V14H27ZM58 11H76V14H58Z', 'M30 20H62V24H46L41 38H28L33 24H30ZM80 11H84V15H80Z'],
  fiveseven: ['M26 11H74L78 20H26Z', 'M32 13H68V16H32Z', 'M32 20H62L60 24H46L42 37H30L35 24Z'],
  usp: ['M26 11H68V20H26Z', 'M30 13H48V17H30Z', 'M68 12H90V19H68ZM32 20H60V24H45L41 37H29L34 24Z'],
  g22: ['M28 11H74V19H28Z', 'M56 13H70V16H56Z', 'M32 19H68V24H46L42 37H29L35 24H32Z'],
  tec9: ['M22 12H66V22H22Z', 'M26 14H46V20H26Z', 'M66 14H88V20H66ZM52 22H60L62 38H53ZM28 22H36L32 36H24Z'],
  mac10: ['M24 10H70V23H24Z', 'M28 13H50V19H28Z', 'M70 14H82V19H70ZM42 23H52V39H42ZM8 12H24V15H12V24H8Z'],
  mallard: ['M2 18L26 14H58V23H30L6 31Z', 'M36 16H56V21H36Z', 'M58 14H96V18H58ZM58 20H88V23H58ZM64 19H78V27H64ZM32 23H39L36 33H29Z'],
  p350: ['M28 10H74V20H28Z', 'M31 12H62V15H31Z', 'M32 20H60V24H46L42 37H29L35 24H32Z'],
  ump45: ['M22 12H72V23H22Z', 'M30 14H60V18H30Z', 'M72 14H84V19H72ZM48 23H57V39H48ZM30 23H37L34 34H27ZM6 13H22V17H10V26H6Z'],
  fabm: ['M3 17L28 13H58V22H32L8 31Z', 'M38 15H54V20H38Z', 'M58 13H95V18H58ZM58 19H88V24H58ZM62 24H78V28H62ZM34 22H41L38 33H31Z'],
  spas: ['M14 13H62V23H14Z', 'M44 15H60V20H44Z', 'M62 13H96V18H62ZM62 20H86V26H62ZM30 23H37L34 35H27ZM4 10H14V13H8V25H4Z'],
  m60: ['M4 15H24L28 12H70V23H28L22 27H6Z', 'M34 15H62V20H34Z', 'M70 16H99V19H70ZM42 23H58V35H42ZM30 23H37L34 34H27ZM82 19L78 32H81L85 19Z'],
  m110: ['M3 15H22L26 13H68V23H30L6 28Z', 'M40 16H64V20H40Z', 'M68 16H99V19H68ZM34 6H60V11H34ZM40 11H43V13H40ZM52 11H55V13H52ZM46 23H55V33H46ZM30 23H37L34 34H27Z'],
  butterfly: ['M48 17H86L96 20L86 23H48Z', 'M52 19H84V21H52Z', 'M4 8L46 16V20L3 13ZM4 32L46 24V20L3 27ZM46 16H50V24H46Z'],
  karambit: ['M40 18Q66 2 90 24Q70 14 48 28Z', 'M50 17Q68 9 82 19Q66 14 52 22Z', 'M28 22L42 17L49 28L35 33ZM20 24a8 8 0 1 0 .1 0ZM20 28a4 4 0 1 1-.1 0Z'],
  m9: ['M38 16H78L96 18L84 26H38Z', 'M44 18H74V21H44Z', 'M8 17H34V25H8ZM34 11H39V30H34ZM4 16H8V26H4Z'],
  sting: ['M38 18L96 20L38 25Z', 'M42 20L78 21L42 23Z', 'M12 17H34V25H12ZM34 13H38V29H34ZM6 21a4 4 0 1 0 8 0a4 4 0 1 0-8 0Z'],
  daggers: ['M34 12L62 4L48 18ZM34 28L62 36L48 22Z', 'M39 13L56 8L47 16ZM39 27L56 32L47 24Z', 'M16 8H34V16H16ZM16 24H34V32H16ZM10 8H16V32H10Z'],
  jkommando: ['M36 15H74Q92 16 96 12Q92 27 72 26H36Z', 'M42 19H72V22H42Z', 'M10 16H32V26H10ZM32 11H36V30H32Z'],
  famas: ['M6 15L30 13H68L74 17V23H52L46 25H8Z', 'M34 15H62V20H34Z', 'M74 17H96V20H74ZM30 7H60V10H56V13H52V10H38V13H34V10H30ZM50 23H58L60 35H52ZM30 23H37L35 33H28Z'],
  fnfal: ['M2 17L24 14H66V22H28L6 28Z', 'M40 16H62V20H40Z', 'M66 16H99V19H66ZM46 22H55L57 35H48ZM32 22H39L35 33H28ZM36 10H50V14H36Z'],
  mp7: ['M28 11H72V23H28Z', 'M34 13H62V18H34Z', 'M72 14H84V18H72ZM46 23H54V39H46ZM62 23H68V31H62ZM12 13H28V16H16V26H12Z'],
  mp5: ['M20 13H70V22H50L46 24H20Z', 'M52 15H68V20H52Z', 'M70 15H86V18H70ZM46 22H54Q56 31 62 36L55 38Q48 31 46 22ZM30 22H37L34 33H27ZM4 14H20V17H8V25H4ZM36 9H42V13H36Z'],
  sm1014: ['M3 17L28 13H60V22H32L8 31Z', 'M38 15H56V20H38Z', 'M60 14H97V18H60ZM60 19H90V23H60ZM34 22H41L38 33H31Z'],
  m40: ['M3 16L30 15H66V22H38L32 31H24L26 24L5 31Z', 'M40 17H62V20H40Z', 'M66 16H99V19H66ZM32 7H58V12H32ZM38 12H42V15H38ZM50 12H54V15H50Z'],
  kunai: ['M44 12L96 20L44 28L52 20Z', 'M52 18.5H82V21.5H52Z', 'M20 17H46V23H20ZM6 20a7 7 0 1 0 14 0a7 7 0 1 0-14 0ZM10 20a3 3 0 1 0 6 0a3 3 0 1 0-6 0Z'],
  tanto: ['M36 16H84L96 17L86 25H36Z', 'M42 18H80V20H42Z', 'M8 17H32V25H8ZM32 12H36V30H32Z'],
  kukri: ['M34 18Q58 6 76 12Q94 18 96 34Q82 24 66 25Q48 28 34 24Z', 'M40 18Q62 10 78 15Q62 15 42 21Z', 'M8 17H34V25H8ZM4 15H9V27H4Z'],
  stiletto: ['M36 18L88 19L98 20L88 21L36 23Z', 'M40 19.5H84V20.8H40Z', 'M12 17H34V25H12ZM34 10H37V31H34ZM8 19H12V23H8Z'],
  mantis: ['M40 18Q70 0 96 8Q72 10 66 20Q58 30 44 27Z', 'M50 18Q66 7 84 8Q66 13 58 22Z', 'M12 30L36 18L43 27L20 38ZM8 31a5 5 0 1 0 10 0a5 5 0 1 0-10 0Z'],
};

/** штрихи, отличающие каждую модель: рёбра, винты, прорези, дол клинка */
const EXTRA: Record<WeaponId, string> = {
  akr: 'M68 15H84M49 27q3 5 11 8M8 21L22 18M28 18H38', akr12: 'M72 15H92M46 27l8 10M30 12H66M6 18H20',
  m4: 'M50 18H64M68 15H92M43 27H50M43 31H50', m4a1: 'M66 15V20M71 15V20M76 15V20M81 15V20M86 15V20M43 28H50',
  m16: 'M52 16V19M57 16V19M62 16V19M67 16V19M76 15H96M48 27l5 5', val: 'M58 14V21M65 14V21M72 14V21M79 14V21M86 14V21M8 22L24 19',
  famas: 'M12 19H28M32 12H58M76 15H94', fnfal: 'M44 17H62M70 15H90M48 28l8 4M6 23L24 19',
  awm: 'M6 20H18M68 18H96M92 16V21M44 25H50', m40: 'M8 22L24 19M42 18H60M68 18H96', m110: 'M44 15V19M50 15V19M56 15V19M62 15V19M70 18H96',
  deagle: 'M24 11H76M62 10V19M66 10V19M33 27l8 8M48 24q2 7-6 6', usp: 'M56 12V19M60 12V19M64 12V19M72 14H88M32 28H42',
  g22: 'M30 16H72M60 12V18M34 28H42M50 21H66', p350: 'M30 17H72M64 11V19M68 11V19M34 29H43',
  fiveseven: 'M30 18H76M62 12V19M37 29H43', tec9: 'M70 17h2M75 17h2M80 17h2M54 27h6M55 32h6', mac10: 'M54 12V21M58 12V21M44 28H50M44 33H50',
  ump45: 'M26 20H68M50 28H56M50 33H56M8 16V24', mp5: 'M54 17H66M72 15V18M48 27l10 9M6 16H18', mp7: 'M48 28H52M48 33H52M36 15H58M64 27H67',
  mallard: 'M60 20H86M66 21V26M70 21V26M74 21V26M8 24L28 20', fabm: 'M60 16H92M64 25V27M69 25V27M74 25V27M8 24L26 19',
  sm1014: 'M62 16H95M62 21H88M42 24H54M8 24L26 19', spas: 'M66 14V18M71 14V18M76 14V18M81 14V18M64 23H84',
  m60: 'M72 17H96M44 27H56M44 31H56M30 12q10-7 24 0', butterfly: 'M10 10L40 17M10 30L40 23M56 20H82',
  karambit: 'M52 18Q68 10 80 19M32 24L46 22', m9: 'M46 15l3-3 3 3 3-3 3 3 3-3 3 3M12 21H30', sting: 'M44 21H86M15 19v4M21 19v4M27 19v4',
  daggers: 'M44 12L58 9M44 28L58 31M20 8v8M26 8v8M20 24v8M26 24v8', jkommando: 'M40 22Q70 24 90 18M14 19l4 4M22 19l4 4',
  kunai: 'M50 20H90M24 17l4 6M32 17l4 6M40 17l4 6', tanto: 'M40 20H84L94 17M12 19l4 4M20 19l4 4',
  kukri: 'M44 24Q68 18 90 30M14 18v6M22 18v6', stiletto: 'M40 21H86M16 21h14', mantis: 'M52 22Q66 8 88 8M20 34l18-12',
};

const svg = (body: string, cls = 'wicon', viewBox = '0 0 100 40', w = 96, h = 38): string =>
  `<svg class="${cls}" viewBox="${viewBox}" width="${w}" height="${h}" aria-hidden="true">${body}</svg>`;

let patternSeq = 0;

/** базовые цвета камуфляжных скинов: у них вместо плетения карбона пятна */
const CAMO = new Set(['#4d5d3a', '#3f4a2f', '#c2a06b', '#14532d', '#365314', '#57534e', '#5b3a1e', '#b8a98a', '#d9b57c',
  '#8a9a5b', '#a9714b', '#44403c', '#cbd5e1', '#e2e8f0']);

/** многослойная плитка 64×64 под каждый стиль; без точек и плоских заливок */
function skinArt(id: string, a: string, b: string, glow: string, style: PatternStyle): string {
  const path = (d: string, stroke: string, width: number, opacity = 1) =>
    `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-opacity="${opacity}" stroke-linejoin="round"/>`;
  const blob = (d: string, fill: string, opacity = 1) => `<path d="${d}" fill="${fill}" opacity="${opacity}"/>`;
  const base = (stops: string[]) =>
    `<linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1">` +
    stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('') +
    `</linearGradient><rect width="64" height="64" fill="url(#${id}b)"/>`;

  if (style === 'gradient') {
    return base([a, b, glow, b, a]) +
      blob('M0 22C14 8 26 34 42 20S60 14 64 22V34C50 24 44 44 28 38S10 30 0 36Z', b, 0.75) +
      blob('M0 44C16 32 24 58 40 48S56 38 64 44V52C52 48 44 62 30 58S10 48 0 54Z', a, 0.7) +
      path('M0 22C14 8 26 34 42 20S60 14 64 22M0 44C16 32 24 58 40 48S56 38 64 44', glow, 1.1, 0.9) +
      path('M-4 20L20 -4M10 68L68 10M36 68L68 36', '#fff', 2.4, 0.28);
  }
  if (style === 'gold') {
    const swirl = 'M4 32C4 14 28 10 30 24S14 38 16 28M34 32C34 50 58 54 60 40S44 26 46 36M30 24C36 8 54 4 62 14M34 40C28 56 10 60 2 50';
    return base([a, glow, b, a, glow, b]) +
      path(Array.from({ length: 21 }, (_, i) => `M0 ${i * 3 + 1}H64`).join(''), '#fff', 0.35, 0.22) +
      path(swirl, '#3b2503', 3.2, 0.65) + path(swirl, glow, 1.3) + path(swirl, '#fff', 0.4, 0.8) +
      blob('M32 2l4 8-4 8-4-8ZM32 46l4 8-4 8-4-8Z', b, 0.95) + path('M32 2l4 8-4 8-4-8ZM32 46l4 8-4 8-4-8Z', '#fff', 0.5, 0.8);
  }
  if (style === 'neon') {
    const trace = 'M0 14H14L22 22H38L44 16H64M0 46H10L18 38H30L40 48H64M28 0V10L36 18M52 64V54L44 46M8 64L20 52H34';
    const hex = 'M46 26l8 4.5v9L46 44l-8-4.5v-9ZM10 20l6 3.5v7L10 34l-6-3.5v-7Z';
    return base([a, '#0a0714', a]) +
      blob('M0 64L26 0H38L12 64ZM40 64L64 6V30L50 64Z', b, 0.35) +
      path(trace, b, 5, 0.3) + path(trace, b, 1.8) + path(trace, '#fff', 0.5, 0.85) +
      path(hex, glow, 3.5, 0.3) + path(hex, glow, 1.1) + path('M0 58H24M40 6H64', glow, 2.4, 0.9);
  }
  if (style === 'dragon') {
    const scales = Array.from({ length: 10 }, (_, row) => Array.from({ length: 9 }, (_, col) =>
      `M${col * 8 - 4 + (row % 2) * 4} ${row * 7}q4 8 8 0`).join('')).join('');
    const spine = 'M-4 44C8 20 22 18 32 32S54 46 68 20';
    return base([a, b, a]) + path(scales, '#000', 1.6, 0.5) + path(scales, glow, 0.5, 0.5) +
      blob('M0 64C4 48 12 52 12 40C20 50 18 54 24 56C24 44 34 42 34 32C40 46 36 52 44 54C46 46 54 46 56 38C58 52 66 50 64 64Z', b, 0.7) +
      path(spine, '#0a0508', 10, 0.85) + path(spine, b, 7) + path(spine, glow, 2) +
      path('M10 24l2-9 5 7M24 22l5-8 2 10M40 40l1 10 6-6M52 38l6 8 1-11', glow, 1.8) +
      blob('M52 26l14-14-3 12 9-2-12 12Z', glow) + blob('M57 22l5-3-2 5Z', '#1a0505');
  }
  if (CAMO.has(a)) {
    return base([a, a]) +
      blob('M2 8C14-2 22 10 32 6S46 14 38 20S26 16 18 24S-4 18 2 8ZM34 40C44 30 62 34 60 46S46 48 40 58S24 50 34 40Z', b) +
      blob('M40 4C52 0 66 8 60 18S46 14 44 24S34 12 40 4ZM2 36C12 28 20 40 30 38S30 56 18 54S-4 46 2 36Z', '#15150f', 0.75) +
      blob('M22 28C30 22 44 26 46 32S36 34 34 40S18 36 22 28ZM6 58C14 52 24 58 22 64H4ZM50 52C58 48 66 56 60 64H50Z', glow, 0.6) +
      path('M0 0L64 64M-16 16L48 80M16-16L80 48', '#000', 0.6, 0.25);
  }
  // карбон: плетение из волокон и гоночные полосы
  let weave = '';
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      weave += (x + y) % 2 ? `M${x * 4} ${y * 4 + 1}h4v2h-4Z` : `M${x * 4 + 1} ${y * 4}h2v4h-2Z`;
    }
  }
  return base([a, b, a]) + blob(weave, '#05050a', 0.42) +
    blob('M14 64L46 0H58L26 64Z', b, 0.9) + blob('M29 64L61 0H64V6L35 64Z', glow, 0.95) +
    path('M12 64L44 0M27 64L59 0', '#000', 1.2, 0.6) + path('M15 64L47 0', '#fff', 0.5, 0.6);
}

/** заливка по стилю скина; pattern смещает и поворачивает узор */
function skinFill(
  [a, b]: [string, string], style?: PatternStyle, glow = b, pattern?: number,
): { defs: string; fill: string } {
  const t = pattern === undefined ? null : patternTransform(pattern);
  const look = t && (!style || style === 'solid') ? 'carbon' : style ?? 'solid';
  // без стиля (килл-фид, иконки закупки) — ровный цвет
  if (look === 'solid') return { defs: '', fill: a };
  const id = `pat${++patternSeq}`;
  const move = t
    ? `translate(${(t.offsetX * 64).toFixed(2)} ${(t.offsetY * 64).toFixed(2)}) rotate(${((t.rotation * 180) / Math.PI).toFixed(1)}) scale(${(0.45 + t.offsetY * 0.4).toFixed(2)})`
    : 'scale(.55)';
  // номер паттерна сдвигает и поворачивает цветной градиент поверх узора
  const shift = t
    ? `<linearGradient id="${id}g" gradientTransform="rotate(${Math.round(t.offsetY * 360)} .5 .5)">` +
      `<stop offset="0" stop-color="${a}" stop-opacity="0"/><stop offset="${t.offsetX.toFixed(3)}" stop-color="${glow}" stop-opacity=".85"/>` +
      `<stop offset="1" stop-color="${b}" stop-opacity="0"/></linearGradient>`
    : '';
  return {
    defs: `<defs>${shift}<pattern id="${id}" width="64" height="64" patternUnits="userSpaceOnUse" patternTransform="${move}">` +
      `${skinArt(id, a, b, glow, look)}${t ? `<rect width="64" height="64" fill="url(#${id}g)"/>` : ''}</pattern></defs>`,
    fill: `url(#${id})`,
  };
}

const uid = (prefix: string): string => `${prefix}${++patternSeq}`;

/** вертикальный или наклонный градиент: [позиция, цвет, прозрачность] */
const linear = (id: string, stops: [number, string, number?][], x2 = 0, y2 = 1): string =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">` +
  stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('') +
  `</linearGradient>`;

const radial = (id: string, stops: [number, string, number?][]): string =>
  `<radialGradient id="${id}" cx=".35" cy=".3" r=".75">` +
  stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('') +
  `</radialGradient>`;

/** планка Пикатинни: [начало, верх корпуса, длина] */
const RAILS: Partial<Record<WeaponId, [number, number, number]>> = {
  akr: [42, 14, 24], akr12: [40, 9, 18], m4: [32, 9, 20], m4a1: [34, 9, 14], m16: [32, 8, 30], val: [32, 7, 20],
  famas: [32, 7, 26], fnfal: [36, 10, 14], mp7: [34, 11, 28], mp5: [22, 13, 12], ump45: [26, 12, 42],
  m60: [32, 12, 34], spas: [28, 13, 14], sm1014: [30, 13, 26], mac10: [28, 10, 38],
};
/** насечки затвора: [x, y, высота, количество] */
const SERRATIONS: Partial<Record<WeaponId, [number, number, number, number]>> = {
  deagle: [24, 10, 9, 6], fiveseven: [28, 12, 7, 5], usp: [28, 12, 7, 5], g22: [30, 12, 6, 5], tec9: [52, 13, 8, 5],
  p350: [30, 11, 8, 5], akr: [27, 15, 7, 4], akr12: [24, 14, 8, 3], m4: [27, 14, 8, 4], m4a1: [27, 14, 8, 4],
  m16: [26, 14, 7, 5], mac10: [56, 12, 9, 5], ump45: [62, 14, 8, 4], mp7: [64, 13, 8, 3],
};
/** окно выброса гильз: [x, y] */
const PORTS: Partial<Record<WeaponId, [number, number]>> = {
  akr: [42, 17], akr12: [46, 16], m4: [36, 17], m4a1: [34, 17], m16: [38, 17], val: [38, 17], famas: [22, 17],
  fnfal: [28, 17], ump45: [34, 19], mac10: [36, 14], m60: [24, 16], awm: [32, 17], m40: [32, 17], m110: [30, 16],
};
/** линзы оптики: [левая, правая, центр по y] */
const SCOPES: Partial<Record<WeaponId, [number, number, number]>> = {
  awm: [28, 62, 9], m40: [32, 58, 9.5], m110: [34, 60, 8.5],
};

function gunDetails(weapon: WeaponId): { clipped: string; top: string } {
  let clipped = '';
  let top = '';
  const serr = SERRATIONS[weapon];
  if (serr) {
    const [x, y, h, n] = serr;
    for (let i = 0; i < n; i++) {
      const at = x + i * 2.2;
      clipped += `<path d="M${at + 1.4} ${y}l-1.4 ${h}" stroke="#000" stroke-opacity=".65" stroke-width=".9"/>` +
        `<path d="M${at + 2.2} ${y}l-1.4 ${h}" stroke="#fff" stroke-opacity=".35" stroke-width=".5"/>`;
    }
  }
  const port = PORTS[weapon];
  if (port) {
    const [x, y] = port;
    clipped += `<rect x="${x}" y="${y}" width="8" height="3" rx="1.4" fill="#0b0b10" stroke="#fff" stroke-opacity=".4" stroke-width=".4"/>` +
      `<rect x="${x + 1}" y="${y + 0.8}" width="4" height="1.2" rx=".6" fill="#d9a441"/>`;
  }
  const rail = RAILS[weapon];
  if (rail) {
    const [x, y, w] = rail;
    top += `<rect x="${x}" y="${y - 0.9}" width="${w}" height="1.2" fill="#2b2a38"/>`;
    for (let at = x; at + 1.8 <= x + w; at += 3) {
      top += `<path d="M${at} ${y - 0.9}v-1.5h1.8v1.5Z" fill="#3d3b4e"/><path d="M${at} ${y - 2.4}h1.8" stroke="#cfc9e8" stroke-width=".4"/>`;
    }
  }
  const scope = SCOPES[weapon];
  if (scope) {
    const [left, right, cy] = scope;
    const glass = uid('lens');
    top += `<defs>${radial(glass, [[0, '#f0fdff'], [0.35, '#38bdf8'], [0.75, '#6d28d9'], [1, '#08051a']])}</defs>` +
      [left, right].map((cx) =>
        `<ellipse cx="${cx}" cy="${cy}" rx="2.6" ry="3.8" fill="url(#${glass})" stroke="#15131f" stroke-width="1"/>` +
        `<ellipse cx="${cx - 0.7}" cy="${cy - 1.4}" rx=".6" ry="1" fill="#fff" opacity=".9"/>`).join('') +
      `<rect x="${(left + right) / 2 - 2.5}" y="${cy - 5.5}" width="5" height="3" rx=".8" fill="#262433" stroke="#8d86a8" stroke-width=".4"/>`;
  }
  return { clipped, top };
}

/** pattern — тот же номер 0–999, что и на 3D-модели */
export function weaponIcon(
  weapon: WeaponId, colors: [string, string] = ['#8a8f9c', '#c3c8d4'], pattern?: number,
  style?: PatternStyle, glow?: string,
): string {
  const [body, accent, dark] = SHAPES[weapon];
  const { defs, fill } = skinFill(colors, style, glow, pattern);
  const melee = WEAPONS[weapon].melee;
  const [clip, shade, metal, shine, shadow] = [uid('c'), uid('s'), uid('m'), uid('h'), uid('o')];
  const details = melee ? { clipped: '', top: '' } : gunDetails(weapon);
  return svg(
    defs +
    `<defs><clipPath id="${clip}"><path d="${body}"/></clipPath>` +
    linear(shade, [[0, '#fff', 0.28], [0.3, '#fff', 0.03], [0.6, '#000', 0.08], [1, '#000', 0.55]]) +
    linear(metal, [[0, '#6b6785'], [0.35, '#2d2b3d'], [1, '#0b0a12']]) +
    linear(shine, [[0, '#fff', 0], [0.42, '#fff', 0], [0.5, '#fff', 0.35], [0.58, '#fff', 0], [1, '#fff', 0]], 1, 0.6) +
    radial(shadow, [[0, '#000', 0.55], [1, '#000', 0]]) + `</defs>` +
    // тень на «полу»
    `<ellipse cx="50" cy="37" rx="42" ry="3" fill="url(#${shadow})"/>` +
    // лёгкая перспектива и объёмная боковая грань из нескольких слоёв
    `<g transform="matrix(.96 -.028 .045 .95 1.1 2.2)">` +
    [5, 4, 3, 2, 1].map((i) => `<g transform="translate(${i * 0.36} ${i * 0.48})"><path d="${dark}" fill="#0a0912"/>` +
      `<path d="${body}" fill="${fill}"/><path d="${body}" fill="#000" opacity="${0.4 + i * 0.09}"/></g>`).join('') +
    (glow ? `<path d="${body}" fill="none" stroke="${glow}" stroke-width="3" stroke-opacity=".35" stroke-linejoin="round"/>` : '') +
    `<path d="${body}" fill="none" stroke="#05040a" stroke-width="1.7" stroke-linejoin="round"/>` +
    `<path d="${dark}" fill="url(#${metal})" stroke="#a59dc4" stroke-width=".45" fill-rule="evenodd"/>` +
    `<path d="${body}" fill="${fill}"/>` +
    `<path d="${body}" fill="url(#${shade})"/>` +
    `<g clip-path="url(#${clip})" fill="none">` +
    // фаски: светлая сверху, тёмная снизу
    `<path d="${body}" transform="translate(0 1)" stroke="#fff" stroke-opacity=".7" stroke-width=".9"/>` +
    `<path d="${body}" transform="translate(0 -1.1)" stroke="#000" stroke-opacity=".55" stroke-width="1.4"/>` +
    `<path d="M0 14.6H100M0 18.3H100M0 25.4H100" stroke="#fff" stroke-opacity=".13" stroke-width=".35"/>` +
    `<rect width="100" height="40" fill="url(#${shine})"/>` + details.clipped + `</g>` +
    `<path d="${body}" fill="none" stroke="#000a" stroke-width=".7"/>` +
    `<path d="${accent}" fill="${glow ?? colors[1]}" stroke="#0007" stroke-width=".4"/>` +
    `<path d="${accent}" fill="url(#${shade})" opacity=".7"/>` +
    `<path d="${EXTRA[weapon]}" transform="translate(.3 .5)" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width=".5" stroke-linecap="round"/>` +
    `<path d="${EXTRA[weapon]}" fill="none" stroke="#000" stroke-opacity=".7" stroke-width=".7" stroke-linecap="round"/>` +
    details.top +
    (melee ? `<path d="M86 17.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1Z" fill="#fff" opacity=".85" clip-path="url(#${clip})"/>` : '') +
    `</g>`,
  );
}

// ---------- гранаты ----------
/** значки без класса wicon: иначе dev.ts заменит рисунок своим плоским */
const ART_STYLE = 'display:block;max-width:100%;height:auto;margin:0 auto;filter:drop-shadow(0 3px 3px rgba(0,0,0,.6))';
const art = (cls: string, body: string, w: number, h: number, viewBox = '0 0 48 48'): string =>
  `<svg class="${cls}" viewBox="${viewBox}" width="${w}" height="${h}" style="${ART_STYLE}" aria-hidden="true">${body}</svg>`;

const GRENADE_BODIES: Record<GrenadeId, string> = {
  he: 'M24 13C34 13 39 21 39 29S33 45 24 45 9 37 9 29 14 13 24 13Z',
  flash: 'M15 13H33L35 16V42L32 45H16L13 42V16Z',
  smoke: 'M13 15Q24 11 35 15V42Q24 47 13 42Z',
};
const GRENADE_RELIEF: Record<GrenadeId, string> = {
  he: 'M10 24Q24 29 38 24M10 34Q24 39 38 34M24 13V45M16 15Q10 29 16 43M32 15Q38 29 32 43',
  flash: 'M13 19H35M13 39H35M19 24v3M24 24v3M29 24v3M19 31v3M24 31v3M29 31v3',
  smoke: 'M13 20Q24 24 35 20M13 38Q24 42 35 38',
};

export function grenadeIcon(id: GrenadeId, skin?: Skin, size = 56): string {
  const colors: [string, string] = skin?.colors ?? (
    id === 'he' ? ['#4d5d3a', '#a3a86b'] : id === 'flash' ? ['#64748b', '#e2e8f0'] : ['#475569', '#94a3b8']);
  const { defs, fill } = skinFill(colors, skin?.style, skin?.glow);
  const [shade, light, metal, clip] = [uid('gs'), uid('gl'), uid('gm'), uid('gc')];
  const body = GRENADE_BODIES[id];
  const trim = skin?.glow ?? colors[1];
  return art('gicon',
    defs + `<defs><clipPath id="${clip}"><path d="${body}"/></clipPath>` +
    // цилиндрический объём: тёмные края, блик слева
    linear(shade, [[0, '#000', 0.6], [0.28, '#fff', 0.4], [0.45, '#fff', 0.05], [0.8, '#000', 0.25], [1, '#000', 0.7]], 1, 0) +
    radial(light, [[0, '#fff', 0.8], [0.4, '#fff', 0.1], [1, '#000', 0.35]]) +
    linear(metal, [[0, '#f8fafc'], [0.5, '#94a3b8'], [1, '#334155']]) + `</defs>` +
    `<ellipse cx="24" cy="45.5" rx="15" ry="2.2" fill="#000" opacity=".4"/>` +
    `<path d="${body}" fill="${fill}"/><path d="${body}" fill="url(#${shade})"/><path d="${body}" fill="url(#${light})"/>` +
    `<g clip-path="url(#${clip})" fill="none"><path d="${GRENADE_RELIEF[id]}" stroke="#000" stroke-opacity=".55" stroke-width="1.4"/>` +
    `<path d="${GRENADE_RELIEF[id]}" transform="translate(.8 .8)" stroke="${trim}" stroke-opacity=".75" stroke-width=".7"/></g>` +
    `<path d="${body}" fill="none" stroke="#0009" stroke-width="1"/>` +
    // запал, рычаг и чека
    `<path d="M19 7H29V14H19Z" fill="url(#${metal})" stroke="#1f2937" stroke-width=".7"/>` +
    `<path d="M27 6L37 9 40 27 36 28 33 13 27 11Z" fill="url(#${metal})" stroke="#1f2937" stroke-width=".7"/>` +
    `<rect x="20" y="3" width="8" height="5" rx="1.5" fill="url(#${metal})" stroke="#1f2937" stroke-width=".7"/>` +
    `<circle cx="14" cy="8" r="5" fill="none" stroke="url(#${metal})" stroke-width="2"/><path d="M19 7h3" stroke="#cbd5e1" stroke-width="1.5"/>`,
    size, size);
}

// ---------- стикеры ----------
/** череп: общий для нескольких наклеек */
const skull = (bone: string, eye: string): string =>
  `<path d="M13 22a11 11 0 0 1 22 0q0 6-5 8v7H18v-7q-5-2-5-8Z" fill="${bone}" stroke="#111" stroke-width="1.2"/>` +
  `<ellipse cx="19.500" cy="23" rx="3.600" ry="4" fill="#111"/><ellipse cx="28.500" cy="23" rx="3.600" ry="4" fill="#111"/>` +
  `<circle cx="19.500" cy="23" r="1.400" fill="${eye}"/><circle cx="28.500" cy="23" r="1.400" fill="${eye}"/>` +
  `<path d="M24 26l-2 4h4ZM21 33v4M24 33v4M27 33v4" stroke="#111" stroke-width="1" fill="#111"/>`;
const crown = '<path d="M13 14l-1-10 7 5 5-7 5 7 7-5-1 10Z" fill="#fde047" stroke="#713f12" stroke-width="1.2"/>' +
  '<circle cx="24" cy="10" r="1.800" fill="#ef4444"/><circle cx="17" cy="11" r="1.200" fill="#38bdf8"/><circle cx="31" cy="11" r="1.200" fill="#38bdf8"/>';
const devil = '<path d="M9 7q2 9 9 9M39 7q-2 9-9 9" fill="none" stroke="#fde68a" stroke-width="4" stroke-linecap="round"/>' +
  '<path d="M12 23q0-11 12-11t12 11q-2 14-12 18-10-4-12-18Z" fill="#ef4444" stroke="#450a0a" stroke-width="1.5"/>' +
  '<path d="M16 20l7 4-6 2ZM32 20l-7 4 6 2Z" fill="#fde047"/><path d="M17 30q7 8 14 0l-3 2-2-1-2 2-2-2-2 1Z" fill="#fff"/>';
const bat = '<path d="M2 16q9-2 13 5 3-3 5-1l1-7 3 4 3-4 1 7q2-2 5 1 4-7 13-5-6 5-5 14-5-4-8 0-3-2-4 1l-5 9-5-9q-1-3-4-1-3-4-8 0 1-9-5-14Z" fill="#1e1033" stroke="#a3e635" stroke-width="1.2"/>' +
  '<circle cx="21.500" cy="21" r="1.500" fill="#f87171"/><circle cx="26.500" cy="21" r="1.500" fill="#f87171"/>';
const santa = '<circle cx="24" cy="26" r="11" fill="#fcd9b6"/>' +
  '<path d="M12 20q4-18 20-14 7 3 9 13l-6-3v4Z" fill="#dc2626" stroke="#450a0a"/><circle cx="41" cy="20" r="3.500" fill="#fff"/>' +
  '<rect x="11" y="17" width="26" height="5" rx="2.500" fill="#fff"/><path d="M16 23l7 3M32 23l-7 3" stroke="#111" stroke-width="2"/>' +
  '<circle cx="20" cy="27" r="1.600" fill="#111"/><circle cx="28" cy="27" r="1.600" fill="#111"/>' +
  '<path d="M13 29q3 5 11 2 8 3 11-2 1 14-11 16-12-2-11-16Z" fill="#fff" stroke="#cbd5e1"/><path d="M20 36q4 3 8 0" stroke="#7f1d1d" stroke-width="1.500" fill="none"/>';
const flames = '<path d="M7 35Q2 24 11 14q0 8 5 9-3-13 9-21-2 10 6 15 2-4 2-8 12 11 8 26-4 11-17 11T7 35Z" fill="#f97316" stroke="#7f1d1d" stroke-width="1.2"/>' +
  '<path d="M13 37q-4-9 4-15 0 6 4 7-1-9 6-13 0 8 6 11 2-2 2-5 6 9 1 17-5 7-12 6-8-1-11-8Z" fill="#fde047"/>';

const STICKER_DRAWINGS: Record<string, string> = {
  goldskull: crown + skull('#fbbf24', '#fff'),
  punisher: skull('#f8fafc', '#111').replace('M21 33v4', 'M18 33v8h12v-8M21 33v8'),
  infernalskull: flames + skull('#fff7ed', '#ef4444'),
  metalrat: '<circle cx="12" cy="15" r="8" fill="#94a3b8" stroke="#1e293b"/><circle cx="36" cy="15" r="8" fill="#94a3b8" stroke="#1e293b"/>' +
    '<circle cx="12" cy="15" r="4" fill="#f9a8d4"/><circle cx="36" cy="15" r="4" fill="#f9a8d4"/>' +
    '<path d="M11 22q13-14 26 0l-7 14-6 7-6-7Z" fill="#cbd5e1" stroke="#1e293b" stroke-width="1.5"/>' +
    '<path d="M16 23l6 3M32 23l-6 3" stroke="#111" stroke-width="1.5"/><circle cx="19" cy="27" r="2" fill="#ef4444"/><circle cx="29" cy="27" r="2" fill="#ef4444"/>' +
    '<circle cx="24" cy="39" r="2.500" fill="#111"/><path d="M19 37L5 34M19 39L6 42M29 37l14-3M29 39l13 3" stroke="#f1f5f9" stroke-width=".8"/>' +
    '<path d="M22 41h4v4h-4Z" fill="#fff"/>',
  z9mask: '<path d="M10 20Q11 6 24 6t14 14l-4 17-10 7-10-7Z" fill="#3f4a2f" stroke="#111" stroke-width="1.5"/>' +
    '<circle cx="17" cy="21" r="6" fill="#67e8f9" stroke="#111" stroke-width="2"/><circle cx="31" cy="21" r="6" fill="#67e8f9" stroke="#111" stroke-width="2"/>' +
    '<path d="M14 19l4-3M28 19l4-3" stroke="#fff" stroke-width="1.5"/>' +
    '<circle cx="24" cy="35" r="7" fill="#1f2937" stroke="#94a3b8" stroke-width="1.500"/><path d="M19 33h10M19 36h10M21 39h6" stroke="#94a3b8"/>',
  snowqueen: '<path d="M11 20q-3 16 2 24l7-6ZM37 20q3 16-2 24l-7-6Z" fill="#bae6fd"/>' +
    '<path d="M14 24q0-12 10-12t10 12q0 12-10 17-10-5-10-17Z" fill="#f0f9ff" stroke="#0369a1" stroke-width="1.200"/>' +
    '<path d="M11 17l2-11 5 7 6-12 6 12 5-7 2 11-13-3Z" fill="#7dd3fc" stroke="#0c4a6e"/><circle cx="24" cy="10" r="2" fill="#fff"/>' +
    '<path d="M17 25q3-3 5 0M26 25q3-3 5 0" stroke="#0c4a6e" stroke-width="1.500" fill="none"/><path d="M20 33q4 3 8 0-4-2-8 0Z" fill="#2563eb"/>',
  neoncolor: '<path d="M29 2L8 27h12l-4 19 24-28H27Z" fill="#fde047" stroke="#22d3ee" stroke-width="3" stroke-linejoin="round"/>' +
    '<path d="M27 8L15 24h10l-3 12 11-15H23Z" fill="#fff" opacity=".7"/>',
  radiateheat: flames + '<circle cx="24" cy="34" r="5" fill="#fff"/>',
  devilish: devil,
  imp: devil,
  hurryghost: '<path d="M3 19h10M2 26h9M5 33h8" stroke="#e0e7ff" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M13 42V21a13 13 0 0 1 26 0v21l-5-4-4 5-4-5-4 5-4-5Z" fill="#f8fafc" stroke="#4338ca" stroke-width="1.500"/>' +
    '<ellipse cx="22" cy="21" rx="3" ry="4" fill="#1e1b4b"/><ellipse cx="32" cy="21" rx="3" ry="4" fill="#1e1b4b"/><ellipse cx="27" cy="30" rx="3" ry="4" fill="#1e1b4b"/>',
  batrider: bat,
  wing: bat,
  madsanta: santa,
  santa,
  acid: skull('#a3e635', '#fef9c3') + '<path d="M13 35q3 6 0 9-3-3 0-9ZM36 33q3 7 0 10-3-3 0-10Z" fill="#a3e635"/>',
  ammo: '<path d="M16 22Q16 7 24 3q8 4 8 19Z" fill="#f9a8d4" stroke="#831843" stroke-width="1.200"/>' +
    '<path d="M16 22h16v20H16ZM14 42h20v4H14Z" fill="#fbbf24" stroke="#713f12" stroke-width="1.200"/>' +
    '<circle cx="21" cy="29" r="1.800" fill="#111"/><circle cx="27" cy="29" r="1.800" fill="#111"/><path d="M20 34q4 4 8 0" stroke="#111" stroke-width="1.500" fill="none"/>',
};

export function stickerIcon(skin: Skin, size = 56): string {
  const drawing = STICKER_DRAWINGS[skin.id.replace('sticker-', '')] ??
    '<path d="M24 9l4 11 12 1-9 7 3 12-10-7-10 7 3-12-9-7 12-1Z" fill="#fff"/>';
  const [back, gloss] = [uid('sb'), uid('sg')];
  const [a, b] = skin.colors;
  return art('sicon',
    `<defs>${radial(back, [[0, b], [0.45, a], [1, '#0b0a12']])}` +
    `${linear(gloss, [[0, '#fff', 0.55], [0.45, '#fff', 0.08], [0.5, '#fff', 0]])}</defs>` +
    // вырубная наклейка с белой кромкой
    `<circle cx="24" cy="25.4" r="23" fill="#000" opacity=".45"/>` +
    `<circle cx="24" cy="24" r="23" fill="url(#${back})" stroke="#fff" stroke-width="2"/>` +
    `<circle cx="24" cy="24" r="20.5" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1"/>` +
    `<g transform="translate(4.5 5.2) scale(.85)" opacity=".4" style="filter:brightness(0)">${drawing}</g>` +
    `<g transform="translate(3.600 3.600) scale(.85)">${drawing}</g>` +
    `<path d="M4 20Q8 3 24 3t20 17Q24 12 4 20Z" fill="url(#${gloss})"/>`,
    size, size);
}

const CHARM_PATHS: Record<CharmShape, string> = {
  cube: 'M5 8h11v11H5ZM5 8l3-3h11l-3 3ZM16 8l3-3v11l-3 3Z',
  sphere: 'M12 4a8 8 0 1 0 .1 0Z',
  star: 'M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.600 5.8 21.100l1.4-7L2 9.300l7-.8Z',
  crystal: 'M12 2l6 8-6 12-6-12Z',
  capsule: 'M9 9q0-6 3-7 3 1 3 7v12H9Z',
  heart: 'M12 21C-4 10 6-1 12 7c6-8 16 3 0 14Z',
  crown: 'M3 7l5 5 4-8 4 8 5-5-2 13H5Z',
};

export function charmIcon(id: CharmId, size = 28): string {
  const c = CHARMS[id];
  const [body, shade] = [uid('kb'), uid('ks')];
  const d = CHARM_PATHS[c.shape];
  return svg(
    `<defs>${radial(body, [[0, '#fff'], [0.28, c.colors[0]], [1, c.colors[1]]])}` +
    `${linear(shade, [[0, '#fff', 0.5], [0.5, '#fff', 0], [1, '#000', 0.55]], 0.6, 1)}</defs>` +
    // кольцо и тень, затем объёмный корпус
    `<circle cx="12" cy="1.8" r="2.4" fill="none" stroke="#e2e8f0" stroke-width="1.1"/>` +
    `<path d="${d}" transform="translate(.9 1.2)" fill="#000" opacity=".5"/>` +
    `<path d="${d}" fill="url(#${body})" stroke="#0b0a12" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="url(#${shade})" stroke="#fff" stroke-opacity=".55" stroke-width=".4"/>` +
    `<path d="M8 8.5q1.5-2.5 4-2.5" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round"/>`,
    'charm-icon', '0 -1 24 25', size, size);
}

/** объёмная монета: C — серебро, G — золото */
function coinIcon(letter: 'C' | 'G'): string {
  const [light, dark] = letter === 'G' ? ['#fff3b0', '#b7791f'] : ['#ffffff', '#7b879c'];
  const id = uid('coin');
  const coin = (x: number, y: number) =>
    `<ellipse cx="${x}" cy="${y + 3}" rx="19" ry="19" fill="${dark}" stroke="#1a1206" stroke-width="1"/>` +
    `<circle cx="${x}" cy="${y}" r="19" fill="url(#${id})" stroke="#1a1206" stroke-width="1"/>` +
    `<circle cx="${x}" cy="${y}" r="14.5" fill="none" stroke="${dark}" stroke-width="1.6" stroke-dasharray="2.5 1.2"/>`;
  return art('coin-icon',
    `<defs>${radial(id, [[0, '#fff'], [0.4, light], [1, dark]])}</defs>` + coin(38, 20) + coin(26, 27) +
    `<text x="26" y="35" text-anchor="middle" font-size="22" font-weight="900" fill="${dark}" stroke="#fff" stroke-width=".6">${letter}</text>`,
    64, 52, '0 0 64 52');
}

function itemArt(s: Skin, pattern?: number): string {
  const [a, b] = s.colors;
  if (s.weapon) return weaponIcon(s.weapon, s.colors, pattern, s.style, s.glow);
  if (s.grenade) return grenadeIcon(s.grenade, s);
  if (s.charmId) return charmIcon(s.charmId, 44);
  if (s.caseId) return caseIcon(CASES.find((c) => c.id === s.caseId)!);
  if (s.fragment) return fragmentIcon(s.rarity);
  if (s.kind === 'gloves') {
    const { defs, fill } = skinFill(s.colors, s.style, s.glow, pattern);
    const shade = uid('gv');
    const d = 'M30 38V20L24 12l4-3 8 7V5h5v11h2V3h5v13h2V5h5v12h2V9h5v19l-6 10Z';
    return svg(`${defs}<defs>${linear(shade, [[0, '#000', 0.55], [0.35, '#fff', 0.35], [0.6, '#fff', 0], [1, '#000', 0.65]], 1, 0.3)}</defs>` +
      `<path d="${d}" transform="translate(2 1.5)" fill="#000" opacity=".5"/>` +
      `<path d="${d}" fill="${fill}" stroke="#05040a" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="url(#${shade})" stroke="${s.glow ?? b}" stroke-width=".6"/>` +
      `<path d="M41 17v9M48 17v9M55 18v8" stroke="#000" stroke-opacity=".55" stroke-width="1"/>` +
      `<path d="M34 24q10-4 27 0l-2 5q-12-3-23 0Z" fill="${b}" stroke="#05040a" stroke-width=".8"/>` +
      `<path d="M32 33h31l-2 4H33Z" fill="#12101c" stroke="${s.glow ?? b}" stroke-width=".7"/>`);
  }
  if (s.kind === 'agent') {
    const shade = uid('ag');
    return svg(`<defs>${radial(shade, [[0, '#fff', 0.45], [0.5, '#fff', 0], [1, '#000', 0.6]])}</defs>` +
      [`fill="${a}" stroke="#05040a" stroke-width="1.4"`, `fill="url(#${shade})"`].map((paint) =>
        `<circle cx="50" cy="13" r="10" ${paint}/><path d="M28 40q2-18 22-18t22 18Z" ${paint}/>`).join('') +
      `<path d="M40 28h20v12H40Z" fill="${b}" stroke="#05040a"/><path d="M44 31h12M44 35h12" stroke="#fff" stroke-opacity=".35"/>` +
      `<rect x="43" y="11" width="14" height="5" rx="2" fill="${b}" stroke="#05040a"/><path d="M45 12.5h6" stroke="#fff" stroke-opacity=".8"/>`);
  }
  return stickerIcon(s);
}

/** эмблемы в квадрате 10×10 с центром в нуле */
const EMBLEMS = [
  'M0-5L1.5-1.5H5L2 1L3 5L0 2.5L-3 5L-2 1L-5-1.5H-1.5Z', 'M0-5L5 0L0 5L-5 0ZM0-2L-2 0L0 2L2 0Z',
  'M-5-4L0-1L5-4L3 3L0 5L-3 3Z', 'M1-5L-4 1H-1L-2 5L4-1H1Z', 'M-5 3L-4-4L-1 0L0-5L1 0L4-4L5 3Z',
  'M0-5C5-1 4 5 0 5S-5 1-2-2Q-1 1 0 0Q2-2 0-5Z', 'M0-5L4-3V1Q3 4 0 5Q-3 4-4 1V-3Z', 'M-5-5L0-2L5-5L2 0L5 5L0 2L-5 5L-2 0Z',
];
/** эмблемы по типу набора: нож, перчатка, подарок, брелок, стикер, кристалл */
const KIND_EMBLEMS: Record<string, string> = {
  k: 'M-5 4L-2 1L-3 0L-2-1L-1 0L5-5Q4 1 0 2L1 3L0 4L-1 3L-4 5Z',
  g: 'M-3 5V1L-5-2L-3.5-3L-2-1V-5H-.5V-1H.5V-5H2V-1H3V-4H4.5V2L3 5Z',
  gift: 'M-5-2H5V0H-5ZM-4 1H4V5H-4ZM0-2Q-5-6-3-2ZM0-2Q5-6 3-2Z',
  c: 'M0-5a2.5 2.5 0 1 0 .1 0ZM-1 0H1V1.5L4 3L0 5.5L-4 3L-1 1.5Z',
  stickers: 'M-5-5H5V1L1 5H-5ZM5 1H1V5Z',
  fragments: 'M0-5.5L4-1L1.5 5.5L-3.5 2L-3-2.5Z',
};

export function caseIcon(def: CaseDef): string {
  const [base, trim] = def.colors;
  const suffix = /-(k|g|c)$/.exec(def.id)?.[1];
  const kind = def.group === 'stickers' || def.group === 'fragments' ? def.group : suffix ?? (/gift|8$/.test(def.id) ? 'gift' : '');
  const hash = [...def.id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const emblem = KIND_EMBLEMS[kind] ?? EMBLEMS[hash % EMBLEMS.length];
  const [metal, gloss, floor] = [uid('cm'), uid('cg'), uid('cf')];
  const front = 'M4 23H48V45Q48 47 46 47H6Q4 47 4 45Z';
  const top = 'M4 23L15 12H59L48 23Z';
  const side = 'M48 23L59 12V35L48 47Z';
  const face = (d: string, dark: number, light = 0) =>
    `<path d="${d}" fill="${base}" stroke="#08060f" stroke-width=".8" stroke-linejoin="round"/>` +
    (dark ? `<path d="${d}" fill="#000" opacity="${dark}"/>` : '') + (light ? `<path d="${d}" fill="#fff" opacity="${light}"/>` : '');
  // косые полосы раскраски: у каждого набора свой наклон и шаг
  const lean = (hash >> 4) % 13 - 6;
  const stripes = Array.from({ length: 2 + (hash % 3) }, (_, i) => `M${30 + i * 4} 31l${lean} 16`).join('');
  const corner = (x: number, y: number, dx: number, dy: number) =>
    `<path d="M${x} ${y}h${dx * 7}l${-dx * 2} ${dy * 2.5}h${-dx * 2.5}v${dy * 3}l${-dx * 2.5} ${dy * 2}Z" fill="url(#${metal})" stroke="#08060f" stroke-width=".4"/>` +
    `<circle cx="${x + dx * 1.6}" cy="${y + dy * 1.6}" r=".6" fill="#222533"/>`;
  const latch = (x: number) =>
    `<rect x="${x}" y="27.8" width="6" height="9" rx="1" fill="#000" opacity=".45"/>` +
    `<rect x="${x}" y="27" width="6" height="8" rx="1" fill="url(#${metal})" stroke="#08060f" stroke-width=".4"/>` +
    `<path d="M${x + 1.2} 32.5h3.6" stroke="#222533" stroke-width="1.2"/>`;
  return svg(
    `<defs>` + linear(metal, [[0, '#f4f6fb'], [0.4, '#9aa3b5'], [0.6, '#dfe4ee'], [1, '#474d5e']]) +
    linear(gloss, [[0, '#fff', 0.38], [0.45, '#fff', 0.06], [1, '#000', 0.45]]) +
    radial(floor, [[0, '#000', 0.7], [1, '#000', 0]]) + `</defs>` +
    `<ellipse cx="32" cy="48" rx="31" ry="4" fill="url(#${floor})"/>` +
    face(front, 0) + face(top, 0, 0.18) + face(side, 0.45) +
    `<path d="${front}" fill="url(#${gloss})"/>` +
    // рёбра жёсткости: тёмная канавка и блик рядом
    `<path d="M15 31V45M19 31V45M42 31V45M19 21L26 14M41 21L48 14M52 22V40M55.500 19V36" stroke="#000" stroke-opacity=".45" stroke-width="1.6"/>` +
    `<path d="M16 31V45M20 31V45M43 31V45M20 21L27 14M42 21L49 14" stroke="#fff" stroke-opacity=".3" stroke-width=".7"/>` +
    `<path d="${stripes}" stroke="${trim}" stroke-width="1.8" opacity=".55"/>` +
    // крышка: щель с тенью и светлой кромкой
    `<path d="M4 30.5H48L59 19.5" fill="none" stroke="#000" stroke-opacity=".7" stroke-width="1.8"/>` +
    `<path d="M4.500 29H48L58.500 18.500M4.500 23.700H48L58.500 13.200" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".6"/>` +
    // ручка
    `<path d="M22 18V11Q22 8 25 8H37Q40 8 40 11V18" fill="none" stroke="#0d0b15" stroke-width="3.6" stroke-linecap="round"/>` +
    `<path d="M23 11Q23 9 25 9H37" fill="none" stroke="#9aa3b5" stroke-width=".9"/>` +
    latch(8) + latch(37) +
    // кодовый замок с подсветкой
    `<rect x="19" y="26.500" width="14" height="8" rx="1.500" fill="#141220" stroke="url(#${metal})" stroke-width=".9"/>` +
    [0, 1, 2].map((i) => `<rect x="${21 + i * 3.6}" y="28" width="2.800" height="4" rx=".5" fill="${trim}"/>` +
      `<path d="M${21.4 + i * 3.6} 30h2" stroke="#000" stroke-width=".6"/>`).join('') +
    `<circle cx="26" cy="33.500" r=".8" fill="#4dff88"/><circle cx="26" cy="33.500" r="2" fill="#4dff88" opacity=".3"/>` +
    // эмблема набора
    `<g transform="translate(29 41)"><path d="${emblem}" transform="translate(.5 .7)" fill="#000" opacity=".6"/>` +
    `<path d="${emblem}" fill="${trim}" stroke="#fff" stroke-opacity=".5" stroke-width=".3"/></g>` +
    corner(4, 23, 1, 1) + corner(48, 23, -1, 1) + corner(4, 47, 1, -1) + corner(48, 47, -1, -1) +
    `<path d="M59 12l-5 5v4l5-5ZM59 35l-5 5v-4l5-5Z" fill="url(#${metal})"/>` +
    `<path d="M7 25H25L15 45H7Z" fill="#fff" opacity=".09"/>`,
    'cicon', '0 0 64 52', 84, 68,
  );
}

/** кристалл-осколок цвета редкости: ободок, грани, преломления и руны */
export function fragmentIcon(rarity: Rarity): string {
  const color = RARITY_COLORS[rarity];
  const rank = RARITIES.indexOf(rarity);
  const [rim, aura, core] = [uid('fr'), uid('fa'), uid('fc')];
  const outline = 'M33 2L48 14L45 36L30 50L17 37L19 13Z';
  const facets: [string, string, number][] = [
    ['M33 2L19 13L28 20Z', '#fff', 0.55], ['M33 2L48 14L37 19Z', '#fff', 0.25], ['M19 13L17 37L28 32V20Z', '#fff', 0.14],
    ['M48 14L45 36L37 31V19Z', '#000', 0.35], ['M17 37L30 50L28 32Z', '#000', 0.2], ['M45 36L30 50L37 31Z', '#000', 0.55],
  ];
  const runes = 'M30 23l4-3v9l-4 3M30 27h5M25 25l-3 4 3 4M40 23v10l3-4M31 37l3 4 3-5';
  return svg(
    `<defs>` + linear(rim, [[0, '#fff'], [0.35, '#8a93a8'], [0.6, '#eef1f8'], [1, '#3c4254']], 1, 1) +
    radial(aura, [[0, color, 0.35 + rank * 0.1], [1, color, 0]]) +
    radial(core, [[0, '#fff', 0.85], [0.35, color, 0.5], [1, color, 0]]) + `</defs>` +
    `<ellipse cx="32" cy="26" rx="30" ry="26" fill="url(#${aura})"/>` +
    `<path d="${outline}" transform="translate(2 2)" fill="#000" opacity=".5"/>` +
    `<path d="${outline}" fill="${color}"/>` +
    facets.map(([d, fill, o]) => `<path d="${d}" fill="${fill}" opacity="${o}" stroke="#fff" stroke-width=".3"/>`).join('') +
    `<path d="M28 20L37 19V31L28 32Z" fill="${color}" stroke="#fff" stroke-opacity=".6" stroke-width=".5"/>` +
    `<ellipse cx="32" cy="27" rx="12" ry="16" fill="url(#${core})"/>` +
    // преломления света внутри
    `<path d="M21 16L40 44M44 16L24 38M33 4L28 46" stroke="#fff" stroke-opacity=".22" stroke-width=".8"/>` +
    `<path d="${outline}" fill="none" stroke="url(#${rim})" stroke-width="2.2" stroke-linejoin="round"/>` +
    `<path d="${runes}" fill="none" stroke="${color}" stroke-width="2.8" stroke-opacity=".65" stroke-linecap="round"/>` +
    `<path d="${runes}" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round"/>` +
    `<path d="M22 9l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" fill="#fff"/>` +
    (rank >= 4 ? `<path d="M50 30l1 3 3 1-3 1-1 3-1-3-3-1 3-1ZM13 24l.700 2 2 .700-2 .700-.700 2-.700-2-2-.700 2-.700Z" fill="#fff"/>` : ''),
    'cicon', '0 0 64 52', 96, 78,
  );
}

function modeArt(m: ModeDef): string {
  const [a, b] = m.colors;
  const man = (x: number, y: number, k: number) =>
    `<path transform="translate(${x} ${y}) scale(${k})" d="M0-30a8 8 0 1 0 .1 0ZM-14 28L-11-10H11L14 28H5L0 8L-5 28ZM4-2L26 2V7L4 5Z" fill="#160c2b"/>`;
  const count = Math.min(3, m.allies);
  const figures = Array.from({ length: count }, (_, i) => man(110 + (i - (count - 1) / 2) * 46, 66, i === 1 ? 1.1 : 0.9)).join('');
  return `<svg viewBox="0 0 220 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    `<rect width="220" height="100" fill="${a}"/><circle cx="170" cy="30" r="22" fill="${b}"/>` +
    `<path d="M0 100V62H30V46H62V70H150V52H180V64H220V100Z" fill="${b}" opacity=".45"/>${figures}</svg>`;
}

/** оранжевая плашка; тег <i>, чтобы dev.ts не принял её за название предмета */
const ST_BADGE = '<i style="justify-self:center;font:900 13px/1 sans-serif;font-style:normal;letter-spacing:1px;color:#1a0d00;' +
  'background:linear-gradient(#ffb14a,#ff6a00);padding:3px 9px;border-radius:4px;box-shadow:0 0 10px #ff8a1f">ST</i>';

const card = (s: Skin, extra: string, item?: Item): string =>
  `<div class="card" data-rarity="${s.rarity}" style="--r:${RARITY_COLORS[s.rarity]}">` +
  `<b>${item ? itemTitle(item) : skinTitle(s)}</b>` +
  (item?.stattrak && canStatTrak(s) ? ST_BADGE : '') +
  `<small>${s.rarity}${s.style ? ` · ${PATTERN_STYLE_LABELS[s.style]}` : ''}` +
  `${item?.pattern === undefined ? '' : ` · паттерн ${formatPattern(item.pattern)}`}</small>` +
  (item?.stattrak && canStatTrak(s) ? `<small style="color:#ff8a1f">StatTrak: ${item.kills ?? 0}</small>` : '') +
  `${itemArt(s, item?.pattern)}${extra}</div>`;

/** рисунок награды пасса */
function rewardArt(r: PassItem): string {
  const skin = r.skinId ? getSkin(r.skinId) : undefined;
  if (skin) return itemArt(skin);
  if (r.caseId) return caseIcon(CASES.find((c) => c.id === r.caseId)!);
  if (r.charmId) return charmIcon(r.charmId, 52);
  if (r.fragments) return fragmentIcon(Object.keys(r.fragments)[0] as Rarity);
  return coinIcon(r.gold ? 'G' : 'C');
}

function rewardInfo(r: PassItem): { title: string; note: string; color: string } {
  const skin = r.skinId ? getSkin(r.skinId) : undefined;
  if (skin) {
    return { title: skinTitle(skin), color: RARITY_COLORS[skin.rarity],
      note: `${skin.rarity} · ${skin.style ? PATTERN_STYLE_LABELS[skin.style] : KIND_LABELS[skin.kind]}. Попадёт в инвентарь.` };
  }
  if (r.caseId) {
    const def = CASES.find((c) => c.id === r.caseId)!;
    const final = PASS_ONLY_CASES.has(def.id);
    return { title: def.name, color: final ? RARITY_COLORS.Nameless : def.colors[1],
      note: final ? 'Главный приз сезона: гарантированный нож редкости Arcane или Nameless.' : 'Кейс попадёт в инвентарь, открыть можно в любой момент.' };
  }
  if (r.charmId) {
    const c = CHARMS[r.charmId];
    return { title: `Брелок «${c.name}»`, color: RARITY_COLORS[c.rarity], note: 'Вешается на оружие из инвентаря.' };
  }
  if (r.fragments) {
    const rarity = Object.keys(r.fragments)[0] as Rarity;
    return { title: rewardLabel(r), color: RARITY_COLORS[rarity], note: `${CRAFT_COST} фрагментов одной редкости — случайный скин этой редкости.` };
  }
  return { title: rewardLabel(r), color: r.gold ? '#ffd38a' : '#b9cdf0',
    note: r.gold ? 'Gold — для кейсов, наборов и рынка.' : 'Silver — для боксов и серебряных наборов.' };
}

const LOCK = '<svg class="bp-lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#e2e8f0" stroke-width="2.6"/>' +
  '<rect x="4" y="10" width="16" height="12" rx="2.5" fill="#fbbf24" stroke="#451a03"/><path d="M12 14v4" stroke="#451a03" stroke-width="2.4"/></svg>';

/** обновляет DOM на месте: узлы под пальцем не пересоздаются, прокрутка и фокус не сбиваются */
function morph(from: Element, to: Element): void {
  for (const { name } of Array.from(from.attributes)) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const { name, value } of Array.from(to.attributes)) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  const old = Array.from(from.childNodes);
  const next = Array.from(to.childNodes);
  next.forEach((node, i) => {
    const prev = old[i];
    if (!prev) from.appendChild(node);
    else if (prev.nodeName !== node.nodeName) from.replaceChild(node, prev);
    else if (prev instanceof Element) morph(prev, node as Element);
    else if (prev.nodeValue !== node.nodeValue) prev.nodeValue = node.nodeValue;
  });
  old.slice(next.length).forEach((node) => node.remove());
}
const CASUAL_NAME = 'Обезвреживание';

/** 6 карточек: обычный режим с бомбой на старом месте, рейтинговый 5×5 последним */
function modeCards(): (ModeDef & { casual?: boolean })[] {
  const ranked = MODES.find((m) => m.id === 'defuse')!;
  const hints: Partial<Record<GameMode, string>> = { duel: '1 на 1 с ботом вашего уровня', allies: '2×2 с бомбой, ELO' };
  return [
    ...MODES.map((m) => (m.id === 'defuse'
      ? { ...m, name: CASUAL_NAME, hint: '5×5, бомба, без ELO', casual: true }
      : { ...m, name: m.id === 'allies' ? 'Союзники 2×2' : m.name, hint: hints[m.id] ?? m.hint })),
    { ...ranked, hint: '5×5, бомба, до 5 побед, ELO' },
  ];
}

/** круглый значок уровня FACEIT: кольцо заполняется вместе с уровнем */
const faceitBadge = (level: number, color: string, size = 34): string =>
  `<span class="fc-badge" style="--c:${color};--p:${level * 10}%;width:${size}px;height:${size}px;font-size:${Math.round(size * 0.44)}px" ` +
  `title="FACEIT ${level} lvl" aria-label="FACEIT ${level} lvl">${level}</span>`;

function patch(host: Element, html: string): void {
  const next = host.cloneNode(false) as Element;
  next.innerHTML = html;
  morph(host, next);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // по http clipboard недоступен: копируем через временное поле
    const field = document.createElement('textarea');
    field.value = text;
    field.readOnly = true;
    field.style.cssText = 'position:fixed;opacity:0;-webkit-user-select:text;user-select:text';
    document.body.appendChild(field);
    field.select();
    field.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    field.remove();
    return ok;
  }
}

const currencyName = (c: CaseDef): string => (c.currency === 'gold' ? 'Gold' : 'Silver');

const ARMOR_ICON = 'M8 3h3a1 2 0 0 0 2 0h3l4 4-2 3v11H6V10L4 7Z';

function drawCrosshair(el: HTMLElement, c: Crosshair): void {
  const color = CROSSHAIR_COLORS[c.color];
  const line = (x: number, y: number, w: number, h: number) =>
    `<i style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${color};box-shadow:0 0 1px #000"></i>`;
  const { size: s, thickness: t, gap: g } = c;
  el.innerHTML =
    line(g, -t / 2, s, t) + line(-g - s, -t / 2, s, t) +
    line(-t / 2, g, t, s) + line(-t / 2, -g - s, t, s) +
    (c.dot ? line(-t / 2, -t / 2, t, t) : '');
}

type SettingsTab = 'game' | 'video' | 'controls' | 'sound' | 'stats';
type PauseView = 'main' | 'settings' | 'side';

/** значки условий убийства в килл-фиде */
const FLAG_ICONS: Record<KillFlag, string> = {
  headshot: '<circle cx="12" cy="10" r="7"/><path d="M12 1v5M12 14v5M3 10h5M16 10h5M8 22h8"/>',
  jump: '<path d="M6 11l6-7 6 7M12 4v11M5 21h14"/>',
  noscope: '<circle cx="12" cy="12" r="8"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5M4 4l16 16"/>',
  wallbang: '<path d="M10 3h5v18h-5zM2 12h20M18 8l4 4-4 4"/>',
};

/** порядок ячеек в закупке; названия, которых нет в WEAPONS, показываются неактивными */
const BUY_GRID: Partial<Record<Slot, string[]>> = {
  pistol: ['G22', 'USP', 'P350', 'TEC-9'],
  smg: ['MAC10', 'UMP45', 'MP5', 'MP7'],
  rifle: ['FN FAL', 'FAMAS', 'VAL', 'M4', 'AKR'],
  shotgun: ['FabM', 'SM1014', 'SPAS', 'M60'],
  sniper: ['M40', 'Mallard', 'M110', 'AWM'],
};

/** общий силуэт класса для оружия, которого ещё нет в игре */
const CLASS_SHAPES: Partial<Record<Slot, string>> = {
  pistol: 'M28 10H74V20H56L52 23H46L42 37H30L35 20H28Z',
  smg: 'M22 12H70V15H84V19H70V23H56V38H47V23H40L36 33H28L31 23H22Z',
  rifle: 'M4 14H28V12H66V16H96V19H66V23H56L62 36L52 38L46 23H40L36 34H28L31 23H26L6 28Z',
  shotgun: 'M4 18L28 13H62V15H94V19H62V21H88V25H62V23H40L36 32H28L32 23L8 31Z',
  sniper: 'M4 16L28 14H64V17H98V20H64V23H44L40 31H32L34 24L6 30ZM30 6H62V11H30ZM38 11H42V14H38ZM52 11H56V14H52Z',
};

const whiteIcon = (weapon: WeaponId | undefined, slot: Slot): string => {
  const path = weapon
    ? `<path d="${SHAPES[weapon][2]}" fill="#b9b9b9" fill-rule="evenodd"/><path d="${SHAPES[weapon][0]}" fill="#e4e4e4"/>`
    : `<path d="${CLASS_SHAPES[slot]}" fill="#e4e4e4"/>`;
  return svg(path);
};

const PROMO_LOG = 'standvibe-promo-log';
function promoLog(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(PROMO_LOG) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

/** положения по умолчанию для кнопок, которых ещё нет на экране (доли экрана) */
const FALLBACK_SPOTS: Record<HudButtonId, [number, number]> = {
  'joy-zone': [0.13, 0.76], 'btn-fire': [0.9, 0.7], 'btn-fire-left': [0.06, 0.34], 'btn-aim': [0.93, 0.46],
  'btn-jump': [0.79, 0.86], 'btn-reload': [0.79, 0.64], 'btn-knife': [0.36, 0.88], 'btn-inspect': [0.64, 0.88],
  'btn-use': [0.68, 0.72], 'btn-buy': [0.42, 0.65],
};
// кнопка приседа: добавляем в список раскладки до загрузки сохранения, чтобы редактор и сейв её знали
const CROUCH = 'btn-crouch' as HudButtonId;
(HUD_BUTTONS as Record<string, string>)[CROUCH] = 'Присед';
FALLBACK_SPOTS[CROUCH] = [0.87, 0.9];

const LAYOUT_PROPS = ['left', 'top', 'right', 'bottom', 'transform'] as const;

function modal(id: string): HTMLDivElement {
  const el = document.createElement('div');
  el.id = id;
  el.className = 'modal';
  el.hidden = true;
  document.body.appendChild(el);
  return el;
}

export class UI {
  /** открыто меню паузы или редактор кнопок: main.ts на это время замораживает игру */
  paused = false;
  /** main.ts подставляет сюда список участников матча */
  roster: () => RosterEntry[] = () => [];

  private noticeTimer = 0;
  private spinning = false;
  private mode: GameMode = 'tdm';
  private settingsTab: SettingsTab = 'game';
  private sticker = '';
  private caseView = '';
  private charmTarget = '';
  /** uid предмета, разбор которого ждёт подтверждения */
  private dismantleArmed = '';
  private pauseView: PauseView = 'main';
  private passModal = modal('pass-modal');
  private passTab: 'progress' | 'quests' = 'progress';
  private passPick: [PassTrack, number] = ['free', 1];
  /** «сезон:вкладка», показанные сейчас: при смене ленту центрируем заново */
  private passShown = '';
  private profileModal = modal('my-profile');
  /** подпись кнопки копирования ID */
  private copyNote = '';
  /** кнопка дорогой покупки, ждущая второго нажатия */
  private buyArmed = '';
  private modeScreen = modal('mode-screen');
  private picker = modal('sticker-modal');
  private sideScreen = modal('side-screen');
  private promoModal = modal('promo-modal');
  private levelModal = modal('level-modal');
  private caseModal = modal('case-modal');
  private charmModal = modal('charm-modal');
  private revealModal = modal('reveal-modal');
  private pauseButton = $<HTMLButtonElement>('btn-pause');
  private pauseMenu = $('pause-menu');
  private editor = $('layout-editor');
  private draft: HudLayout = {};
  private selected: HudButtonId = 'btn-fire';
  private originalStyles = new Map<HTMLElement, string>();

  private scoreboard = document.createElement('div');
  /** смерти за матч по ключу «сторона:имя», у игрока ключ «you» */
  private deaths = new Map<string, number>();

  constructor(
    private eco: Economy,
    private onStart: (mode: GameMode, side: Side) => void,
    private onSettings: () => void = () => {},
  ) {
    // золотой указатель рулетки
    const pointer = document.createElement('style');
    pointer.textContent = '.reel::after { background: #ffd257; width: 3px; box-shadow: 0 0 8px 2px #ffb020; z-index: 1; }';
    document.head.appendChild(pointer);
    const banner = document.querySelector('.pass b');
    if (banner) banner.textContent = PASS_NAME;
    this.bindMatchMenu();
    this.mountDevButton();
    this.bindScoreboard();
    this.bindCrouch();
    this.bindBuyButton();
    this.bindTabs();
    this.bindActions();
    this.bindModals();
    this.bindProfile();
    this.bindSettings($('tab-settings'));
    this.bindSettings(this.pauseMenu);
    // после перезагрузки iOS просит разрешение заново: берём его с первого нажатия
    if (controls.gyro) document.addEventListener('click', () => void requestGyro(), { once: true, capture: true });
    this.fillFilters();
    this.renderSettings();
    eco.onChange(() => this.render());
    this.watchMarket();
    this.render();
  }

  private bindMatchMenu(): void {
    // выход из матча в меню, но обработчик main.ts остаётся на старой кнопке
    $('btn-exit').hidden = true;
    onPress(this.pauseButton, () => this.openPause());
    // клавиатура (Enter/Space) присылает click без касания
    this.pauseButton.addEventListener('click', (e) => { if (!e.detail) this.openPause(); });
    this.pauseMenu.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-pause], [data-switch]');
      if (!el) return;
      const side = el.dataset.switch as Side | undefined;
      if (side) {
        // смена команды начинает матч заново за новую сторону
        this.closePause();
        this.eco.setSide(side);
        this.onStart(this.mode, side);
        return;
      }
      const act = el.dataset.pause;
      if (act === 'dev') window.dispatchEvent(new Event('open-dev'));
      else if (act === 'resume') this.closePause();
      else if (act === 'layout') this.openEditor();
      else if (act === 'leave') {
        this.closePause();
        $('btn-exit').click();
      } else {
        this.pauseView = act as PauseView;
        this.renderPause();
      }
    });
    this.bindEditor();
  }

  /** кнопка чит-меню рядом с балансом; само окно открывает dev.ts по событию open-dev */
  private mountDevButton(): void {
    const button = document.createElement('button');
    button.id = 'btn-dev';
    button.type = 'button';
    button.textContent = 'DEV';
    button.setAttribute('aria-label', 'Чит-меню');
    button.style.cssText = 'padding:6px 12px;font-size:14px;font-weight:900;color:#1a0f00;background:#ffd21f;box-shadow:0 0 10px #ffd21f99';
    button.addEventListener('click', () => window.dispatchEvent(new Event('open-dev')));
    document.querySelector('.wallet')?.prepend(button);
  }

  // ---------- таблица счёта ----------
  private bindScoreboard(): void {
    this.scoreboard.id = 'scoreboard';
    this.scoreboard.hidden = true;
    $('hud').append(this.scoreboard);
    onPress(document.querySelector<HTMLElement>('.scorebar')!, () => this.toggleScoreboard());
    onPress(this.scoreboard, () => this.toggleScoreboard(false));
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || $('hud').hidden || !this.pauseMenu.hidden) return;
      e.preventDefault();
      if (!e.repeat) this.toggleScoreboard();
    });
  }

  private toggleScoreboard(show = this.scoreboard.hidden): void {
    this.scoreboard.hidden = !show;
    if (show) this.renderScoreboard();
  }

  private renderScoreboard(): void {
    const players = this.roster();
    const { level, color } = this.eco.rank();
    // боты играют на уровне игрока, поэтому значок у всех один
    const badge = RANKED_MODES.includes(this.mode) && !this.casual ? faceitBadge(level, color, 18) : '';
    const team = (side: Side) =>
      `<table style="--side:${SIDES[side].color}"><caption>${side}</caption>` +
      `<thead><tr><th>Игрок</th><th>K</th><th>D</th><th>Статус</th></tr></thead><tbody>` +
      players.filter((p) => p.side === side).sort((a, b) => b.kills - a.kills).map((p) =>
        `<tr class="${p.you ? 'you' : ''} ${p.alive ? '' : 'dead'}"><td>${badge}${escapeHtml(p.name)}</td><td>${p.kills}</td>` +
        `<td>${this.deaths.get(p.you ? 'you' : `${side}:${p.name}`) ?? 0}</td><td>${p.alive ? 'Жив' : 'Мёртв'}</td></tr>`).join('') +
      `</tbody></table>`;
    const html = team('CT') + team('T');
    // перерисовываем только при изменениях: метод вызывается каждый кадр
    if (this.scoreboard.dataset.html !== html) {
      this.scoreboard.dataset.html = html;
      this.scoreboard.innerHTML = html;
    }
  }

  /** обработчик закупки живёт в main.ts на click, поэтому вызываем его сразу по касанию */
  private bindBuyButton(): void {
    const button = $<HTMLButtonElement>('btn-buy');
    // настоящий click мышью гасим, иначе меню откроется и тут же закроется
    button.addEventListener('click', (e) => { if (e.detail) e.stopImmediatePropagation(); }, true);
    onPress(button, () => button.click());
  }

  private bindTabs(): void {
    const tabs = document.querySelectorAll<HTMLButtonElement>('.tabs button');
    tabs.forEach((btn) =>
      btn.addEventListener('click', () => {
        tabs.forEach((t) => {
          t.classList.toggle('active', t === btn);
          $(`tab-${t.dataset.tab}`).hidden = t !== btn;
        });
      }),
    );
  }

  private bindActions(): void {
    const on = (id: string, fn: () => void) => $(id).addEventListener('click', fn);
    on('bonus-start', () => this.eco.claimStartBonus());
    on('bonus-match', () => this.eco.claimMatchRewards());
    on('btn-daily', () => this.eco.claimDaily());
    on('btn-friends', () => this.findFriends());
    on('plus-silver', () => this.claimBonus());
    on('plus-gold', () => this.claimBonus());
    on('btn-play', () => this.openSideScreen());
    on('btn-levels', () => this.openLevels());
    on('btn-promo', () => this.openPromo());
    document.querySelector('.rank')?.addEventListener('click', () => this.openLevels());
    on('btn-mode', () => (this.modeScreen.hidden = false));
    on('roulette-close', () => ($('roulette').hidden = true));
    on('result-ok', () => {
      $('result').hidden = true;
      this.showLobby();
    });

    $('lobby').addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('.pass')) {
        this.openPass();
        return;
      }
      const level = target.closest<HTMLElement>('[data-level-claim]')?.dataset.levelClaim;
      if (level) {
        this.eco.claimLevel(Number(level));
        return;
      }
      const side = target.closest<HTMLElement>('#side-switch [data-side]')?.dataset.side;
      if (side) {
        this.eco.setSide(side as Side);
        return;
      }
      const btn = target.closest<HTMLButtonElement>('button[data-act]');
      if (btn) this.runAction(btn);
    });
  }

  /** общие действия карточек в лобби и в окнах */
  private runAction(btn: HTMLButtonElement): void {
    const id = btn.dataset.id as string;
    const act = btn.dataset.act;
    // разбор необратим: первое нажатие только взводит кнопку
    if (act === 'dismantle' && this.dismantleArmed !== id) {
      this.dismantleArmed = id;
      this.renderInventory();
      return;
    }
    this.dismantleArmed = '';
    if (act === 'bundle') {
      this.buyBundle(id);
      return;
    }
    this.buyArmed = '';
    switch (act) {
      case 'open': this.openCase(id); break;
      case 'buy-case': this.eco.buyCase(id); break;
      case 'contents': this.openContents(id); break;
      case 'equip': this.eco.equip(id); break;
      case 'sell': this.eco.sell(id); break;
      case 'sell-case': this.eco.sellCase(id); break;
      case 'sell-charm': this.eco.sellCharm(id as CharmId); break;
      case 'sell-fragment': this.eco.sellFragment(id as Rarity); break;
      case 'buy': this.eco.buy(id); break;
      case 'buy-st': this.eco.buy(id, true); break;
      case 'stick': this.openPicker(id); break;
      case 'dismantle': this.eco.dismantle(id); break;
      case 'craft': this.craft(id as Rarity); break;
      case 'buy-fragment': this.eco.buyFragments(id as Rarity); break;
      case 'charm': this.openCharms(id); break;
    }
  }

  private claimBonus(): void {
    if (!this.eco.claimStartBonus()) this.eco.claimMatchRewards();
  }

  private findFriends(): void {
    const names = ['Барс', 'Лис', 'Сокол', 'Рысь', 'Беркут', 'Варан', 'Филин', 'Шакал'];
    $('friends-list').innerHTML = names
      .sort(() => Math.random() - 0.5)
      .slice(0, 4)
      .map((n) => `<li><i>${n[0]}</i><div>${n}<small>Бот, в сети</small></div></li>`)
      .join('');
  }

  // ---------- окна ----------
  /** сидит ли игрок; об изменениях сообщает событие so2-crouch */
  crouching = false;

  private setCrouch(on: boolean): void {
    if (this.crouching === on) return;
    this.crouching = on;
    const button = $('btn-crouch');
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', String(on));
    window.dispatchEvent(new CustomEvent('so2-crouch', { detail: on }));
  }

  private bindCrouch(): void {
    onPress($('btn-crouch'), () => this.setCrouch(!this.crouching));
  }

  /** выбран обычный режим с бомбой: без ELO */
  private casual = false;

  private bindModals(): void {
    this.modeScreen.innerHTML =
      `<div class="box wide"><h2>Выберите режим</h2><div class="mode-grid">` +
      modeCards().map((m) => `<button class="mode-card" data-mode-id="${m.id}" ${m.casual ? 'data-casual' : ''}>${modeArt(m)}<b>${m.name}</b><small>${m.hint}</small>` +
        `${RANKED_MODES.includes(m.id) && !m.casual ? '<span class="fc-mode"></span>' : ''}</button>`).join('') +
      `</div><button data-close>Назад</button></div>`;
    const paintRanks = (): void => {
      const { elo, level, color } = this.eco.rank();
      $('lobby-faceit').innerHTML = faceitBadge(level, color, 30);
      this.modeScreen.querySelectorAll('.fc-mode').forEach((el) => {
        // у каждой карточки свой рейтинг
        const card = el.closest<HTMLElement>('[data-mode-id]')!.dataset.modeId as 'defuse' | 'allies' | 'duel';
        const { elo, level, color } = this.eco.rank(card);
        el.innerHTML = `${faceitBadge(level, color, 26)}<span>${elo} ELO</span>`;
      });
    };
    paintRanks();
    this.eco.onChange(paintRanks);
    this.modeScreen.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const pick = target.closest<HTMLElement>('[data-mode-id]');
      if (pick) {
        this.mode = pick.dataset.modeId as GameMode;
        this.casual = pick.hasAttribute('data-casual');
        // по этой подписи economy.ts решает, начислять ли ELO
        $('mode-name').textContent = this.casual ? CASUAL_NAME : MODES.find((m) => m.id === this.mode)!.name;
      }
      if (pick || target.closest('[data-close]')) this.modeScreen.hidden = true;
    });

    // click, а не pointerdown: свайп по ленте не выбирает уровень; задержки нет из-за touch-action: manipulation
    this.passModal.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!btn || btn.disabled) return;
      const { tab, cell, act, quest, season } = btn.dataset;
      const armed = this.buyArmed;
      this.buyArmed = '';
      if (btn.hasAttribute('data-close')) this.passModal.hidden = true;
      else if (tab) this.passTab = tab as 'progress' | 'quests';
      else if (season) this.eco.setPassSeason(Number(season) as SeasonId);
      else if (cell) {
        const [track, level] = cell.split(':');
        this.passPick = [track as PassTrack, Number(level)];
      } else if (act === 'claim') this.eco.claimPass(this.passPick[1], this.passPick[0]);
      else if (act === 'claim-all') this.eco.claimAllPass();
      else if (act === 'gold-pass') {
        // дорогая покупка: первое нажатие только взводит кнопку
        if (armed === 'pass') this.eco.buyGoldPass();
        else this.buyArmed = 'pass';
      } else if (quest) this.eco.claimQuest(quest as QuestId);
      this.renderPass();
    });

    this.picker.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!btn) return;
      if (btn.dataset.uid) this.eco.applySticker(btn.dataset.uid, this.sticker);
      this.picker.hidden = true;
    });

    this.sideScreen.addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      const side = target.closest<HTMLElement>('[data-pick]')?.dataset.pick as Side | undefined;
      if (side) {
        this.sideScreen.hidden = true;
        this.eco.setSide(side);
        this.onStart(this.mode, side);
      } else if (target.closest('[data-close]')) this.sideScreen.hidden = true;
    });

    this.levelModal.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!btn) return;
      if (btn.dataset.claim === 'all') this.eco.pendingLevels().forEach((l) => this.eco.claimLevel(l));
      else if (btn.dataset.claim) this.eco.claimLevel(Number(btn.dataset.claim));
      else this.levelModal.hidden = true;
    });

    for (const win of [this.caseModal, this.charmModal, this.revealModal, this.promoModal]) {
      win.addEventListener('click', (e) => {
        const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
        if (!btn) return;
        if (btn.hasAttribute('data-close')) {
          win.hidden = true;
        } else if (btn.dataset.act === 'attach') {
          this.eco.attachCharm(this.charmTarget, btn.dataset.id as CharmId);
        } else if (btn.dataset.act === 'detach') {
          this.eco.detachCharm(this.charmTarget);
        } else if (btn.dataset.act) {
          if (btn.dataset.act === 'open') win.hidden = true;
          this.runAction(btn);
        }
      });
    }
  }

  // ---------- выбор стороны ----------
  private openSideScreen(): void {
    const found = MODES.find((m) => m.id === this.mode)!;
    const mode = this.casual ? { ...found, name: CASUAL_NAME } : found;
    const bombs = this.mode === 'defuse' || this.mode === 'allies';
    this.sideScreen.innerHTML =
      `<div class="box wide"><h2>ВЫБЕРИТЕ КОМАНДУ</h2><p>${mode.name}: ${mode.hint}</p><div class="side-grid">` +
      (['CT', 'T'] as Side[]).map((id) => {
        const side = SIDES[id];
        const task = bombs ? side.bombTask : this.mode === 'arms' ? 'пройдите всё оружие первым' : 'уничтожьте противников';
        return `<button class="side-card ${this.eco.data.side === id ? 'active' : ''}" data-pick="${id}" style="--side:${side.color}">` +
          `${itemArt(this.eco.equippedAgent(id))}<b>${side.name} (${id})</b><span>${this.eco.equippedAgent(id).name}</span><small>Задача: ${task}</small></button>`;
      }).join('') +
      `</div><button data-close>Назад</button></div>`;
    this.sideScreen.hidden = false;
  }

  // ---------- промокоды ----------
  private openPromo(): void {
    this.promoModal.innerHTML =
      `<div class="box"><h2>Промокоды</h2><form class="promo-form">` +
      `<input name="code" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Введите код" ` +
      `style="-webkit-user-select:text;user-select:text;font-size:16px">` +
      `<button type="submit">Активировать</button></form><p class="promo-msg" aria-live="polite"></p>` +
      `<h3>Полученные награды</h3><ul class="promo-list"></ul><button data-close>Закрыть</button></div>`;
    this.promoModal.querySelector('form')!.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.redeem();
    });
    this.renderPromoList();
    this.promoModal.hidden = false;
  }

  private renderPromoList(): void {
    const log = promoLog();
    const list = this.promoModal.querySelector('.promo-list')!;
    const words = Object.keys(customPromos());
    list.replaceChildren(...this.eco.data.promoUsed.map((id) => {
      const li = document.createElement('li');
      const code = id.replace(/^DEV:/, '');
      const word = id.startsWith('DEV:') ? words.find((w) => w.toUpperCase() === code.toUpperCase()) : undefined;
      li.textContent = `${word ?? code}: ${log[id] ?? 'получено'}`;
      return li;
    }).reverse());
    if (!list.childElementCount) list.textContent = 'Пока ничего не активировано';
  }

  private async redeem(): Promise<void> {
    const input = this.promoModal.querySelector('input')!;
    const msg = this.promoModal.querySelector<HTMLElement>('.promo-msg')!;
    const result = await redeemCode(this.eco, input.value);
    const errors = { used: 'Этот код уже использован', unknown: 'Код не найден', empty: 'Введите код' };
    if (result.status !== 'ok') {
      msg.textContent = errors[result.status];
      return;
    }
    const label = rewardLabel(result.reward);
    msg.textContent = `Получено: ${label}`;
    input.value = '';
    const id = this.eco.data.promoUsed[this.eco.data.promoUsed.length - 1];
    try {
      localStorage.setItem(PROMO_LOG, JSON.stringify({ ...promoLog(), [id]: label }));
    } catch {
      // без хранилища список покажет только названия кодов
    }
    this.renderPromoList();
  }

  // ---------- награды за уровень ----------
  private openLevels(): void {
    this.levelModal.hidden = false;
    this.renderLevels();
  }

  private renderLevels(): void {
    const info = this.eco.levelInfo();
    const pending = this.eco.pendingLevels();
    const scroll = this.levelModal.querySelector('.box')?.scrollTop ?? 0;
    // сначала то, что можно забрать, потом ближайшие уровни, в конце полученные
    const next = Array.from({ length: 8 }, (_, i) => info.level + 1 + i);
    const claimed = [...this.eco.data.levelClaimed].sort((a, b) => b - a);
    const row = (level: number, status: 'ready' | 'locked' | 'claimed') =>
      `<div class="pass-row ${status}"><b>Ур. ${level}</b><span>${rewardLabel(levelReward(level))}</span>` +
      `<button data-claim="${level}" ${status === 'ready' ? '' : 'disabled'}>` +
      `${{ ready: 'Забрать', locked: 'Закрыто', claimed: 'Получено' }[status]}</button></div>`;
    this.levelModal.innerHTML =
      `<div class="box"><h2>Награды за уровень</h2><p>Уровень ${info.level}: ${info.current} / ${info.need} XP</p>` +
      (pending.length > 1 ? `<button data-claim="all">Забрать всё (${pending.length})</button>` : '') +
      pending.map((l) => row(l, 'ready')).join('') +
      next.map((l) => row(l, 'locked')).join('') +
      claimed.map((l) => row(l, 'claimed')).join('') +
      `<button>Закрыть</button></div>`;
    this.levelModal.querySelector('.box')!.scrollTop = scroll;
  }

  // ---------- содержимое кейса ----------
  private readonly reel = document.querySelector<HTMLElement>('#roulette .reel')!;
  private reelCase = '';
  private drop: [string, string] = ['', ''];

  private openContents(caseId: string): void {
    if (!this.spinning) this.caseView = caseId;
    this.caseModal.hidden = false;
    this.renderContents();
  }

  private renderContents(): void {
    const def = CASES.find((c) => c.id === this.caseView);
    // во время прокрутки экран не перестраиваем, иначе анимация оборвётся
    if (!def || this.spinning) return;
    const owned = this.eco.ownedCount(def.id);
    const groups = caseContents(def.id);
    const skins = groups.flatMap((g) => g.skins);
    const scroll = this.caseModal.firstElementChild?.scrollTop ?? 0;
    const fresh = this.reelCase !== def.id;
    if (fresh) this.drop = ['', ''];
    const [won, color] = this.drop;
    this.caseModal.innerHTML =
      `<div class="box case-screen">` +
      `<header class="case-head"><button class="case-back" data-close aria-label="Назад">&lt;</button>` +
      `${caseIcon(def)}<h2>${def.name}</h2>` +
      `<p class="case-drop" style="--r:${color}" ${won ? '' : 'hidden'}>${won}</p></header>` +
      `<section class="case-stage"><div class="case-slot"></div>` +
      (owned
        ? `<button class="case-main" data-act="open" data-id="${def.id}">ОТКРЫТЬ</button>` +
          `<small>В инвентаре: ${owned}</small>` +
          `<button data-act="sell-case" data-id="${def.id}">Продать за ${this.eco.caseSellValue(def.id)} G</button>`
        : PASS_ONLY_CASES.has(def.id) ? '<small>Выдаётся только на 45 уровне Gold Pass</small>'
        : `<button class="case-main" data-act="buy-case" data-id="${def.id}" ${this.eco.canBuyCase(def.id) ? '' : 'disabled'}>` +
          `КУПИТЬ за ${def.price} ${currencyName(def)}</button>`) +
      `</section><h3>Открыв этот набор, вы получите один из предметов` +
      `${skins.some((s) => canStatTrak(s)) ? ' с возможными категориями: <em>ST</em>' : ''}</h3>` +
      `<p class="case-odds">${groups.map((g) => `<span style="color:${RARITY_COLORS[g.rarity]}">${g.rarity} ${g.chance.toFixed(2)}%</span>`).join('')}</p>` +
      `<div class="grid case-grid">${skins.map((s) => card(s, '')).join('')}</div></div>`;
    this.caseModal.querySelector('.case-slot')!.replaceWith(this.reel);
    if (fresh && skins.length) {
      this.reelCase = def.id;
      const el = $('strip');
      el.style.transition = 'none';
      el.style.transform = 'translateX(0)';
      el.innerHTML = Array.from({ length: 14 }, (_, i) => this.reelItem(skins[(i * 5) % skins.length])).join('');
    } else {
      this.caseModal.firstElementChild!.scrollTop = scroll;
    }
  }

  private reelItem(s: Skin, extra = '', pattern?: number): string {
    return `<div class="item" data-rarity="${s.rarity}" style="--r:${RARITY_COLORS[s.rarity]}">` +
      `${extra}${itemArt(s, pattern)}<span>${s.name}</span></div>`;
  }

  // ---------- брелки ----------
  private openCharms(uid: string): void {
    this.charmTarget = uid;
    this.charmModal.hidden = false;
    this.renderCharms();
  }

  private renderCharms(): void {
    const item = this.eco.data.items.find((i) => i.uid === this.charmTarget);
    if (!item) {
      this.charmModal.hidden = true;
      return;
    }
    const skin = getSkin(item.skinId)!;
    this.charmModal.innerHTML =
      `<div class="box"><h2>Брелок на ${itemTitle(item)}</h2>${itemArt(skin, item.pattern)}` +
      (item.charm
        ? `<p>${charmIcon(item.charm)} Сейчас: ${CHARMS[item.charm].name}</p><button data-act="detach">Снять</button>`
        : '<p>Брелок не надет</p>') +
      this.ownedCharmsGrid() +
      `<button data-close>Закрыть</button></div>`;
  }

  /** только брелки из инвентаря: купить новые можно на Рынке */
  private ownedCharmsGrid(): string {
    const owned = (Object.keys(CHARMS) as CharmId[]).filter((id) => this.eco.charmCount(id) > 0);
    if (!owned.length) return '<p>Свободных брелков нет. Их можно купить на Рынке или выбить из чарм-пака.</p>';
    return `<div class="grid" style="width:100%">` + owned.map((id) => {
      const c = CHARMS[id];
      return `<div class="card" style="--r:${RARITY_COLORS[c.rarity]}"><b>${c.name}</b><small>${c.rarity}</small>${charmIcon(id, 44)}` +
        `<button data-act="attach" data-id="${id}">Повесить (${this.eco.charmCount(id)})</button></div>`;
    }).join('') + `</div>`;
  }

  // ---------- крафт ----------
  private craft(rarity: Rarity): void {
    // пока крутится рулетка, фрагменты не тратим
    if (this.spinning) return;
    // eco.craft списывает фрагменты и сразу кладёт скин в инвентарь и в сохранение
    const result = this.eco.craft(rarity);
    if (!result) return;
    const { item, skin } = result;
    // прячем предмет до остановки ленты; в сохранении он остаётся на случай закрытия игры
    const items = this.eco.data.items;
    items.splice(items.indexOf(item), 1);
    this.spinning = true;
    this.render();

    const pool = CATALOG.filter((s) => s.rarity === rarity);
    const winIndex = 34;
    const strip = Array.from({ length: 40 }, (_, i) =>
      (i === winIndex ? skin : pool[Math.floor(Math.random() * pool.length)]));
    const roulette = $('roulette');
    roulette.innerHTML =
      `<div class="box case-screen">` +
      `<header class="case-head"><h2 style="color:${RARITY_COLORS[rarity]}">Крафт: ${rarity}</h2></header>` +
      `<section class="case-stage"><div class="case-slot"></div></section>` +
      `<h3>Все возможные скины этой редкости</h3>` +
      `<div class="grid case-grid">${pool.map((s) => card(s, '')).join('')}</div></div>`;
    roulette.querySelector('.case-slot')!.replaceWith(this.reel);
    // следующий открытый кейс заново заполнит ленту своими предметами
    this.reelCase = '';
    roulette.hidden = false;

    const el = $('strip');
    el.style.transition = 'none';
    el.style.transform = 'translateX(0)';
    el.innerHTML = strip.map((s, i) => this.reelItem(s, '', i === winIndex ? item.pattern : undefined)).join('');
    void el.offsetWidth;
    el.style.transition = '';
    const jitter = (Math.random() - 0.5) * 110;
    el.style.transform = `translateX(${this.reel.clientWidth / 2 - (winIndex * 156 + 75 + jitter)}px)`;

    window.setTimeout(() => {
      this.spinning = false;
      this.eco.data.items.push(item);
      // сохраняем и перерисовываем лобби уже с новым предметом
      (this.eco as unknown as { commit(): void }).commit();
      roulette.hidden = true;
      this.revealModal.innerHTML =
        `<div class="box"><h2>Награда</h2><div style="width:min(220px,100%)">${card(skin, '', item)}</div>` +
        `<button data-close>Забрать</button></div>`;
      this.revealModal.hidden = false;
    }, 5100);
  }

  private openPicker(stickerUid: string): void {
    this.sticker = stickerUid;
    const targets = this.eco.data.items.filter(
      (i) => getSkin(i.skinId)?.kind === 'weapon' && (i.stickers?.length ?? 0) < MAX_STICKERS,
    );
    this.picker.innerHTML =
      `<div class="box"><h2>Куда наклеить?</h2>` +
      (targets.length
        ? targets.map((i) => `<button data-uid="${i.uid}">${itemTitle(i)} (${i.stickers?.length ?? 0}/${MAX_STICKERS})</button>`).join('')
        : '<p>Сначала получите скин на оружие.</p>') +
      `<button>Отмена</button></div>`;
    this.picker.hidden = false;
  }

  // ---------- Мой профиль ----------
  private bindProfile(): void {
    // окно и обработчики, созданные economy.ts, заменяем своими: копии узлов не несут слушателей
    document.getElementById('profile-modal')?.remove();
    for (const old of [$('nickname'), document.querySelector<HTMLElement>('.player-id')]) {
      if (!old) continue;
      const copy = old.cloneNode(true) as HTMLElement;
      old.replaceWith(copy);
      // аватарку не трогаем: 5 нажатий на неё открывают меню разработчика
      copy.addEventListener('click', () => {
        this.copyNote = '';
        this.profileModal.hidden = false;
        this.renderProfile();
        this.profileModal.querySelector('input')!.value = this.eco.profile.nickname;
      });
    }

    $('btn-profiles').addEventListener('click', () => {
      this.copyNote = '';
      this.profileModal.hidden = false;
      this.renderProfile();
      this.profileModal.querySelector('input')!.value = this.eco.profile.nickname;
      document.getElementById('mp-accounts')?.scrollIntoView({ block: 'nearest' });
    });

    const saveName = (): void => {
      const input = this.profileModal.querySelector('input')!;
      this.eco.setNickname(input.value);
      input.value = this.eco.profile.nickname;
    };
    this.profileModal.addEventListener('change', saveName);
    this.profileModal.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') (e.target as HTMLElement).blur();
    });
    this.profileModal.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!btn || btn.disabled) return;
      const { avatar, frame, act } = btn.dataset;
      if (btn.hasAttribute('data-close')) {
        saveName();
        this.profileModal.hidden = true;
        return;
      }
      if (avatar) this.eco.setAvatar(avatar as AvatarId);
      else if (frame) this.eco.setFrame(frame as FrameId);
      else if (act === 'login' || act === 'new' || act === 'delete') this.accountAction(act, btn.dataset.id);
      else if (act === 'save-name') saveName();
      else if (act === 'copy-id') {
        void copyText(this.eco.profile.id).then((ok) => {
          this.copyNote = ok ? '✓ Скопировано' : 'Не удалось';
          this.renderProfile();
        });
      }
      this.renderProfile();
    });
  }

  /** уровень и аватарка неактивных аккаунтов лежат в их копиях сохранений */
  private accountRows(): string {
    let stored: { profile: { id: string; avatar: string }; save: string }[] = [];
    try {
      stored = JSON.parse(localStorage.getItem('standvibe-accounts-v1') ?? '[]');
    } catch { /* список повреждён: покажем без деталей */ }
    const list = this.eco.accounts();
    const rows = list.map((a) => {
      let avatar: string = this.eco.profile.avatar;
      let level = this.eco.levelInfo().level;
      if (!a.active) {
        const other = stored.find((x) => x.profile?.id === a.id);
        avatar = other?.profile.avatar ?? avatar;
        try {
          level = Math.floor((Number(JSON.parse(other?.save ?? '{}').xp) || 0) / XP_PER_LEVEL) + 1;
        } catch { level = 1; }
      }
      const art = AVATARS.find((x) => x.id === avatar) ?? AVATARS[0];
      return `<div class="mp-acc${a.active ? ' active' : ''}"><span class="pf-face" style="color:${art.color}">${art.art}</span>` +
        `<div><b>${a.nickname}</b><small>ID ${a.id}, ур. ${level}</small></div>` +
        `<button data-act="login" data-id="${a.id}" ${a.active ? 'disabled' : ''}>${a.active ? 'Вы здесь' : 'Войти'}</button>` +
        `<button class="mp-del" data-act="delete" data-id="${a.id}">Удалить аккаунт</button></div>`;
    }).join('');
    return `<section id="mp-accounts"><h3>Аккаунты ${list.length}/${MAX_ACCOUNTS}</h3>${rows}` +
      `<button data-act="new" ${list.length >= MAX_ACCOUNTS ? 'disabled' : ''}>+ Создать новый аккаунт</button></section>`;
  }

  private accountAction(act: string, id = ''): void {
    if (act === 'login') this.eco.switchAccount(id);
    else if (act === 'new') {
      const name = window.prompt('Ник нового аккаунта', `Player${this.eco.accounts().length + 1}`);
      if (name !== null) this.eco.createAccount(name);
    } else if (act === 'delete') {
      const name = this.eco.accounts().find((a) => a.id === id)?.nickname;
      if (window.confirm(`Удалить аккаунт «${name}»? Весь прогресс пропадёт без возврата.`)) this.eco.deleteAccount(id);
    }
  }

  private renderProfile(): void {
    if (this.profileModal.hidden) return;
    const { profile, data } = this.eco;
    const { level } = this.eco.levelInfo();
    const frame = this.eco.frameUnlocked(profile.frame) ? profile.frame : 'bronze';
    const mine = AVATARS.find((a) => a.id === profile.avatar) ?? AVATARS[0];
    const avatars = AVATARS.map((a) =>
      `<button data-avatar="${a.id}" class="${a.id === mine.id ? 'active' : ''}" aria-label="${a.name}" style="color:${a.color}">${a.art}</button>`).join('');
    const frames = FRAMES.map((f) => {
      const open = this.eco.frameUnlocked(f.id);
      return `<button data-frame="${f.id}" class="${f.id === frame ? 'active' : ''}" ${open ? '' : 'disabled'}>` +
        `<span class="pf-face frame-${f.id}" style="color:${mine.color}">${mine.art}</span><b>${f.name}</b><small>ур. ${f.level}</small></button>`;
    }).join('');
    const ranks = ([['defuse', 'Соревновательный'], ['allies', 'Союзники'], ['duel', 'Дуэль 1×1']] as const).map(([mode, name]) => {
      const r = this.eco.rank(mode);
      return `<div class="mp-rank"><small>${name}</small>${faceitBadge(r.level, r.color, 44)}<b>ELO ${r.elo}</b></div>`;
    }).join('');
    const st = data.stats;
    const ring = (title: string, value: string, part: number, detail: string): string =>
      `<div class="mp-stat"><i style="--p:${Math.round(part * 100)}%"><b>${value}</b></i><div><b>${title}</b><small>${detail}</small></div></div>`;
    const top = (Object.entries(st.weaponKills) as [WeaponId, number][])
      .filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([id, n]) => `<li>${weaponIcon(id)}<span>${WEAPONS[id].name}</span><b>${n}</b></li>`).join('');
    // value поля здесь не задаём: иначе обновление затрёт набираемый ник
    patch(this.profileModal,
      `<div class="box mp"><header><h2>Мой профиль</h2><button data-close aria-label="Закрыть">✕</button></header>` +
      `<div class="mp-cols"><div>` +
      `<div class="mp-top"><span class="pf-face mp-big frame-${frame}" style="color:${mine.color}">${mine.art}</span>` +
      `<div class="mp-fields"><div class="mp-row"><input maxlength="${NICKNAME_MAX}" aria-label="Никнейм" placeholder="Player" autocomplete="off" enterkeyhint="done">` +
      `<button data-act="save-name" aria-label="Сохранить ник">✎</button></div>` +
      `<div class="mp-row"><span>ID <b>${profile.id}</b></span><button data-act="copy-id">${this.copyNote || 'Копировать'}</button></div>` +
      `<small>Уровень ${level}</small><div class="fc-bar"><b style="width:${(data.xp % XP_PER_LEVEL) / XP_PER_LEVEL * 100}%;background:#ffb020"></b></div></div></div>` +
      `<h3>Текущие ранги</h3><div class="mp-ranks">${ranks}</div>` +
      ring('Процент побед', `${Math.round(st.wins / Math.max(1, st.wins + st.losses) * 100)}%`, st.wins / Math.max(1, st.wins + st.losses), `Побед ${st.wins}, поражений ${st.losses}`) +
      ring('K/D', (st.kills / Math.max(1, st.deaths)).toFixed(2), st.kills / Math.max(1, st.kills + st.deaths), `Убийств ${st.kills}, смертей ${st.deaths}`) +
      `<p>Сыграно матчей: <b>${st.matches}</b></p></div>` +
      `<div><h3>Топ-5 оружия</h3><ol class="mp-guns">${top || '<li>Пока нет убийств. Сыграйте матч.</li>'}</ol>` +
      this.accountRows() +
      `<h3>Аватарка</h3><div class="mp-grid avatars">${avatars}</div>` +
      `<h3>Рамка за уровень</h3><div class="mp-grid frames">${frames}</div></div></div></div>`);
  }

  // ---------- Battle Pass ----------
  private openPass(): void {
    this.passTab = 'progress';
    this.buyArmed = '';
    this.passShown = '';
    this.passModal.hidden = false;
    this.renderPass();
  }

  private renderPass(): void {
    if (this.passModal.hidden) return;
    const info = this.eco.levelInfo();
    const level = this.eco.passLevel();
    const { goldPass, gold, passSeason } = this.eco.data;
    const current = this.eco.currentSeason();
    const shown = `${passSeason}:${this.passTab}`;
    const changed = shown !== this.passShown;
    if (changed) this.passPick = this.eco.passReady()[0] ?? ['free', level];
    const ready = this.eco.passReady().length;
    const tab = (id: string, name: string) => `<button data-tab="${id}" class="${this.passTab === id ? 'active' : ''}">${name}</button>`;
    const seasons = SEASONS.map((s) =>
      `<button data-season="${s.id}" class="${s.id === passSeason ? 'active' : ''}" style="--s:${s.color}" title="${s.name}" ` +
      `${s.id > current ? 'disabled' : ''}>${s.id > current ? '🔒 ' : s.id < current ? '✓ ' : ''}${s.id}</button>`).join('');
    const done = level >= PASS_LEVELS;
    const next = !done ? ''
      : passSeason < SEASONS.length ? `<button class="bp-next" data-season="${passSeason + 1}">Следующий пасс →</button>`
      : '<span class="bp-badge">Все сезоны пройдены</span>';

    const head =
      `<header class="bp-head"><h2>${PASS_NAME}</h2><span class="bp-badge">Сезон ${passSeason}/${SEASONS.length}</span>` +
      `<nav class="bp-seasons">${seasons}</nav><nav class="bp-tabs">${tab('progress', 'ПРОГРЕСС')}${tab('quests', 'ЗАДАНИЯ')}</nav>` +
      `<div class="bp-xp">Ур. ${level}/${PASS_LEVELS} · ${info.current} / ${info.need} XP<i><b style="width:${done ? 100 : (info.current / info.need) * 100}%"></b></i></div>` +
      next +
      (ready > 1 ? `<button data-act="claim-all">Забрать всё (${ready})</button>` : '') +
      (goldPass ? '<button class="bp-buy owned" disabled>GOLD PASS АКТИВЕН</button>'
        : `<button class="bp-buy" data-act="gold-pass" ${gold < GOLD_PASS_PRICE ? 'disabled' : ''}>` +
          `${this.buyArmed === 'pass' ? 'Точно купить?' : 'ПОЛУЧИТЬ GOLD PASS'} · ${GOLD_PASS_PRICE} G</button>`) +
      `<button data-close aria-label="Закрыть">✕</button></header>`;

    patch(this.passModal, `<div class="bp">${head}${this.passTab === 'quests' ? this.questList() : this.passTracks()}</div>`);
    this.passShown = shown;
    const tracks = this.passModal.querySelector<HTMLElement>('.bp-tracks');
    const column = tracks?.querySelector<HTMLElement>('.bp-cell.sel')?.parentElement;
    // ленту открываем на выбранном уровне; при обычном обновлении прокрутку не трогаем
    if (changed && tracks && column) tracks.scrollLeft = column.offsetLeft - (tracks.clientWidth - column.offsetWidth) / 2;
  }

  private passTracks(): string {
    const level = this.eco.passLevel();
    const cell = (track: PassTrack, r: PassItem) => {
      const status = this.eco.passStatus(r.level, track);
      const picked = this.passPick[0] === track && this.passPick[1] === r.level;
      const info = rewardInfo(r);
      return `<button class="bp-cell ${track} ${status} ${picked ? 'sel' : ''}" data-cell="${track}:${r.level}" style="--r:${info.color}">` +
        `${rewardArt(r)}<small>${info.title}</small>${track === 'gold' && !this.eco.data.goldPass ? LOCK : ''}</button>`;
    };
    const free = passRewards('free');
    const gold = passRewards('gold');
    const columns = free.map((r, i) =>
      `<div class="bp-col"><div class="bp-num ${r.level <= level ? 'done' : ''}">${r.level}</div>${cell('free', r)}${cell('gold', gold[i])}</div>`).join('');

    const [track, pickedLevel] = this.passPick;
    const reward = passRewards(track)[pickedLevel - 1];
    const info = rewardInfo(reward);
    const status = this.eco.passStatus(pickedLevel, track);
    const action = status === 'claimed' ? '<p>✓ Получено</p>'
      : status === 'ready' ? '<button data-act="claim">ЗАБРАТЬ</button>'
      : `<p>${track === 'gold' && !this.eco.data.goldPass ? 'Нужен Gold Pass' : ''}` +
        `${pickedLevel > level ? `${track === 'gold' && !this.eco.data.goldPass ? ' и ' : 'Откроется на '}уровень ${pickedLevel}` : ''}</p>`;

    return `<div class="bp-body"><div class="bp-tracks scroll">` +
      `<div class="bp-names"><i></i><span class="free">FREE PASS</span><span class="gold">GOLD PASS</span></div>${columns}</div>` +
      `<aside class="bp-preview scroll" style="--r:${info.color}"><small>${track === 'gold' ? 'GOLD PASS' : 'FREE PASS'} · уровень ${pickedLevel}</small>` +
      `<div class="bp-art">${rewardArt(reward)}</div><b>${info.title}</b><p>${info.note}</p>${action}</aside></div>`;
  }

  private questList(): string {
    const log = this.eco.quests();
    const card = (q: (typeof QUESTS)[number]): string => {
      const done = Math.min(q.goal, log.progress[q.id] ?? 0);
      const claimed = log.claimed.includes(q.id);
      return `<div class="bp-quest"><div><b>${q.title}</b> <small>${done} / ${q.goal} · +${q.xp} XP</small>` +
        `<i><b style="width:${(done / q.goal) * 100}%"></b></i></div>` +
        `<button data-quest="${q.id}" ${claimed || done < q.goal ? 'disabled' : ''}>${claimed ? '✓ Получено' : done < q.goal ? 'В процессе' : 'Забрать'}</button></div>`;
    };
    const group = (period: 'day' | 'week'): string => QUESTS.filter((q) => q.period === period).map(card).join('');
    return `<div class="bp-quests scroll"><small>Дневные обновляются в полночь, недельные — в понедельник. XP начисляется сразу после выполнения.</small>` +
      group('day') + group('week') + `</div>`;
  }

  // ---------- наборы ----------
  private bundleCard(b: Bundle): string {
    const currency = b.currency === 'gold' ? 'Gold' : 'Silver';
    const caseOf = (id: string) => CASES.find((c) => c.id === id)!;
    const lines = [
      ...b.cases.map(([id, n]) => `${n}× ${caseOf(id).name}`),
      ...b.skins.map((r) => `<span style="color:${RARITY_COLORS[r]}">Случайный ${r} скин (не продаётся)</span>`),
      ...(b.fragments ? [rewardLabel({ fragments: b.fragments })] : []),
      ...(b.silver ? [`+${b.silver} Silver`] : []),
    ];
    return `<div class="card bundle" style="--r:${b.colors[0]}"><b style="color:${b.colors[1]}">${b.name}</b>` +
      `<div class="fan">${caseIcon(caseOf(b.cases[0][0]))}${fragmentIcon(b.skins[0])}${caseIcon(caseOf(b.cases[b.cases.length - 1][0]))}</div>` +
      `<ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>` +
      `<button data-act="bundle" data-id="${b.id}" ${this.eco.canBuyBundle(b.id) ? '' : 'disabled'}>` +
      `${this.buyArmed === b.id ? 'Точно купить?' : 'Купить'} · ${b.price} ${currency}</button></div>`;
  }

  private buyBundle(id: string): void {
    if (this.spinning) return;
    if (this.buyArmed !== id) {
      this.buyArmed = id;
      this.renderCases();
      return;
    }
    this.buyArmed = '';
    const got = this.eco.buyBundle(id);
    if (!got) return;
    this.revealModal.innerHTML =
      `<div class="box wide"><h2>Набор получен</h2><p>Кейсы и фрагменты уже в инвентаре.</p><div class="grid" style="width:100%">` +
      got.map((i) => card(getSkin(i.skinId)!, '', i)).join('') + `</div><button data-close>Забрать</button></div>`;
    this.revealModal.hidden = false;
  }

  // ---------- настройки ----------
  private renderSettings(): void {
    const s = this.eco.data.settings;
    const c = s.crosshair;
    const range = (key: string, label: string, min: number, max: number, step: number, value: number) =>
      `<label class="set-row">${label} <b>${value}</b>` +
      `<input data-set="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" style="touch-action:none"></label>`;
    const quality = (key: 'detail' | 'resolution', label: string) =>
      `<div class="set-row">${label}<div class="segment">` +
      ([['low', 'Низкое'], ['medium', 'Среднее'], ['high', 'Высокое']] as [Quality, string][])
        .map(([id, name]) => `<button data-quality="${key}" data-value="${id}" class="${s[key] === id ? 'active' : ''}">${name}</button>`)
        .join('') + `</div></div>`;

    const pages: Record<SettingsTab, [string, string]> = {
      game: ['ИГРА',
        `<div class="cross-preview"><div class="cross-anchor"></div></div>` +
        `<div class="set-row">Цвет прицела<div class="colors">` +
        Object.entries(CROSSHAIR_COLORS).map(([id, hex]) =>
          `<button class="swatch-btn ${c.color === id ? 'active' : ''}" data-color="${id}" aria-label="${id}" style="background:${hex};width:32px;height:32px"></button>`).join('') +
        `</div></div>` +
        range('size', 'Длина линий', 2, 20, 1, c.size) +
        range('thickness', 'Толщина', 1, 6, 1, c.thickness) +
        range('gap', 'Зазор', 0, 15, 1, c.gap) +
        `<label class="set-row">Точка по центру<input data-set="dot" type="checkbox" ${c.dot ? 'checked' : ''}></label>`],
      video: ['ВИДЕО',
        quality('detail', 'Детализация') + quality('resolution', 'Разрешение и дальность') +
        `<p>Текстуры карты меняются после перезапуска игры.</p>`],
      controls: ['УПРАВЛЕНИЕ', range('sensitivity', 'Общая чувствительность', 0.2, 3, 0.1, s.sensitivity) +
        range('ads', 'Чувствительность в прицеле', 0.1, 2.5, 0.1, controls.ads) +
        range('smooth', 'Плавность камеры, %', 0, 100, 5, controls.smooth) +
        range('accel', 'Ускорение свайпа', 0, 2, 0.1, controls.accel) +
        `<div class="set-row">Гироскоп<button data-gyro class="${controls.gyro ? 'active' : ''}">${controls.gyro ? 'Вкл' : 'Выкл'}</button></div>` +
        range('gyroSens', 'Чувствительность гироскопа', 0.2, 3, 0.1, controls.gyroSens) +
        `<div class="set-row">Расположение и размер кнопок<button data-layout>Изменить</button></div>`],
      sound: ['ЗВУК', range('volume', 'Громкость', 0, 1, 0.1, s.volume)],
      stats: ['СТАТИСТИКА', this.statsPage()],
    };

    const html =
      `<div class="set-tabs">` +
      (Object.keys(pages) as SettingsTab[])
        .map((id) => `<button data-page="${id}" class="${id === this.settingsTab ? 'active' : ''}">${pages[id][0]}</button>`)
        .join('') +
      `</div>${pages[this.settingsTab][1]}`;
    $('tab-settings').innerHTML = html;
    const inPause = this.pauseMenu.querySelector('.pause-settings');
    if (inPause) inPause.innerHTML = html;
    this.applyCrosshair();
  }

  private statsPage(): string {
    const s = this.eco.data.stats;
    const row = (label: string, value: string | number) => `<div class="set-row">${label}<b>${value}</b></div>`;
    const weapons = (Object.entries(s.weaponKills) as [WeaponId, number][]).sort((a, b) => b[1] - a[1]);
    return row('K/D', kdRatio(s).toFixed(2)) + row('Убийства / смерти', `${s.kills} / ${s.deaths}`) +
      row('Матчи', s.matches) + row('Победы / поражения', `${s.wins} / ${s.losses}`) +
      `<h3>Убийства по оружию</h3>` +
      (weapons.length ? weapons.map(([id, n]) => row(WEAPONS[id].name, n)).join('') : '<p>Пока нет</p>');
  }

  private bindSettings(root: HTMLElement): void {
    root.addEventListener('input', (e) => {
      const input = e.target as HTMLInputElement;
      const key = input.dataset.set;
      if (!key) return;
      if (key === 'ads' || key === 'smooth' || key === 'accel' || key === 'gyroSens') {
        input.closest('.set-row')!.querySelector('b')!.textContent = input.value;
        setControls({ [key]: Number(input.value) });
        return;
      }
      if (key === 'dot') this.eco.setSettings({ crosshair: { dot: input.checked } });
      else {
        const value = Number(input.value);
        input.closest('.set-row')!.querySelector('b')!.textContent = String(value);
        this.eco.setSettings(key === 'sensitivity' || key === 'volume' ? { [key]: value } : { crosshair: { [key]: value } });
      }
      this.applyCrosshair();
      this.onSettings();
    });
    root.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!btn) return;
      if (btn.hasAttribute('data-gyro')) {
        if (controls.gyro) {
          setControls({ gyro: false });
          this.renderSettings();
        } else {
          void requestGyro().then((ok) => {
            setControls({ gyro: ok });
            if (!ok) window.alert('Safari не дал доступ к датчикам движения. Перезагрузите страницу и разрешите доступ.');
            this.renderSettings();
          });
        }
        return;
      }
      if (btn.hasAttribute('data-layout')) {
        this.openEditor();
        return;
      }
      const { page, color, quality, value } = btn.dataset;
      if (!page && !color && !quality) return;
      if (page) this.settingsTab = page as SettingsTab;
      if (color) this.eco.setSettings({ crosshair: { color: color as CrosshairColor } });
      if (quality) this.eco.setSettings({ [quality]: value as Quality });
      this.renderSettings();
      this.onSettings();
    });
  }

  private applyCrosshair(): void {
    const c = this.eco.data.settings.crosshair;
    const game = $('crosshair');
    game.style.cssText = 'width:0;height:0;margin:0;background:none';
    drawCrosshair(game, c);
    document.querySelectorAll<HTMLElement>('.cross-anchor').forEach((el) => drawCrosshair(el, c));
  }

  // ---------- лобби ----------
  private fillFilters(): void {
    const rarity = $<HTMLSelectElement>('f-rarity');
    const kind = $<HTMLSelectElement>('f-weapon');
    rarity.add(new Option('Все редкости', ''));
    RARITIES.forEach((r) => rarity.add(new Option(r, r)));
    kind.add(new Option('Все типы', ''));
    Object.entries(KIND_LABELS).forEach(([id, name]) => kind.add(new Option(name, id)));
    rarity.addEventListener('change', () => this.renderMarket());
    kind.addEventListener('change', () => this.renderMarket());
  }

  render(): void {
    const d = this.eco.data;
    const info = this.eco.levelInfo();
    $('gold').textContent = String(d.gold);
    $('silver').textContent = String(d.silver);
    $('level').textContent = String(info.level);
    $('pass-level').textContent = String(this.eco.passLevel());
    $('xp-text').textContent = `${info.current} / ${info.need}`;
    $('xp-fill').style.width = `${(info.current / info.need) * 100}%`;
    const total = d.items.length + Object.values(d.cases).reduce((a, b) => a + b, 0);
    $('inv-badge').textContent = String(total);
    $('inv-badge').hidden = !total;

    $<HTMLButtonElement>('bonus-start').disabled = d.startClaimed;
    const daily = $<HTMLButtonElement>('btn-daily');
    daily.disabled = !this.eco.canClaimDaily();
    daily.textContent = daily.disabled ? 'Ежедневная получена' : 'Забрать 150 Silver и 3 Gold';

    const match = $<HTMLButtonElement>('bonus-match');
    const fragments = Object.values(d.pendingFragments).reduce((a, b) => a + (b ?? 0), 0);
    match.disabled = !d.pendingSilver && !d.pendingGold && !fragments;
    match.textContent = match.disabled
      ? 'Наград за матчи пока нет'
      : `Забрать ${d.pendingSilver} Silver, ${d.pendingGold} Gold, ${fragments} фрагм.`;

    document.querySelectorAll<HTMLElement>('#side-switch [data-side]').forEach((b) =>
      b.classList.toggle('active', b.dataset.side === d.side));
    this.renderLevelBlock();
    this.renderSettings();

    this.renderCases();
    this.renderInventory();
    this.renderMarket();
    this.renderPass();
    this.renderProfile();
    if (!this.levelModal.hidden) this.renderLevels();
    if (!this.caseModal.hidden) this.renderContents();
    if (!this.charmModal.hidden) this.renderCharms();
  }

  /** ближайшая награда за уровень прямо на главном экране */
  private renderLevelBlock(): void {
    const pending = this.eco.pendingLevels();
    const level = pending[0] ?? this.eco.levelInfo().level + 1;
    $('level-next').textContent = `Уровень ${level}: ${rewardLabel(levelReward(level))}`;
    const claim = $<HTMLButtonElement>('level-claim');
    claim.dataset.levelClaim = String(level);
    claim.disabled = !pending.length;
    claim.textContent = pending.length ? 'Забрать' : 'Ещё не открыт';
    $('level-badge').textContent = String(pending.length);
    $('level-badge').hidden = !pending.length;
  }

  private renderCases(): void {
    const caseCard = (c: CaseDef) => {
      const chances = odds(c)
        .map((p, i) => (p ? `<small style="color:${RARITY_COLORS[RARITIES[i]]}">${RARITIES[i]} ${p.toFixed(2)}%</small>` : ''))
        .join('');
      const owned = this.eco.ownedCount(c.id);
      return `<div class="card"><b>${c.name}</b>${caseIcon(c)}${chances}` +
        `<button data-act="buy-case" data-id="${c.id}" ${this.eco.canBuyCase(c.id) ? '' : 'disabled'}>Купить за ${c.price} ${currencyName(c)}</button>` +
        `<button data-act="contents" data-id="${c.id}">Содержимое</button>` +
        (owned ? `<small>В инвентаре: ${owned}</small>` : '') + `</div>`;
    };
    const section = (cls: string, title: string, cards: string) =>
      `<section class="shop-group ${cls}"><h3>${title}</h3><div class="grid">${cards}</div></section>`;
    const byCurrency = (gold: boolean) =>
      CASES.filter((c) => (c.currency === 'gold') === gold && !PASS_ONLY_CASES.has(c.id)).map(caseCard).join('');
    const bundles = (currency: 'gold' | 'silver') => BUNDLES.filter((b) => b.currency === currency).map((b) => this.bundleCard(b)).join('');
    const big = (cls: string, title: string, cards: string) =>
      `<section class="shop-group ${cls}"><h3>${title}</h3><div class="grid bundles">${cards}</div></section>`;
    $('cases').innerHTML =
      big('gold', 'Наборы за Gold', bundles('gold')) +
      big('silver', 'Большие наборы за Silver', bundles('silver')) +
      section('gold', 'Кейсы за Gold', byCurrency(true)) +
      section('silver', 'Кейсы и боксы за Silver', byCurrency(false)) +
      section('', 'Фрагменты поштучно', RARITIES.map((r) => this.fragmentCard(r, true)).join(''));
  }

  /** счётчик одной редкости: купить 1 штуку или создать скин */
  private fragmentCard(r: Rarity, shop = false): string {
    return `<div class="card" data-rarity="${r}" style="--r:${RARITY_COLORS[r]}"><b>${r}</b>` +
      `<small>${this.eco.data.fragments[r]} / ${CRAFT_COST} фрагментов</small>${fragmentIcon(r)}` +
      (shop ? `<button data-act="buy-fragment" data-id="${r}" ${this.eco.canBuyFragments(r) ? '' : 'disabled'}>Купить 1 за ${FRAGMENT_PRICES[r]} Gold</button>` : '') +
      (shop ? '' : `<button data-act="sell-fragment" data-id="${r}">Продать за ${this.eco.fragmentSellValue(r)} G</button>`) +
      `<button data-act="craft" data-id="${r}" ${this.eco.canCraft(r) ? '' : 'disabled'}>Скрафтить</button></div>`;
  }

  private inventoryCard(item: Item): string {
    const s = getSkin(item.skinId) as Skin;
    const on = this.eco.isEquipped(item.uid) && (s.kind !== 'knife' || this.eco.data.knife === s.weapon);
    const stickers = (item.stickers ?? [])
      .map((id) => {
        const sticker = getSkin(id);
        return sticker ? `<span title="${sticker.name}">${stickerIcon(sticker, 22)}</span>` : '';
      }).join('');
    const charm = item.charm ? charmIcon(item.charm, 20) : '';
    let actions = s.kind === 'sticker'
      ? `<button data-act="stick" data-id="${item.uid}">Наклеить</button>`
      : `<button data-act="equip" data-id="${item.uid}" ${on ? 'disabled' : ''}>${on ? 'Экипировано' : 'Экипировать'}</button>`;
    if (s.kind === 'weapon') actions += `<button data-act="charm" data-id="${item.uid}">Брелок</button>`;
    if (isBound(item)) actions += '<small>Из набора: не продаётся и не разбирается</small>';
    else if (!s.starter) actions += `<button data-act="sell" data-id="${item.uid}">Продать за ${this.eco.sellValue(s.id, item.stattrak)} G</button>`;
    if (s.kind !== 'sticker' && !s.starter && !isBound(item)) {
      actions += `<button data-act="dismantle" data-id="${item.uid}">` +
        `${this.dismantleArmed === item.uid ? 'Точно разобрать?' : `Разобрать (+${DISMANTLE_YIELD} фрагм.)`}</button>`;
    }
    return card(s, `<div class="attachments">${stickers}${charm}</div>${actions}`, item);
  }

  /** одна общая сетка без вкладок: предметы, кейсы, фрагменты и брелки; покупки только в магазине */
  private renderInventory(): void {
    const items = [...this.eco.data.items].reverse().map((i) => this.inventoryCard(i));
    const cases = CASES.filter((c) => this.eco.ownedCount(c.id) > 0).map((c) =>
      `<div class="card"><b>${c.name}</b><small>× ${this.eco.ownedCount(c.id)}</small>${caseIcon(c)}` +
      `<button data-act="contents" data-id="${c.id}">Посмотреть и открыть</button>` +
      `<button data-act="sell-case" data-id="${c.id}">Продать за ${this.eco.caseSellValue(c.id)} G</button></div>`);
    const fragments = RARITIES.filter((r) => this.eco.data.fragments[r] > 0).map((r) => this.fragmentCard(r));
    const charms = (Object.keys(CHARMS) as CharmId[]).filter((id) => this.eco.charmCount(id) > 0).map((id) => {
      const c = CHARMS[id];
      return `<div class="card" style="--r:${RARITY_COLORS[c.rarity]}"><b>${c.name}</b><small>${c.rarity}</small>${charmIcon(id, 44)}` +
        `<small>× ${this.eco.charmCount(id)}</small>` +
        `<button data-act="sell-charm" data-id="${id}">Продать за ${this.eco.charmSellValue(id)} G</button></div>`;
    });
    const all = [...items, ...cases, ...fragments, ...charms];
    $('inventory').innerHTML = all.length
      ? `<div class="grid">${all.join('')}</div>`
      : '<p>Инвентарь пуст. Кейсы и фрагменты продаются в магазине.</p>';
  }

  private renderMarket(): void {
    const rarity = $<HTMLSelectElement>('f-rarity').value;
    const kind = $<HTMLSelectElement>('f-weapon').value;
    const list = SKINS
      .filter((s) => !s.starter && (!rarity || s.rarity === rarity) && (!kind || s.kind === kind))
      .sort((a, b) => priceOf(a) - priceOf(b));
    $('market').innerHTML = list.length
      ? list.map((s) => this.marketCard(s)).join('')
      : '<p>Таких предметов нет. Измените фильтры.</p>';
  }

  private marketCard(s: Skin): string {
    const price = priceOf(s);
    const stock = stockOf(s.id);
    const delta = priceDeltaOf(s.id);
    const color = delta > 0 ? '#39ff6a' : delta < 0 ? '#ff5a5a' : '#9aa5b8';
    const arrow = delta > 0 ? `▲ +${delta}%` : delta < 0 ? `▼ ${delta}%` : '• 0%';
    // классы stock и price-delta: dev.ts и economy.ts не дорисуют их повторно
    return card(s,
      `<small class="stock" style="color:${stock ? '#c8c2e6' : '#ff5a5a'}">${stock ? `Осталось: ${stock} шт.` : 'Распродано'}</small>` +
      `<small class="price-delta" style="color:${color};font-weight:700">${arrow}</small>` +
      `<button data-act="buy" data-id="${s.id}" ${!stock || this.eco.data.gold < price ? 'disabled' : ''}>` +
      `${stock ? `Купить за ${price} Gold` : 'Распродано'}</button>` +
      `<small>Продажа: ${this.eco.sellValue(s.id)} Gold</small>` +
      (canStatTrak(s) ? this.statTrakOffer(s) : ''));
  }

  private statTrakOffer(s: Skin): string {
    const price = priceOf(s, true);
    const stock = stockOf(s.id, true);
    return `${ST_BADGE}<button data-act="buy-st" data-id="${s.id}" ${!stock || this.eco.data.gold < price ? 'disabled' : ''}>` +
      `${stock ? `ST за ${price} Gold (${stock} шт.)` : 'ST распродано'}</button>` +
      `<small>Продажа ST: ${this.eco.sellValue(s.id, true)} Gold</small>`;
  }

  /** перерисовывает Рынок, когда начинается новое окно обновления */
  private watchMarket(): void {
    let left = marketRefreshIn();
    window.setInterval(() => {
      const next = marketRefreshIn();
      if (next > left) this.renderMarket();
      left = next;
    }, 5000);
  }

  // ---------- рулетка ----------
  private openCase(id: string): void {
    if (this.spinning) return;
    this.openContents(id);
    const result = this.eco.openOwnedCase(id);
    if (result) this.spin(result);
  }

  private spin({ strip, winIndex, skin, item }: CaseResult): void {
    this.renderContents();
    this.spinning = true;
    const el = $('strip');
    const label = this.caseModal.querySelector<HTMLElement>('.case-drop')!;
    const buttons = this.caseModal.querySelectorAll<HTMLButtonElement>('.case-stage button');
    buttons.forEach((b) => (b.disabled = true));
    label.hidden = true;
    this.caseModal.firstElementChild!.scrollTop = 0;
    el.style.transition = 'none';
    el.style.transform = 'translateX(0)';
    el.innerHTML = strip
      .map((s, i) => this.reelItem(s, i === winIndex && item.stattrak && canStatTrak(s) ? ST_BADGE : '',
        i === winIndex ? item.pattern : undefined))
      .join('');

    void el.offsetWidth;
    el.style.transition = '';
    const jitter = (Math.random() - 0.5) * 110;
    el.style.transform = `translateX(${el.parentElement!.clientWidth / 2 - (winIndex * 156 + 75 + jitter)}px)`;

    window.setTimeout(() => {
      this.spinning = false;
      const pattern = item.pattern === undefined ? '' : `, паттерн ${formatPattern(item.pattern)}`;
      const st = item.stattrak && canStatTrak(skin) ? 'ST ' : '';
      this.drop = [skin.caseId || skin.charmId
        ? `${skin.name}: добавлен в инвентарь`
        : `${st}${skinTitle(skin)} (${skin.rarity}${pattern})`, RARITY_COLORS[skin.rarity]];
      // если открыт другой кейс, его подменит выбранный при следующем открытии
      this.renderContents();
    }, 5100);
  }

  // ---------- матч ----------
  showMatch(): void {
    this.setCrouch(false);
    $('lobby').hidden = true;
    $('hud').hidden = false;
    $('hud').dataset.side = this.eco.data.side;
    this.closeWindows();
    this.closePause();
    this.pauseButton.hidden = false;
    document.body.classList.add('in-match');
    this.applyLayout();
    $('killfeed').replaceChildren();
    this.deaths.clear();
    this.toggleScoreboard(false);
  }

  showLobby(): void {
    $('lobby').hidden = false;
    $('hud').hidden = true;
    $('buy-menu').hidden = true;
    $('scope').hidden = true;
    this.closePause();
    this.pauseButton.hidden = true;
    document.body.classList.remove('in-match');
    this.render();
  }

  private closeWindows(): void {
    for (const el of [this.passModal, this.profileModal, this.modeScreen, this.picker, this.sideScreen, this.promoModal,
      this.levelModal, this.caseModal, this.charmModal, this.revealModal]) el.hidden = true;
  }

  // ---------- меню паузы ----------
  private openPause(): void {
    this.paused = true;
    this.pauseView = 'main';
    $('buy-menu').hidden = true;
    this.toggleScoreboard(false);
    this.renderPause();
    this.pauseMenu.hidden = false;
    // класс после кадра, чтобы сработал CSS-переход выезда
    requestAnimationFrame(() => this.pauseMenu.classList.add('open'));
  }

  private renderPause(): void {
    const players = this.roster();
    const column = (side: Side) =>
      `<div class="team" style="--side:${SIDES[side].color}"><h3>${side === 'CT' ? 'Оборона (CT)' : 'Атака (T)'}</h3>` +
      players.filter((p) => p.side === side).map((p) =>
        `<div class="player ${p.you ? 'you' : ''} ${p.alive ? '' : 'dead'}"><b>${p.you ? $('nickname').textContent : p.name}</b>` +
        `<span>${p.kills}</span></div>`).join('') + `</div>`;
    const titles: Record<PauseView, string> = { main: 'Меню паузы', settings: 'Настройки', side: 'Смена команды' };

    let body: string;
    if (this.pauseView === 'settings') {
      body = `<button data-pause="layout">Редактор кнопок: расположение и размер</button><div class="pause-settings"></div>`;
    } else if (this.pauseView === 'side') {
      body = `<p>Матч начнётся заново, счёт обнулится.</p><div class="side-grid">` +
        (['CT', 'T'] as Side[]).map((id) =>
          `<button class="side-card" data-switch="${id}" style="--side:${SIDES[id].color}" ${this.eco.data.side === id ? 'disabled' : ''}>` +
          `<b>${SIDES[id].name} (${id})</b></button>`).join('') + `</div>`;
    } else {
      body = `<div class="teams">${column('CT')}${column('T')}</div>`;
    }

    const footer = this.pauseView === 'main'
      ? `<button data-pause="resume">Продолжить</button><button data-pause="settings">Настройки</button>` +
        `<button data-pause="side">Смена команды</button><button data-pause="leave">Выйти в лобби</button>`
      : `<button data-pause="main">Назад</button><button data-pause="resume">Продолжить</button>`;
    this.pauseMenu.innerHTML =
      `<div class="pause-body scroll"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px">` +
      `<h2>${titles[this.pauseView]}</h2>` +
      `<button data-pause="dev" style="color:#1a0f00;background:#ffd21f;font-weight:900">DEV / Чит-меню</button></div>` +
      `${body}<footer>${footer}</footer></div>`;
    if (this.pauseView === 'settings') this.renderSettings();
  }

  private closePause(): void {
    this.paused = false;
    this.pauseMenu.classList.remove('open');
    this.pauseMenu.hidden = true;
    this.editor.hidden = true;
  }

  // ---------- раскладка кнопок ----------
  /** расставить кнопки боя по сохранённой раскладке */
  applyLayout(): void {
    const layout = this.eco.data.settings.layout;
    for (const id of Object.keys(HUD_BUTTONS) as HudButtonId[]) {
      const el = document.getElementById(id);
      if (!el) continue;
      if (!this.originalStyles.has(el)) this.originalStyles.set(el, el.style.cssText);
      const original = this.originalStyles.get(el)!;
      // не трогаем hidden: им управляет игра
      el.style.cssText = original;
      const joy = id === 'joy-zone' ? $('joy') : null;
      if (joy) joy.style.cssText = '';
      const spot = layout[id];
      if (!spot) continue;
      const values: Record<(typeof LAYOUT_PROPS)[number], string> = {
        left: `${spot.x * 100}%`, top: `${spot.y * 100}%`, right: 'auto', bottom: 'auto',
        transform: `translate(-50%, -50%)${joy ? '' : ` scale(${spot.scale})`}`,
      };
      // important: в CSS есть правило для #btn-knife с !important
      for (const prop of LAYOUT_PROPS) el.style.setProperty(prop, values[prop], 'important');
      if (joy) {
        el.style.width = '36%';
        el.style.height = '55%';
        joy.style.cssText = `left:50%;top:50%;bottom:auto;transform:translate(-50%,-50%) scale(${spot.scale})`;
      }
    }
  }

  /** где кнопка стоит сейчас: из раскладки или из CSS */
  private spotOf(id: HudButtonId): ButtonLayout {
    const saved = this.eco.data.settings.layout[id];
    if (saved) return { ...saved };
    const el = document.getElementById(id === 'joy-zone' ? 'joy' : id);
    const hud = $('hud');
    if (el) {
      // на миг показываем скрытое, чтобы измерить; до отрисовки кадра всё вернётся
      const hudHidden = hud.hidden;
      const elHidden = el.hidden;
      hud.hidden = el.hidden = false;
      const r = el.getBoundingClientRect();
      hud.hidden = hudHidden;
      el.hidden = elHidden;
      if (r.width) {
        return { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight, scale: 1 };
      }
    }
    const [x, y] = FALLBACK_SPOTS[id];
    return { x, y, scale: 1 };
  }

  private openEditor(): void {
    this.draft = { ...this.eco.data.settings.layout };
    this.applyLayout();
    const ids = Object.keys(HUD_BUTTONS) as HudButtonId[];
    this.editor.innerHTML =
      `<div class="editor-bar"><b id="editor-name"></b>` +
      `<input id="editor-scale" type="range" min="${LAYOUT_SCALE.min}" max="${LAYOUT_SCALE.max}" step="0.1" aria-label="Размер">` +
      `<button data-edit="save">Сохранить</button><button data-edit="reset">Сброс</button><button data-edit="cancel">Отмена</button></div>` +
      ids.map((id) => `<div class="ghost" data-ghost="${id}">${HUD_BUTTONS[id]}</div>`).join('');
    this.editor.hidden = false;
    ids.forEach((id) => this.placeGhost(id, this.spotOf(id)));
    this.selectGhost(this.selected);
  }

  private placeGhost(id: HudButtonId, spot: ButtonLayout): void {
    const ghost = this.editor.querySelector<HTMLElement>(`[data-ghost="${id}"]`)!;
    ghost.dataset.x = String(spot.x);
    ghost.dataset.y = String(spot.y);
    ghost.dataset.scale = String(spot.scale);
    const size = id === 'joy-zone' ? 120 : id === 'btn-fire' ? 86 : 66;
    ghost.style.cssText = `position:absolute;left:${spot.x * 100}%;top:${spot.y * 100}%;width:${size}px;height:${size}px;` +
      `transform:translate(-50%,-50%) scale(${spot.scale});touch-action:none`;
  }

  private ghostSpot(id: HudButtonId): ButtonLayout {
    const d = this.editor.querySelector<HTMLElement>(`[data-ghost="${id}"]`)!.dataset;
    return { x: Number(d.x), y: Number(d.y), scale: Number(d.scale) };
  }

  private selectGhost(id: HudButtonId): void {
    this.selected = id;
    this.editor.querySelectorAll<HTMLElement>('[data-ghost]').forEach((g) =>
      g.classList.toggle('selected', g.dataset.ghost === id));
    this.editor.querySelector('#editor-name')!.textContent = HUD_BUTTONS[id];
    this.editor.querySelector<HTMLInputElement>('#editor-scale')!.value = String(this.ghostSpot(id).scale);
  }

  private bindEditor(): void {
    let drag: { pointer: number; id: HudButtonId } | null = null;
    const clampTo = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
    const change = (id: HudButtonId, patch: Partial<ButtonLayout>) => {
      const spot = { ...this.ghostSpot(id), ...patch };
      this.placeGhost(id, spot);
      this.draft[id] = spot; // сохраняются только тронутые кнопки
      this.editor.querySelector(`[data-ghost="${id}"]`)!.classList.toggle('selected', id === this.selected);
    };

    this.editor.addEventListener('pointerdown', (e) => {
      const ghost = (e.target as HTMLElement).closest<HTMLElement>('[data-ghost]');
      if (!ghost) return;
      const id = ghost.dataset.ghost as HudButtonId;
      drag = { pointer: e.pointerId, id };
      ghost.setPointerCapture(e.pointerId);
      this.selectGhost(id);
    });
    this.editor.addEventListener('pointermove', (e) => {
      if (!drag || drag.pointer !== e.pointerId) return;
      change(drag.id, {
        x: clampTo(e.clientX / window.innerWidth, 0.03, 0.97),
        y: clampTo(e.clientY / window.innerHeight, 0.05, 0.95),
      });
    });
    const drop = () => (drag = null);
    this.editor.addEventListener('pointerup', drop);
    this.editor.addEventListener('pointercancel', drop);
    this.editor.addEventListener('input', (e) =>
      change(this.selected, { scale: Number((e.target as HTMLInputElement).value) }));
    this.editor.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-edit]')?.dataset.edit;
      if (!act) return;
      if (act === 'save') this.eco.setSettings({ layout: this.draft });
      if (act === 'reset') this.eco.resetLayout();
      this.applyLayout();
      if (act === 'reset') this.openEditor();
      else this.editor.hidden = true;
    });
  }

  updateHud(h: HudState): void {
    const set = (id: string, v: string) => {
      const el = $(id);
      if (el.textContent !== v) el.textContent = v;
    };
    const melee = WEAPONS[h.weapon].melee;
    const t = Math.max(0, Math.ceil(h.time));
    set('hp', String(Math.max(0, Math.ceil(h.hp))));
    set('ammo', melee ? '∞' : String(h.ammo));
    set('reserve', melee ? '∞' : String(h.reserve));
    set('weapon-name', WEAPONS[h.weapon].name);
    if (h.hp <= 0) this.setCrouch(false);
    set('score-a', String(h.scoreA));
    set('score-b', String(h.scoreB));
    set('timer', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`);
    if (!this.scoreboard.hidden) this.renderScoreboard();
  }

  notice(text: string, ms = 2000): void {
    $('notice').textContent = text;
    window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => ($('notice').textContent = ''), ms);
  }

  /** строка килл-фида: кто, чем, при каких условиях и кого; живёт 5 секунд */
  killFeed(e: KillEvent): void {
    const name = (text: string, team: KillEvent['killerTeam']) => {
      const b = document.createElement('b');
      b.textContent = text;
      b.style.color = SIDES[sideOfTeam(team, this.eco.data.side)].color;
      return b;
    };
    const icons = (Object.keys(FLAG_ICONS) as KillFlag[])
      .filter((f) => e.flags[f])
      .map((f) => `<svg class="kf-flag" viewBox="0 0 24 24" role="img" aria-label="${KILL_FLAG_LABELS[f]}">` +
        `<title>${KILL_FLAG_LABELS[f]}</title>${FLAG_ICONS[f]}</svg>`)
      .join('');
    const row = document.createElement('li');
    const you = $('nickname').textContent;
    // прогресс заданий: только убийства самого игрока
    if (e.killer === you && e.killerTeam === 'ally' && e.victimTeam !== 'ally') this.eco.questKill(e.weapon, !!e.flags.headshot);
    const victim = e.victimTeam === 'ally' && e.victim === you
      ? 'you' : `${sideOfTeam(e.victimTeam, this.eco.data.side)}:${e.victim}`;
    this.deaths.set(victim, (this.deaths.get(victim) ?? 0) + 1);
    row.classList.toggle('you', e.killer === you || e.victim === you);
    row.innerHTML = weaponIcon(e.weapon, ['#e4e4e4', '#b9b9b9']) + icons;
    row.prepend(name(e.killer, e.killerTeam));
    row.append(name(e.victim, e.victimTeam));
    const feed = $('killfeed');
    feed.append(row);
    while (feed.childElementCount > 4) feed.firstElementChild!.remove();
    window.setTimeout(() => row.remove(), 5000);
  }

  damageFlash(): void {
    const el = $('damage');
    el.style.opacity = '1';
    window.setTimeout(() => (el.style.opacity = '0'), 120);
  }

  /** 5 колонок по классам оружия, баланс слева вверху, союзники слева */
  /** onGrenade списывает деньги и выдаёт гранату; false — покупка не прошла. Без него гранаты неактивны */
  toggleBuyMenu(
    money: number, onBuy: (w: WeaponId) => void, current?: WeaponId, onGrenade?: (id: GrenadeId) => boolean,
  ): void {
    const menu = $('buy-menu');
    menu.hidden = !menu.hidden;
    if (menu.hidden) return;

    const players = this.roster();
    const held = current ?? players.find((p) => p.you)?.weapon;
    const free = money >= 99999; // режимы без экономики
    const armor = svg(`<path d="${ARMOR_ICON}" fill="currentColor"/>`, 'armor', '0 0 24 24', 24, 24);
    const mates = players.filter((p) => !p.you && p.side === this.eco.data.side).slice(0, 4);
    const slot = (name: string, weapon: WeaponId | undefined) =>
      `<div class="buy-player"><b>${name}</b>${weapon ? whiteIcon(weapon, WEAPONS[weapon].slot) + armor : ''}</div>`;
    const squad = slot($('nickname').textContent ?? '', held) +
      Array.from({ length: 4 }, (_, i) => slot(mates[i]?.name ?? '', mates[i]?.weapon)).join('');

    const guns = Object.values(WEAPONS).filter((w) => !w.melee);
    const listed = Object.values(BUY_GRID).flat();
    const columns = BUY_COLUMNS.map((col) => {
      // сначала заданный порядок, затем остальное оружие этого класса из WEAPONS
      const names = [...(BUY_GRID[col.slot] ?? []), ...guns.filter((w) => w.slot === col.slot && !listed.includes(w.name)).map((w) => w.name)];
      const cells = names.map((name) => {
        const w = guns.find((g) => g.name === name);
        const note = !w || free ? '' : `$${w.buyPrice}`;
        return `<button class="buy-item ${w && w.id === held ? 'active' : ''}" ${w ? `data-weapon="${w.id}"` : ''} ` +
          `${!w || money < w.buyPrice ? 'disabled' : ''}>${whiteIcon(w?.id, col.slot)}<span>${name}</span><small>${note}</small></button>`;
      }).join('');
      return `<section class="buy-col"><h3>${col.name}</h3><div class="buy-list scroll">${cells}</div></section>`;
    }).join('');

    const grenadeCells = BUY_GRENADES.map((id) => {
      const g = GRENADES[id];
      const skin = this.eco.equippedGrenadeSkin(id);
      const note = !onGrenade ? 'скоро' : free ? '' : `$${g.buyPrice}`;
      return `<button class="buy-item" data-grenade="${id}" ${!onGrenade || money < g.buyPrice ? 'disabled' : ''}>` +
        `${grenadeIcon(id, skin, 40)}<span>${g.name}</span><small>${note}</small></button>`;
    }).join('');
    const grenadeColumn = `<section class="buy-col"><h3>Гранаты</h3><div class="buy-list scroll">${grenadeCells}</div></section>`;

    menu.className = 'buy-menu';
    menu.innerHTML =
      `<header class="buy-top"><b class="buy-money">${free ? 'Бесплатно' : `$${money}`}</b>` +
      `<button class="buy-close" aria-label="Закрыть">✕</button></header>` +
      `<div class="buy-squad">${squad}</div>` +
      `<div class="buy-cols" style="grid-template-columns:repeat(6,minmax(0,1fr))">${columns}${grenadeColumn}</div>`;
    // присваиваем, а не добавляем: меню открывают много раз
    menu.onclick = (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!btn || btn.disabled) return;
      menu.hidden = true;
      if (btn.dataset.weapon) onBuy(btn.dataset.weapon as WeaponId);
      if (btn.dataset.grenade) onGrenade?.(btn.dataset.grenade as GrenadeId);
    };
  }

  showResult(title: string, text: string): void {
    this.closePause();
    this.toggleScoreboard(false);
    this.pauseButton.hidden = true;
    $('result-title').textContent = title;
    $('result-text').textContent = text;
    $('result').hidden = false;
  }
}
