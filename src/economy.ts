import {
  CHARMS, CRAFT_COST, CROSSHAIR_COLORS, DISMANTLE_YIELD, FRAGMENT_PRICES, GLOVE_NAMES, GRENADES, HUD_BUTTONS, LAYOUT_SCALE,
  MARKET_RULES, MAX_STICKER_SLOTS, RARITIES, RARITY_COLORS, WEAPONS, emptyStats,
  AVATARS, FRAMES, NICKNAME_MAX, SEASONS,
  ELO_LOSS, ELO_MIN, ELO_START, ELO_WIN, MODES, RANKED_MODES, faceitColor, faceitLevel,
  FACEIT_THRESHOLDS, LEGACY_FACEIT_THRESHOLDS, MAX_ACCOUNTS,
} from './types';
import type {
  ButtonLayout, CaseDef, CaseResult, CharmId, Crosshair, Currency, GloveModel, GrenadeId, Headgear, HudButtonId, HudLayout,
  Item, ItemKind, KnifeId, LevelInfo, MarketLot, MarketState, PassStatus, PatternStyle, PlayerStats, PromoResult, Quality,
  Rarity, Reward, SaveData, Settings, Side, Skin, WeaponId,
  AvatarId, FrameId, PlayerProfile, SeasonId, SeasonProgress, GameMode,
  AccountInfo, ModeRating, RankedMode,
} from './types';

const KEY = 'barkhan-save-v1'; // ключ не меняем, чтобы не потерять прогресс
export const MARKET_FEE = 0.2;
/** шанс StatTrak при выпадении из кейса */
export const STATTRAK_DROP_CHANCE = 0.3;
/** во сколько раз ST-версия дороже обычной */
export const STATTRAK_PRICE = 2.5;
export const XP_PER_LEVEL = 1000;
export const MAX_STICKERS = MAX_STICKER_SLOTS;

// ---------- каталог ----------
/** id, название, редкость, основной цвет, акцент, блик, стиль, есть ли паттерн */
type Row = [string, string, Rarity, string, string, string, PatternStyle, boolean?];
type Flat = [string, string, Rarity, string, string];

const weapons = (weapon: WeaponId, ...rows: Row[]): Skin[] =>
  rows.map(([id, name, rarity, a, b, glow, style, hasPattern]) => ({
    id: `${weapon}-${id}`, kind: WEAPONS[weapon].melee ? 'knife' : 'weapon',
    weapon, name, rarity, colors: [a, b], glow, style, hasPattern: hasPattern === true,
  }));

const gloves = (glove: GloveModel, name: string, rarity: Rarity, a: string, b: string, glow: string,
  style: PatternStyle, hasPattern = false): Skin =>
  ({ id: `gloves-${glove}`, kind: 'gloves', glove, name, rarity, colors: [a, b], glow, style, hasPattern });

const extras = (kind: ItemKind, ...rows: Flat[]): Skin[] =>
  rows.map(([id, name, rarity, a, b]) => ({ id: `${kind}-${id}`, kind, name, rarity, colors: [a, b] }));

const agent = (
  id: string, name: string, side: Side, rarity: Rarity, head: Headgear, a: string, b: string, mask = false,
): Skin => ({ id: `agent-${id}`, kind: 'agent', name, side, rarity, head, mask, colors: [a, b] });

// ----- Спецназ (CT): 22 скина -----
const CT_SKINS: Skin[] = [
  ...weapons('m4',
    ['necromancer', 'Necromancer', 'Arcane', '#0b1f16', '#5cff9d', '#b026ff', 'dragon', true],
    ['samurai', 'Самурай', 'Rare', '#7f1d1d', '#f5f5f4', '#111827', 'gradient']),
  ...weapons('m4a1',
    ['nebula', 'Туманность', 'Arcane', '#1e1b4b', '#e879f9', '#22d3ee', 'gradient', true],
    ['carbon', 'Карбон', 'Uncommon', '#111317', '#3b4252', '#ef4444', 'carbon']),
  ...weapons('m16',
    ['crypt', 'Склеп', 'Epic', '#14342b', '#7cff9b', '#d1fae5', 'neon'],
    ['winter', 'Метель', 'Common', '#cbd5e1', '#64748b', '#ffffff', 'solid']),
  ...weapons('famas',
    ['pulse', 'Пульс', 'Rare', '#0f172a', '#f43f5e', '#38bdf8', 'neon'],
    ['olive', 'Олива', 'Common', '#4d5d3a', '#a3a86b', '#2b3020', 'carbon']),
  ...weapons('usp',
    ['frost', 'Изморозь', 'Rare', '#0ea5e9', '#e0f2fe', '#ffffff', 'gradient', true],
    ['chrome', 'Хром', 'Common', '#9ca3af', '#e5e7eb', '#4b5563', 'solid']),
  ...weapons('fiveseven',
    ['circuit', 'Схема', 'Epic', '#052e2b', '#34d399', '#fde047', 'neon'],
    ['candy', 'Карамель', 'Uncommon', '#ec4899', '#fef3c7', '#fb923c', 'gradient']),
  ...weapons('mp7',
    ['reef', 'Риф', 'Uncommon', '#0d9488', '#fda4af', '#fef08a', 'gradient'],
    ['ultraviolet', 'Ультрафиолет', 'Legendary', '#2e1065', '#a855f7', '#22d3ee', 'neon', true]),
  ...weapons('mp5',
    ['police', 'Патруль', 'Common', '#1e293b', '#94a3b8', '#3b82f6', 'carbon'],
    ['koi', 'Карп кои', 'Epic', '#f8fafc', '#ea580c', '#0f172a', 'dragon', true]),
  ...weapons('sm1014',
    ['forest', 'Чаща', 'Common', '#3f4a2f', '#8a6a45', '#a3a380', 'solid'],
    ['lava', 'Лава', 'Rare', '#450a0a', '#f97316', '#fde047', 'gradient']),
  ...weapons('awm',
    ['sport', 'Sport V2', 'Nameless', '#f8fafc', '#dc2626', '#2563eb', 'gradient'],
    ['sovereign', 'Государь', 'Nameless', '#b45309', '#fde68a', '#fffbeb', 'gold']),
  ...weapons('m40',
    ['arctic', 'Арктика', 'Uncommon', '#e2e8f0', '#38bdf8', '#1e3a8a', 'solid'],
    ['azure', 'Лазурный дракон', 'Legendary', '#082f49', '#06b6d4', '#a7f3d0', 'dragon', true]),
];

// ----- Террористы (T): 11 скинов -----
const T_SKINS: Skin[] = [
  ...weapons('akr',
    ['djinn', 'Джинн', 'Arcane', '#0f172a', '#22d3ee', '#f0abfc', 'neon', true],
    ['dune', 'Дюна', 'Common', '#c2a06b', '#7c5a36', '#e7d3a8', 'solid']),
  ...weapons('akr12',
    ['relic', 'Реликвия', 'Legendary', '#7c5a12', '#fde68a', '#14532d', 'gold'],
    ['jungle', 'Джунгли', 'Uncommon', '#14532d', '#84cc16', '#422006', 'carbon']),
  ...weapons('val',
    ['glass', 'Витраж', 'Legendary', '#0e7490', '#f0abfc', '#fde047', 'gradient', true],
    ['crimson', 'Багрянец', 'Rare', '#4c0519', '#e11d48', '#fda4af', 'gradient']),
  ...weapons('fnfal',
    ['bronze', 'Бронза', 'Common', '#92400e', '#d6a75c', '#451a03', 'gold'],
    ['inferno', 'Инферно', 'Epic', '#1c0a00', '#ef4444', '#fbbf24', 'dragon', true]),
  ...weapons('g22', ['neon', 'Неон', 'Epic', '#18181b', '#ff00ff', '#00ffff', 'neon']),
  ...weapons('tec9', ['hive', 'Улей', 'Rare', '#ca8a04', '#1c1917', '#fef08a', 'carbon', true]),
  ...weapons('mac10', ['toxin', 'Токсин', 'Uncommon', '#365314', '#bef264', '#a21caf', 'neon']),
];

// ----- ножи Syndicate -----
const SYNDICATE_KNIVES: Skin[] = [
  ...weapons('kukri', ['cascade', 'Cascade', 'Rare', '#1e3a8a', '#67e8f9', '#f0f9ff', 'gradient', true]),
  ...weapons('stiletto', ['ascend', 'Ascend', 'Rare', '#312e81', '#f472b6', '#fde68a', 'gradient']),
  ...weapons('m9', ['moonstone', 'Moonstone', 'Epic', '#475569', '#c7d2fe', '#f5f3ff', 'gradient', true]),
  ...weapons('kunai', ['diffusion', 'Diffusion', 'Epic', '#170f2e', '#14b8a6', '#d946ef', 'neon']),
  ...weapons('tanto', ['celestial', 'Celestial Tiger', 'Legendary', '#0c1445', '#fb923c', '#fef9c3', 'dragon', true]),
  ...weapons('mantis', ['yokai', 'Yokai', 'Arcane', '#1a0508', '#dc2626', '#f5f5f4', 'dragon', true]),
];

// ----- прочие ножи -----
const OTHER_KNIVES: Skin[] = [
  ...weapons('butterfly', ['comet', 'Комета', 'Arcane', '#111827', '#fb923c', '#60a5fa', 'gradient', true]),
  ...weapons('sting', ['wasp', 'Оса', 'Uncommon', '#eab308', '#18181b', '#fef9c3', 'carbon']),
  ...weapons('daggers', ['venom', 'Яд', 'Rare', '#1a2e05', '#a3e635', '#c026d3', 'neon']),
  ...weapons('jkommando', ['night', 'Полночь', 'Uncommon', '#172554', '#60a5fa', '#e0e7ff', 'solid']),
];
const KARAMBIT_GOLD: Skin[] = weapons('karambit', ['gold', 'Gold', 'Nameless', '#a16207', '#facc15', '#fffbeb', 'gold']);

// ----- перчатки -----
const GLOVE_SKINS: Skin[] = [
  gloves('firmgrip', 'Хватка', 'Common', '#3f3f46', '#a1a1aa', '#f97316', 'solid'),
  gloves('stream', 'Поток', 'Uncommon', '#0369a1', '#7dd3fc', '#f0f9ff', 'gradient'),
  gloves('artificer', 'Мастер', 'Rare', '#292524', '#d97706', '#fde68a', 'carbon'),
  gloves('dragonglass', 'Обсидиан', 'Epic', '#0a0a0f', '#8b5cf6', '#22d3ee', 'neon', true),
  gloves('mimicry', 'Хищник', 'Legendary', '#3f0d12', '#22c55e', '#facc15', 'dragon', true),
  gloves('lincoln', 'Президент', 'Nameless', '#422006', '#ffb020', '#fff3c4', 'gold'),
];

// ----- новая коллекция: 65 скинов (по два на каждый ствол) -----
const AURORA_CT: Skin[] = [
  ...weapons('m4', ['cyber', 'Киберпанк', 'Epic', '#1b0b3a', '#ff2bd6', '#22e4ff', 'neon', true],
    ['chameleon', 'Хамелеон', 'Legendary', '#10b981', '#7c3aed', '#f59e0b', 'gradient', true]),
  ...weapons('m4a1', ['wyvern', 'Виверна', 'Arcane', '#03120e', '#34d399', '#fde047', 'dragon', true],
    ['glacier', 'Ледник', 'Rare', '#1d4ed8', '#a5f3fc', '#ffffff', 'gradient']),
  ...weapons('m16', ['royal', 'Королевское золото', 'Legendary', '#854d0e', '#fde047', '#fffbeb', 'gold'],
    ['matrix', 'Матрица', 'Uncommon', '#03140a', '#22c55e', '#bbf7d0', 'neon']),
  ...weapons('famas', ['prism', 'Призма', 'Epic', '#f43f5e', '#6366f1', '#2dd4bf', 'gradient'],
    ['stealth', 'Стелс', 'Common', '#111827', '#374151', '#38bdf8', 'carbon']),
  ...weapons('usp', ['synthwave', 'Synthwave', 'Epic', '#2e1065', '#f472b6', '#fbbf24', 'neon'],
    ['lagoon', 'Лагуна', 'Uncommon', '#0f766e', '#67e8f9', '#fef9c3', 'gradient']),
  ...weapons('fiveseven', ['hologram', 'Голограмма', 'Legendary', '#818cf8', '#f9a8d4', '#a7f3d0', 'gradient', true],
    ['graphite', 'Графит', 'Common', '#27272a', '#52525b', '#f97316', 'carbon']),
  ...weapons('mp7', ['plasma', 'Плазма', 'Rare', '#0b1026', '#38bdf8', '#e879f9', 'neon'],
    ['sunrise', 'Рассвет', 'Uncommon', '#f97316', '#f43f5e', '#fde68a', 'gradient']),
  ...weapons('mp5', ['hydra', 'Гидра', 'Legendary', '#04232b', '#14b8a6', '#f0abfc', 'dragon', true],
    ['mint', 'Мята', 'Common', '#6ee7b7', '#ecfdf5', '#0d9488', 'gradient']),
  ...weapons('sm1014', ['reactor', 'Реактор', 'Epic', '#1a2e05', '#a3e635', '#facc15', 'neon'],
    ['brass', 'Латунь', 'Rare', '#92400e', '#fcd34d', '#fef3c7', 'gold']),
  ...weapons('awm', ['ryujin', 'Рюдзин', 'Arcane', '#0c1445', '#ef4444', '#fde047', 'dragon', true],
    ['spectrum', 'Спектр', 'Epic', '#06b6d4', '#a855f7', '#f97316', 'gradient', true]),
  ...weapons('m40', ['cyberfrost', 'Кибермороз', 'Rare', '#082f49', '#7dd3fc', '#ffffff', 'neon'],
    ['forged', 'Кованый карбон', 'Uncommon', '#18181b', '#3f3f46', '#a3e635', 'carbon']),
];
const AURORA_T: Skin[] = [
  ...weapons('akr', ['dragonfire', 'Пламя дракона', 'Arcane', '#1c0500', '#f97316', '#fde047', 'dragon', true],
    ['neonrider', 'Neon Rider', 'Legendary', '#12002b', '#f0abfc', '#22d3ee', 'neon', true]),
  ...weapons('akr12', ['chameleon', 'Хамелеон', 'Epic', '#84cc16', '#0ea5e9', '#c026d3', 'gradient', true],
    ['forge', 'Кузница', 'Rare', '#1c1917', '#ea580c', '#fbbf24', 'carbon']),
  ...weapons('val', ['void', 'Пустота', 'Arcane', '#05010f', '#7c3aed', '#f472b6', 'neon', true],
    ['sakura', 'Сакура', 'Rare', '#831843', '#f9a8d4', '#fff1f2', 'gradient']),
  ...weapons('fnfal', ['pharaoh', 'Фараон', 'Legendary', '#713f12', '#facc15', '#1e40af', 'gold'],
    ['swamp', 'Топь', 'Common', '#365314', '#65a30d', '#a16207', 'carbon']),
  ...weapons('g22', ['cyber', 'Кибер', 'Epic', '#0a0a0a', '#fde047', '#06b6d4', 'neon'],
    ['sunset', 'Закат', 'Uncommon', '#7c2d12', '#fb7185', '#fbbf24', 'gradient']),
  ...weapons('tec9', ['serpent', 'Змей', 'Legendary', '#052e16', '#4ade80', '#fef08a', 'dragon', true],
    ['rusty', 'Медь', 'Common', '#9a3412', '#fdba74', '#431407', 'gold']),
  ...weapons('mac10', ['arcade', 'Аркада', 'Rare', '#312e81', '#f43f5e', '#4ade80', 'neon'],
    ['bubblegum', 'Бабл-гам', 'Uncommon', '#f472b6', '#a5b4fc', '#fef9c3', 'gradient']),
  ...weapons('deagle', ['dragonking', 'Король драконов', 'Arcane', '#2a0a0a', '#fbbf24', '#ef4444', 'dragon', true],
    ['opal', 'Опал', 'Epic', '#5eead4', '#c4b5fd', '#fbcfe8', 'gradient', true]),
  ...weapons('mallard', ['toxic', 'Кислотный', 'Rare', '#14210a', '#bef264', '#e879f9', 'neon'],
    ['walnut', 'Орех', 'Common', '#5b3a1e', '#a9714b', '#d6a75c', 'solid']),
];
/** нож с собственным названием на готовой модели */
const namedKnife = (base: WeaponId, baseName: string, row: Row): Skin => ({ ...weapons(base, row)[0], baseName });
const BLADES: Skin[] = [
  ...weapons('kunai', ['aurora', 'Аврора', 'Epic', '#064e3b', '#a78bfa', '#67e8f9', 'gradient', true]),
  ...weapons('tanto', ['carbonred', 'Красный карбон', 'Rare', '#111111', '#b91c1c', '#f87171', 'carbon']),
  ...weapons('daggers', ['chameleon', 'Хамелеон', 'Legendary', '#22c55e', '#3b82f6', '#ec4899', 'gradient', true]),
  ...weapons('kukri', ['dragonscale', 'Чешуя дракона', 'Legendary', '#3b0764', '#22d3ee', '#fde047', 'dragon', true]),
  ...weapons('stiletto', ['cyber', 'Киберпанк', 'Epic', '#0f0326', '#fde047', '#ff2bd6', 'neon']),
  ...weapons('mantis', ['gilded', 'Позолота', 'Legendary', '#78350f', '#fcd34d', '#fffbeb', 'gold']),
  ...weapons('sting', ['ocean', 'Океан', 'Rare', '#1e3a8a', '#06b6d4', '#a7f3d0', 'gradient', true]),
  ...weapons('butterfly', ['neonwing', 'Неоновое крыло', 'Arcane', '#0a0a1a', '#00ffd5', '#ff00aa', 'neon', true]),
  ...weapons('karambit', ['lore', 'Легенда дракона', 'Arcane', '#422006', '#22c55e', '#fde047', 'dragon', true]),
  ...weapons('m9', ['rainbow', 'Радуга', 'Legendary', '#ef4444', '#22c55e', '#3b82f6', 'gradient', true]),
  ...weapons('jkommando', ['graphite', 'Графит', 'Rare', '#1f2937', '#6b7280', '#22d3ee', 'carbon']),
  namedKnife('kunai', 'Scorpion', ['scorpion', 'Жало', 'Arcane', '#1c1003', '#f59e0b', '#ef4444', 'dragon', true]),
  namedKnife('karambit', 'Fang', ['fang', 'Клык', 'Legendary', '#f5f5f4', '#dc2626', '#111827', 'gradient']),
];
const glove2 = (id: string, glove: GloveModel, name: string, rarity: Rarity, a: string, b: string, glow: string,
  style: PatternStyle): Skin => ({ ...gloves(glove, name, rarity, a, b, glow, style, true), id: `gloves-${glove}-${id}` });
const NEW_GLOVES: Skin[] = [
  glove2('cyber', 'stream', 'Киберпанк', 'Epic', '#1b0b3a', '#ff2bd6', '#22e4ff', 'neon'),
  glove2('reef', 'stream', 'Риф', 'Rare', '#0d9488', '#fda4af', '#fef08a', 'gradient'),
  glove2('gold', 'artificer', 'Золотых дел мастер', 'Legendary', '#854d0e', '#fde047', '#fffbeb', 'gold'),
  glove2('carbon', 'artificer', 'Карбон', 'Uncommon', '#111317', '#3b4252', '#f97316', 'carbon'),
  glove2('fire', 'dragonglass', 'Огненный дракон', 'Arcane', '#1c0500', '#f97316', '#fde047', 'dragon'),
  glove2('ice', 'dragonglass', 'Ледяное стекло', 'Epic', '#0c4a6e', '#a5f3fc', '#ffffff', 'gradient'),
  glove2('chameleon', 'mimicry', 'Хамелеон', 'Legendary', '#10b981', '#7c3aed', '#f59e0b', 'gradient'),
  glove2('neon', 'mimicry', 'Неон', 'Rare', '#18181b', '#a3e635', '#ec4899', 'neon'),
  glove2('night', 'firmgrip', 'Ночной дозор', 'Uncommon', '#172554', '#60a5fa', '#e0e7ff', 'carbon'),
  glove2('sunset', 'firmgrip', 'Закат', 'Rare', '#7c2d12', '#fb7185', '#fbbf24', 'gradient'),
  glove2('wyrm', 'lincoln', 'Змей', 'Legendary', '#052e16', '#4ade80', '#fde047', 'dragon'),
  glove2('royal', 'lincoln', 'Регалии', 'Arcane', '#3b0764', '#fbbf24', '#fef9c3', 'gold'),
];

// ----- гранаты: 10 скинов -----
const grenadeSkin = (
  id: string, grenade: GrenadeId, name: string, rarity: Rarity, a: string, b: string, glow: string, style: PatternStyle,
): Skin => ({ id: `grenade-${id}`, kind: 'grenade', grenade, name, rarity, colors: [a, b], glow, style });

const GRENADE_SKINS: Skin[] = [
  grenadeSkin('solar', 'flash', 'Solar', 'Nameless', '#d4a017', '#fef3c7', '#fffbeb', 'gold'),
  grenadeSkin('neonpulse', 'flash', 'Neon Pulse', 'Epic', '#12002b', '#22d3ee', '#f0abfc', 'neon'),
  grenadeSkin('prism', 'flash', 'Prism', 'Rare', '#6366f1', '#f9a8d4', '#a7f3d0', 'gradient'),
  grenadeSkin('frostbite', 'flash', 'Frostbite', 'Uncommon', '#0ea5e9', '#e0f2fe', '#ffffff', 'gradient'),
  grenadeSkin('dragonfire', 'he', 'Dragon Fire', 'Arcane', '#1c0500', '#f97316', '#fde047', 'dragon'),
  // \u200B: невидимый знак, чтобы значок гранаты не подменял Deagle «Aureate» в рулетке
  grenadeSkin('aureate', 'he', 'Aureate\u200B', 'Nameless', '#92400e', '#fbbf24', '#fef3c7', 'gold'),
  grenadeSkin('magma', 'he', 'Magma', 'Legendary', '#450a0a', '#ef4444', '#fbbf24', 'gradient'),
  grenadeSkin('cybermist', 'smoke', 'Cyber Mist', 'Legendary', '#0f172a', '#2dd4bf', '#e879f9', 'neon'),
  grenadeSkin('toxiccloud', 'smoke', 'Toxic Cloud', 'Rare', '#1a2e05', '#a3e635', '#facc15', 'neon'),
  grenadeSkin('sakurahaze', 'smoke', 'Sakura Haze', 'Epic', '#831843', '#f9a8d4', '#fff1f2', 'gradient'),
];

// ----- 18 новых Nameless -----
const NAMELESS_CT: Skin[] = [
  ...weapons('m4', ['overdrive', 'Neon Overdrive', 'Nameless', '#0b0221', '#ff2bd6', '#22e4ff', 'neon', true]),
  ...weapons('m4a1', ['imperial', 'Imperial', 'Nameless', '#854d0e', '#fde047', '#fffbeb', 'gold']),
  ...weapons('awm', ['elderdragon', 'Elder Dragon', 'Nameless', '#052e16', '#22c55e', '#fde047', 'dragon', true]),
  ...weapons('usp', ['uvrush', 'Ultraviolet Rush', 'Nameless', '#1e0b4b', '#a855f7', '#22d3ee', 'neon', true]),
  ...weapons('famas', ['candystorm', 'Candy Storm', 'Nameless', '#ec4899', '#38bdf8', '#fef9c3', 'gradient', true]),
  ...weapons('m16', ['sunburst', 'Sunburst', 'Nameless', '#b45309', '#facc15', '#fff7d6', 'gold']),
  ...weapons('mp7', ['electriclime', 'Electric Lime', 'Nameless', '#0a0f02', '#a3e635', '#22d3ee', 'neon', true]),
];
const NAMELESS_T: Skin[] = [
  ...weapons('akr', ['midaswyrm', 'Midas Wyrm', 'Nameless', '#422006', '#fbbf24', '#ef4444', 'dragon', true]),
  ...weapons('val', ['jadeemperor', 'Jade Emperor', 'Nameless', '#022c22', '#10b981', '#fde68a', 'dragon', true]),
];
const NAMELESS_ANY: Skin[] = [
  ...weapons('deagle', ['supernova', 'Supernova', 'Nameless', '#f97316', '#7c3aed', '#fef9c3', 'gradient', true]),
  ...weapons('p350', ['laserpink', 'Laser Pink', 'Nameless', '#18001f', '#ff4fd8', '#7dd3fc', 'neon', true]),
  ...weapons('ump45', ['auroraflux', 'Aurora Flux', 'Nameless', '#14b8a6', '#8b5cf6', '#f0abfc', 'gradient', true]),
  ...weapons('m110', ['goldeneclipse', 'Golden Eclipse', 'Nameless', '#1c1003', '#f59e0b', '#fffbeb', 'gold']),
  ...weapons('m60', ['infernoking', 'Inferno King', 'Nameless', '#1c0500', '#dc2626', '#fbbf24', 'dragon', true]),
  ...weapons('spas', ['vaporwave', 'Vaporwave', 'Nameless', '#f472b6', '#22d3ee', '#fde68a', 'gradient', true]),
];
const NAMELESS_KNIVES: Skin[] = [
  ...weapons('karambit', ['dragonsoul', 'Dragon Soul', 'Nameless', '#2a0a0a', '#f43f5e', '#fde047', 'dragon', true]),
  ...weapons('butterfly', ['hyperwing', 'Hyper Wing', 'Nameless', '#020617', '#00ffd5', '#ff00aa', 'neon', true]),
  ...weapons('m9', ['bullion', 'Royal Bullion', 'Nameless', '#a16207', '#fde047', '#fffbeb', 'gold']),
];

// ----- Nameless -----
const NAMELESS: Skin[] = [
  ...weapons('daggers', ['harmony', 'Harmony', 'Nameless', '#f8fafc', '#18181b', '#eab308', 'gradient']),
  ...weapons('g22', ['relic', 'Relic', 'Nameless', '#2a1a0a', '#b7791f', '#fbbf24', 'gold']),
  ...weapons('usp', ['genesis', 'Genesis', 'Nameless', '#f5f5f5', '#7c3aed', '#22d3ee', 'dragon', true]),
  ...weapons('mallard', ['progold', 'PRO Gold', 'Nameless', '#a16207', '#facc15', '#fffbeb', 'gold']),
  ...weapons('deagle', ['aureate', 'Aureate', 'Nameless', '#92400e', '#fbbf24', '#fef3c7', 'gold']),
  ...weapons('awm', ['treasure', 'Treasure Hunter', 'Nameless', '#5c3d0e', '#d4a017', '#2dd4bf', 'gold']),
  ...weapons('mac10', ['rubyshadow', 'Ruby Shadow', 'Nameless', '#7f0000', '#ef1c1c', '#111111', 'gradient']),
  ...weapons('butterfly', ['twilight', 'Twilight', 'Nameless', '#312e81', '#f0abfc', '#fdba74', 'gradient', true]),
  ...weapons('fnfal', ['leather', 'Leather', 'Nameless', '#18181b', '#cbd5e1', '#38bdf8', 'carbon']),
  ...weapons('sting', ['mimicry', 'Mimicry', 'Nameless', '#22c55e', '#d946ef', '#22d3ee', 'gradient', true]),
];

// ----- стартовый нож -----
export const STARTER_UID = 'starter-knife';
export const STARTER_KNIFE: Skin = {
  id: 'knife-starter', kind: 'knife', weapon: 'm9', name: 'Стартовый тактический нож', rarity: 'Common',
  colors: ['#0d0e12', '#16181e'], glow: '#23262e', style: 'solid', hasPattern: false, starter: true,
};

// ----- коллекция 2027: по 6 ярких скинов на каждое оружие и нож -----
type Theme = [string, string, string, string, string, PatternStyle, boolean?];
const THEMES: Theme[] = [
  ['citrus', 'Цитрус', '#a3e635', '#f97316', '#fef9c3', 'gradient'],
  ['lagoon', 'Лагуна', '#06b6d4', '#1e3a8a', '#a7f3d0', 'carbon'],
  ['sakura', 'Сакура', '#f9a8d4', '#be185d', '#ffffff', 'gradient', true],
  ['voltage', 'Вольтаж', '#111827', '#facc15', '#22d3ee', 'neon', true],
  ['hydra', 'Гидра', '#4c1d95', '#22c55e', '#f0abfc', 'dragon', true],
  ['phoenix', 'Феникс', '#dc2626', '#fbbf24', '#fef3c7', 'dragon', true],
];
const GUN_TIERS: Rarity[] = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Arcane'];
const KNIFE_TIERS: Rarity[] = ['Rare', 'Rare', 'Epic', 'Epic', 'Legendary', 'Arcane'];

const collection = (weapon: WeaponId): Skin[] => weapons(weapon, ...THEMES.map(
  ([id, name, a, b, glow, style, pattern], i): Row => [
    `y27-${id}`, name, (WEAPONS[weapon].melee ? KNIFE_TIERS : GUN_TIERS)[i], a, b, glow, style, pattern,
  ],
));

/** новые пушки идут первыми: они составляют Origin Case */
const NEW_GUNS: WeaponId[] = ['p350', 'ump45', 'fabm', 'spas', 'm60', 'm110'];
const ALL_GUNS: WeaponId[] = [
  ...NEW_GUNS,
  ...(Object.keys(WEAPONS) as WeaponId[]).filter((w) => !WEAPONS[w].melee && !NEW_GUNS.includes(w)),
];
const ALL_KNIVES = (Object.keys(WEAPONS) as WeaponId[]).filter((w) => WEAPONS[w].melee);
const Y27_GUNS: Skin[] = ALL_GUNS.flatMap(collection);
const Y27_KNIVES: Skin[] = ALL_KNIVES.flatMap(collection);

/** всё, что выпадает из кейсов и создаётся из фрагментов */
export const CATALOG: Skin[] = [
  ...CT_SKINS, ...T_SKINS, ...SYNDICATE_KNIVES, ...OTHER_KNIVES, ...KARAMBIT_GOLD, ...GLOVE_SKINS,
  ...AURORA_CT, ...AURORA_T, ...BLADES, ...NEW_GLOVES, ...NAMELESS, ...Y27_GUNS, ...Y27_KNIVES,
  ...GRENADE_SKINS, ...NAMELESS_CT, ...NAMELESS_T, ...NAMELESS_ANY, ...NAMELESS_KNIVES,
];

// ----- LIMITED: только из Battle Pass, в CATALOG не входят (нет в кейсах, крафте, наборах и кодах) -----
const limited = (season: SeasonId, weapon: WeaponId, row: Row): Skin =>
  ({ ...weapons(weapon, row)[0], limited: season });

/** guns: free 25, gold 12, 24, 36; knives: free 45, gold 44 и (сезоны 2–3) gold 45 */
const LIMITED: Record<SeasonId, { guns: Skin[]; knives: Skin[] }> = {
  1: {
    guns: [
      limited(1, 'awm', ['lim-blizzard', 'Blizzard King', 'Arcane', '#0c4a6e', '#e0f2fe', '#ffffff', 'dragon', true]),
      limited(1, 'akr', ['lim-northern', 'Northern Lights', 'Legendary', '#022c22', '#34d399', '#a78bfa', 'gradient', true]),
      limited(1, 'm4a1', ['lim-snowfall', 'Snowfall', 'Legendary', '#e2e8f0', '#38bdf8', '#ffffff', 'neon', true]),
      limited(1, 'deagle', ['lim-icecrown', 'Ice Crown', 'Arcane', '#1e3a8a', '#bae6fd', '#fde68a', 'gold']),
    ],
    knives: [
      limited(1, 'butterfly', ['lim-frostbloom', 'Frost Bloom', 'Arcane', '#0e7490', '#f0f9ff', '#f9a8d4', 'gradient', true]),
      limited(1, 'karambit', ['lim-polarcrown', 'Polar Crown', 'Nameless', '#082f49', '#7dd3fc', '#fffbeb', 'dragon', true]),
    ],
  },
  2: {
    guns: [
      limited(2, 'mp7', ['lim-glitch', 'Glitch', 'Arcane', '#0b0221', '#22d3ee', '#ff2bd6', 'neon', true]),
      limited(2, 'usp', ['lim-netrunner', 'Netrunner', 'Legendary', '#03140a', '#22c55e', '#67e8f9', 'neon', true]),
      limited(2, 'm4', ['lim-syndicate', 'Syndicate Boss', 'Legendary', '#18181b', '#dc2626', '#fbbf24', 'carbon', true]),
      limited(2, 'akr12', ['lim-mainframe', 'Mainframe', 'Arcane', '#1e1b4b', '#f0abfc', '#fde047', 'neon', true]),
    ],
    knives: [
      limited(2, 'mantis', ['lim-chrome', 'Chrome Reaper', 'Arcane', '#111827', '#e5e7eb', '#22d3ee', 'neon', true]),
      limited(2, 'kunai', ['lim-datablade', 'Data Blade', 'Arcane', '#2e1065', '#a855f7', '#a3e635', 'neon', true]),
      limited(2, 'butterfly', ['lim-overclock', 'Overclock', 'Nameless', '#12002b', '#ff2bd6', '#00ffd5', 'neon', true]),
    ],
  },
  3: {
    guns: [
      limited(3, 'fiveseven', ['lim-jade', 'Jade Scale', 'Legendary', '#022c22', '#10b981', '#fde68a', 'dragon', true]),
      limited(3, 'famas', ['lim-dynasty', 'Dynasty', 'Legendary', '#7f1d1d', '#fbbf24', '#fffbeb', 'gold']),
      limited(3, 'akr', ['lim-emperor', 'Emperor', 'Nameless', '#450a0a', '#fbbf24', '#ef4444', 'dragon', true]),
      limited(3, 'awm', ['lim-celestial', 'Celestial Wyrm', 'Nameless', '#0c1445', '#fde047', '#f43f5e', 'dragon', true]),
    ],
    knives: [
      limited(3, 'kukri', ['lim-fang', 'Dragon Fang', 'Arcane', '#1c0500', '#f97316', '#fde047', 'dragon', true]),
      limited(3, 'tanto', ['lim-shogun', 'Imperial Guard', 'Arcane', '#422006', '#ef4444', '#fde68a', 'gold']),
      limited(3, 'karambit', ['lim-throne', 'Dragon Throne', 'Nameless', '#2a0a0a', '#facc15', '#fffbeb', 'dragon', true]),
    ],
  },
};
const LIMITED_SKINS: Skin[] = Object.values(LIMITED).flatMap((s) => [...s.guns, ...s.knives]);

/** брелки как лоты рынка: покупка кладёт брелок в коллекцию, а не в предметы */
const CHARM_SKINS: Skin[] = (Object.keys(CHARMS) as CharmId[]).map((charmId) => {
  const c = CHARMS[charmId];
  return { id: `charm-${charmId}`, kind: 'charm', charmId, name: c.name, rarity: c.rarity, colors: c.colors };
});

/** скины прошлой версии: больше не выпадают, но остаются в сохранениях и на рынке */
const ARCHIVE: Skin[] = ([
  ['akr', 'clay', 'Глина', 'Common', '#a9714b', '#6e4a33'], ['akr', 'wave', 'Прибой', 'Uncommon', '#2f7fb5', '#bfe3ef'],
  ['akr', 'scorpion', 'Скорпион', 'Epic', '#4c1d95', '#f59e0b'], ['akr12', 'moss', 'Мох', 'Common', '#4d5d3a', '#8a9a6b'],
  ['m4', 'dust', 'Пыль', 'Common', '#b8a98a', '#7d715c'], ['m4', 'tile', 'Изразец', 'Rare', '#2fb5a8', '#f3ead8'],
  ['m4', 'sunset', 'Закат', 'Legendary', '#db2777', '#fbbf24'], ['m4a1', 'steel', 'Сталь', 'Uncommon', '#64748b', '#cbd5e1'],
  ['m16', 'skier', 'Лыжник', 'Rare', '#e0f2fe', '#dc2626'], ['val', 'shade', 'Тень', 'Uncommon', '#27272a', '#71717a'],
  ['awm', 'reed', 'Камыш', 'Uncommon', '#8a9a5b', '#4f5d34'], ['awm', 'mirage', 'Марево', 'Epic', '#7e22ce', '#f9a8d4'],
  ['awm', 'phoenix', 'Жар-птица', 'Arcane', '#dc2626', '#fde047'], ['deagle', 'slate', 'Сланец', 'Common', '#6b7280', '#3f4550'],
  ['deagle', 'indigo', 'Индиго', 'Rare', '#3730a3', '#a5b4fc'], ['deagle', 'sultan', 'Султан', 'Legendary', '#d4a017', '#7f1d1d'],
  ['fiveseven', 'coral', 'Коралл', 'Uncommon', '#f87171', '#fff1f2'], ['usp', 'sand', 'Бархан', 'Common', '#d9b57c', '#8a6a45'],
  ['g22', 'asphalt', 'Асфальт', 'Common', '#44403c', '#a8a29e'], ['tec9', 'brick', 'Кирпич', 'Common', '#9a3412', '#fdba74'],
  ['mac10', 'tag', 'Граффити', 'Uncommon', '#2563eb', '#f472b6'], ['mallard', 'marsh', 'Болото', 'Common', '#57534e', '#84cc16'],
  ['mallard', 'drake', 'Селезень', 'Rare', '#065f46', '#fbbf24'], ['butterfly', 'ash', 'Пепел', 'Uncommon', '#9ca3af', '#374151'],
  ['butterfly', 'orchid', 'Орхидея', 'Epic', '#a21caf', '#fae8ff'],
  ['butterfly', 'sunlord', 'Солнцеликий', 'Nameless', '#f59e0b', '#fff7d6'],
  ['karambit', 'jade', 'Нефрит', 'Rare', '#12805c', '#a7f3d0'], ['karambit', 'ruby', 'Рубин', 'Legendary', '#be123c', '#fecdd3'],
  ['karambit', 'eclipse', 'Затмение', 'Nameless', '#ff9d00', '#1c1003'], ['m9', 'frost', 'Иней', 'Rare', '#38bdf8', '#f0f9ff'],
  ['m9', 'tiger', 'Тигр', 'Legendary', '#f97316', '#1c1917'], ['daggers', 'rust', 'Ржавчина', 'Uncommon', '#b45309', '#57534e'],
  ['mantis', 'leaf', 'Богомол', 'Arcane', '#15803d', '#d9f99d'],
] as [WeaponId, ...Flat][]).map(([weapon, id, name, rarity, a, b]) => ({
  id: `${weapon}-${id}`, kind: WEAPONS[weapon].melee ? 'knife' as const : 'weapon' as const,
  weapon, name, rarity, colors: [a, b] as [string, string],
}));

export const SKINS: Skin[] = [
  STARTER_KNIFE,
  ...CATALOG,
  ...ARCHIVE,
  ...CHARM_SKINS,
  ...extras('gloves', ['field', 'Полевые', 'Uncommon', '#57533e', '#a8a29e'], ['claws', 'Царапины', 'Rare', '#1f2937', '#ef4444'],
    ['prism', 'Грани', 'Epic', '#312e81', '#22d3ee'], ['champion', 'Триумф', 'Legendary', '#7f1d1d', '#fbbf24'],
    ['aurum', 'Золотая пыль', 'Nameless', '#ffb020', '#3b2600']),
  agent('ranger', 'Инспектор', 'CT', 'Uncommon', 'helmet', '#5b6b4a', '#2f3528'),
  agent('polar', 'Полярник', 'CT', 'Rare', 'balaclava', '#dbe4ee', '#475569'),
  agent('assault', 'Штурмовик', 'CT', 'Epic', 'helmet', '#1f2937', '#0ea5e9', true),
  agent('raven', 'Ворон', 'T', 'Legendary', 'hood', '#18181b', '#7c3aed'),
  agent('mirage', 'Призрак пустыни', 'T', 'Nameless', 'shemagh', '#c08a3e', '#ffd978'),
  ...extras('sticker', ['imp', 'Бесёнок', 'Rare', '#dc2626', '#1c1917'], ['wing', 'Крылан', 'Rare', '#6d28d9', '#c4b5fd'],
    ['santa', 'Злой Мороз', 'Epic', '#b91c1c', '#ffffff'], ['acid', 'Кислота', 'Legendary', '#65a30d', '#d9f99d'],
    ['ammo', 'Сладкий патрон', 'Arcane', '#ec4899', '#fde047'],
    ['goldskull', 'Gold Skull', 'Nameless', '#a16207', '#fde047'], ['metalrat', 'Metal Rat', 'Uncommon', '#475569', '#cbd5e1'],
    ['z9mask', 'Z9 Mask', 'Rare', '#14532d', '#d9f99d'], ['snowqueen', 'Snow Queen', 'Epic', '#0369a1', '#e0f2fe'],
    ['punisher', 'Punisher', 'Legendary', '#18181b', '#f4f4f5'], ['devilish', 'Devilish', 'Epic', '#450a0a', '#ef4444'],
    ['neoncolor', 'Neon Color', 'Rare', '#2e1065', '#22d3ee'], ['radiateheat', 'Radiate Heat', 'Uncommon', '#c2410c', '#fde047'],
    ['infernalskull', 'Infernal Skull', 'Arcane', '#7f1d1d', '#fb923c'], ['hurryghost', 'Hurry Ghost', 'Uncommon', '#4338ca', '#e0e7ff'],
    ['batrider', 'Batrider', 'Rare', '#3b0764', '#a3e635'], ['madsanta', 'Mad Santa', 'Legendary', '#166534', '#dc2626']),
  // строго в конце: SV2-коды хранят номер скина в этом списке
  ...LIMITED_SKINS,
];

// ---------- без примитивных раскрасок ----------
/** однотонные скины (и старые без стиля) получают многослойный рисунок; id и порядок не меняются, инвентарь цел */
const RICH_STYLE: Record<Rarity, PatternStyle> = {
  Common: 'carbon', Uncommon: 'carbon', Rare: 'gradient', Epic: 'neon', Legendary: 'dragon', Arcane: 'dragon', Nameless: 'gold',
};
const lighten = (hex: string): string =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.45 + 255 * 0.55).toString(16).padStart(2, '0')).join('')}`;
for (const s of SKINS) {
  if (s.kind !== 'weapon' && s.kind !== 'knife' && s.kind !== 'gloves' && s.kind !== 'grenade') continue;
  if (s.style && s.style !== 'solid') continue;
  s.style = s.starter ? 'carbon' : RICH_STYLE[s.rarity];
  s.glow ??= lighten(s.colors[1]);
}

/** Агенты по умолчанию, в инвентаре не лежат. T: оранжевая куртка и арафатка */
export const DEFAULT_AGENT: Skin = agent('default', 'Новобранец', 'T', 'Common', 'shemagh', '#b4552f', '#4a4b38');
/** CT: шлем и балаклава */
export const DEFAULT_AGENT_CT: Skin =
  agent('default-ct', 'Боец спецназа', 'CT', 'Common', 'helmet', '#26334f', '#6b6a4a', true);
export const DEFAULT_AGENTS: Record<Side, Skin> = { T: DEFAULT_AGENT, CT: DEFAULT_AGENT_CT };

// ---------- цены в Gold ----------
export const PRICES: Record<Rarity, number> = {
  Common: 5, Uncommon: 12, Rare: 30, Epic: 80, Legendary: 250, Arcane: 800, Nameless: 5000,
};
const KIND_PRICE: Record<ItemKind, number> = { weapon: 1, knife: 2.5, gloves: 2, agent: 1.5, sticker: 0.5, grenade: 1, charm: 1 };

export const getSkin = (id: string): Skin | undefined => SKINS.find((s) => s.id === id);

const KIND_NAMES: Record<ItemKind, string> = {
  weapon: 'Оружие', knife: 'Нож', gloves: 'Перчатки', agent: 'Агент', sticker: 'Стикер', grenade: 'Граната', charm: 'Брелок',
};
/** точное название, например: M4 "Necromancer" */
export const skinTitle = (s: Skin): string => {
  if (s.limited) return `${s.weapon ? WEAPONS[s.weapon].name : KIND_NAMES[s.kind]} "${s.name}" · LIMITED`;
  if (s.fragment) return s.rarity === 'Nameless' ? 'Nameless Fragment' : `${s.name} ${s.rarity}`;
  if (s.starter) return s.name;
  if (s.caseId || s.charmId) return s.name;
  const base = s.grenade ? GRENADES[s.grenade].name : s.baseName ? s.baseName : s.weapon ? WEAPONS[s.weapon].name : s.glove ? GLOVE_NAMES[s.glove] : KIND_NAMES[s.kind];
  return `${base} "${s.name}"`;
};
/** название предмета из инвентаря с пометкой StatTrak */
export const itemTitle = (item: Item): string => {
  const skin = getSkin(item.skinId);
  return skin ? `${item.stattrak ? 'ST ' : ''}${skinTitle(skin)}` : item.skinId;
};

// ---------- паттерн ----------
export interface PatternTransform {
  /** смещение узора в долях плитки, 0–1 */
  offsetX: number;
  offsetY: number;
  /** поворот в радианах */
  rotation: number;
}

/** Один и тот же номер всегда даёт один и тот же вид: и на 3D-модели, и на иконке */
export function patternTransform(pattern = 0): PatternTransform {
  const p = ((Math.floor(pattern) % 1000) + 1000) % 1000;
  return {
    offsetX: ((p * 137) % 1000) / 1000,
    offsetY: ((p * 271) % 1000) / 1000,
    rotation: (((p * 73) % 1000) / 1000) * Math.PI * 2,
  };
}
export const formatPattern = (pattern = 0): string => String(pattern).padStart(3, '0');

/** цена без учёта спроса */
export const basePriceOf = (s: Skin): number => s.starter ? 0
  : s.charmId ? CHARMS[s.charmId].price : Math.round(PRICES[s.rarity] * KIND_PRICE[s.kind]);

// ---------- живой рынок ----------
let market: MarketState = { epoch: 0, lots: {} };

const hash = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};
const currentEpoch = (): number => Math.floor(Date.now() / MARKET_RULES.refreshMs);

/** новое окно обновления сбрасывает остатки и спрос */
function syncMarket(): MarketState {
  const epoch = currentEpoch();
  if (market.epoch !== epoch) {
    market.epoch = epoch;
    market.lots = {};
  }
  return market;
}

export function marketLot(skinId: string): MarketLot {
  const { epoch, lots } = syncMarket();
  const span = MARKET_RULES.maxStock - MARKET_RULES.minStock + 1;
  return lots[skinId] ?? { stock: MARKET_RULES.minStock + (hash(`${skinId}:${epoch}`) % span), demand: 0 };
}
export const stockOf = (skinId: string, stattrak = false): number => marketLot(lotKey(skinId, stattrak)).stock;
/** у ST-версии свой лот: иначе спрос на обычную накручивал бы цену ST */
const lotKey = (skinId: string, stattrak: boolean): string => (stattrak ? `st:${skinId}` : skinId);
/** StatTrak бывает только у огнестрела: не у ножей, перчаток, гранат, стикеров и брелков */
export const canStatTrak = (s: Skin): boolean =>
  !s.starter && s.kind === 'weapon' && !!s.weapon && !WEAPONS[s.weapon].melee;
/** миллисекунды до обновления рынка */
export const marketRefreshIn = (): number => (currentEpoch() + 1) * MARKET_RULES.refreshMs - Date.now();

/** лот с накопленным случайным отклонением цены от продаж */
type Lot = MarketLot & { mult?: number };
/** цена на рынке не ниже 90% и не выше 200% базовой */
const PRICE_MIN = 0.9;
const PRICE_MAX = 2;
/** выкуп считается не больше чем от 110% базы: 0.8 × 1.1 < 0.9, поэтому купить и перепродать в плюс нельзя */
const SELL_CAP = 1.1;
/** максимальное изменение цены после одной продажи */
const SELL_SWING = 0.15;

/** ступени спроса */
function livePrice(s: Skin, demand: number): number {
  const base = basePriceOf(s);
  const floor = Math.ceil(base * MARKET_RULES.floor);
  const spread = Math.round((MARKET_RULES.maxStep - MARKET_RULES.minStep) * 1000);
  const step = (k: number) => 1 + MARKET_RULES.minStep + (hash(`${s.id}#${k}`) % (spread + 1)) / 1000;
  let price = base;
  for (let k = 0; k < demand; k++) price = Math.ceil(price * step(k));
  for (let k = -1; k >= demand; k--) price = Math.max(floor, Math.round(price / step(k)));
  return price;
}

/** текущая цена на рынке */
export const priceOf = (s: Skin, stattrak = false): number => s.starter ? 0
  : Math.round(unitPrice(s, marketLot(lotKey(s.id, stattrak))) * (stattrak ? STATTRAK_PRICE : 1));

function unitPrice(s: Skin, lot: Lot): number {
  const base = basePriceOf(s);
  const price = Math.round(livePrice(s, lot.demand) * (lot.mult ?? 1));
  return Math.min(Math.round(base * PRICE_MAX), Math.max(Math.ceil(base * PRICE_MIN), price));
}

/** отклонение цены от базовой в процентах (стрелки ▲/▼) */
export const priceDeltaOf = (skinId: string): number => {
  const s = getSkin(skinId);
  return s && !s.starter ? Math.round((priceOf(s) / basePriceOf(s) - 1) * 100) : 0;
};

/** сделка игрока: +1 покупка, −1 продажа */
function trade(key: string, direction: 1 | -1): void {
  const lot: Lot = marketLot(key);
  const next: Lot = {
    stock: Math.max(0, lot.stock - direction),
    demand: Math.max(-3, lot.demand + direction),
    mult: lot.mult ?? 1,
  };
  const s = getSkin(key.replace(/^st:/, ''));
  if (direction === -1 && s) {
    // мало штук и высокий спрос — чаще дорожает, много штук и низкий спрос — чаще дешевеет
    const middle = (MARKET_RULES.minStock + MARKET_RULES.maxStock) / 2;
    const scarcity = (middle - lot.stock) / (MARKET_RULES.maxStock - MARKET_RULES.minStock);
    const chanceUp = Math.min(0.8, Math.max(0.2, 0.5 + scarcity * 0.4 + lot.demand * 0.05));
    const change = (Math.random() < chanceUp ? 1 : -1) * Math.random() * SELL_SWING;
    next.mult = (unitPrice(s, lot) * (1 + change)) / livePrice(s, next.demand);
  }
  market.lots[key] = next;
}

/** показывает остаток и «Распродано» на карточках рынка */
function decorateMarket(): void {
  if (typeof document === 'undefined') return;
  const root = document.getElementById('market');
  if (!root) return;
  const paint = (): void => {
    root.querySelectorAll<HTMLButtonElement>('button[data-act="buy"]').forEach((button) => {
      const card = button.parentElement!;
      // LIMITED на рынке не показываем
      if (getSkin(button.dataset.id!)?.limited) card.hidden = true;
      if (card.querySelector('.stock')) return;
      const stock = stockOf(button.dataset.id!);
      const label = document.createElement('small');
      label.className = 'stock';
      label.textContent = stock ? `Остаток: ${stock} шт.` : 'Распродано';
      if (!stock) {
        label.style.color = '#ff5a5a';
        button.disabled = true;
        button.textContent = 'Распродано';
      }
      card.insertBefore(label, button);
    });
  };
  new MutationObserver(paint).observe(root, { childList: true });
  paint();
}

// ---------- кейсы ----------
/** веса в порядке RARITIES */
const CASE_WEIGHTS = [30, 35, 22, 9, 3, 0.9, 0.1];
const KNIFE_WEIGHTS = [0, 0, 60, 30, 8, 2, 0];
const BOX_WEIGHTS = [70, 24, 5, 0.9, 0.1, 0, 0];
const GIFT_WEIGHTS = [45, 30, 17, 6, 1.5, 0.5, 0];

const ids = (list: Skin[]): string[] => list.map((s) => s.id);
/** скины каталога по их id */
const pick = (...wanted: string[]): string[] => ids(CATALOG.filter((s) => wanted.includes(s.id)));

const goldCase = (id: string, name: string, skins: string[], a: string, b: string, extra: Partial<CaseDef> = {}): CaseDef =>
  ({ id, name, group: 'case', price: 100, currency: 'gold', weights: CASE_WEIGHTS, pool: [], skins, colors: [a, b], ...extra });
const box = (id: string, name: string, skins: string[], a: string, b: string): CaseDef =>
  ({ id, name, group: 'box', price: 100, currency: 'silver', weights: BOX_WEIGHTS, pool: [], skins, colors: [a, b] });

/** id старых кейсов сохранены: они лежат в инвентарях и в наградах */
export const CASES: CaseDef[] = [
  goldCase('chameleon', 'Chameleon Case', [
    ...ids(OTHER_KNIVES),
    ...pick('m4a1-carbon', 'fiveseven-candy', 'mp7-ultraviolet', 'mp5-koi', 'sm1014-lava', 'akr-dune',
      'akr12-jungle', 'fnfal-inferno', 'gloves-stream'),
  ], '#0f766e', '#f0abfc'),
  goldCase('division', 'Гарнизон CT', ids(CT_SKINS), '#1e3a8a', '#93c5fd', { side: 'CT' }),
  goldCase('dynasty', 'Династия T', ids(T_SKINS), '#9a3412', '#fde68a', { side: 'T' }),
  goldCase('valor', 'Доблесть', [
    ...ids(GLOVE_SKINS), ...pick('famas-pulse', 'mp7-reef', 'm40-arctic', 'val-crimson'),
  ], '#9f1239', '#ffd257'),
  goldCase('syndicate', 'Syndicate Knife Case', ids(SYNDICATE_KNIVES), '#111827', '#dc2626',
    { price: 350, weights: KNIFE_WEIGHTS }),
  goldCase('gift', 'Gift Box', pick('awm-sport', 'karambit-gold'), '#b91c1c', '#fef08a', {
    price: 150, weights: GIFT_WEIGHTS,
    cases: ['caravan', 'oasis', 'storm', 'stickers', 'chameleon', 'division', 'dynasty', 'valor', 'syndicate',
      'aurora-ct', 'aurora-t', 'blades', 'grip'],
  }),
  goldCase('aurora-ct', 'Аврора CT', [...ids(AURORA_CT), ...ids(NAMELESS_CT), ...ids(NAMELESS_ANY),
    ...pick('usp-genesis', 'awm-treasure', 'grenade-solar')], '#0e7490', '#f0abfc', { side: 'CT' }),
  goldCase('aurora-t', 'Аврора T', [...ids(AURORA_T), ...ids(NAMELESS_T), ...ids(NAMELESS_ANY), ...pick('g22-relic', 'deagle-aureate', 'mallard-progold',
    'mac10-rubyshadow', 'fnfal-leather')], '#7c2d12', '#22d3ee', { side: 'T' }),
  goldCase('blades', 'Клинки Nameless', [...ids(BLADES), ...ids(NAMELESS_KNIVES), ...pick('daggers-harmony', 'butterfly-twilight',
    'sting-mimicry', 'karambit-gold')], '#0a0a1a', '#ffb020', { price: 350, weights: [0, 0, 60, 30, 8, 1.9, 0.1] }),
  goldCase('grenades', 'Гранатный кейс', ids(GRENADE_SKINS), '#14532d', '#facc15',
    { weights: [0, 45, 33, 14, 5, 2.4, 0.6] }),
  goldCase('grip', 'Перчатки мастера', ids(NEW_GLOVES), '#3b0764', '#fbbf24'),
  box('caravan', 'Караванный', pick('m16-winter', 'famas-olive', 'usp-chrome', 'mp5-police', 'sm1014-forest',
    'm4a1-carbon', 'fiveseven-candy', 'm40-arctic', 'm4-samurai', 'usp-frost', 'fiveseven-circuit'), '#a9714b', '#f3d9a4'),
  box('oasis', 'Оазис', pick('akr-dune', 'fnfal-bronze', 'akr12-jungle', 'mac10-toxin', 'val-crimson', 'tec9-hive',
    'g22-neon'), '#0f8f83', '#a7f3d0'),
  box('storm', 'Песчаная буря', pick('gloves-firmgrip', 'gloves-stream', 'mp7-reef', 'famas-pulse', 'sm1014-lava',
    'm16-crypt', 'mp5-koi'), '#6d3fb0', '#f9a8d4'),
  { id: 'stickers', name: 'Стикер-пак', group: 'stickers', price: 50, currency: 'gold',
    weights: [0, 30, 45, 17, 6, 1.7, 0.3], pool: ['sticker'], colors: ['#db2777', '#fef08a'] },
  // один фрагмент за открытие; средняя цена выпавшего (≈10.4 Gold) ниже цены кейса
  { id: 'fragments', name: 'Фрагмент-кейс', group: 'fragments', price: 12, currency: 'gold',
    weights: [40, 28, 18, 9, 3.5, 1.2, 0.3], pool: [], colors: ['#0e7490', '#a5f3fc'] },
];

// ----- кейсы 2027 -----
type Look = [string, string, string, string];

/** все 6 скинов для восьми стволов подряд (по кругу), начиная с from */
const gunSlice = (from: number, count = 8): string[] => {
  const guns = Array.from({ length: count }, (_, i) => ALL_GUNS[(from + i) % ALL_GUNS.length]);
  return ids(Y27_GUNS.filter((s) => guns.includes(s.weapon!)));
};

const WEAPON_CASES: Look[] = [
  ['origin', 'Origin Case', '#1d4ed8', '#fde047'], ['furious', 'Furious Case', '#7f1d1d', '#fb923c'],
  ['rival', 'Rival Case', '#14532d', '#a3e635'], ['scorpion', 'Scorpion Case', '#422006', '#facc15'],
  ['empire', 'Empire Case', '#3b0764', '#fbbf24'], ['sharp', 'Sharp Case', '#0f172a', '#22d3ee'],
  ['fable', 'Fable Case', '#831843', '#f9a8d4'], ['kitsune-w', 'Kitsune Dreams Weapon Case', '#9a3412', '#fff7ed'],
  ['nightmare', 'Nightmare Weapon Case', '#1e1b4b', '#a855f7'], ['funsun', 'Fun&Sun Weapon Case', '#0891b2', '#fde047'],
  ['prey', 'Prey Weapon Case', '#1a2e05', '#84cc16'], ['gambit', 'Gambit Weapon Case', '#111827', '#f43f5e'],
  ['syndicate-w', 'Syndicate Weapon Case', '#18181b', '#dc2626'], ['winter', 'Winter Tale Weapon Case', '#1e3a8a', '#e0f2fe'],
];
WEAPON_CASES.forEach(([id, name, a, b], i) => CASES.push(goldCase(id, name, gunSlice(i * 6), a, b)));

const KNIFE_CASES: Look[] = [
  ['muertos-k', 'Dia de Muertos Knife Case', '#701a75', '#fb923c'],
  ['kitsune-k', 'Kitsune Dreams Knife Case', '#7c2d12', '#fdba74'],
  ['paranoia-k', 'Paranoia Knife Case', '#0c4a6e', '#f0abfc'],
];
KNIFE_CASES.forEach(([id, name, a, b], i) => CASES.push(goldCase(id, name,
  ids(Y27_KNIVES.filter((s) => ALL_KNIVES.indexOf(s.weapon!) % 3 === i)), a, b,
  { price: 350, weights: KNIFE_WEIGHTS })));

const ALL_GLOVES = [...GLOVE_SKINS, ...NEW_GLOVES];
const GLOVE_CASES: [...Look, Skin[]][] = [
  ['champions-g', 'Champions Gloves Case', '#854d0e', '#fef08a', ALL_GLOVES],
  ['prey-g', 'Prey Gloves Case', '#365314', '#bef264', [...GLOVE_SKINS, ...NEW_GLOVES.filter((_, i) => i % 2 === 0)]],
  ['reforged-g', 'Reforged Gloves Case', '#334155', '#f97316', [...GLOVE_SKINS, ...NEW_GLOVES.filter((_, i) => i % 2 === 1)]],
];
GLOVE_CASES.forEach(([id, name, a, b, list]) => CASES.push(goldCase(id, name, ids(list), a, b, { price: 150 })));

/** подарочные наборы: стволы, ножи и перчатки вместе */
const GIFT_CASES: Look[] = [
  ['ultimate8', 'Ultimate "8 Years" Gift Case', '#b45309', '#fffbeb'],
  ['prime8', 'Prime "8 Years" Gift Case', '#6d28d9', '#fde68a'],
  ['winter-gift', 'Winter Tale Gift Box', '#0369a1', '#ffffff'],
  ['syndicate-event', 'Syndicate Event Case', '#450a0a', '#f87171'],
];
GIFT_CASES.forEach(([id, name, a, b], i) => CASES.push(goldCase(id, name, [
  ...gunSlice(i * 7 + 3, 5),
  ...ids(Y27_KNIVES.filter((s) => ALL_KNIVES.indexOf(s.weapon!) % 4 === i)),
  ...ids(ALL_GLOVES),
], a, b, { price: 300, weights: GIFT_WEIGHTS })));

const SILVER_BOXES: Look[] = [
  ['osiris', 'Osiris Box', '#a16207', '#fde68a'], ['revenge', 'Revenge Box', '#7f1d1d', '#fca5a5'],
  ['fable-b', 'Fable Box', '#86198f', '#f5d0fe'], ['sharp-b', 'Sharp Box', '#155e75', '#a5f3fc'],
  ['paranoia-b', 'Paranoia Weapon Box', '#312e81', '#c4b5fd'], ['reforged-b', 'Reforged Weapon Box', '#44403c', '#fdba74'],
  ['syndicate-b', 'Syndicate Tactical Box', '#1c1917', '#ef4444'],
];
SILVER_BOXES.forEach(([id, name, a, b], i) => CASES.push(box(id, name, gunSlice(i * 5 + 2), a, b)));

/** в каждом паке есть все редкости: так перепродажа в среднем не окупает пак */
const BASE_CHARMS: CharmId[] = ['dice', 'bullet', 'snowflake', 'heart', 'skull', 'star', 'crown'];
const CHARM_PACKS: [...Look, CharmId][] = [
  ['kitsune-c', 'Kitsune Dreams Charm Pack', '#c2410c', '#ffedd5', 'kitsune'],
  ['winter-c', 'Winter Tale Charm Pack', '#1d4ed8', '#e0f2fe', 'frostfir'],
  ['muertos-c', 'Dia de Muertos Charm Pack', '#86198f', '#fdba74', 'calavera'],
  ['champions-c', 'Champions Charm Pack', '#a16207', '#fef9c3', 'champcup'],
  ['reforged-c', 'Reforged Charm Pack', '#475569', '#fb923c', 'gear'],
  ['nightmare-c', 'Nightmare Charm Pack', '#2e1065', '#a3e635', 'nightmoon'],
  ['syndicate-c', 'Syndicate Charm Pack', '#7f1d1d', '#d4d4d8', 'syndmark'],
  ['prey-c', 'Prey Charm Pack', '#3f6212', '#d9f99d', 'preyclaw'],
  ['funsun-c', 'Fun&Sun Charm Pack', '#0e7490', '#fde047', 'sunny'],
  ['paranoia-c', 'Paranoia Charm Pack', '#4338ca', '#f0abfc', 'paraeye'],
];
CHARM_PACKS.forEach(([id, name, a, b, own]) => CASES.push({
  id, name, group: 'stickers', price: 60, currency: 'gold', weights: [0, 50, 30, 13, 5, 1.7, 0.3],
  pool: [], charms: [...BASE_CHARMS, own], colors: [a, b],
}));

/** главный приз Gold Pass: только ножи, в магазине не продаётся */
export const FINAL_CASE_ID = 'winter-shine-k';
export const PASS_ONLY_CASES = new Set([FINAL_CASE_ID]);
CASES.push(goldCase(FINAL_CASE_ID, 'Winter Shine: финальный ножевой кейс',
  ids(CATALOG.filter((s) => s.kind === 'knife' && (s.rarity === 'Arcane' || s.rarity === 'Nameless'))),
  '#0c4a6e', '#fde68a', { price: 350, weights: [0, 0, 0, 0, 0, 65, 35] }));

/** редкость, с которой кейс выпадает из Gift Box */
const CASE_RARITY: Record<string, Rarity> = {
  caravan: 'Common', oasis: 'Common', storm: 'Uncommon', stickers: 'Uncommon',
  chameleon: 'Rare', division: 'Rare', dynasty: 'Rare', valor: 'Epic', syndicate: 'Epic',
  'aurora-ct': 'Rare', 'aurora-t': 'Rare', grip: 'Epic', blades: 'Legendary',
};

/** «скин», которым выпавший кейс показывается в рулетке и в содержимом */
const caseSkin = (caseId: string): Skin => {
  const def = CASES.find((c) => c.id === caseId)!;
  return {
    id: `case-${caseId}`, kind: 'sticker', caseId, name: def.name,
    rarity: CASE_RARITY[caseId] ?? 'Rare', colors: def.colors,
  };
};

/** «скин», которым фрагмент показывается в рулетке и в списке содержимого */
const fragmentSkin = (rarity: Rarity): Skin => ({
  id: `fragment-${rarity}`, kind: 'sticker', name: 'Фрагмент', rarity, fragment: true,
  colors: [RARITY_COLORS[rarity], '#ffffff'],
});

/** «скин», которым брелок показывается в рулетке и в содержимом */
const charmSkin = (charmId: CharmId): Skin => {
  const c = CHARMS[charmId];
  return { id: `charm-${charmId}`, kind: 'sticker', charmId, name: c.name, rarity: c.rarity, colors: c.colors };
};

const dropCache = new Map<string, Skin[]>();
const dropsOf = (def: CaseDef): Skin[] => {
  let drops = dropCache.get(def.id);
  if (!drops) {
    if (def.charms) drops = def.charms.map(charmSkin);
    else if (def.skins) {
      const wanted = new Set(def.skins);
      drops = [...SKINS.filter((s) => wanted.has(s.id)), ...(def.cases ?? []).map(caseSkin)];
    } else drops = SKINS.filter((s) => !s.limited && def.pool.includes(s.kind));
    dropCache.set(def.id, drops);
  }
  return drops;
};

const poolOf = (def: CaseDef, rarity: Rarity): Skin[] =>
  def.group === 'fragments' ? [fragmentSkin(rarity)] : dropsOf(def).filter((s) => s.rarity === rarity);

/** Реальные шансы в процентах по порядку RARITIES */
export function odds(def: CaseDef): number[] {
  const w = def.weights.map((x, i) => (poolOf(def, RARITIES[i]).length ? x : 0));
  const total = w.reduce((a, b) => a + b, 0);
  return w.map((x) => (x / total) * 100);
}

function roll(def: CaseDef): Skin {
  const chances = odds(def);
  let r = Math.random() * 100;
  let index = 0;
  for (let i = 0; i < chances.length; i++) {
    if (chances[i] <= 0) continue;
    index = i;
    r -= chances[i];
    if (r < 0) break;
  }
  const pool = poolOf(def, RARITIES[index]);
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Всё, что может выпасть из кейса: по редкостям, от редких к частым */
export function caseContents(caseId: string): { rarity: Rarity; chance: number; skins: Skin[] }[] {
  const def = CASES.find((c) => c.id === caseId);
  if (!def) return [];
  return odds(def)
    .map((chance, i) => ({ rarity: RARITIES[i], chance, skins: poolOf(def, RARITIES[i]) }))
    .filter((g) => g.chance > 0)
    .reverse();
}

// ---------- награды за уровень ----------
export function levelReward(level: number): Reward {
  const bonus: Reward = level % 5 === 0 ? { fragments: { [level % 10 === 0 ? 'Legendary' : 'Epic']: 3 } } : {};
  if (level % 3 === 2) return { gold: 15 + Math.min(level, 60), ...bonus };
  if (level % 3 === 0) return { silver: 300 + level * 20, ...bonus };
  const boxes = ['caravan', 'oasis', 'storm'];
  return { caseId: boxes[Math.floor(level / 3) % boxes.length], ...bonus };
}

export function rewardLabel(r: Reward): string {
  const parts: string[] = [];
  if (r.resetGold) parts.push('баланс Gold обнулён');
  if (r.gold) parts.push(`${r.gold} Gold`);
  if (r.silver) parts.push(`${r.silver} Silver`);
  if (r.caseId) parts.push(CASES.find((c) => c.id === r.caseId)?.name ?? r.caseId);
  const skin = r.skinId ? getSkin(r.skinId) : undefined;
  if (skin) parts.push(skinTitle(skin));
  if (r.charmId) parts.push(`брелок «${CHARMS[r.charmId].name}»`);
  for (const rarity of RARITIES) {
    const n = r.fragments?.[rarity];
    if (n) parts.push(`${n} фрагм. ${rarity}`);
  }
  return parts.join(' + ');
}

// ---------- промокоды ----------
const PROMO_CODES: Record<string, Reward> = {
  SV1GOLDA: { gold: 500 },
  STANDVIBE: { gold: 250, silver: 1500 },
  NAMELESS: { skinId: 'awm-treasure' },
  BUTTERFLY: { skinId: 'butterfly-hyperwing' },
  DRAGON: { skinId: 'akr-dragonfire' },
  KARAMBIT: { skinId: 'karambit-gold' },
  CASE2027: { caseId: 'chameleon', gold: 100 },
  KNIFEPRO: { skinId: 'm9-bullion' },
  GLOVES: { skinId: 'gloves-lincoln' },
  VIBE1000: { gold: 1000 },
  NEWYEAR2027: { gold: 270, charmId: 'snowflake' },
  SILVERRUSH: { silver: 3000 },
  CASEHUNT: { caseId: 'chameleon' },
  NECRO: { skinId: 'm4-necromancer' },
  LUCKYDICE: { charmId: 'dice', silver: 500 },
  CRAFTER: { fragments: { Rare: 10, Epic: 10 } },
  ZEROGOLD: { resetGold: true },
};
// ----- короткие коды SV2-XXXXXX: награда зашита в сам код, сервер не нужен -----
// 30 бит = тип (3) + значение (15) + вариант (3) + проверка (9), по 5 бит на символ
const SV2_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // без похожих I, O, 0, 1
const sv2Check = (data: number): number => hash(`sv2c:${data}`) & 0x1ff;
const sv2Mask = (check: number): number => hash(`sv2m:${check}`) & 0x1fffff;

/** сумма как 13 бит числа и 2 бита множителя (×1, ×10, ×100, ×1000) */
function packAmount(amount: number): number {
  for (let exp = 0; exp < 4; exp++) {
    const m = Math.floor(amount / 10 ** exp);
    if (m <= 8191) return (exp << 13) | m;
  }
  return (3 << 13) | 8191;
}
const unpackAmount = (v: number): number => (v & 8191) * 10 ** (v >> 13);

/** код ровно с одной наградой; null, если наград не одна */
export function makeShareCode(r: Reward): string | null {
  const found: [number, number][] = [];
  if (r.gold) found.push([0, packAmount(r.gold)]);
  if (r.silver) found.push([1, packAmount(r.silver)]);
  if (r.caseId) found.push([2, CASES.findIndex((c) => c.id === r.caseId)]);
  if (r.skinId) found.push([3, SKINS.findIndex((s) => s.id === r.skinId)]);
  if (r.charmId) found.push([4, Object.keys(CHARMS).indexOf(r.charmId)]);
  RARITIES.forEach((rarity, i) => {
    const n = r.fragments?.[rarity];
    if (n) found.push([5, (i << 12) | Math.min(4095, n)]);
  });
  if (found.length !== 1 || found[0][1] < 0) return null;
  const [type, value] = found[0];
  const data = (type << 18) | (value << 3) | Math.floor(Math.random() * 8);
  const check = sv2Check(data);
  const packed = ((data ^ sv2Mask(check)) << 9) | check;
  let text = '';
  for (let shift = 25; shift >= 0; shift -= 5) text += SV2_ABC[(packed >>> shift) & 31];
  return `SV2-${text}`;
}

function readShortCode(body: string): Reward | null {
  let packed = 0;
  for (const ch of body) {
    const digit = SV2_ABC.indexOf(ch);
    if (digit < 0) return null;
    packed = packed * 32 + digit;
  }
  const check = packed & 0x1ff;
  const data = (packed >>> 9) ^ sv2Mask(check);
  if (sv2Check(data) !== check) return null;
  const type = data >> 18;
  const value = (data >> 3) & 0x7fff;
  if (type === 0) return unpackAmount(value) ? { gold: unpackAmount(value) } : null;
  if (type === 1) return unpackAmount(value) ? { silver: unpackAmount(value) } : null;
  if (type === 2) return CASES[value] ? { caseId: CASES[value].id } : null;
  if (type === 3) return SKINS[value] && !SKINS[value].starter && !SKINS[value].limited ? { skinId: SKINS[value].id } : null;
  if (type === 4) {
    const charmId = (Object.keys(CHARMS) as CharmId[])[value];
    return charmId ? { charmId } : null;
  }
  const rarity = RARITIES[value >> 12];
  const count = value & 4095;
  return type === 5 && rarity && count ? { fragments: { [rarity]: count } } : null;
}

/** свои коды разработчика: ключ — ровно то слово, что ввели, без кодирования */
const CUSTOM_STORE = 'standvibe-dev-codes';
export function customPromos(): Record<string, Reward> {
  try {
    const data = JSON.parse(localStorage.getItem(CUSTOM_STORE) ?? '{}');
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}
export function saveCustomPromo(word: string, reward: Reward): void {
  try {
    localStorage.setItem(CUSTOM_STORE, JSON.stringify({ ...customPromos(), [word.trim()]: reward }));
  } catch {
    // приватный режим: сохранить негде
  }
}
/** эти коды можно вводить сколько угодно раз */
const REPEATABLE_CODES = new Set(['ZEROGOLD']);

// ---------- Battle Pass: три сезона подряд ----------
/** название просматриваемого сезона (живая привязка для ui.ts) */
export let PASS_NAME = SEASONS[0].name;
export const PASS_LEVELS = 45;
export const GOLD_PASS_PRICE = 1200;
export type PassTrack = 'free' | 'gold';
export type PassItem = Reward & { level: number };

const FREE_SKINS = ['m16-winter', 'famas-olive', 'usp-chrome', 'mp5-police', 'sm1014-forest', 'akr12-jungle'];
const FREE_BOXES = ['caravan', 'oasis', 'storm', 'osiris', 'revenge', 'fable-b', 'sharp-b'];

/** первые 15 уровней прежние, чтобы полученные награды совпадали с сохранением */
export const PASS_REWARDS: PassItem[] = [
  { level: 1, silver: 300 }, { level: 2, gold: 10 }, { level: 3, caseId: 'caravan' },
  { level: 4, silver: 500 }, { level: 5, gold: 25 }, { level: 6, caseId: 'oasis' },
  { level: 7, silver: 700 }, { level: 8, gold: 35 }, { level: 9, caseId: 'stickers' },
  { level: 10, caseId: 'storm' }, { level: 11, silver: 1000 }, { level: 12, gold: 50 },
  { level: 13, caseId: 'division' }, { level: 14, gold: 75 }, { level: 15, caseId: 'dynasty' },
  // 16–45: по кругу серебро, бокс, базовый скин, фрагменты, серебро
  ...Array.from({ length: PASS_LEVELS - 15 }, (_, i): PassItem => {
    const level = i + 16;
    const turn = Math.floor(i / 5);
    const variants: Reward[] = [
      { silver: 600 + level * 25 },
      { caseId: FREE_BOXES[turn % FREE_BOXES.length] },
      { skinId: FREE_SKINS[turn % FREE_SKINS.length] },
      { fragments: { [turn % 2 ? 'Rare' : 'Uncommon']: 4 } },
      { silver: 900 + level * 30 },
    ];
    return { level, ...variants[i % 5] };
  }),
];

/** крупные награды Gold Pass на круглых уровнях */
const GOLD_MILESTONES: Record<number, Reward> = {
  1: { skinId: 'm4-samurai' }, 5: { skinId: 'm16-crypt' }, 10: { skinId: 'fiveseven-circuit' },
  15: { skinId: 'm4a1-wyvern' }, 20: { skinId: 'm16-royal' }, 25: { skinId: 'val-void' },
  30: { skinId: 'mp5-hydra' }, 35: { skinId: 'akr-dragonfire' }, 40: { skinId: 'butterfly-neonwing' },
  45: { caseId: FINAL_CASE_ID },
};
const GOLD_CYCLE: Reward[] = [
  { caseId: 'aurora-ct' }, { silver: 1500 }, { charmId: 'snowflake' }, { fragments: { Epic: 3 } },
  { caseId: 'winter-c' }, { gold: 30 }, { caseId: 'aurora-t' }, { skinId: 'sticker-santa' },
  { silver: 2000 }, { caseId: 'grip' }, { fragments: { Legendary: 2 } }, { caseId: 'stickers' },
];
export const GOLD_PASS_REWARDS: PassItem[] = Array.from({ length: PASS_LEVELS }, (_, i) => ({
  level: i + 1, ...(GOLD_MILESTONES[i + 1] ?? GOLD_CYCLE[i % GOLD_CYCLE.length]),
}));

/** XP на сезон: следующий открывается на последнем уровне предыдущего */
export const SEASON_XP = (PASS_LEVELS - 1) * XP_PER_LEVEL;
export const unlockedSeason = (xp: number): SeasonId =>
  Math.min(SEASONS.length, Math.floor(xp / SEASON_XP) + 1) as SeasonId;

/** награды сезонов 2 и 3 */
interface SeasonLoot {
  boxes: string[];
  freeSkins: string[];
  milestones: Record<number, string>;
  cases: [string, string, string, string];
}
const LOOT: Record<2 | 3, SeasonLoot> = {
  2: {
    boxes: ['paranoia-b', 'reforged-b', 'syndicate-b'],
    freeSkins: ['mp7-plasma', 'm40-cyberfrost', 'akr12-forge', 'mac10-arcade', 'fiveseven-graphite', 'g22-cyber'],
    milestones: {
      1: 'usp-synthwave', 5: 'm4-cyber', 10: 'akr-neonrider', 15: 'famas-prism', 20: 'val-void',
      25: 'daggers-venom', 30: 'm4a1-y27-voltage', 35: 'akr-y27-voltage', 40: 'butterfly-y27-voltage',
    },
    cases: ['syndicate-w', 'syndicate-c', 'syndicate', 'grip'],
  },
  3: {
    boxes: ['osiris', 'revenge', 'fable-b'],
    freeSkins: ['fnfal-swamp', 'tec9-rusty', 'mallard-walnut', 'akr-dune', 'val-crimson', 'sm1014-lava'],
    milestones: {
      1: 'fnfal-inferno', 5: 'akr12-y27-hydra', 10: 'sm1014-y27-phoenix', 15: 'm16-y27-hydra', 20: 'awm-ryujin',
      25: 'deagle-dragonking', 30: 'akr-dragonfire', 35: 'kukri-dragonscale', 40: 'karambit-lore',
    },
    cases: ['empire', 'kitsune-c', 'blades', 'aurora-t'],
  },
};

const levels = (make: (level: number, i: number) => Reward): PassItem[] =>
  Array.from({ length: PASS_LEVELS }, (_, i) => ({ level: i + 1, ...make(i + 1, i) }));

const seasonFree = ({ boxes, freeSkins }: SeasonLoot): PassItem[] => levels((level, i) => {
  const turn = Math.floor(i / 5);
  const variants: Reward[] = [
    { silver: 600 + level * 25 }, { caseId: boxes[turn % boxes.length] }, { gold: 10 + level },
    { skinId: freeSkins[turn % freeSkins.length] }, { fragments: { [turn % 2 ? 'Epic' : 'Rare']: 4 } },
  ];
  return variants[i % 5];
});

const seasonGold = ({ milestones, cases }: SeasonLoot): PassItem[] => levels((level, i) => {
  if (milestones[level]) return { skinId: milestones[level] };
  const cycle: Reward[] = [
    { caseId: cases[0] }, { silver: 1500 }, { caseId: cases[1] }, { fragments: { Epic: 3 } },
    { caseId: cases[2] }, { gold: 30 }, { caseId: cases[3] }, { fragments: { Legendary: 2 } },
  ];
  return cycle[i % cycle.length];
});

/** ставит LIMITED-предметы на их уровни */
function withLimited(season: SeasonId, track: PassTrack, rewards: PassItem[]): PassItem[] {
  const { guns, knives } = LIMITED[season];
  const slots: Record<number, Skin | undefined> = track === 'free'
    ? { 25: guns[0], 45: knives[0] }
    : { 12: guns[1], 24: guns[2], 36: guns[3], 44: knives[1], 45: knives[2] };
  return rewards.map((r) => {
    const skin = slots[r.level];
    return skin ? { level: r.level, skinId: skin.id } : r;
  });
}

const SEASON_REWARDS: Record<SeasonId, Record<PassTrack, PassItem[]>> = {
  1: { free: withLimited(1, 'free', PASS_REWARDS), gold: withLimited(1, 'gold', GOLD_PASS_REWARDS) },
  2: { free: withLimited(2, 'free', seasonFree(LOOT[2])), gold: withLimited(2, 'gold', seasonGold(LOOT[2])) },
  3: { free: withLimited(3, 'free', seasonFree(LOOT[3])), gold: withLimited(3, 'gold', seasonGold(LOOT[3])) },
};
let viewSeason: SeasonId = 1;
/** награды просматриваемого сезона */
export const passRewards = (track: PassTrack): PassItem[] => SEASON_REWARDS[viewSeason][track];

// ---------- ежедневные и недельные задания ----------
export type QuestId = 'kills' | 'headshots' | 'rifle' | 'sniper' | 'pistol' | 'knife' | 'plant' | 'matches' | 'defuse' | 'duelWins' | 'alliesWins' | 'compWins' | 'damage' | 'weekKills';
export const QUESTS: { id: QuestId; period: 'day' | 'week'; title: string; goal: number; xp: number }[] = [
  { id: 'kills', period: 'day', title: 'День: Сделать 15 убийств', goal: 15, xp: 600 },
  { id: 'headshots', period: 'day', title: 'День: Убить 5 противников в голову', goal: 5, xp: 600 },
  { id: 'rifle', period: 'day', title: 'День: 10 убийств из штурмовых винтовок', goal: 10, xp: 700 },
  { id: 'sniper', period: 'day', title: 'День: 5 убийств из снайперских винтовок', goal: 5, xp: 700 },
  { id: 'pistol', period: 'day', title: 'День: 7 убийств из пистолетов', goal: 7, xp: 600 },
  { id: 'knife', period: 'day', title: 'День: 2 убийства ножом', goal: 2, xp: 700 },
  { id: 'plant', period: 'day', title: 'День: Установить бомбу 2 раза', goal: 2, xp: 500 },
  { id: 'matches', period: 'day', title: 'День: Сыграть 3 матча', goal: 3, xp: 500 },
  { id: 'defuse', period: 'week', title: 'Неделя: Разминировать бомбу 5 раз', goal: 5, xp: 1200 },
  { id: 'duelWins', period: 'week', title: 'Неделя: 5 побед в Дуэли 1×1', goal: 5, xp: 1200 },
  { id: 'alliesWins', period: 'week', title: 'Неделя: 5 побед в Союзниках 2×2', goal: 5, xp: 1300 },
  { id: 'compWins', period: 'week', title: 'Неделя: 5 побед в Соревновательном 5×5', goal: 5, xp: 1500 },
  { id: 'damage', period: 'week', title: 'Неделя: Нанести 7500 урона', goal: 7500, xp: 1400 },
  { id: 'weekKills', period: 'week', title: 'Неделя: Сделать 100 убийств', goal: 100, xp: 1500 },
];
export interface QuestLog { day: string; week: string; progress: Partial<Record<QuestId, number>>; claimed: QuestId[] }

// ---------- наборы ----------
export interface Bundle {
  id: string;
  name: string;
  price: number;
  currency: Currency;
  colors: [string, string];
  /** [id кейса, количество] */
  cases: [string, number][];
  /** по одному случайному скину каждой редкости */
  skins: Rarity[];
  fragments?: Partial<Record<Rarity, number>>;
  silver?: number;
}
export const BUNDLES: Bundle[] = [
  { id: 'gold-shine', name: 'Набор «Зимний блеск»', price: 1500, currency: 'gold', colors: ['#1e3a8a', '#7dd3fc'],
    cases: [['aurora-ct', 2], ['aurora-t', 2], ['grip', 1], ['winter-c', 1]], skins: ['Arcane'], silver: 1500 },
  { id: 'gold-legend', name: 'Набор «Легенда»', price: 3500, currency: 'gold', colors: ['#78350f', '#fde047'],
    cases: [['aurora-ct', 3], ['aurora-t', 3], ['blades', 2], ['grip', 2], ['winter-c', 2], ['kitsune-c', 1]],
    skins: ['Nameless'], silver: 3000 },
  { id: 'silver-s', name: 'Серебряный рюкзак', price: 5000, currency: 'silver', colors: ['#334155', '#cbd5e1'],
    cases: [['caravan', 2], ['oasis', 2], ['storm', 2]], skins: ['Epic'], fragments: { Rare: 15 } },
  { id: 'silver-m', name: 'Серебряный арсенал', price: 15000, currency: 'silver', colors: ['#155e75', '#a5f3fc'],
    cases: [['osiris', 2], ['revenge', 2], ['fable-b', 2], ['sharp-b', 2], ['winter-c', 1]],
    skins: ['Legendary'], fragments: { Epic: 10 } },
  { id: 'silver-l', name: 'Серебряный сейф', price: 30000, currency: 'silver', colors: ['#4c1d95', '#e9d5ff'],
    cases: [['paranoia-b', 3], ['reforged-b', 3], ['syndicate-b', 4]],
    skins: ['Arcane', 'Epic'], fragments: { Legendary: 10 } },
];
/** скин из набора привязан к аккаунту: иначе набор окупался бы продажей */
export type OwnedItem = Item & { bound?: boolean };
export const isBound = (item: Item): boolean => (item as OwnedItem).bound === true;

/**
 * Сохранение с полями пасса. passClaimed и goldClaimed относятся к сезону 1,
 * goldPass повторяет значение просматриваемого сезона (его читает ui.ts).
 */
type RankKey = 'competitive' | 'allies' | 'duel';
/** три независимых рейтинга; в ключах сохранения соревновательный называется competitive */
export type Ranks = Record<RankKey, ModeRating>;
const RANK_KEY: Record<RankedMode, RankKey> = { defuse: 'competitive', allies: 'allies', duel: 'duel' };

export type PassSave = Omit<SaveData, 'ratings'> & {
  ranks: Ranks;
  /** 2 = соревновательный и союзники уже отделены от старого общего рейтинга */
  ranksV: number;
  goldPass: boolean;
  goldClaimed: number[];
  quests: QuestLog;
  /** прогресс по сезонам: индекс = сезон − 1 */
  seasons: SeasonProgress[];
  /** просматриваемый сезон */
  passSeason: SeasonId;
  /** самый поздний уже открытый сезон: чтобы переключиться на новый один раз */
  seasonSeen: SeasonId;
};

const emptySeason = (): SeasonProgress => ({ free: [], gold: [], goldPass: false });
const seasonId = (v: unknown): SeasonId => (v === 2 || v === 3 ? v : 1);

function cleanSeasons(d: Partial<PassSave>): SeasonProgress[] {
  if (Array.isArray(d.seasons)) {
    return SEASONS.map((_, i) => ({
      free: numbers(d.seasons![i]?.free), gold: numbers(d.seasons![i]?.gold), goldPass: d.seasons![i]?.goldPass === true,
    }));
  }
  // старое сохранение: уровни, где теперь лежит LIMITED, снова можно забрать
  const open = (claimed: number[], track: PassTrack): number[] => claimed.filter((level) => {
    const skinId = SEASON_REWARDS[1][track][level - 1]?.skinId;
    return !(skinId && getSkin(skinId)?.limited);
  });
  return [
    { free: open(numbers(d.passClaimed), 'free'), gold: open(numbers(d.goldClaimed), 'gold'), goldPass: d.goldPass === true },
    emptySeason(), emptySeason(),
  ];
}

// ---------- профиль ----------
const PROFILE_KEY = 'standvibe-profile-v1';
const newPlayerId = (): string => String(10_000_000 + Math.floor(Math.random() * 90_000_000));
/** без символов разметки: ui.ts вставляет ник в innerHTML */
const cleanNickname = (v: unknown): string =>
  (typeof v === 'string' ? v.replace(/[<>&"'`]/g, '').trim().slice(0, NICKNAME_MAX) : '') || 'Player';

function storeProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // приватный режим: профиль живёт до перезагрузки
  }
}

/** отдельный ключ: ID переживает сброс игрового сохранения */
function loadProfile(): PlayerProfile {
  let d: Partial<PlayerProfile> = {};
  try {
    d = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? '{}') ?? {};
  } catch {
    // повреждённые данные: создаём заново
  }
  const profile: PlayerProfile = {
    nickname: cleanNickname(d.nickname),
    id: typeof d.id === 'string' && /^\d{8}$/.test(d.id) ? d.id : newPlayerId(),
    avatar: AVATARS.find((a) => a.id === d.avatar)?.id ?? AVATARS[0].id,
    frame: FRAMES.find((f) => f.id === d.frame)?.id ?? FRAMES[0].id,
  };
  storeProfile(profile);
  return profile;
}

const PROFILE_CSS = `
#nickname, .player-id { cursor: pointer; }
.player-id { display: block; font-size: 10px; color: var(--muted); }
.avatar, .pf-face { box-sizing: border-box; border: 3px solid; display: grid; place-content: stretch; place-items: center; background: #151a30; }
.frame-bronze { border-color: #b4713d; }
.frame-silver { border-color: #cbd5e1; box-shadow: 0 0 6px #cbd5e188; }
.frame-gold { border-color: #facc15; box-shadow: 0 0 9px #facc15, inset 0 0 6px #a16207; }
.frame-neon { border-color: #22d3ee; box-shadow: 0 0 10px #22d3ee, 0 0 18px #e879f9; }
.frame-fire { border-color: #f97316; animation: pf-fire .8s ease-in-out infinite alternate; }
.frame-nameless { border-color: #ffb020; animation: pf-nameless 2.4s linear infinite; }
@keyframes pf-fire { from { box-shadow: 0 0 6px #ef4444, 0 -3px 10px #f97316; } to { box-shadow: 0 0 10px #f97316, 0 -7px 18px #fde047; } }
@keyframes pf-nameless { 0%, 100% { box-shadow: 0 0 12px #ffb020; } 33% { box-shadow: 0 0 14px #ff4fa8; } 66% { box-shadow: 0 0 14px #22d3ee; } }
#profile-modal .box { width: min(460px, 100%); max-height: 100%; overflow: auto; }
.pf-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin: 6px 0 12px; }
.pf-grid.frames { grid-template-columns: repeat(3, 1fr); }
.pf-grid button { padding: 6px; display: grid; justify-items: center; gap: 4px; font-size: 11px; }
.pf-grid button.active { outline: 2px solid #3ddc97; }
.pf-grid button:disabled { opacity: .45; }
.pf-face { width: 44px; height: 44px; }
#profile-modal input { width: 100%; box-sizing: border-box; padding: 8px; font: inherit; color: #fff; background: #0b0d24; border: 1px solid #7dd3fc66; }
.bp-seasons { display: flex; gap: 4px; }
.bp-head .bp-seasons button { border-bottom: 3px solid transparent; }
.bp-head .bp-seasons button.active { border-color: var(--s); color: var(--s); }
.faceit { display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--c); color: var(--c); background: #111; font-size: 11px; }
.rank-line { display: block; font-size: 11px; }
`;

// ---------- сохранение ----------
const defaultSettings = (): Settings => ({
  sensitivity: 1,
  crosshair: { color: 'green', size: 7, thickness: 2, gap: 4, dot: false },
  detail: 'medium',
  resolution: 'medium',
  volume: 0.7,
  layout: {},
});

const today = (): string => new Date().toDateString();
/** понедельник текущей недели */
const thisWeek = (): string => {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toDateString();
};
const emptyQuests = (): QuestLog => ({ day: today(), week: thisWeek(), progress: {}, claimed: [] });

const noFragments = (): Record<Rarity, number> =>
  ({ Common: 0, Uncommon: 0, Rare: 0, Epic: 0, Legendary: 0, Arcane: 0, Nameless: 0 });

/** стартовый нож есть у всех; если в руке нет скина ножа, надет он */
function ensureStarter<T extends Omit<SaveData, 'ratings'>>(data: T): T {
  if (!data.items.some((i) => i.uid === STARTER_UID)) {
    data.items.unshift({ uid: STARTER_UID, skinId: STARTER_KNIFE.id, stickers: [] });
  }
  if (!data.equipped[data.knife]) {
    data.knife = 'm9';
    data.equipped.m9 ??= STARTER_UID;
  }
  return data;
}

// ---------- рейтинг по режимам ----------
const isRanked = (m?: GameMode): m is RankedMode => !!m && RANKED_MODES.includes(m);
const toRating = (elo: number): ModeRating => ({ elo, level: faceitLevel(elo) });
const rankedId = (v: unknown): RankedMode => (v === 'allies' || v === 'duel' ? v : 'defuse');

function cleanRanks(d: Partial<PassSave> & { ratings?: Partial<Record<RankedMode, ModeRating>> }): Ranks {
  const pick = (v: unknown): ModeRating => toRating(Math.max(ELO_MIN, Number(v) || ELO_START));
  if (d.ranksV === 2) {
    return { competitive: pick(d.ranks?.competitive?.elo), allies: pick(d.ranks?.allies?.elo), duel: pick(d.ranks?.duel?.elo) };
  }
  // разовый перенос: прежний прогресс остаётся только у дуэли, остальные режимы с 1 уровня
  const old = Number(d.elo) || 0;
  const level = Math.max(1, LEGACY_FACEIT_THRESHOLDS.filter((min) => old >= min).length);
  const duel = d.ranks?.duel?.elo ?? d.ratings?.duel?.elo ?? FACEIT_THRESHOLDS[level - 1];
  return { competitive: pick(ELO_START), allies: pick(ELO_START), duel: pick(duel) };
}

const fresh = (): PassSave => ensureStarter<PassSave>({
  version: 1, gold: 0, silver: 0, items: [], equipped: {}, knife: 'karambit', gloves: '',
  equippedGrenades: {}, market: { epoch: currentEpoch(), lots: {} },
  side: 'CT', agents: {},
  startClaimed: false, pendingSilver: 0, pendingGold: 0,
  xp: 0, passClaimed: [], cases: {}, lastDaily: '', settings: defaultSettings(),
  promoUsed: [], levelClaimed: [], charms: {}, fragments: noFragments(), pendingFragments: {},
  stats: emptyStats(), elo: ELO_START,
  ranksV: 2,
  ranks: { competitive: toRating(ELO_START), allies: toRating(ELO_START), duel: toRating(ELO_START) },
  rankedMode: 'defuse',
  goldPass: false, goldClaimed: [], quests: emptyQuests(),
  seasons: SEASONS.map(emptySeason), passSeason: 1, seasonSeen: 1,
});

const num = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

function cleanQuests(q: Partial<QuestLog> | undefined): QuestLog {
  const log = emptyQuests();
  if (!q) return log;
  for (const { id, period } of QUESTS) {
    // дневные живут до полуночи, недельные — до понедельника
    if (period === 'day' ? q.day !== log.day : q.week !== log.week) continue;
    log.progress[id] = num(q.progress?.[id]);
    if (q.claimed?.includes(id)) log.claimed.push(id);
  }
  return log;
}

const clamp = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

const quality = (v: unknown, fallback: Quality): Quality =>
  v === 'low' || v === 'medium' || v === 'high' ? v : fallback;

function cleanLayout(layout: unknown): HudLayout {
  const result: HudLayout = {};
  if (!layout || typeof layout !== 'object') return result;
  for (const id of Object.keys(HUD_BUTTONS) as HudButtonId[]) {
    const b = (layout as HudLayout)[id];
    if (!b) continue;
    result[id] = {
      x: clamp(b.x, 0.03, 0.97, 0.5),
      y: clamp(b.y, 0.05, 0.95, 0.5),
      scale: clamp(b.scale, LAYOUT_SCALE.min, LAYOUT_SCALE.max, 1),
    };
  }
  return result;
}

const isSide = (v: unknown): v is Side => v === 'T' || v === 'CT';
const isCharm = (v: unknown): v is CharmId =>
  typeof v === 'string' && Object.prototype.hasOwnProperty.call(CHARMS, v);

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const numbers = (v: unknown): number[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'number') : []);

function cleanMarket(m: Partial<MarketState> | undefined): MarketState {
  const lots: Record<string, Lot> = {};
  if (m?.epoch !== currentEpoch()) return { epoch: currentEpoch(), lots };
  for (const [id, lot] of Object.entries(m.lots ?? {})) {
    if (getSkin(id.replace(/^st:/, '')) && lot) {
      lots[id] = {
        stock: num(lot.stock),
        demand: Math.round(clamp(lot.demand, -3, 200, 0)),
        mult: clamp((lot as Lot).mult, 0.01, 100, 1),
      };
    }
  }
  return { epoch: m.epoch, lots };
}

/** паттерн для предметов из старых сохранений: постоянный, от uid */
const hashPattern = (uid: string): number =>
  [...uid].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 1000, 7);

function cleanItem(i: Item): Item {
  const skin = getSkin(i.skinId)!;
  const item: Item = { ...i, stickers: strings(i.stickers).slice(0, MAX_STICKERS) };
  if (skin.hasPattern) {
    item.pattern = typeof i.pattern === 'number' && i.pattern >= 0 && i.pattern <= 999
      ? Math.floor(i.pattern) : hashPattern(String(i.uid));
  } else delete item.pattern;
  if (!isCharm(item.charm)) delete item.charm;
  if (i.stattrak === true && canStatTrak(skin)) item.kills = num(i.kills);
  else {
    delete item.stattrak;
    delete item.kills;
  }
  return item;
}

function cleanStats(s: Partial<PlayerStats> | undefined): PlayerStats {
  const weaponKills: PlayerStats['weaponKills'] = {};
  for (const [id, count] of Object.entries(s?.weaponKills ?? {})) {
    if (Object.prototype.hasOwnProperty.call(WEAPONS, id)) weaponKills[id as WeaponId] = num(count);
  }
  return {
    kills: num(s?.kills), deaths: num(s?.deaths), matches: num(s?.matches),
    wins: num(s?.wins), losses: num(s?.losses), weaponKills,
  };
}

function cleanSettings(s: Partial<Settings> | undefined): Settings {
  const d = defaultSettings();
  const c: Partial<Crosshair> = s?.crosshair ?? {};
  return {
    sensitivity: clamp(s?.sensitivity, 0.2, 3, d.sensitivity),
    crosshair: {
      color: c.color && Object.prototype.hasOwnProperty.call(CROSSHAIR_COLORS, c.color) ? c.color : d.crosshair.color,
      size: clamp(c.size, 2, 20, d.crosshair.size),
      thickness: clamp(c.thickness, 1, 6, d.crosshair.thickness),
      gap: clamp(c.gap, 0, 15, d.crosshair.gap),
      dot: c.dot === true,
    },
    detail: quality(s?.detail, d.detail),
    resolution: quality(s?.resolution, d.resolution),
    volume: clamp(s?.volume, 0, 1, d.volume),
    layout: cleanLayout(s?.layout),
  };
}

/** старые поля сохранения, которые переносим в новые */
type OldSave = Partial<PassSave> & { agent?: string; freeCases?: Record<string, number> };

function load(): PassSave {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const d = JSON.parse(raw) as OldSave;
    const items = Array.isArray(d.items) ? d.items.filter((i) => i && getSkin(i.skinId)).map(cleanItem) : [];

    const cases: Record<string, number> = {};
    for (const [key, count] of Object.entries(d.cases ?? d.freeCases ?? {})) {
      const id = key === 'sultan' ? 'division' : key; // старый премиум-кейс
      cases[id] = num(cases[id]) + num(count);
    }

    const agents: Partial<Record<Side, string>> = { ...(d.agents ?? {}) };
    const oldAgent = items.find((i) => i.uid === d.agent);
    const oldSide = oldAgent && getSkin(oldAgent.skinId)?.side;
    if (oldAgent && oldSide) agents[oldSide] = oldAgent.uid;

    const charms: Partial<Record<CharmId, number>> = {};
    for (const [id, count] of Object.entries(d.charms ?? {})) if (isCharm(id)) charms[id] = num(count);

    const fragments = noFragments();
    const pendingFragments: Partial<Record<Rarity, number>> = {};
    for (const r of RARITIES) {
      fragments[r] = num(d.fragments?.[r]);
      const pending = num(d.pendingFragments?.[r]);
      if (pending) pendingFragments[r] = pending;
    }

    const seasons = cleanSeasons(d);

    return ensureStarter<PassSave>({
      version: 1,
      gold: num(d.gold),
      silver: num(d.silver),
      items,
      equipped: d.equipped ?? {},
      equippedGrenades: d.equippedGrenades ?? {},
      market: cleanMarket(d.market),
      knife: d.knife && WEAPONS[d.knife]?.melee ? d.knife : 'karambit',
      gloves: typeof d.gloves === 'string' ? d.gloves : '',
      side: isSide(d.side) ? d.side : oldSide ?? 'CT',
      agents,
      startClaimed: d.startClaimed === true,
      pendingSilver: num(d.pendingSilver),
      pendingGold: num(d.pendingGold),
      xp: num(d.xp),
      passClaimed: seasons[0].free,
      cases,
      lastDaily: typeof d.lastDaily === 'string' ? d.lastDaily : '',
      settings: cleanSettings(d.settings),
      promoUsed: strings(d.promoUsed),
      levelClaimed: numbers(d.levelClaimed),
      charms,
      fragments,
      pendingFragments,
      stats: cleanStats(d.stats),
      ranksV: 2,
      ranks: cleanRanks(d),
      rankedMode: rankedId(d.rankedMode),
      elo: cleanRanks(d)[RANK_KEY[rankedId(d.rankedMode)]].elo,
      goldPass: seasons[0].goldPass,
      goldClaimed: seasons[0].gold,
      seasons,
      passSeason: seasonId(d.passSeason),
      seasonSeen: seasonId(d.seasonSeen),
      quests: cleanQuests(d.quests),
    });
  } catch {
    return fresh();
  }
}

/** dropped: предмет выпал из кейса и может оказаться StatTrak */
const newItem = (skinId: string, dropped = false): Item => {
  const item: Item = { uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), skinId, stickers: [] };
  const skin = getSkin(skinId);
  if (skin?.hasPattern) item.pattern = Math.floor(Math.random() * 1000);
  if (dropped && skin && canStatTrak(skin) && Math.random() < STATTRAK_DROP_CHANCE) {
    item.stattrak = true;
    item.kills = 0;
  }
  return item;
};

// ---------- аккаунты ----------
// активный аккаунт живёт в KEY и PROFILE_KEY; в списке лежат копии всех, копия активного обновляется при уходе
const ACCOUNTS_KEY = 'standvibe-accounts-v1';
interface StoredAccount { profile: PlayerProfile; save: string }

function loadAccounts(): StoredAccount[] {
  try {
    const list = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((a) => a?.profile?.id && typeof a.save === 'string') : [];
  } catch {
    return [];
  }
}

const storeAccounts = (list: StoredAccount[]): void => localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));

const ACCOUNT_CSS = `
.acc-row { display: flex; gap: 6px; margin-bottom: 6px; }
.acc-row button:first-child { flex: 1; }
`;

// ---------- управление камерой (общее для устройства) ----------
export interface Controls { ads: number; smooth: number; accel: number; gyro: boolean; gyroSens: number }
const CONTROLS_KEY = 'standvibe-controls-v1';
function loadControls(): Controls {
  let d: Partial<Controls> = {};
  try {
    d = JSON.parse(localStorage.getItem(CONTROLS_KEY) ?? '{}') ?? {};
  } catch { /* берём значения по умолчанию */ }
  const num = (v: unknown, min: number, max: number, def: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def;
  return {
    ads: num(d.ads, 0.1, 2.5, 1), smooth: num(d.smooth, 0, 100, 0), accel: num(d.accel, 0, 2, 0),
    gyro: d.gyro === true, gyroSens: num(d.gyroSens, 0.2, 3, 1),
  };
}
export const controls: Controls = loadControls();
export function setControls(patch: Partial<Controls>): void {
  Object.assign(controls, patch);
  try {
    localStorage.setItem(CONTROLS_KEY, JSON.stringify(controls));
  } catch { /* приватный режим */ }
}

/** iOS выдаёт доступ к датчикам только из обработчика нажатия */
export async function requestGyro(): Promise<boolean> {
  const ask = (window.DeviceOrientationEvent as any)?.requestPermission;
  if (!window.DeviceOrientationEvent) return false;
  if (!ask) return true;
  try {
    return (await (DeviceOrientationEvent as any).requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

export class Economy {
  data: PassSave = load();
  profile: PlayerProfile = loadProfile();
  private listeners: Array<() => void> = [];
  /** после смены аккаунта старая страница не должна писать поверх нового */
  private frozen = false;

  constructor() {
    market = this.data.market;
    decorateMarket();
    this.syncSeason();
    this.mountProfile();
    this.watchBomb();
    this.watchMode();
  }

  /** выбор режима в лобби: подставляем его ELO для значка и сложности ботов */
  private watchMode(): void {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const label = document.getElementById('mode-name');
    if (!label) return;
    new MutationObserver(() => {
      const mode = this.currentMode();
      if (!isRanked(mode)) return;
      this.data.rankedMode = mode;
      this.data.elo = this.data.ranks[RANK_KEY[mode]].elo;
      this.commit();
    }).observe(label, { childList: true, characterData: true, subtree: true });
  }

  /** main.ts не сообщает о бомбе, поэтому читаем игровые уведомления: прогресс виден только самому игроку */
  private watchBomb(): void {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const notice = document.getElementById('notice');
    if (!notice) return;
    let action: 'plant' | 'defuse' | '' = '';
    let seen = 0;
    new MutationObserver(() => {
      const text = notice.textContent ?? '';
      if (!text) return;
      if (/^(Установка|Разминирование) \d+%/.test(text)) {
        action = text.startsWith('Установка') ? 'plant' : 'defuse';
        seen = Date.now();
        return;
      }
      const done = action === 'plant' ? text.startsWith('Бомба установлена')
        : action === 'defuse' && text.startsWith('Бомба обезврежена');
      if (action && done && Date.now() - seen < 600) {
        this.bumpQuest(action);
        this.save();
      }
      action = '';
    }).observe(notice, { childList: true, characterData: true, subtree: true });
  }

  /** режим матча берём из подписи выбранного режима в лобби */
  private currentMode(): GameMode | undefined {
    if (typeof document === 'undefined') return undefined;
    const name = document.getElementById('mode-name')?.textContent;
    return MODES.find((m) => m.name === name)?.id;
  }

  /** меню разработчика: выставить ELO режима вручную (не ниже ELO_MIN) */
  setElo(mode: RankedMode, elo: number): number {
    const value = Math.max(ELO_MIN, Math.round(elo));
    this.data.ranks[RANK_KEY[mode]] = toRating(value);
    if (this.data.rankedMode === mode) this.data.elo = value;
    this.commit();
    return value;
  }

  rank(mode?: RankedMode): { elo: number; level: number; color: string } {
    const current = this.currentMode();
    const key = mode ?? (isRanked(current) ? current : this.data.rankedMode);
    const { elo, level } = this.data.ranks[RANK_KEY[key]];
    return { elo, level, color: faceitColor(level) };
  }

  // ---------- аккаунты ----------
  accounts(): AccountInfo[] {
    const list = loadAccounts().map((a) => a.profile);
    if (!list.some((p) => p.id === this.profile.id)) list.unshift(this.profile);
    return list.map((p) => {
      const active = p.id === this.profile.id;
      return { id: p.id, nickname: cleanNickname(active ? this.profile.nickname : p.nickname), active };
    });
  }

  /** список со свежей копией активного аккаунта */
  private snapshot(): StoredAccount[] {
    const list = loadAccounts();
    const current: StoredAccount = { profile: this.profile, save: JSON.stringify(this.data) };
    const i = list.findIndex((a) => a.profile.id === this.profile.id);
    if (i < 0) list.unshift(current);
    else list[i] = current;
    return list;
  }

  /** записывает аккаунт в рабочие ключи и перезагружает игру */
  private activate(target: StoredAccount, list: StoredAccount[]): boolean {
    const oldSave = JSON.stringify(this.data);
    try {
      storeAccounts(list);
      localStorage.setItem(KEY, target.save);
      localStorage.setItem(PROFILE_KEY, JSON.stringify(target.profile));
    } catch {
      try {
        localStorage.setItem(KEY, oldSave);
        localStorage.setItem(PROFILE_KEY, JSON.stringify(this.profile));
      } catch { /* хранилище недоступно */ }
      window.alert('Не удалось сохранить аккаунт: нет места в хранилище');
      return false;
    }
    this.frozen = true;
    window.location.reload();
    return true;
  }

  switchAccount(id: string): boolean {
    if (id === this.profile.id) return false;
    const list = this.snapshot();
    const target = list.find((a) => a.profile.id === id);
    return !!target && this.activate(target, list);
  }

  createAccount(name: string): boolean {
    const list = this.snapshot();
    if (list.length >= MAX_ACCOUNTS) return false;
    let id = newPlayerId();
    while (list.some((a) => a.profile.id === id)) id = newPlayerId();
    const target: StoredAccount = {
      profile: { nickname: cleanNickname(name), id, avatar: AVATARS[0].id, frame: FRAMES[0].id },
      save: JSON.stringify(fresh()),
    };
    return this.activate(target, [...list, target]);
  }

  /** единственный аккаунт заменяется чистым */
  deleteAccount(id: string): boolean {
    const list = this.snapshot().filter((a) => a.profile.id !== id);
    if (id !== this.profile.id) {
      try {
        storeAccounts(list);
      } catch {
        return false;
      }
      this.listeners.forEach((fn) => fn());
      return true;
    }
    if (list[0]) return this.activate(list[0], list);
    const target: StoredAccount = {
      profile: { nickname: 'Player', id: newPlayerId(), avatar: AVATARS[0].id, frame: FRAMES[0].id },
      save: JSON.stringify(fresh()),
    };
    return this.activate(target, [target]);
  }

  private rankBadge(): string {
    const { elo, level, color } = this.rank();
    return `<b class="faceit" style="--c:${color}" title="FACEIT ${level} lvl">${level}</b> ${elo} ELO`;
  }

  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  private save(): void {
    if (this.frozen) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      // приватный режим или переполнение: играем без сохранения
    }
  }

  private commit(): void {
    this.syncSeason();
    this.save();
    this.listeners.forEach((fn) => fn());
  }

  private spend(amount: number, currency: Currency): boolean {
    if (this.data[currency] < amount) return false;
    this.data[currency] -= amount;
    return true;
  }

  private find(uid: string): Item | undefined {
    return this.data.items.find((i) => i.uid === uid);
  }

  // ---------- уровень и награды ----------
  levelInfo(): LevelInfo {
    return {
      level: Math.floor(this.data.xp / XP_PER_LEVEL) + 1,
      current: this.data.xp % XP_PER_LEVEL,
      need: XP_PER_LEVEL,
    };
  }

  claimStartBonus(): boolean {
    if (this.data.startClaimed) return false;
    this.data.startClaimed = true;
    this.data.silver += 2000;
    this.data.gold += 100;
    this.commit();
    return true;
  }

  canClaimDaily(): boolean {
    return this.data.lastDaily !== today();
  }

  claimDaily(): boolean {
    if (!this.canClaimDaily()) return false;
    this.data.lastDaily = today();
    this.data.silver += 150;
    this.data.gold += 3;
    this.commit();
    return true;
  }

  recordMatch(kills: number, won: boolean): void {
    const stats = this.data.stats;
    stats.matches++;
    stats.kills += num(kills);
    if (won) stats.wins++;
    else stats.losses++;
    this.bumpQuest('matches');
    const mode = this.currentMode();
    if (isRanked(mode)) {
      const elo = Math.max(ELO_MIN, this.data.ranks[RANK_KEY[mode]].elo + (won ? ELO_WIN : -ELO_LOSS));
      this.data.ranks[RANK_KEY[mode]] = toRating(elo);
      this.data.rankedMode = mode;
      this.data.elo = elo;
      if (won) this.bumpQuest(mode === 'duel' ? 'duelWins' : mode === 'allies' ? 'alliesWins' : 'compWins');
    }
    this.data.xp += num(kills) * 50 + (won ? 200 : 100);
    this.data.pendingSilver += num(kills) * 20 + (won ? 300 : 100);
    this.data.pendingGold += won ? 10 : 0;
    // фрагменты: 1 за матч и ещё 1 за победу
    for (let i = 0; i < (won ? 2 : 1); i++) {
      const r = this.rollFragment();
      this.data.pendingFragments[r] = (this.data.pendingFragments[r] ?? 0) + 1;
    }
    this.commit();
  }

  // ---------- статистика ----------
  /** убийство игрока: статистика по оружию и счётчик StatTrak; общие убийства считает recordMatch */
  recordKill(weapon: WeaponId): void {
    const kills = this.data.stats.weaponKills;
    kills[weapon] = (kills[weapon] ?? 0) + 1;
    const item = this.equippedItem(weapon);
    if (item?.stattrak) item.kills = (item.kills ?? 0) + 1;
    this.save(); // без onChange: в бою лобби не перерисовываем
  }

  recordDeath(): void {
    this.data.stats.deaths++;
    this.save();
  }

  private rollFragment(): Rarity {
    const weights = [40, 28, 18, 9, 3.5, 1.2, 0.3]; // в порядке RARITIES
    let r = Math.random() * 100;
    return RARITIES.find((_, i) => (r -= weights[i]) < 0) ?? 'Common';
  }

  claimMatchRewards(): { silver: number; gold: number; fragments: Partial<Record<Rarity, number>> } {
    const reward = {
      silver: this.data.pendingSilver,
      gold: this.data.pendingGold,
      fragments: this.data.pendingFragments,
    };
    this.grant(reward);
    this.data.pendingSilver = 0;
    this.data.pendingGold = 0;
    this.data.pendingFragments = {};
    this.commit();
    return reward;
  }

  /** начисляет награду; сохранение — на вызывающей стороне */
  private grant(r: Reward): void {
    if (r.resetGold) this.data.gold = 0;
    this.data.gold += r.gold ?? 0;
    this.data.silver += r.silver ?? 0;
    if (r.caseId) this.data.cases[r.caseId] = this.ownedCount(r.caseId) + 1;
    const gift = r.skinId ? getSkin(r.skinId) : undefined;
    if (gift?.charmId) this.addCharm(gift.charmId);
    else if (gift && !gift.starter) {
      // LIMITED привязан к аккаунту: нельзя продать или разобрать
      const item: OwnedItem = gift.limited ? { ...newItem(gift.id), bound: true } : newItem(gift.id);
      this.data.items.push(item);
    }
    if (r.charmId) this.addCharm(r.charmId);
    for (const rarity of RARITIES) this.data.fragments[rarity] += r.fragments?.[rarity] ?? 0;
  }

  /** уровни с незабранной наградой (начиная со 2-го) */
  pendingLevels(): number[] {
    const { level } = this.levelInfo();
    return Array.from({ length: level - 1 }, (_, i) => i + 2)
      .filter((l) => !this.data.levelClaimed.includes(l));
  }

  claimLevel(level: number): Reward | null {
    if (!this.pendingLevels().includes(level)) return null;
    const reward = levelReward(level);
    this.data.levelClaimed.push(level);
    this.grant(reward);
    this.commit();
    return reward;
  }

  /** что внутри SV2-кода, без активации */
  previewCode(code: string): Reward | null {
    return readShortCode(code.replace(/^SV2-?/, ''));
  }

  redeemPromo(input: string): PromoResult {
    const code = input.trim().toUpperCase();
    if (!code) return { status: 'empty' };
    // сначала свои коды; регистр букв не важен
    const own = Object.entries(customPromos()).find(([word]) => word.toUpperCase() === code);
    if (own) return this.redeemReward(`DEV:${code}`, own[1]);
    const short = /^SV2-?([A-Z2-9]{6})$/.exec(code.replace(/\s+/g, ''));
    if (short) {
      const gift = readShortCode(short[1]);
      return gift ? this.redeemReward(`SV2:${short[1]}`, gift) : { status: 'unknown' };
    }
    if (!Object.prototype.hasOwnProperty.call(PROMO_CODES, code)) return { status: 'unknown' };
    const reward = PROMO_CODES[code];
    if (!REPEATABLE_CODES.has(code)) return this.redeemReward(code, reward);
    this.grant(reward);
    this.commit();
    return { status: 'ok', reward };
  }

  /** одноразовая выдача награды; id запоминается, повторно не сработает */
  redeemReward(id: string, reward: Reward): PromoResult {
    // LIMITED выдаётся только пассом
    if (reward.skinId && getSkin(reward.skinId)?.limited) return { status: 'unknown' };
    if (this.data.promoUsed.includes(id)) return { status: 'used' };
    this.data.promoUsed.push(id);
    this.grant(reward);
    this.commit();
    return { status: 'ok', reward };
  }

  // ---------- Battle Pass ----------
  /** самый поздний открытый сезон */
  currentSeason(): SeasonId {
    return unlockedSeason(this.data.xp);
  }

  /** переключатель сезонов: доступны завершённые и текущий */
  setPassSeason(season: SeasonId): boolean {
    if (season > this.currentSeason()) return false;
    this.data.passSeason = season;
    this.commit();
    return true;
  }

  /** открывает новый сезон и обновляет всё, что зависит от просматриваемого */
  private syncSeason(): void {
    const unlocked = this.currentSeason();
    if (unlocked > this.data.seasonSeen) {
      this.data.seasonSeen = unlocked;
      this.data.passSeason = unlocked;
    }
    if (this.data.passSeason > unlocked) this.data.passSeason = unlocked;
    viewSeason = this.data.passSeason;
    PASS_NAME = SEASONS[viewSeason - 1].name;
    this.data.goldPass = this.season().goldPass;
    const banner = typeof document === 'undefined' ? null : document.querySelector('.pass b');
    if (banner) banner.textContent = PASS_NAME;
  }

  private season(): SeasonProgress {
    return this.data.seasons[this.data.passSeason - 1];
  }

  /** уровень в просматриваемом сезоне */
  passLevel(): number {
    const xp = Math.max(0, this.data.xp - (this.data.passSeason - 1) * SEASON_XP);
    return Math.min(PASS_LEVELS, Math.floor(xp / XP_PER_LEVEL) + 1);
  }

  passStatus(level: number, track: PassTrack = 'free'): PassStatus {
    if (this.season()[track].includes(level)) return 'claimed';
    if (track === 'gold' && !this.season().goldPass) return 'locked';
    return this.passLevel() >= level ? 'ready' : 'locked';
  }

  claimPass(level: number, track: PassTrack = 'free'): boolean {
    const reward = passRewards(track).find((r) => r.level === level);
    if (!reward || this.passStatus(level, track) !== 'ready') return false;
    this.season()[track].push(level);
    this.grant(reward);
    this.commit();
    return true;
  }

  /** всё доступное на обеих дорожках */
  passReady(): [PassTrack, number][] {
    return (['free', 'gold'] as PassTrack[]).flatMap((track) => passRewards(track)
      .filter((r) => this.passStatus(r.level, track) === 'ready')
      .map((r): [PassTrack, number] => [track, r.level]));
  }

  claimAllPass(): void {
    for (const [track, level] of this.passReady()) this.claimPass(level, track);
  }

  buyGoldPass(): boolean {
    if (this.season().goldPass || !this.spend(GOLD_PASS_PRICE, 'gold')) return false;
    this.season().goldPass = true;
    this.commit();
    return true;
  }

  // ---------- задания ----------
  /** дневные задания обнуляются в полночь, недельные — в понедельник */
  quests(): QuestLog {
    const q = this.data.quests;
    if (q.day !== today() || q.week !== thisWeek()) this.data.quests = cleanQuests(q);
    return this.data.quests;
  }

  /** выполненное задание сразу приносит XP */
  private bumpQuest(id: QuestId, amount = 1): void {
    const quest = QUESTS.find((q) => q.id === id)!;
    const log = this.quests();
    log.progress[id] = Math.min(quest.goal, (log.progress[id] ?? 0) + amount);
    if (log.progress[id]! >= quest.goal && !log.claimed.includes(id)) {
      log.claimed.push(id);
      this.data.xp += quest.xp;
    }
  }

  questDamage(amount: number): void {
    this.bumpQuest('damage', num(amount));
  }

  /** убийство игрока в матче; без onChange, чтобы не перерисовывать лобби в бою */
  questKill(weapon: WeaponId, headshot: boolean): void {
    this.bumpQuest('kills');
    this.bumpQuest('weekKills');
    if (headshot) this.bumpQuest('headshots');
    const { slot, melee } = WEAPONS[weapon];
    if (melee) this.bumpQuest('knife');
    else if (slot === 'rifle' || slot === 'sniper' || slot === 'pistol') this.bumpQuest(slot);
    // точный урон игра не передаёт: убийство считается за 100
    this.questDamage(100);
    this.save();
  }

  claimQuest(id: QuestId): boolean {
    const quest = QUESTS.find((q) => q.id === id);
    const log = this.quests();
    if (!quest || log.claimed.includes(id) || (log.progress[id] ?? 0) < quest.goal) return false;
    log.claimed.push(id);
    this.data.xp += quest.xp;
    this.commit();
    return true;
  }

  // ---------- наборы ----------
  canBuyBundle(id: string): boolean {
    const b = BUNDLES.find((x) => x.id === id);
    return !!b && this.data[b.currency] >= b.price;
  }

  /** возвращает полученные скины; null, если не хватает денег */
  buyBundle(id: string): Item[] | null {
    const b = BUNDLES.find((x) => x.id === id);
    if (!b || !this.spend(b.price, b.currency)) return null;
    for (const [caseId, n] of b.cases) this.data.cases[caseId] = this.ownedCount(caseId) + n;
    this.grant({ silver: b.silver, fragments: b.fragments });
    const got = b.skins.map((rarity): OwnedItem => {
      const pool = CATALOG.filter((s) => s.rarity === rarity);
      return { ...newItem(pool[Math.floor(Math.random() * pool.length)].id), bound: true };
    });
    this.data.items.push(...got);
    this.commit();
    return got;
  }

  // ---------- кейсы ----------
  /** сколько таких кейсов лежит в инвентаре */
  ownedCount(caseId: string): number {
    return num(this.data.cases[caseId]);
  }

  /** старое имя ownedCount */
  freeCount(caseId: string): number {
    return this.ownedCount(caseId);
  }

  canBuyCase(caseId: string): boolean {
    const def = CASES.find((c) => c.id === caseId);
    return !!def && !PASS_ONLY_CASES.has(caseId) && this.data[def.currency] >= def.price;
  }

  canOpen(caseId: string): boolean {
    return this.ownedCount(caseId) > 0 || this.canBuyCase(caseId);
  }

  /** купить кейс или стикер-пак в инвентарь */
  buyCase(caseId: string): boolean {
    const def = CASES.find((c) => c.id === caseId);
    if (!def || PASS_ONLY_CASES.has(caseId) || !this.spend(def.price, def.currency)) return false;
    this.data.cases[def.id] = this.ownedCount(def.id) + 1;
    this.commit();
    return true;
  }

  /** открыть только кейс из инвентаря (кнопка «Открыть») */
  openOwnedCase(caseId: string): CaseResult | null {
    const def = CASES.find((c) => c.id === caseId);
    if (!def || this.ownedCount(caseId) <= 0) return null;
    this.data.cases[caseId] = this.ownedCount(caseId) - 1;

    const won = roll(def);
    const item = newItem(won.id, true);
    // фрагменты и кейсы идут в счётчики, а не в список предметов
    if (won.fragment) this.data.fragments[won.rarity] += 1;
    else if (won.caseId) this.data.cases[won.caseId] = this.ownedCount(won.caseId) + 1;
    else if (won.charmId) this.addCharm(won.charmId);
    else this.data.items.push(item);
    const winIndex = 34;
    const strip = Array.from({ length: 40 }, (_, i) => (i === winIndex ? won : roll(def)));
    this.commit();
    return { item, skin: won, strip, winIndex };
  }

  /** открыть, при пустом инвентаре сначала купить */
  openCase(caseId: string): CaseResult | null {
    if (this.ownedCount(caseId) <= 0 && !this.buyCase(caseId)) return null;
    return this.openOwnedCase(caseId);
  }

  // ---------- рынок (только Gold) ----------
  /** false: не хватает Gold или лот распродан */
  buy(skinId: string, stattrak = false): boolean {
    const s = getSkin(skinId);
    if (!s || s.starter || s.limited || (stattrak && !canStatTrak(s))) return false;
    if (stockOf(s.id, stattrak) <= 0 || !this.spend(priceOf(s, stattrak), 'gold')) return false;
    if (s.charmId) this.addCharm(s.charmId);
    else this.data.items.push(stattrak ? { ...newItem(s.id), stattrak: true, kills: 0 } : newItem(s.id));
    trade(lotKey(s.id, stattrak), 1);
    this.commit();
    return true;
  }

  sellValue(skinId: string, stattrak = false): number {
    const s = getSkin(skinId);
    if (!s || s.starter) return 0;
    const cap = basePriceOf(s) * (stattrak ? STATTRAK_PRICE : 1) * SELL_CAP;
    return Math.max(1, Math.floor(Math.min(priceOf(s, stattrak), cap) * (1 - MARKET_FEE)));
  }

  /** предмет со StatTrak из меню разработчика */
  grantStatTrak(skinId: string): boolean {
    const s = getSkin(skinId);
    if (!s || s.limited || !canStatTrak(s)) return false;
    this.data.items.push({ ...newItem(s.id), stattrak: true, kills: 0 });
    this.commit();
    return true;
  }

  /** Снимает предмет с экипировки и убирает из инвентаря, брелок возвращается в коллекцию */
  private removeItem(uid: string): Item | undefined {
    const index = this.data.items.findIndex((i) => i.uid === uid);
    if (index < 0 || uid === STARTER_UID) return undefined;
    const [item] = this.data.items.splice(index, 1);
    const weapon = getSkin(item.skinId)?.weapon;
    if (weapon && this.data.equipped[weapon] === uid) delete this.data.equipped[weapon];
    if (this.data.gloves === uid) this.data.gloves = '';
    for (const id of Object.keys(GRENADES) as GrenadeId[]) {
      if (this.data.equippedGrenades[id] === uid) delete this.data.equippedGrenades[id];
    }
    for (const side of ['T', 'CT'] as Side[]) {
      if (this.data.agents[side] === uid) delete this.data.agents[side];
    }
    if (item.charm) this.addCharm(item.charm);
    ensureStarter(this.data);
    return item;
  }

  /** Наклеенные стикеры уходят вместе с оружием */
  sell(uid: string): boolean {
    const owned = this.find(uid);
    if (!owned || isBound(owned)) return false;
    const item = this.removeItem(uid);
    if (!item) return false;
    this.data.gold += this.sellValue(item.skinId, item.stattrak);
    trade(lotKey(item.skinId, !!item.stattrak), -1);
    this.commit();
    return true;
  }

  /** кейс за Gold — 80% цены; бокс за Silver — 1 Gold за каждые 20 Silver */
  caseSellValue(caseId: string): number {
    const def = CASES.find((c) => c.id === caseId);
    if (!def) return 0;
    return Math.max(1, Math.floor(def.currency === 'gold' ? def.price * (1 - MARKET_FEE) : def.price / 20));
  }

  charmSellValue(id: CharmId): number {
    return this.sellValue(`charm-${id}`);
  }

  fragmentSellValue(rarity: Rarity): number {
    return Math.max(1, Math.floor(FRAGMENT_PRICES[rarity] * (1 - MARKET_FEE)));
  }

  sellCase(caseId: string): boolean {
    const value = this.caseSellValue(caseId);
    if (!value || this.ownedCount(caseId) <= 0) return false;
    this.data.cases[caseId] = this.ownedCount(caseId) - 1;
    this.data.gold += value;
    this.commit();
    return true;
  }

  /** продаётся брелок из коллекции; надетый сначала нужно снять */
  sellCharm(id: CharmId): boolean {
    if (!isCharm(id) || this.charmCount(id) <= 0) return false;
    this.data.charms[id] = this.charmCount(id) - 1;
    this.data.gold += this.charmSellValue(id);
    trade(`charm-${id}`, -1);
    this.commit();
    return true;
  }

  sellFragment(rarity: Rarity): boolean {
    if (!(this.data.fragments[rarity] > 0)) return false;
    this.data.fragments[rarity] -= 1;
    this.data.gold += this.fragmentSellValue(rarity);
    this.commit();
    return true;
  }

  // ---------- фрагменты и крафт ----------
  /** разобрать скин на фрагменты его редкости (стикеры не разбираются) */
  dismantle(uid: string): boolean {
    const found = this.find(uid);
    const skin = found && getSkin(found.skinId);
    if (!found || !skin || skin.starter || skin.kind === 'sticker' || isBound(found)) return false;
    this.removeItem(uid);
    this.data.fragments[skin.rarity] += DISMANTLE_YIELD;
    this.commit();
    return true;
  }

  canBuyFragments(rarity: Rarity, count = 1): boolean {
    return Number.isInteger(count) && count > 0 && this.data.gold >= FRAGMENT_PRICES[rarity] * count;
  }

  /** купить фрагменты за Gold */
  buyFragments(rarity: Rarity, count = 1): boolean {
    if (!this.canBuyFragments(rarity, count) || !this.spend(FRAGMENT_PRICES[rarity] * count, 'gold')) return false;
    this.data.fragments[rarity] += count;
    this.commit();
    return true;
  }

  canCraft(rarity: Rarity): boolean {
    return this.data.fragments[rarity] >= CRAFT_COST;
  }

  /** 10 фрагментов -> случайный скин той же редкости */
  craft(rarity: Rarity): { item: Item; skin: Skin } | null {
    const pool = CATALOG.filter((s) => s.rarity === rarity);
    if (!this.canCraft(rarity) || !pool.length) return null;
    const skin = pool[Math.floor(Math.random() * pool.length)];
    const item = newItem(skin.id);
    this.data.fragments[rarity] -= CRAFT_COST;
    this.data.items.push(item);
    this.commit();
    return { item, skin };
  }

  // ---------- брелки ----------
  charmCount(id: CharmId): number {
    return num(this.data.charms[id]);
  }

  private addCharm(id: CharmId): void {
    this.data.charms[id] = this.charmCount(id) + 1;
  }

  buyCharm(id: CharmId): boolean {
    return isCharm(id) && this.buy(`charm-${id}`);
  }

  /** повесить брелок на оружие; прежний вернётся в коллекцию */
  attachCharm(weaponUid: string, id: CharmId): boolean {
    const target = this.find(weaponUid);
    if (!target || getSkin(target.skinId)?.kind !== 'weapon' || this.charmCount(id) <= 0) return false;
    if (target.charm) this.addCharm(target.charm);
    this.data.charms[id] = this.charmCount(id) - 1;
    target.charm = id;
    this.commit();
    return true;
  }

  detachCharm(weaponUid: string): boolean {
    const target = this.find(weaponUid);
    if (!target?.charm) return false;
    this.addCharm(target.charm);
    delete target.charm;
    this.commit();
    return true;
  }

  // ---------- экипировка ----------
  setSide(side: Side): void {
    if (this.data.side === side) return;
    this.data.side = side;
    this.commit();
  }

  equip(uid: string): boolean {
    const item = this.find(uid);
    const s = item && getSkin(item.skinId);
    if (!s || s.kind === 'sticker') return false;
    if (s.kind === 'gloves') this.data.gloves = uid;
    else if (s.grenade) this.data.equippedGrenades[s.grenade] = uid;
    else if (s.kind === 'agent') {
      // агент надевается на свою сторону и сразу показывается в лобби
      const side = s.side ?? this.data.side;
      this.data.agents[side] = uid;
      this.data.side = side;
    } else if (s.weapon) {
      this.data.equipped[s.weapon] = uid;
      if (s.kind === 'knife') this.data.knife = s.weapon as KnifeId;
    }
    this.commit();
    return true;
  }

  /** Стикер расходуется при наклейке */
  applySticker(weaponUid: string, stickerUid: string): boolean {
    const target = this.find(weaponUid);
    const sticker = this.find(stickerUid);
    if (!target || !sticker) return false;
    if (getSkin(target.skinId)?.kind !== 'weapon' || getSkin(sticker.skinId)?.kind !== 'sticker') return false;
    const list = target.stickers ?? [];
    if (list.length >= MAX_STICKERS) return false;
    target.stickers = [...list, sticker.skinId];
    this.data.items = this.data.items.filter((i) => i.uid !== stickerUid);
    this.commit();
    return true;
  }

  isEquipped(uid: string): boolean {
    return this.data.gloves === uid || Object.values(this.data.agents).includes(uid) ||
      Object.values(this.data.equippedGrenades).includes(uid) ||
      Object.values(this.data.equipped).includes(uid);
  }

  equippedItem(weapon: WeaponId): Item | undefined {
    const uid = this.data.equipped[weapon];
    return uid ? this.find(uid) : undefined;
  }

  equippedSkin(weapon: WeaponId): Skin | undefined {
    const item = this.equippedItem(weapon);
    return item && getSkin(item.skinId);
  }

  /** надетый скин гранаты: для модели в руке и в полёте */
  equippedGrenadeSkin(id: GrenadeId): Skin | undefined {
    const item = this.find(this.data.equippedGrenades[id] ?? '');
    return item && getSkin(item.skinId);
  }

  equippedGloves(): Skin | undefined {
    const item = this.find(this.data.gloves);
    return item && getSkin(item.skinId);
  }

  equippedAgent(side: Side = this.data.side): Skin {
    const item = this.find(this.data.agents[side] ?? '');
    return (item && getSkin(item.skinId)) || DEFAULT_AGENTS[side];
  }

  // ---------- профиль ----------
  setNickname(name: string): void {
    this.updateProfile({ nickname: cleanNickname(name) });
  }

  setAvatar(avatar: AvatarId): void {
    this.updateProfile({ avatar });
  }

  frameUnlocked(id: FrameId): boolean {
    const frame = FRAMES.find((f) => f.id === id);
    return !!frame && this.levelInfo().level >= frame.level;
  }

  setFrame(frame: FrameId): boolean {
    if (!this.frameUnlocked(frame)) return false;
    this.updateProfile({ frame });
    return true;
  }

  private updateProfile(patch: Partial<PlayerProfile>): void {
    this.profile = { ...this.profile, ...patch };
    storeProfile(this.profile);
    this.paintProfile();
  }

  private avatarArt(): string {
    const avatar = AVATARS.find((a) => a.id === this.profile.avatar) ?? AVATARS[0];
    return `<span style="display:contents;color:${avatar.color}">${avatar.art}</span>`;
  }

  /** рамка, которую можно показать на текущем уровне */
  private shownFrame(): FrameId {
    return this.frameUnlocked(this.profile.frame) ? this.profile.frame : 'bronze';
  }

  /** шапка лобби, окно профиля и переключатель сезонов; разметку ui.ts не меняем */
  private mountProfile(): void {
    if (typeof document === 'undefined') return;
    const style = document.createElement('style');
    style.textContent = PROFILE_CSS + ACCOUNT_CSS;
    document.head.appendChild(style);

    const nickname = document.getElementById('nickname');
    const idLine = document.createElement('small');
    idLine.className = 'player-id';
    nickname?.after(idLine);
    const rankLine = document.createElement('small');
    rankLine.className = 'rank-line';
    idLine.after(rankLine);

    const modal = document.createElement('div');
    modal.id = 'profile-modal';
    modal.className = 'modal';
    modal.hidden = true;
    document.body.appendChild(modal);
    // аватар не трогаем: по 5 нажатиям на него открывается меню разработчика
    const open = (): void => {
      modal.hidden = false;
      this.paintProfile();
    };
    nickname?.addEventListener('click', open);
    idLine.addEventListener('click', open);

    modal.addEventListener('click', (e) => {
      const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!button) return;
      const { avatar, frame, accSwitch, accDel } = button.dataset;
      if (accSwitch) this.switchAccount(accSwitch);
      else if (accDel) {
        const name = this.accounts().find((a) => a.id === accDel)?.nickname;
        if (window.confirm(`Удалить аккаунт «${name}»? Весь прогресс пропадёт без возврата.`)) this.deleteAccount(accDel);
      } else if (button.hasAttribute('data-acc-new')) {
        const nick = window.prompt('Ник нового аккаунта', `Player${this.accounts().length + 1}`);
        if (nick !== null) this.createAccount(nick);
      } else if (avatar) this.setAvatar(avatar as AvatarId);
      else if (frame) this.setFrame(frame as FrameId);
      else if (button.hasAttribute('data-close')) modal.hidden = true;
    });
    modal.addEventListener('change', (e) => {
      if (e.target instanceof HTMLInputElement) this.setNickname(e.target.value);
    });

    this.listeners.push(() => this.paintProfile());
    this.paintProfile();
    // окно пасса создаёт UI уже после Economy
    window.setTimeout(() => this.mountSeasonSwitch(), 0);
  }

  private paintProfile(): void {
    if (typeof document === 'undefined') return;
    const frame = this.shownFrame();
    const avatar = document.querySelector<HTMLElement>('.avatar');
    if (avatar) {
      avatar.className = `avatar frame-${frame}`;
      avatar.innerHTML = this.avatarArt();
    }
    const nickname = document.getElementById('nickname');
    if (nickname) nickname.textContent = this.profile.nickname;
    const idLine = document.querySelector('.player-id');
    if (idLine) idLine.textContent = `ID ${this.profile.id} ✎`;
    const rankLine = document.querySelector('.rank-line');
    if (rankLine) rankLine.innerHTML = this.rankBadge();

    const modal = document.getElementById('profile-modal');
    if (!modal || modal.hidden) return;
    const avatars = AVATARS.map((a) =>
      `<button data-avatar="${a.id}" class="${a.id === this.profile.avatar ? 'active' : ''}" title="${a.name}" aria-label="${a.name}">` +
      `<span class="pf-face frame-${frame}" style="color:${a.color}">${a.art}</span></button>`).join('');
    const frames = FRAMES.map((f) =>
      `<button data-frame="${f.id}" class="${f.id === frame ? 'active' : ''}" ${this.frameUnlocked(f.id) ? '' : 'disabled'}>` +
      `<span class="pf-face frame-${f.id}">${this.avatarArt()}</span>${f.name}<small>ур. ${f.level}</small></button>`).join('');
    const accounts = this.accounts();
    const rows = accounts.map((a) =>
      `<div class="acc-row"><button data-acc-switch="${a.id}" class="${a.active ? 'active' : ''}">${a.nickname} · ${a.id}</button>` +
      `<button data-acc-del="${a.id}" aria-label="Удалить аккаунт">✕</button></div>`).join('') +
      (accounts.length < MAX_ACCOUNTS ? '<button data-acc-new>+ Новый аккаунт</button>' : '');
    const names: Record<RankedMode, string> = { defuse: 'Соревновательный', allies: 'Союзники', duel: 'Дуэль 1×1' };
    const ranks = (Object.keys(names) as RankedMode[]).map((m) => {
      const { elo, level, color } = this.rank(m);
      return `<p>${names[m]}: <b class="faceit" style="--c:${color}">${level}</b> ${elo} ELO</p>`;
    }).join('');
    const scroll = modal.firstElementChild?.scrollTop ?? 0;
    modal.innerHTML = `<div class="box"><h2>Профиль</h2><p>ID ${this.profile.id} · уровень ${this.levelInfo().level}</p>${ranks}<h3>Аккаунты</h3>${rows}` +
      `<input maxlength="${NICKNAME_MAX}" aria-label="Никнейм" placeholder="Player">` +
      `<h3>Аватарка</h3><div class="pf-grid">${avatars}</div>` +
      `<h3>Рамка</h3><div class="pf-grid frames">${frames}</div><button data-close>Готово</button></div>`;
    modal.querySelector('input')!.value = this.profile.nickname;
    modal.firstElementChild!.scrollTop = scroll;
  }

  private mountSeasonSwitch(): void {
    const modal = document.getElementById('pass-modal');
    if (!modal) return;
    const paint = (): void => {
      const head = modal.querySelector('.bp-head');
      if (!head || head.querySelector('.bp-seasons')) return;
      const nav = document.createElement('nav');
      nav.className = 'bp-seasons';
      for (const s of SEASONS) {
        const button = document.createElement('button');
        const locked = s.id > this.currentSeason();
        button.textContent = `${locked ? '🔒 ' : s.id < this.currentSeason() ? '✓ ' : ''}Сезон ${s.id}`;
        button.title = s.name;
        button.disabled = locked;
        button.className = s.id === this.data.passSeason ? 'active' : '';
        button.style.setProperty('--s', s.color);
        button.onclick = () => this.setPassSeason(s.id);
        nav.appendChild(button);
      }
      head.querySelector('h2')?.after(nav);
    };
    new MutationObserver(paint).observe(modal, { childList: true });
    paint();
  }

  // ---------- настройки ----------
  setSettings(patch: Partial<Omit<Settings, 'crosshair'>> & { crosshair?: Partial<Crosshair> }): Settings {
    const s = this.data.settings;
    this.data.settings = cleanSettings({ ...s, ...patch, crosshair: { ...s.crosshair, ...patch.crosshair } });
    this.save();
    return this.data.settings;
  }

  /** сохранить положение и размер одной кнопки боя */
  setButtonLayout(id: HudButtonId, layout: ButtonLayout): Settings {
    return this.setSettings({ layout: { ...this.data.settings.layout, [id]: layout } });
  }

  resetLayout(): Settings {
    return this.setSettings({ layout: {} });
  }
}
