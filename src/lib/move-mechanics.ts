import battleMechanicsFacts from '../data/third-party/battle-mechanics-facts.json'
import battleMoveFlags from '../data/third-party/battle-move-flags.json'
import { SIGNATURE_MOVE_BY_SLUG, type SignatureMoveEntry, type SignatureMoveScope } from '../data/move-signature-index'

export const MOVE_MECHANIC_GROUP_IDS = [
  'sound',
  'punch',
  'bite',
  'slicing',
  'pulse',
  'bullet',
  'contact',
  'recoil',
  'drain',
  'multi-hit',
  'priority-positive',
  'priority-negative',
  'ohko',
  'weather-terrain',
  'signature',
] as const

export type MoveMechanicGroupId = (typeof MOVE_MECHANIC_GROUP_IDS)[number]

export type MoveMechanicInteraction = {
  readonly kind: 'ability' | 'item'
  readonly slug: string
}

export type MoveMechanicGroupMeta = {
  readonly id: MoveMechanicGroupId
  readonly interactions: readonly MoveMechanicInteraction[]
}

type BattleMoveFact = {
  readonly flags?: readonly string[]
  readonly recoil?: readonly number[] | null
  readonly crash?: boolean | null
  readonly selfdestruct?: string | boolean | null
}

const canonicalMoveFlags: Readonly<Record<string, readonly string[] | undefined>> = battleMoveFlags
const mechanicsMoves: Readonly<Record<string, BattleMoveFact | undefined>> = battleMechanicsFacts.moves

const EXTRA_RECOIL_MOVES: ReadonlySet<string> = new Set(['mind-blown', 'steel-beam', 'chloroblast', 'struggle'])

const MULTI_HIT_MOVES: ReadonlySet<string> = new Set([
  'double-slap',
  'comet-punch',
  'double-kick',
  'fury-attack',
  'twineedle',
  'pin-missile',
  'spike-cannon',
  'barrage',
  'fury-swipes',
  'bonemerang',
  'triple-kick',
  'bone-rush',
  'arm-thrust',
  'beat-up',
  'bullet-seed',
  'icicle-spear',
  'rock-blast',
  'double-hit',
  'dual-chop',
  'tail-slap',
  'gear-grind',
  'water-shuriken',
  'double-iron-bash',
  'dragon-darts',
  'scale-shot',
  'triple-axel',
  'dual-wingbeat',
  'surging-strikes',
  'population-bomb',
  'triple-dive',
  'twin-beam',
  'tachyon-cutter',
])

const POSITIVE_PRIORITY_MOVES: Readonly<Record<string, number>> = {
  'quick-attack': 1,
  bide: 1,
  protect: 4,
  'mach-punch': 1,
  detect: 4,
  endure: 4,
  'extreme-speed': 2,
  'fake-out': 3,
  'follow-me': 2,
  'helping-hand': 5,
  'magic-coat': 4,
  snatch: 4,
  feint: 2,
  'sucker-punch': 1,
  'vacuum-wave': 1,
  'bullet-punch': 1,
  'ice-shard': 1,
  'shadow-sneak': 1,
  'aqua-jet': 1,
  'wide-guard': 3,
  'rage-powder': 2,
  'quick-guard': 3,
  'ally-switch': 2,
  'ion-deluge': 1,
  'crafty-shield': 3,
  'kings-shield': 4,
  'water-shuriken': 1,
  'spiky-shield': 4,
  powder: 1,
  'baby-doll-eyes': 1,
  'first-impression': 2,
  'baneful-bunker': 4,
  spotlight: 3,
  accelerock: 1,
  'zippy-zap': 2,
  'max-guard': 4,
  obstruct: 4,
  'silk-trap': 4,
  'jet-punch': 1,
  'burning-bulwark': 4,
  thunderclap: 1,
  'upper-hand': 3,
}

const NEGATIVE_PRIORITY_MOVES: Readonly<Record<string, number>> = {
  whirlwind: -6,
  roar: -6,
  counter: -5,
  teleport: -6,
  'vital-throw': -1,
  'mirror-coat': -5,
  'focus-punch': -3,
  revenge: -4,
  avalanche: -4,
  'trick-room': -7,
  'circle-throw': -6,
  'dragon-tail': -6,
  'beak-blast': -3,
  'shell-trap': -3,
}

const OHKO_MOVES: ReadonlySet<string> = new Set(['guillotine', 'horn-drill', 'fissure', 'sheer-cold'])

const WEATHER_TERRAIN_MOVES: ReadonlySet<string> = new Set([
  'rain-dance',
  'sunny-day',
  'sandstorm',
  'hail',
  'snowscape',
  'chilly-reception',
  'electric-terrain',
  'grassy-terrain',
  'misty-terrain',
  'psychic-terrain',
  'ice-spinner',
  'steel-roller',
  'defog',
  'weather-ball',
  'terrain-pulse',
  'rising-voltage',
  'expanding-force',
  'grassy-glide',
  'misty-explosion',
  'aurora-veil',
  'hydro-steam',
  'psyblade',
])

export const MOVE_MECHANIC_GROUPS: readonly MoveMechanicGroupMeta[] = [
  {
    id: 'sound',
    interactions: [
      { kind: 'ability', slug: 'soundproof' },
      { kind: 'ability', slug: 'punk-rock' },
      { kind: 'ability', slug: 'liquid-voice' },
      { kind: 'item', slug: 'throat-spray' },
    ],
  },
  {
    id: 'punch',
    interactions: [
      { kind: 'ability', slug: 'iron-fist' },
      { kind: 'item', slug: 'punching-glove' },
    ],
  },
  {
    id: 'bite',
    interactions: [{ kind: 'ability', slug: 'strong-jaw' }],
  },
  {
    id: 'slicing',
    interactions: [{ kind: 'ability', slug: 'sharpness' }],
  },
  {
    id: 'pulse',
    interactions: [{ kind: 'ability', slug: 'mega-launcher' }],
  },
  {
    id: 'bullet',
    interactions: [{ kind: 'ability', slug: 'bulletproof' }],
  },
  {
    id: 'contact',
    interactions: [
      { kind: 'ability', slug: 'tough-claws' },
      { kind: 'ability', slug: 'fluffy' },
      { kind: 'ability', slug: 'rough-skin' },
      { kind: 'ability', slug: 'iron-barbs' },
      { kind: 'ability', slug: 'static' },
      { kind: 'ability', slug: 'flame-body' },
      { kind: 'ability', slug: 'long-reach' },
      { kind: 'item', slug: 'protective-pads' },
      { kind: 'item', slug: 'rocky-helmet' },
    ],
  },
  {
    id: 'recoil',
    interactions: [
      { kind: 'ability', slug: 'reckless' },
      { kind: 'ability', slug: 'rock-head' },
      { kind: 'ability', slug: 'magic-guard' },
    ],
  },
  {
    id: 'drain',
    interactions: [
      { kind: 'ability', slug: 'triage' },
      { kind: 'ability', slug: 'liquid-ooze' },
      { kind: 'item', slug: 'big-root' },
    ],
  },
  {
    id: 'multi-hit',
    interactions: [
      { kind: 'ability', slug: 'skill-link' },
      { kind: 'ability', slug: 'technician' },
      { kind: 'item', slug: 'loaded-dice' },
    ],
  },
  {
    id: 'priority-positive',
    interactions: [
      { kind: 'ability', slug: 'prankster' },
      { kind: 'ability', slug: 'gale-wings' },
      { kind: 'ability', slug: 'triage' },
      { kind: 'ability', slug: 'queenly-majesty' },
      { kind: 'ability', slug: 'dazzling' },
      { kind: 'ability', slug: 'armor-tail' },
    ],
  },
  {
    id: 'priority-negative',
    interactions: [
      { kind: 'ability', slug: 'stall' },
      { kind: 'item', slug: 'lagging-tail' },
      { kind: 'item', slug: 'full-incense' },
    ],
  },
  {
    id: 'ohko',
    interactions: [
      { kind: 'ability', slug: 'sturdy' },
      { kind: 'ability', slug: 'no-guard' },
      { kind: 'item', slug: 'focus-sash' },
    ],
  },
  {
    id: 'weather-terrain',
    interactions: [
      { kind: 'ability', slug: 'drizzle' },
      { kind: 'ability', slug: 'drought' },
      { kind: 'ability', slug: 'sand-stream' },
      { kind: 'ability', slug: 'snow-warning' },
      { kind: 'ability', slug: 'electric-surge' },
      { kind: 'ability', slug: 'grassy-surge' },
      { kind: 'ability', slug: 'misty-surge' },
      { kind: 'ability', slug: 'psychic-surge' },
      { kind: 'item', slug: 'terrain-extender' },
    ],
  },
  {
    id: 'signature',
    interactions: [],
  },
]

const MOVE_MECHANIC_GROUP_BY_ID: Readonly<Record<string, MoveMechanicGroupMeta | undefined>> = Object.fromEntries(
  MOVE_MECHANIC_GROUPS.map((group) => [group.id, group]),
)

function normalizeMoveSlug(slug: string): string {
  return slug.trim().toLowerCase()
}

function toShowdownId(slug: string): string {
  return slug.toLowerCase().replaceAll(/[^a-z0-9]/g, '')
}

/** Validates an untrusted query parameter value against known mechanic group IDs. */
export function parseMoveMechanicGroup(value: string | null | undefined): MoveMechanicGroupId | '' {
  if (!value) return ''
  const normalized = value.trim().toLowerCase()
  return Object.hasOwn(MOVE_MECHANIC_GROUP_BY_ID, normalized) ? (normalized as MoveMechanicGroupId) : ''
}

export function getMoveMechanicGroupMeta(groupId: MoveMechanicGroupId): MoveMechanicGroupMeta {
  return MOVE_MECHANIC_GROUP_BY_ID[groupId] as MoveMechanicGroupMeta
}

/** Returns the raw Showdown/PokéAPI mechanical flags for a move slug. */
export function getRawMoveFlags(moveSlug: string): readonly string[] {
  const slug = normalizeMoveSlug(moveSlug)
  if (!slug) return []
  if (Object.hasOwn(canonicalMoveFlags, slug)) {
    return canonicalMoveFlags[slug] ?? []
  }
  const showdownId = toShowdownId(slug)
  if (Object.hasOwn(mechanicsMoves, showdownId)) {
    return mechanicsMoves[showdownId]?.flags ?? []
  }
  return []
}

function hasRawFlag(moveSlug: string, flag: string): boolean {
  return getRawMoveFlags(moveSlug).includes(flag)
}

function isRecoilMove(moveSlug: string): boolean {
  const slug = normalizeMoveSlug(moveSlug)
  if (EXTRA_RECOIL_MOVES.has(slug)) return true
  const showdownId = toShowdownId(slug)
  const fact = Object.hasOwn(mechanicsMoves, showdownId) ? mechanicsMoves[showdownId] : undefined
  return Array.isArray(fact?.recoil) && fact.recoil.length > 0
}

/** Returns the known priority modifier for a move slug (0 for standard priority). */
export function getMoveKnownPriority(moveSlug: string): number {
  const slug = normalizeMoveSlug(moveSlug)
  if (Object.hasOwn(POSITIVE_PRIORITY_MOVES, slug)) return POSITIVE_PRIORITY_MOVES[slug]
  if (Object.hasOwn(NEGATIVE_PRIORITY_MOVES, slug)) return NEGATIVE_PRIORITY_MOVES[slug]
  return 0
}

/**
 * Resolves signature move metadata for a move.
 * Uses the explicit signature index first (distinguishing single-species vs evolution-line),
 * and optionally falls back to PokéAPI's `learned_by_pokemon` list when exactly 1 Pokémon learns it.
 */
export function resolveSignatureMoveInfo(
  moveSlug: string,
  learnedByPokemon?: unknown,
): { readonly scope: SignatureMoveScope; readonly species: readonly string[] } | null {
  const slug = normalizeMoveSlug(moveSlug)
  if (!slug) return null
  if (Object.hasOwn(SIGNATURE_MOVE_BY_SLUG, slug)) {
    const entry: SignatureMoveEntry = SIGNATURE_MOVE_BY_SLUG[slug]
    return { scope: entry.scope, species: entry.species }
  }
  if (Array.isArray(learnedByPokemon)) {
    const names = new Set<string>()
    for (const item of learnedByPokemon) {
      if (item && typeof item === 'object' && 'name' in item && typeof item.name === 'string') {
        const name = item.name.trim().toLowerCase()
        if (name) names.add(name)
      }
    }
    if (names.size === 1) {
      return { scope: 'species', species: [...names] }
    }
  }
  return null
}

/** Checks whether a move slug belongs to the specified mechanical group. */
export function moveMatchesMechanicGroup(
  moveSlug: string,
  groupId: MoveMechanicGroupId,
  options?: { priority?: number | null; learnedByPokemon?: unknown },
): boolean {
  const slug = normalizeMoveSlug(moveSlug)
  if (!slug) return false
  switch (groupId) {
    case 'sound':
      return hasRawFlag(slug, 'sound')
    case 'punch':
      return hasRawFlag(slug, 'punch')
    case 'bite':
      return hasRawFlag(slug, 'bite')
    case 'slicing':
      return hasRawFlag(slug, 'slicing')
    case 'pulse':
      return hasRawFlag(slug, 'pulse')
    case 'bullet':
      return hasRawFlag(slug, 'bullet')
    case 'contact':
      return hasRawFlag(slug, 'contact')
    case 'recoil':
      return isRecoilMove(slug)
    case 'drain':
      return hasRawFlag(slug, 'heal')
    case 'multi-hit':
      return MULTI_HIT_MOVES.has(slug)
    case 'priority-positive': {
      const priority = typeof options?.priority === 'number' ? options.priority : getMoveKnownPriority(slug)
      return priority > 0
    }
    case 'priority-negative': {
      const priority = typeof options?.priority === 'number' ? options.priority : getMoveKnownPriority(slug)
      return priority < 0
    }
    case 'ohko':
      return OHKO_MOVES.has(slug)
    case 'weather-terrain':
      return WEATHER_TERRAIN_MOVES.has(slug)
    case 'signature':
      return resolveSignatureMoveInfo(slug, options?.learnedByPokemon) !== null
  }
}

/** Returns all active mechanical groups for a move slug in canonical display order. */
export function getMoveMechanicGroups(
  moveSlug: string,
  options?: { priority?: number | null; learnedByPokemon?: unknown },
): MoveMechanicGroupId[] {
  const slug = normalizeMoveSlug(moveSlug)
  if (!slug) return []
  return MOVE_MECHANIC_GROUP_IDS.filter((groupId) => moveMatchesMechanicGroup(slug, groupId, options))
}
