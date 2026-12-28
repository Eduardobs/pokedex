import type { PokemonCardDetails } from '../lib/pokemon-card-catalog'
import { normalizeSearchText, prettyName } from '../lib/api'

export const VERSION_EXCLUSIVES_DATASET_VERSION = 1

export const VERSION_PAIR_IDS = [
  'red-blue',
  'gold-silver',
  'ruby-sapphire',
  'diamond-pearl',
  'black-white',
  'x-y',
  'sun-moon',
  'sword-shield',
  'scarlet-violet',
] as const

export type VersionPairId = (typeof VERSION_PAIR_IDS)[number]

export const DEFAULT_VERSION_PAIR_ID: VersionPairId = 'scarlet-violet'

export type VersionExclusiveScope = 'base' | 'dlc' | 'expanded'

export type VersionExclusiveExpansion =
  'black2-white2' | 'ultra-sun-ultra-moon' | 'isle-of-armor' | 'crown-tundra' | 'teal-mask' | 'indigo-disk'

export type VersionSideMeta = {
  id: string
  name: string
  accent: string
}

export type ExclusivePokemonEntry = {
  /** Canonical PokéAPI pokemon slug used for routing (#/pokemon/:slug) and card detail fetches. */
  slug: string
  /** National Pokédex number displayed on the card. */
  id: number
  /** Optional PokéAPI pokemon ID when artwork differs from National Dex number (e.g., regional forms). */
  spriteId?: number
  /** Evolutionary line identifier. */
  lineId: string
  /** True for the base stage of the evolutionary line in this version comparison. */
  isBaseStage: boolean
}

export type VersionComparisonRow = {
  id: string
  /** True when left and right are direct version counterparts. */
  counterpart: boolean
  scope: VersionExclusiveScope
  expansion?: VersionExclusiveExpansion
  left: ExclusivePokemonEntry | null
  right: ExclusivePokemonEntry | null
}

export type VersionPairDefinition = {
  id: VersionPairId
  generation: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
  romanGeneration: string
  leftVersion: VersionSideMeta
  rightVersion: VersionSideMeta
  hasExpansions: boolean
  rows: readonly VersionComparisonRow[]
}

export type VersionExclusivesStageMode = 'all' | 'base'

export type VersionExclusivesFilterState = {
  query: string
  type: string
  stageMode: VersionExclusivesStageMode
  highlightExpansions: boolean
}

export type FilteredComparisonRow = {
  row: VersionComparisonRow
  leftMatches: boolean
  rightMatches: boolean
}

function entry(
  slug: string,
  id: number,
  lineId: string,
  isBaseStage: boolean,
  spriteId?: number,
): ExclusivePokemonEntry {
  return spriteId ? { slug, id, spriteId, lineId, isBaseStage } : { slug, id, lineId, isBaseStage }
}

function pairRow(
  id: string,
  left: ExclusivePokemonEntry | null,
  right: ExclusivePokemonEntry | null,
  options?: {
    counterpart?: boolean
    scope?: VersionExclusiveScope
    expansion?: VersionExclusiveExpansion
  },
): VersionComparisonRow {
  const hasBoth = left !== null && right !== null
  return {
    id,
    counterpart: options?.counterpart ?? hasBoth,
    scope: options?.scope ?? 'base',
    expansion: options?.expansion,
    left,
    right,
  }
}

export const VERSION_PAIRS: readonly VersionPairDefinition[] = [
  {
    id: 'red-blue',
    generation: 1,
    romanGeneration: 'I',
    leftVersion: { id: 'red', name: 'Red', accent: '#cf2f35' },
    rightVersion: { id: 'blue', name: 'Blue', accent: '#2563eb' },
    hasExpansions: false,
    rows: [
      pairRow('rb-ekans-sandshrew', entry('ekans', 23, 'ekans', true), entry('sandshrew', 27, 'sandshrew', true)),
      pairRow('rb-arbok-sandslash', entry('arbok', 24, 'ekans', false), entry('sandslash', 28, 'sandshrew', false)),
      pairRow('rb-oddish-bellsprout', entry('oddish', 43, 'oddish', true), entry('bellsprout', 69, 'bellsprout', true)),
      pairRow('rb-gloom-weepinbell', entry('gloom', 44, 'oddish', false), entry('weepinbell', 70, 'bellsprout', false)),
      pairRow(
        'rb-vileplume-victreebel',
        entry('vileplume', 45, 'oddish', false),
        entry('victreebel', 71, 'bellsprout', false),
      ),
      pairRow('rb-mankey-meowth', entry('mankey', 56, 'mankey', true), entry('meowth', 52, 'meowth', true)),
      pairRow('rb-primeape-persian', entry('primeape', 57, 'mankey', false), entry('persian', 53, 'meowth', false)),
      pairRow('rb-growlithe-vulpix', entry('growlithe', 58, 'growlithe', true), entry('vulpix', 37, 'vulpix', true)),
      pairRow(
        'rb-arcanine-ninetales',
        entry('arcanine', 59, 'growlithe', false),
        entry('ninetales', 38, 'vulpix', false),
      ),
      pairRow('rb-scyther-pinsir', entry('scyther', 123, 'scyther', true), entry('pinsir', 127, 'pinsir', true)),
      pairRow(
        'rb-electabuzz-magmar',
        entry('electabuzz', 125, 'electabuzz', true),
        entry('magmar', 126, 'magmar', true),
      ),
    ],
  },
  {
    id: 'gold-silver',
    generation: 2,
    romanGeneration: 'II',
    leftVersion: { id: 'gold', name: 'Gold', accent: '#b78103' },
    rightVersion: { id: 'silver', name: 'Silver', accent: '#64748b' },
    hasExpansions: false,
    rows: [
      pairRow('gs-mankey-meowth', entry('mankey', 56, 'mankey', true), entry('meowth', 52, 'meowth', true)),
      pairRow('gs-primeape-persian', entry('primeape', 57, 'mankey', false), entry('persian', 53, 'meowth', false)),
      pairRow('gs-growlithe-vulpix', entry('growlithe', 58, 'growlithe', true), entry('vulpix', 37, 'vulpix', true)),
      pairRow(
        'gs-arcanine-ninetales',
        entry('arcanine', 59, 'growlithe', false),
        entry('ninetales', 38, 'vulpix', false),
      ),
      pairRow('gs-spinarak-ledyba', entry('spinarak', 167, 'spinarak', true), entry('ledyba', 165, 'ledyba', true)),
      pairRow('gs-ariados-ledian', entry('ariados', 168, 'spinarak', false), entry('ledian', 166, 'ledyba', false)),
      pairRow('gs-gligar-delibird', entry('gligar', 207, 'gligar', true), entry('delibird', 225, 'delibird', true)),
      pairRow('gs-teddiursa-phanpy', entry('teddiursa', 216, 'teddiursa', true), entry('phanpy', 231, 'phanpy', true)),
      pairRow(
        'gs-ursaring-donphan',
        entry('ursaring', 217, 'teddiursa', false),
        entry('donphan', 232, 'phanpy', false),
      ),
      pairRow('gs-mantine-skarmory', entry('mantine', 226, 'mantine', true), entry('skarmory', 227, 'skarmory', true)),
    ],
  },
  {
    id: 'ruby-sapphire',
    generation: 3,
    romanGeneration: 'III',
    leftVersion: { id: 'ruby', name: 'Ruby', accent: '#b91c1c' },
    rightVersion: { id: 'sapphire', name: 'Sapphire', accent: '#1d4ed8' },
    hasExpansions: false,
    rows: [
      pairRow('rs-seedot-lotad', entry('seedot', 273, 'seedot', true), entry('lotad', 270, 'lotad', true)),
      pairRow('rs-nuzleaf-lombre', entry('nuzleaf', 274, 'seedot', false), entry('lombre', 271, 'lotad', false)),
      pairRow('rs-shiftry-ludicolo', entry('shiftry', 275, 'seedot', false), entry('ludicolo', 272, 'lotad', false)),
      pairRow('rs-mawile-sableye', entry('mawile', 303, 'mawile', true), entry('sableye', 302, 'sableye', true)),
      pairRow('rs-zangoose-seviper', entry('zangoose', 335, 'zangoose', true), entry('seviper', 336, 'seviper', true)),
      pairRow('rs-solrock-lunatone', entry('solrock', 338, 'solrock', true), entry('lunatone', 337, 'lunatone', true)),
      pairRow('rs-latios-latias', entry('latios', 381, 'latios', true), entry('latias', 380, 'latias', true)),
      pairRow('rs-groudon-kyogre', entry('groudon', 383, 'groudon', true), entry('kyogre', 382, 'kyogre', true)),
    ],
  },
  {
    id: 'diamond-pearl',
    generation: 4,
    romanGeneration: 'IV',
    leftVersion: { id: 'diamond', name: 'Diamond', accent: '#3b82f6' },
    rightVersion: { id: 'pearl', name: 'Pearl', accent: '#db2777' },
    hasExpansions: false,
    rows: [
      pairRow('dp-seel-slowpoke', entry('seel', 86, 'seel', true), entry('slowpoke', 79, 'slowpoke', true)),
      pairRow('dp-dewgong-slowbro', entry('dewgong', 87, 'seel', false), entry('slowbro', 80, 'slowpoke', false)),
      pairRow('dp-slowking', null, entry('slowking', 199, 'slowpoke', false), { counterpart: false }),
      pairRow('dp-scyther-pinsir', entry('scyther', 123, 'scyther', true), entry('pinsir', 127, 'pinsir', true)),
      pairRow('dp-scizor', entry('scizor', 212, 'scyther', false), null, { counterpart: false }),
      pairRow(
        'dp-murkrow-misdreavus',
        entry('murkrow', 198, 'murkrow', true),
        entry('misdreavus', 200, 'misdreavus', true),
      ),
      pairRow(
        'dp-honchkrow-mismagius',
        entry('honchkrow', 430, 'murkrow', false),
        entry('mismagius', 429, 'misdreavus', false),
      ),
      pairRow('dp-larvitar-bagon', entry('larvitar', 246, 'larvitar', true), entry('bagon', 371, 'bagon', true)),
      pairRow('dp-pupitar-shelgon', entry('pupitar', 247, 'larvitar', false), entry('shelgon', 372, 'bagon', false)),
      pairRow(
        'dp-tyranitar-salamence',
        entry('tyranitar', 248, 'larvitar', false),
        entry('salamence', 373, 'bagon', false),
      ),
      pairRow(
        'dp-poochyena-houndour',
        entry('poochyena', 261, 'poochyena', true),
        entry('houndour', 228, 'houndour', true),
      ),
      pairRow(
        'dp-mightyena-houndoom',
        entry('mightyena', 262, 'poochyena', false),
        entry('houndoom', 229, 'houndour', false),
      ),
      pairRow('dp-aron-spheal', entry('aron', 304, 'aron', true), entry('spheal', 363, 'spheal', true)),
      pairRow('dp-lairon-sealeo', entry('lairon', 305, 'aron', false), entry('sealeo', 364, 'spheal', false)),
      pairRow('dp-aggron-walrein', entry('aggron', 306, 'aron', false), entry('walrein', 365, 'spheal', false)),
      pairRow('dp-kecleon-stantler', entry('kecleon', 352, 'kecleon', true), entry('stantler', 234, 'stantler', true)),
      pairRow(
        'dp-cranidos-shieldon',
        entry('cranidos', 408, 'cranidos', true),
        entry('shieldon', 410, 'shieldon', true),
      ),
      pairRow(
        'dp-rampardos-bastiodon',
        entry('rampardos', 409, 'cranidos', false),
        entry('bastiodon', 411, 'shieldon', false),
      ),
      pairRow('dp-stunky-glameow', entry('stunky', 434, 'stunky', true), entry('glameow', 431, 'glameow', true)),
      pairRow('dp-skuntank-purugly', entry('skuntank', 435, 'stunky', false), entry('purugly', 432, 'glameow', false)),
      pairRow('dp-dialga-palkia', entry('dialga', 483, 'dialga', true), entry('palkia', 484, 'palkia', true)),
    ],
  },
  {
    id: 'black-white',
    generation: 5,
    romanGeneration: 'V',
    leftVersion: { id: 'black', name: 'Black', accent: '#1e293b' },
    rightVersion: { id: 'white', name: 'White', accent: '#64748b' },
    hasExpansions: true,
    rows: [
      pairRow('bw-weedle-caterpie', entry('weedle', 13, 'weedle', true), entry('caterpie', 10, 'caterpie', true)),
      pairRow('bw-kakuna-metapod', entry('kakuna', 14, 'weedle', false), entry('metapod', 11, 'caterpie', false)),
      pairRow(
        'bw-beedrill-butterfree',
        entry('beedrill', 15, 'weedle', false),
        entry('butterfree', 12, 'caterpie', false),
      ),
      pairRow(
        'bw-murkrow-misdreavus',
        entry('murkrow', 198, 'murkrow', true),
        entry('misdreavus', 200, 'misdreavus', true),
      ),
      pairRow(
        'bw-honchkrow-mismagius',
        entry('honchkrow', 430, 'murkrow', false),
        entry('mismagius', 429, 'misdreavus', false),
      ),
      pairRow(
        'bw-houndour-poochyena',
        entry('houndour', 228, 'houndour', true),
        entry('poochyena', 261, 'poochyena', true),
      ),
      pairRow(
        'bw-houndoom-mightyena',
        entry('houndoom', 229, 'houndour', false),
        entry('mightyena', 262, 'poochyena', false),
      ),
      pairRow('bw-cottonee-petilil', entry('cottonee', 546, 'cottonee', true), entry('petilil', 548, 'petilil', true)),
      pairRow(
        'bw-whimsicott-lilligant',
        entry('whimsicott', 547, 'cottonee', false),
        entry('lilligant', 549, 'petilil', false),
      ),
      pairRow('bw-gothita-solosis', entry('gothita', 574, 'gothita', true), entry('solosis', 577, 'solosis', true)),
      pairRow(
        'bw-gothorita-duosion',
        entry('gothorita', 575, 'gothita', false),
        entry('duosion', 578, 'solosis', false),
      ),
      pairRow(
        'bw-gothitelle-reuniclus',
        entry('gothitelle', 576, 'gothita', false),
        entry('reuniclus', 579, 'solosis', false),
      ),
      pairRow('bw-vullaby-rufflet', entry('vullaby', 629, 'vullaby', true), entry('rufflet', 627, 'rufflet', true)),
      pairRow(
        'bw-mandibuzz-braviary',
        entry('mandibuzz', 630, 'vullaby', false),
        entry('braviary', 628, 'rufflet', false),
      ),
      pairRow(
        'bw-tornadus-thundurus',
        entry('tornadus-incarnate', 641, 'tornadus', true),
        entry('thundurus-incarnate', 642, 'thundurus', true),
      ),
      pairRow('bw-reshiram-zekrom', entry('reshiram', 643, 'reshiram', true), entry('zekrom', 644, 'zekrom', true)),
      pairRow('bw2-magby-elekid', entry('magby', 240, 'magby', true), entry('elekid', 239, 'elekid', true), {
        scope: 'expanded',
        expansion: 'black2-white2',
      }),
      pairRow(
        'bw2-magmar-electabuzz',
        entry('magmar', 126, 'magby', false),
        entry('electabuzz', 125, 'elekid', false),
        {
          scope: 'expanded',
          expansion: 'black2-white2',
        },
      ),
      pairRow(
        'bw2-magmortar-electivire',
        entry('magmortar', 467, 'magby', false),
        entry('electivire', 466, 'elekid', false),
        { scope: 'expanded', expansion: 'black2-white2' },
      ),
      pairRow('bw2-buneary-skitty', entry('buneary', 427, 'buneary', true), entry('skitty', 300, 'skitty', true), {
        scope: 'expanded',
        expansion: 'black2-white2',
      }),
      pairRow(
        'bw2-lopunny-delcatty',
        entry('lopunny', 428, 'buneary', false),
        entry('delcatty', 301, 'skitty', false),
        {
          scope: 'expanded',
          expansion: 'black2-white2',
        },
      ),
      pairRow('bw2-spoink-numel', entry('spoink', 325, 'spoink', true), entry('numel', 322, 'numel', true), {
        scope: 'expanded',
        expansion: 'black2-white2',
      }),
      pairRow('bw2-grumpig-camerupt', entry('grumpig', 326, 'spoink', false), entry('camerupt', 323, 'numel', false), {
        scope: 'expanded',
        expansion: 'black2-white2',
      }),
      pairRow(
        'bw2-heracross-pinsir',
        entry('heracross', 214, 'heracross', true),
        entry('pinsir', 127, 'pinsir', true),
        {
          scope: 'expanded',
          expansion: 'black2-white2',
        },
      ),
      pairRow('bw2-latios-latias', entry('latios', 381, 'latios', true), entry('latias', 380, 'latias', true), {
        scope: 'expanded',
        expansion: 'black2-white2',
      }),
    ],
  },
  {
    id: 'x-y',
    generation: 6,
    romanGeneration: 'VI',
    leftVersion: { id: 'x', name: 'X', accent: '#1d4ed8' },
    rightVersion: { id: 'y', name: 'Y', accent: '#dc2626' },
    hasExpansions: false,
    rows: [
      pairRow('xy-staryu-shellder', entry('staryu', 120, 'staryu', true), entry('shellder', 90, 'shellder', true)),
      pairRow('xy-starmie-cloyster', entry('starmie', 121, 'staryu', false), entry('cloyster', 91, 'shellder', false)),
      pairRow('xy-pinsir-heracross', entry('pinsir', 127, 'pinsir', true), entry('heracross', 214, 'heracross', true)),
      pairRow(
        'xy-houndour-electrike',
        entry('houndour', 228, 'houndour', true),
        entry('electrike', 309, 'electrike', true),
      ),
      pairRow(
        'xy-houndoom-manectric',
        entry('houndoom', 229, 'houndour', false),
        entry('manectric', 310, 'electrike', false),
      ),
      pairRow(
        'xy-poochyena-purrloin',
        entry('poochyena', 261, 'poochyena', true),
        entry('purrloin', 509, 'purrloin', true),
      ),
      pairRow(
        'xy-mightyena-liepard',
        entry('mightyena', 262, 'poochyena', false),
        entry('liepard', 510, 'purrloin', false),
      ),
      pairRow('xy-aron-larvitar', entry('aron', 304, 'aron', true), entry('larvitar', 246, 'larvitar', true)),
      pairRow('xy-lairon-pupitar', entry('lairon', 305, 'aron', false), entry('pupitar', 247, 'larvitar', false)),
      pairRow('xy-aggron-tyranitar', entry('aggron', 306, 'aron', false), entry('tyranitar', 248, 'larvitar', false)),
      pairRow('xy-sawk-throh', entry('sawk', 539, 'sawk', true), entry('throh', 538, 'throh', true)),
      pairRow('xy-swirlix-spritzee', entry('swirlix', 684, 'swirlix', true), entry('spritzee', 682, 'spritzee', true)),
      pairRow(
        'xy-slurpuff-aromatisse',
        entry('slurpuff', 685, 'swirlix', false),
        entry('aromatisse', 683, 'spritzee', false),
      ),
      pairRow('xy-clauncher-skrelp', entry('clauncher', 692, 'clauncher', true), entry('skrelp', 690, 'skrelp', true)),
      pairRow(
        'xy-clawitzer-dragalge',
        entry('clawitzer', 693, 'clauncher', false),
        entry('dragalge', 691, 'skrelp', false),
      ),
      pairRow('xy-xerneas-yveltal', entry('xerneas', 716, 'xerneas', true), entry('yveltal', 717, 'yveltal', true)),
    ],
  },
  {
    id: 'sun-moon',
    generation: 7,
    romanGeneration: 'VII',
    leftVersion: { id: 'sun', name: 'Sun', accent: '#ea580c' },
    rightVersion: { id: 'moon', name: 'Moon', accent: '#4f46e5' },
    hasExpansions: true,
    rows: [
      pairRow(
        'sm-vulpix-sandshrew',
        entry('vulpix-alola', 37, 'vulpix-alola', true, 10103),
        entry('sandshrew-alola', 27, 'sandshrew-alola', true, 10101),
      ),
      pairRow(
        'sm-ninetales-sandslash',
        entry('ninetales-alola', 38, 'vulpix-alola', false, 10104),
        entry('sandslash-alola', 28, 'sandshrew-alola', false, 10102),
      ),
      pairRow(
        'sm-cranidos-shieldon',
        entry('cranidos', 408, 'cranidos', true),
        entry('shieldon', 410, 'shieldon', true),
      ),
      pairRow(
        'sm-rampardos-bastiodon',
        entry('rampardos', 409, 'cranidos', false),
        entry('bastiodon', 411, 'shieldon', false),
      ),
      pairRow('sm-tirtouga-archen', entry('tirtouga', 564, 'tirtouga', true), entry('archen', 566, 'archen', true)),
      pairRow(
        'sm-carracosta-archeops',
        entry('carracosta', 565, 'tirtouga', false),
        entry('archeops', 567, 'archen', false),
      ),
      pairRow('sm-cottonee-petilil', entry('cottonee', 546, 'cottonee', true), entry('petilil', 548, 'petilil', true)),
      pairRow(
        'sm-whimsicott-lilligant',
        entry('whimsicott', 547, 'cottonee', false),
        entry('lilligant', 549, 'petilil', false),
      ),
      pairRow('sm-rufflet-vullaby', entry('rufflet', 627, 'rufflet', true), entry('vullaby', 629, 'vullaby', true)),
      pairRow(
        'sm-braviary-mandibuzz',
        entry('braviary', 628, 'rufflet', false),
        entry('mandibuzz', 630, 'vullaby', false),
      ),
      pairRow(
        'sm-passimian-oranguru',
        entry('passimian', 766, 'passimian', true),
        entry('oranguru', 765, 'oranguru', true),
      ),
      pairRow(
        'sm-turtonator-drampa',
        entry('turtonator', 776, 'turtonator', true),
        entry('drampa', 780, 'drampa', true),
      ),
      pairRow('sm-solgaleo-lunala', entry('solgaleo', 791, 'solgaleo', true), entry('lunala', 792, 'lunala', true)),
      pairRow(
        'sm-buzzwole-pheromosa',
        entry('buzzwole', 794, 'buzzwole', true),
        entry('pheromosa', 795, 'pheromosa', true),
      ),
      pairRow(
        'sm-kartana-celesteela',
        entry('kartana', 798, 'kartana', true),
        entry('celesteela', 797, 'celesteela', true),
      ),
      pairRow('usum-omanyte-kabuto', entry('omanyte', 138, 'omanyte', true), entry('kabuto', 140, 'kabuto', true), {
        scope: 'expanded',
        expansion: 'ultra-sun-ultra-moon',
      }),
      pairRow(
        'usum-omastar-kabutops',
        entry('omastar', 139, 'omanyte', false),
        entry('kabutops', 141, 'kabuto', false),
        { scope: 'expanded', expansion: 'ultra-sun-ultra-moon' },
      ),
      pairRow(
        'usum-houndour-electrike',
        entry('houndour', 228, 'houndour', true),
        entry('electrike', 309, 'electrike', true),
        { scope: 'expanded', expansion: 'ultra-sun-ultra-moon' },
      ),
      pairRow(
        'usum-houndoom-manectric',
        entry('houndoom', 229, 'houndour', false),
        entry('manectric', 310, 'electrike', false),
        { scope: 'expanded', expansion: 'ultra-sun-ultra-moon' },
      ),
      pairRow('usum-anorith-lileep', entry('anorith', 347, 'anorith', true), entry('lileep', 345, 'lileep', true), {
        scope: 'expanded',
        expansion: 'ultra-sun-ultra-moon',
      }),
      pairRow('usum-armaldo-cradily', entry('armaldo', 348, 'anorith', false), entry('cradily', 346, 'lileep', false), {
        scope: 'expanded',
        expansion: 'ultra-sun-ultra-moon',
      }),
      pairRow('usum-tyrunt-amaura', entry('tyrunt', 696, 'tyrunt', true), entry('amaura', 698, 'amaura', true), {
        scope: 'expanded',
        expansion: 'ultra-sun-ultra-moon',
      }),
      pairRow(
        'usum-tyrantrum-aurorus',
        entry('tyrantrum', 697, 'tyrunt', false),
        entry('aurorus', 699, 'amaura', false),
        { scope: 'expanded', expansion: 'ultra-sun-ultra-moon' },
      ),
      pairRow('usum-golett-baltoy', entry('golett', 622, 'golett', true), entry('baltoy', 343, 'baltoy', true), {
        scope: 'expanded',
        expansion: 'ultra-sun-ultra-moon',
      }),
      pairRow('usum-golurk-claydol', entry('golurk', 623, 'golett', false), entry('claydol', 344, 'baltoy', false), {
        scope: 'expanded',
        expansion: 'ultra-sun-ultra-moon',
      }),
      pairRow(
        'usum-clauncher-skrelp',
        entry('clauncher', 692, 'clauncher', true),
        entry('skrelp', 690, 'skrelp', true),
        { scope: 'expanded', expansion: 'ultra-sun-ultra-moon' },
      ),
      pairRow(
        'usum-clawitzer-dragalge',
        entry('clawitzer', 693, 'clauncher', false),
        entry('dragalge', 691, 'skrelp', false),
        { scope: 'expanded', expansion: 'ultra-sun-ultra-moon' },
      ),
      pairRow(
        'usum-blacephalon-stakataka',
        entry('blacephalon', 806, 'blacephalon', true),
        entry('stakataka', 805, 'stakataka', true),
        { scope: 'expanded', expansion: 'ultra-sun-ultra-moon' },
      ),
    ],
  },
  {
    id: 'sword-shield',
    generation: 8,
    romanGeneration: 'VIII',
    leftVersion: { id: 'sword', name: 'Sword', accent: '#0284c7' },
    rightVersion: { id: 'shield', name: 'Shield', accent: '#e11d48' },
    hasExpansions: true,
    rows: [
      pairRow(
        'swsh-farfetchd-ponyta',
        entry('farfetchd-galar', 83, 'farfetchd-galar', true, 10166),
        entry('ponyta-galar', 77, 'ponyta-galar', true, 10162),
      ),
      pairRow(
        'swsh-sirfetchd-rapidash',
        entry('sirfetchd', 865, 'farfetchd-galar', false),
        entry('rapidash-galar', 78, 'ponyta-galar', false, 10163),
      ),
      pairRow('swsh-seedot-lotad', entry('seedot', 273, 'seedot', true), entry('lotad', 270, 'lotad', true)),
      pairRow('swsh-nuzleaf-lombre', entry('nuzleaf', 274, 'seedot', false), entry('lombre', 271, 'lotad', false)),
      pairRow('swsh-shiftry-ludicolo', entry('shiftry', 275, 'seedot', false), entry('ludicolo', 272, 'lotad', false)),
      pairRow('swsh-mawile-sableye', entry('mawile', 303, 'mawile', true), entry('sableye', 302, 'sableye', true)),
      pairRow(
        'swsh-solrock-lunatone',
        entry('solrock', 338, 'solrock', true),
        entry('lunatone', 337, 'lunatone', true),
      ),
      pairRow(
        'swsh-darumaka-corsola',
        entry('darumaka-galar', 554, 'darumaka-galar', true, 10176),
        entry('corsola-galar', 222, 'corsola-galar', true, 10173),
      ),
      pairRow(
        'swsh-darmanitan-cursola',
        entry('darmanitan-galar-standard', 555, 'darumaka-galar', false, 10177),
        entry('cursola', 864, 'corsola-galar', false),
      ),
      pairRow(
        'swsh-scraggy-croagunk',
        entry('scraggy', 559, 'scraggy', true),
        entry('croagunk', 453, 'croagunk', true),
      ),
      pairRow(
        'swsh-scrafty-toxicroak',
        entry('scrafty', 560, 'scraggy', false),
        entry('toxicroak', 454, 'croagunk', false),
      ),
      pairRow('swsh-gothita-solosis', entry('gothita', 574, 'gothita', true), entry('solosis', 577, 'solosis', true)),
      pairRow(
        'swsh-gothorita-duosion',
        entry('gothorita', 575, 'gothita', false),
        entry('duosion', 578, 'solosis', false),
      ),
      pairRow(
        'swsh-gothitelle-reuniclus',
        entry('gothitelle', 576, 'gothita', false),
        entry('reuniclus', 579, 'solosis', false),
      ),
      pairRow('swsh-rufflet-vullaby', entry('rufflet', 627, 'rufflet', true), entry('vullaby', 629, 'vullaby', true)),
      pairRow(
        'swsh-braviary-mandibuzz',
        entry('braviary', 628, 'rufflet', false),
        entry('mandibuzz', 630, 'vullaby', false),
      ),
      pairRow('swsh-deino-larvitar', entry('deino', 633, 'deino', true), entry('larvitar', 246, 'larvitar', true)),
      pairRow(
        'swsh-zweilous-pupitar',
        entry('zweilous', 634, 'deino', false),
        entry('pupitar', 247, 'larvitar', false),
      ),
      pairRow(
        'swsh-hydreigon-tyranitar',
        entry('hydreigon', 635, 'deino', false),
        entry('tyranitar', 248, 'larvitar', false),
      ),
      pairRow(
        'swsh-swirlix-spritzee',
        entry('swirlix', 684, 'swirlix', true),
        entry('spritzee', 682, 'spritzee', true),
      ),
      pairRow(
        'swsh-slurpuff-aromatisse',
        entry('slurpuff', 685, 'swirlix', false),
        entry('aromatisse', 683, 'spritzee', false),
      ),
      pairRow(
        'swsh-passimian-oranguru',
        entry('passimian', 766, 'passimian', true),
        entry('oranguru', 765, 'oranguru', true),
      ),
      pairRow(
        'swsh-turtonator-drampa',
        entry('turtonator', 776, 'turtonator', true),
        entry('drampa', 780, 'drampa', true),
      ),
      pairRow('swsh-jangmoo-goomy', entry('jangmo-o', 782, 'jangmo-o', true), entry('goomy', 704, 'goomy', true)),
      pairRow('swsh-hakamoo-sliggoo', entry('hakamo-o', 783, 'jangmo-o', false), entry('sliggoo', 705, 'goomy', false)),
      pairRow('swsh-kommoo-goodra', entry('kommo-o', 784, 'jangmo-o', false), entry('goodra', 706, 'goomy', false)),
      pairRow(
        'swsh-flapple-appletun',
        entry('flapple', 841, 'flapple', true),
        entry('appletun', 842, 'appletun', true),
      ),
      pairRow(
        'swsh-stonjourner-eiscue',
        entry('stonjourner', 874, 'stonjourner', true),
        entry('eiscue-ice', 875, 'eiscue', true),
      ),
      pairRow(
        'swsh-zacian-zamazenta',
        entry('zacian', 888, 'zacian', true),
        entry('zamazenta', 889, 'zamazenta', true),
      ),
      pairRow(
        'ioa-pinsir-heracross',
        entry('pinsir', 127, 'pinsir', true),
        entry('heracross', 214, 'heracross', true),
        {
          scope: 'dlc',
          expansion: 'isle-of-armor',
        },
      ),
      pairRow(
        'ioa-clauncher-skrelp',
        entry('clauncher', 692, 'clauncher', true),
        entry('skrelp', 690, 'skrelp', true),
        { scope: 'dlc', expansion: 'isle-of-armor' },
      ),
      pairRow(
        'ioa-clawitzer-dragalge',
        entry('clawitzer', 693, 'clauncher', false),
        entry('dragalge', 691, 'skrelp', false),
        { scope: 'dlc', expansion: 'isle-of-armor' },
      ),
      pairRow('ct-omanyte-kabuto', entry('omanyte', 138, 'omanyte', true), entry('kabuto', 140, 'kabuto', true), {
        scope: 'dlc',
        expansion: 'crown-tundra',
      }),
      pairRow('ct-omastar-kabutops', entry('omastar', 139, 'omanyte', false), entry('kabutops', 141, 'kabuto', false), {
        scope: 'dlc',
        expansion: 'crown-tundra',
      }),
      pairRow('ct-bagon-gible', entry('bagon', 371, 'bagon', true), entry('gible', 443, 'gible', true), {
        scope: 'dlc',
        expansion: 'crown-tundra',
      }),
      pairRow('ct-shelgon-gabite', entry('shelgon', 372, 'bagon', false), entry('gabite', 444, 'gible', false), {
        scope: 'dlc',
        expansion: 'crown-tundra',
      }),
      pairRow(
        'ct-salamence-garchomp',
        entry('salamence', 373, 'bagon', false),
        entry('garchomp', 445, 'gible', false),
        { scope: 'dlc', expansion: 'crown-tundra' },
      ),
      pairRow('ct-hooh-lugia', entry('ho-oh', 250, 'ho-oh', true), entry('lugia', 249, 'lugia', true), {
        scope: 'dlc',
        expansion: 'crown-tundra',
      }),
      pairRow('ct-latios-latias', entry('latios', 381, 'latios', true), entry('latias', 380, 'latias', true), {
        scope: 'dlc',
        expansion: 'crown-tundra',
      }),
      pairRow('ct-groudon-kyogre', entry('groudon', 383, 'groudon', true), entry('kyogre', 382, 'kyogre', true), {
        scope: 'dlc',
        expansion: 'crown-tundra',
      }),
      pairRow('ct-dialga-palkia', entry('dialga', 483, 'dialga', true), entry('palkia', 484, 'palkia', true), {
        scope: 'dlc',
        expansion: 'crown-tundra',
      }),
      pairRow(
        'ct-tornadus-thundurus',
        entry('tornadus-incarnate', 641, 'tornadus', true),
        entry('thundurus-incarnate', 642, 'thundurus', true),
        { scope: 'dlc', expansion: 'crown-tundra' },
      ),
      pairRow('ct-reshiram-zekrom', entry('reshiram', 643, 'reshiram', true), entry('zekrom', 644, 'zekrom', true), {
        scope: 'dlc',
        expansion: 'crown-tundra',
      }),
      pairRow('ct-xerneas-yveltal', entry('xerneas', 716, 'xerneas', true), entry('yveltal', 717, 'yveltal', true), {
        scope: 'dlc',
        expansion: 'crown-tundra',
      }),
      pairRow('ct-solgaleo-lunala', entry('solgaleo', 791, 'solgaleo', true), entry('lunala', 792, 'lunala', true), {
        scope: 'dlc',
        expansion: 'crown-tundra',
      }),
    ],
  },
  {
    id: 'scarlet-violet',
    generation: 9,
    romanGeneration: 'IX',
    leftVersion: { id: 'scarlet', name: 'Scarlet', accent: '#dc2626' },
    rightVersion: { id: 'violet', name: 'Violet', accent: '#7c3aed' },
    hasExpansions: true,
    rows: [
      pairRow(
        'sv-tauros-blaze-aqua',
        entry('tauros-paldea-blaze-breed', 128, 'tauros-paldea-blaze', true, 10251),
        entry('tauros-paldea-aqua-breed', 128, 'tauros-paldea-aqua', true, 10252),
      ),
      pairRow('sv-larvitar-bagon', entry('larvitar', 246, 'larvitar', true), entry('bagon', 371, 'bagon', true)),
      pairRow('sv-pupitar-shelgon', entry('pupitar', 247, 'larvitar', false), entry('shelgon', 372, 'bagon', false)),
      pairRow(
        'sv-tyranitar-salamence',
        entry('tyranitar', 248, 'larvitar', false),
        entry('salamence', 373, 'bagon', false),
      ),
      pairRow(
        'sv-drifloon-misdreavus',
        entry('drifloon', 425, 'drifloon', true),
        entry('misdreavus', 200, 'misdreavus', true),
      ),
      pairRow(
        'sv-drifblim-mismagius',
        entry('drifblim', 426, 'drifloon', false),
        entry('mismagius', 429, 'misdreavus', false),
      ),
      pairRow('sv-stunky-gulpin', entry('stunky', 434, 'stunky', true), entry('gulpin', 316, 'gulpin', true)),
      pairRow('sv-skuntank-swalot', entry('skuntank', 435, 'stunky', false), entry('swalot', 317, 'gulpin', false)),
      pairRow('sv-deino-dreepy', entry('deino', 633, 'deino', true), entry('dreepy', 885, 'dreepy', true)),
      pairRow('sv-zweilous-drakloak', entry('zweilous', 634, 'deino', false), entry('drakloak', 886, 'dreepy', false)),
      pairRow(
        'sv-hydreigon-dragapult',
        entry('hydreigon', 635, 'deino', false),
        entry('dragapult', 887, 'dreepy', false),
      ),
      pairRow('sv-skrelp-clauncher', entry('skrelp', 690, 'skrelp', true), entry('clauncher', 692, 'clauncher', true)),
      pairRow(
        'sv-dragalge-clawitzer',
        entry('dragalge', 691, 'skrelp', false),
        entry('clawitzer', 693, 'clauncher', false),
      ),
      pairRow(
        'sv-oranguru-passimian',
        entry('oranguru', 765, 'oranguru', true),
        entry('passimian', 766, 'passimian', true),
      ),
      pairRow(
        'sv-stonjourner-eiscue',
        entry('stonjourner', 874, 'stonjourner', true),
        entry('eiscue-ice', 875, 'eiscue', true),
      ),
      pairRow(
        'sv-armarouge-ceruledge',
        entry('armarouge', 936, 'armarouge', true),
        entry('ceruledge', 937, 'ceruledge', true),
      ),
      pairRow(
        'sv-great-tusk-iron-treads',
        entry('great-tusk', 984, 'great-tusk', true),
        entry('iron-treads', 990, 'iron-treads', true),
      ),
      pairRow(
        'sv-scream-tail-iron-bundle',
        entry('scream-tail', 985, 'scream-tail', true),
        entry('iron-bundle', 991, 'iron-bundle', true),
      ),
      pairRow(
        'sv-brute-bonnet-iron-hands',
        entry('brute-bonnet', 986, 'brute-bonnet', true),
        entry('iron-hands', 992, 'iron-hands', true),
      ),
      pairRow(
        'sv-flutter-mane-iron-jugulis',
        entry('flutter-mane', 987, 'flutter-mane', true),
        entry('iron-jugulis', 993, 'iron-jugulis', true),
      ),
      pairRow(
        'sv-slither-wing-iron-moth',
        entry('slither-wing', 988, 'slither-wing', true),
        entry('iron-moth', 994, 'iron-moth', true),
      ),
      pairRow(
        'sv-sandy-shocks-iron-thorns',
        entry('sandy-shocks', 989, 'sandy-shocks', true),
        entry('iron-thorns', 995, 'iron-thorns', true),
      ),
      pairRow(
        'sv-roaring-moon-iron-valiant',
        entry('roaring-moon', 1005, 'roaring-moon', true),
        entry('iron-valiant', 1006, 'iron-valiant', true),
      ),
      pairRow(
        'sv-koraidon-miraidon',
        entry('koraidon', 1007, 'koraidon', true),
        entry('miraidon', 1008, 'miraidon', true),
      ),
      pairRow('tm-gligar-aipom', entry('gligar', 207, 'gligar', true), entry('aipom', 190, 'aipom', true), {
        scope: 'dlc',
        expansion: 'teal-mask',
      }),
      pairRow('tm-gliscor-ambipom', entry('gliscor', 472, 'gligar', false), entry('ambipom', 424, 'aipom', false), {
        scope: 'dlc',
        expansion: 'teal-mask',
      }),
      pairRow(
        'tm-cramorant-morpeko',
        entry('cramorant', 845, 'cramorant', true),
        entry('morpeko-full-belly', 877, 'morpeko', true),
        { scope: 'dlc', expansion: 'teal-mask' },
      ),
      pairRow('id-vulpix-sandshrew', entry('vulpix', 37, 'vulpix', true), entry('sandshrew', 27, 'sandshrew', true), {
        scope: 'dlc',
        expansion: 'indigo-disk',
      }),
      pairRow(
        'id-ninetales-sandslash',
        entry('ninetales', 38, 'vulpix', false),
        entry('sandslash', 28, 'sandshrew', false),
        { scope: 'dlc', expansion: 'indigo-disk' },
      ),
      pairRow(
        'id-cranidos-shieldon',
        entry('cranidos', 408, 'cranidos', true),
        entry('shieldon', 410, 'shieldon', true),
        { scope: 'dlc', expansion: 'indigo-disk' },
      ),
      pairRow(
        'id-rampardos-bastiodon',
        entry('rampardos', 409, 'cranidos', false),
        entry('bastiodon', 411, 'shieldon', false),
        { scope: 'dlc', expansion: 'indigo-disk' },
      ),
      pairRow(
        'id-gouging-fire-iron-boulder',
        entry('gouging-fire', 1020, 'gouging-fire', true),
        entry('iron-boulder', 1022, 'iron-boulder', true),
        { scope: 'dlc', expansion: 'indigo-disk' },
      ),
      pairRow(
        'id-raging-bolt-iron-crown',
        entry('raging-bolt', 1021, 'raging-bolt', true),
        entry('iron-crown', 1023, 'iron-crown', true),
        { scope: 'dlc', expansion: 'indigo-disk' },
      ),
    ],
  },
] as const

const VERSION_PAIR_BY_ID = new Map<VersionPairId, VersionPairDefinition>(VERSION_PAIRS.map((pair) => [pair.id, pair]))

export function parseVersionPairId(value: string | null | undefined): VersionPairId {
  if (!value) return DEFAULT_VERSION_PAIR_ID
  const normalized = value.trim().toLowerCase() as VersionPairId
  return VERSION_PAIR_BY_ID.has(normalized) ? normalized : DEFAULT_VERSION_PAIR_ID
}

export function getVersionPair(id: VersionPairId): VersionPairDefinition {
  return VERSION_PAIR_BY_ID.get(id) ?? VERSION_PAIR_BY_ID.get(DEFAULT_VERSION_PAIR_ID)!
}

export function getPairPokemonSlugs(pair: VersionPairDefinition): string[] {
  const slugs = new Set<string>()
  for (const row of pair.rows) {
    if (row.left) slugs.add(row.left.slug)
    if (row.right) slugs.add(row.right.slug)
  }
  return [...slugs]
}

function matchesEntry(
  pokemon: ExclusivePokemonEntry | null,
  normalizedQuery: string,
  selectedType: string,
  stageMode: VersionExclusivesStageMode,
  detailsBySlug: Record<string, PokemonCardDetails>,
): boolean {
  if (!pokemon) return false
  if (stageMode === 'base' && !pokemon.isBaseStage) return false
  if (normalizedQuery) {
    const slugMatch = normalizeSearchText(pokemon.slug).includes(normalizedQuery)
    const nameMatch = normalizeSearchText(prettyName(pokemon.slug)).includes(normalizedQuery)
    const idMatch =
      String(pokemon.id).includes(normalizedQuery) || String(pokemon.id).padStart(4, '0').includes(normalizedQuery)
    if (!slugMatch && !nameMatch && !idMatch) return false
  }
  if (selectedType) {
    const detail = detailsBySlug[pokemon.slug]
    if (!detail) return false
    if (!detail.types.some((item) => item.type.name === selectedType)) return false
  }
  return true
}

export function filterVersionComparisonRows(
  rows: readonly VersionComparisonRow[],
  filter: VersionExclusivesFilterState,
  detailsBySlug: Record<string, PokemonCardDetails>,
): FilteredComparisonRow[] {
  const normalizedQuery = normalizeSearchText(filter.query)
  const results: FilteredComparisonRow[] = []

  for (const row of rows) {
    if (filter.stageMode === 'base') {
      const leftBase = row.left?.isBaseStage ?? false
      const rightBase = row.right?.isBaseStage ?? false
      if (!leftBase && !rightBase) continue
    }
    const leftMatches = matchesEntry(row.left, normalizedQuery, filter.type, filter.stageMode, detailsBySlug)
    const rightMatches = matchesEntry(row.right, normalizedQuery, filter.type, filter.stageMode, detailsBySlug)
    if (!leftMatches && !rightMatches) continue
    results.push({ row, leftMatches, rightMatches })
  }

  return results
}

export function countFilteredExclusives(filteredRows: readonly FilteredComparisonRow[]) {
  let left = 0
  let right = 0
  for (const item of filteredRows) {
    if (item.leftMatches && item.row.left) left += 1
    if (item.rightMatches && item.row.right) right += 1
  }
  return { left, right, total: left + right }
}
