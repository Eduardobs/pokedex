import { GRAPHQL_API_URL, NETWORK, POKEAPI_ALTERNATE_POKEMON_ID_START, POKEMON_CATALOG_LIMIT } from '../config/app'
import type { NamedResource, Pokemon, PokemonListItem } from '../types'
import { idFromUrl, pokemonListItems } from './api'
import { ApiError, apiFetch, readBoundedJsonResponse } from './api-client'
import { withNetworkSlot } from './network-limits'
import { fetchPokemonSortDetails } from './pokemon-catalog'
import { POKEMON_SORT_KEYS, POKEMON_TYPES, type PokemonType } from './pokemon-directory'
import type { PokemonSortDetails, PokemonSortDirection, PokemonSortKey, PokemonStatKey } from './pokemon-sort'
import {
  parseAbilityPokemon,
  parseApiList,
  parseMoveLearners,
  parsePokemon,
  parseSpeciesTraitPokemon,
  parseTypePokemon,
} from './rest-validation'

export const ADVANCED_SEARCH_MAX_MOVES = 4
export const ADVANCED_SEARCH_MAX_TYPES = 2

const SLUG_PATTERN = /^[a-z0-9-]{1,60}$/

export const ADVANCED_SEARCH_EGG_GROUPS = [
  'monster',
  'water1',
  'bug',
  'flying',
  'ground',
  'fairy',
  'plant',
  'humanshape',
  'water3',
  'mineral',
  'indeterminate',
  'water2',
  'ditto',
  'dragon',
  'no-eggs',
] as const
export type AdvancedSearchEggGroup = (typeof ADVANCED_SEARCH_EGG_GROUPS)[number]

export const ADVANCED_SEARCH_HABITATS = [
  'cave',
  'forest',
  'grassland',
  'mountain',
  'rare',
  'rough-terrain',
  'sea',
  'urban',
  'waters-edge',
] as const
export type AdvancedSearchHabitat = (typeof ADVANCED_SEARCH_HABITATS)[number]

export const ADVANCED_SEARCH_COLORS = [
  'black',
  'blue',
  'brown',
  'gray',
  'green',
  'pink',
  'purple',
  'red',
  'white',
  'yellow',
] as const
export type AdvancedSearchColor = (typeof ADVANCED_SEARCH_COLORS)[number]

export const ADVANCED_SEARCH_SHAPES = [
  'ball',
  'squiggle',
  'fish',
  'arms',
  'blob',
  'upright',
  'legs',
  'quadruped',
  'wings',
  'tentacles',
  'heads',
  'humanoid',
  'bug-wings',
  'armor',
] as const
export type AdvancedSearchShape = (typeof ADVANCED_SEARCH_SHAPES)[number]

export const ADVANCED_SEARCH_GROWTH_RATES = [
  'slow',
  'medium',
  'fast',
  'medium-slow',
  'slow-then-very-fast',
  'fast-then-very-slow',
] as const
export type AdvancedSearchGrowthRate = (typeof ADVANCED_SEARCH_GROWTH_RATES)[number]

export const ADVANCED_SEARCH_GENERATIONS = [
  'generation-i',
  'generation-ii',
  'generation-iii',
  'generation-iv',
  'generation-v',
  'generation-vi',
  'generation-vii',
  'generation-viii',
  'generation-ix',
] as const
export type AdvancedSearchGeneration = (typeof ADVANCED_SEARCH_GENERATIONS)[number]

export const VERSION_GROUPS_BY_GENERATION: Readonly<Record<AdvancedSearchGeneration, readonly string[]>> = {
  'generation-i': ['red-blue', 'yellow'],
  'generation-ii': ['gold-silver', 'crystal'],
  'generation-iii': ['ruby-sapphire', 'emerald', 'firered-leafgreen'],
  'generation-iv': ['diamond-pearl', 'platinum', 'heartgold-soulsilver'],
  'generation-v': ['black-white', 'black-2-white-2'],
  'generation-vi': ['x-y', 'omega-ruby-alpha-sapphire'],
  'generation-vii': ['sun-moon', 'ultra-sun-ultra-moon', 'lets-go-pikachu-lets-go-eevee'],
  'generation-viii': ['sword-shield', 'brilliant-diamond-and-shining-pearl', 'legends-arceus'],
  'generation-ix': ['scarlet-violet'],
}

export const ADVANCED_SEARCH_VERSION_GROUPS = Object.values(VERSION_GROUPS_BY_GENERATION).flat() as readonly string[]

export type AbilityMatchMode = 'any' | 'normal' | 'hidden'
export type MoveScope = 'any' | `gen:${AdvancedSearchGeneration}` | `vg:${string}`

export const STAT_RANGE_KEYS = ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed', 'bst'] as const
export type StatRangeKey = (typeof STAT_RANGE_KEYS)[number]

export type RangeFilter = {
  min?: number
  max?: number
}

export type AdvancedSearchQuery = {
  moves: string[]
  moveScope: MoveScope
  ability: string
  abilityMode: AbilityMatchMode
  types: PokemonType[]
  eggGroup: AdvancedSearchEggGroup | ''
  habitat: AdvancedSearchHabitat | ''
  color: AdvancedSearchColor | ''
  shape: AdvancedSearchShape | ''
  growthRate: AdvancedSearchGrowthRate | ''
  stats: Partial<Record<StatRangeKey, RangeFilter>>
  height: RangeFilter
  weight: RangeFilter
  sort: PokemonSortKey
  order: PokemonSortDirection
  shiny: boolean
}

export const DEFAULT_ADVANCED_SEARCH_QUERY: AdvancedSearchQuery = {
  moves: [],
  moveScope: 'any',
  ability: '',
  abilityMode: 'any',
  types: [],
  eggGroup: '',
  habitat: '',
  color: '',
  shape: '',
  growthRate: '',
  stats: {},
  height: {},
  weight: {},
  sort: 'number',
  order: 'asc',
  shiny: false,
}

export type CriterionDescriptor =
  | { id: string; kind: 'move'; value: string }
  | { id: string; kind: 'move-scope'; value: Exclude<MoveScope, 'any'> }
  | { id: string; kind: 'ability'; value: string; mode: AbilityMatchMode }
  | { id: string; kind: 'type'; value: PokemonType }
  | { id: string; kind: 'egg-group'; value: AdvancedSearchEggGroup }
  | { id: string; kind: 'habitat'; value: AdvancedSearchHabitat }
  | { id: string; kind: 'color'; value: AdvancedSearchColor }
  | { id: string; kind: 'shape'; value: AdvancedSearchShape }
  | { id: string; kind: 'growth-rate'; value: AdvancedSearchGrowthRate }
  | { id: string; kind: 'stat'; stat: StatRangeKey; min?: number; max?: number }
  | { id: string; kind: 'height'; min?: number; max?: number }
  | { id: string; kind: 'weight'; min?: number; max?: number }

export type CriterionEvaluation = {
  criterion: CriterionDescriptor
  matchCount: number | null
  remainingAfter: number
  causedEmpty: boolean
}

export type AdvancedSearchResult = {
  items: PokemonListItem[]
  sortDetails: Record<string, PokemonSortDetails> | null
  evaluations: CriterionEvaluation[]
  suggestions: CriterionEvaluation[]
}

export type AdvancedSearchPreset = {
  id: string
  query: Partial<AdvancedSearchQuery>
}

export const ADVANCED_SEARCH_PRESETS: readonly AdvancedSearchPreset[] = [
  {
    id: 'water-regenerator',
    query: {
      types: ['water'],
      moves: ['scald', 'ice-beam'],
      ability: 'regenerator',
      abilityMode: 'any',
    },
  },
  {
    id: 'fast-dragon',
    query: {
      types: ['dragon'],
      stats: { speed: { min: 100 }, bst: { min: 500 } },
      sort: 'speed',
      order: 'desc',
    },
  },
  {
    id: 'grass-spore',
    query: {
      types: ['grass'],
      moves: ['spore'],
      eggGroup: 'plant',
    },
  },
  {
    id: 'heavy-steel',
    query: {
      types: ['steel'],
      stats: { defense: { min: 100 } },
      weight: { min: 100 },
      sort: 'defense',
      order: 'desc',
    },
  },
]

const STAT_PARAM_MAP: Readonly<Record<StatRangeKey, { min: string; max: string; limit: number }>> = {
  hp: { min: 'minHp', max: 'maxHp', limit: 255 },
  attack: { min: 'minAtk', max: 'maxAtk', limit: 255 },
  defense: { min: 'minDef', max: 'maxDef', limit: 255 },
  'special-attack': { min: 'minSpa', max: 'maxSpa', limit: 255 },
  'special-defense': { min: 'minSpd', max: 'maxSpd', limit: 255 },
  speed: { min: 'minSpe', max: 'maxSpe', limit: 255 },
  bst: { min: 'minBst', max: 'maxBst', limit: 1530 },
}

const HEIGHT_LIMIT_METERS = 100
const WEIGHT_LIMIT_KG = 1000

const ALLOWED_PARAM_KEYS = new Set<string>([
  'moves',
  'moveScope',
  'ability',
  'abilityMode',
  'types',
  'eggGroup',
  'habitat',
  'color',
  'shape',
  'growthRate',
  'minHeight',
  'maxHeight',
  'minWeight',
  'maxWeight',
  'sort',
  'order',
  'shiny',
  ...Object.values(STAT_PARAM_MAP).flatMap((entry) => [entry.min, entry.max]),
])

export function normalizeSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-\s]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

export function isValidSlug(value: string): boolean {
  return SLUG_PATTERN.test(value)
}

function parseBoundedInt(raw: string | null, max: number): { value?: number; invalid: boolean } {
  if (raw === null || raw.trim() === '') return { invalid: false }
  if (!/^\d{1,5}$/.test(raw.trim())) return { invalid: true }
  const parsed = Number(raw.trim())
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > max) return { invalid: true }
  return { value: parsed, invalid: false }
}

function parseBoundedDecimal(raw: string | null, max: number): { value?: number; invalid: boolean } {
  if (raw === null || raw.trim() === '') return { invalid: false }
  if (!/^\d{1,4}(?:\.\d{1,2})?$/.test(raw.trim())) return { invalid: true }
  const parsed = Number(raw.trim())
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > max) return { invalid: true }
  return { value: Math.round(parsed * 10) / 10, invalid: false }
}

function isInList<T extends string>(list: readonly T[], value: string): value is T {
  return (list as readonly string[]).includes(value)
}

export function isValidMoveScope(value: string): value is MoveScope {
  if (value === 'any') return true
  if (value.startsWith('gen:')) return isInList(ADVANCED_SEARCH_GENERATIONS, value.slice(4))
  if (value.startsWith('vg:')) return isInList(ADVANCED_SEARCH_VERSION_GROUPS, value.slice(3))
  return false
}

export function resolveVersionGroupsForScope(scope: MoveScope): readonly string[] | null {
  if (scope === 'any') return null
  if (scope.startsWith('gen:')) {
    const gen = scope.slice(4) as AdvancedSearchGeneration
    return VERSION_GROUPS_BY_GENERATION[gen] ?? null
  }
  if (scope.startsWith('vg:')) {
    const vg = scope.slice(3)
    return isInList(ADVANCED_SEARCH_VERSION_GROUPS, vg) ? [vg] : null
  }
  return null
}

/** Validates and bounds every URL search parameter before any network request is dispatched. */
export function parseAdvancedSearchParams(params: URLSearchParams): {
  query: AdvancedSearchQuery
  hadInvalidParams: boolean
} {
  let hadInvalidParams = false

  for (const key of params.keys()) {
    if (!ALLOWED_PARAM_KEYS.has(key)) hadInvalidParams = true
  }

  // Moves (up to 4 unique valid slugs)
  const rawMoves = params.get('moves')
  const moves: string[] = []
  if (rawMoves) {
    const parts = rawMoves.slice(0, 400).split(',')
    if (parts.length > ADVANCED_SEARCH_MAX_MOVES) hadInvalidParams = true
    for (const part of parts) {
      const slug = part.trim().toLowerCase()
      if (!slug) continue
      if (!isValidSlug(slug)) {
        hadInvalidParams = true
        continue
      }
      if (!moves.includes(slug) && moves.length < ADVANCED_SEARCH_MAX_MOVES) {
        moves.push(slug)
      }
    }
  }

  // Move scope
  const rawMoveScope = params.get('moveScope')
  let moveScope: MoveScope = 'any'
  if (rawMoveScope) {
    if (isValidMoveScope(rawMoveScope)) moveScope = rawMoveScope
    else hadInvalidParams = true
  }

  // Ability
  const rawAbility = params.get('ability')
  let ability = ''
  if (rawAbility) {
    const slug = rawAbility.trim().toLowerCase()
    if (isValidSlug(slug)) ability = slug
    else hadInvalidParams = true
  }

  const rawAbilityMode = params.get('abilityMode')
  let abilityMode: AbilityMatchMode = 'any'
  if (rawAbilityMode) {
    if (rawAbilityMode === 'any' || rawAbilityMode === 'normal' || rawAbilityMode === 'hidden') {
      abilityMode = rawAbilityMode
    } else {
      hadInvalidParams = true
    }
  }

  // Types (up to 2)
  const rawTypes = params.get('types')
  const types: PokemonType[] = []
  if (rawTypes) {
    const parts = rawTypes.slice(0, 120).split(',')
    if (parts.length > ADVANCED_SEARCH_MAX_TYPES) hadInvalidParams = true
    for (const part of parts) {
      const value = part.trim().toLowerCase()
      if (!value) continue
      if (isInList(POKEMON_TYPES, value)) {
        if (!types.includes(value) && types.length < ADVANCED_SEARCH_MAX_TYPES) types.push(value)
      } else {
        hadInvalidParams = true
      }
    }
  }

  // Species traits
  const parseTrait = <T extends string>(key: string, allowlist: readonly T[]): T | '' => {
    const raw = params.get(key)
    if (!raw) return ''
    const value = raw.trim().toLowerCase()
    if (isInList(allowlist, value)) return value
    hadInvalidParams = true
    return ''
  }

  const eggGroup = parseTrait('eggGroup', ADVANCED_SEARCH_EGG_GROUPS)
  const habitat = parseTrait('habitat', ADVANCED_SEARCH_HABITATS)
  const color = parseTrait('color', ADVANCED_SEARCH_COLORS)
  const shape = parseTrait('shape', ADVANCED_SEARCH_SHAPES)
  const growthRate = parseTrait('growthRate', ADVANCED_SEARCH_GROWTH_RATES)

  // Base stat ranges
  const stats: Partial<Record<StatRangeKey, RangeFilter>> = {}
  for (const statKey of STAT_RANGE_KEYS) {
    const config = STAT_PARAM_MAP[statKey]
    const minResult = parseBoundedInt(params.get(config.min), config.limit)
    const maxResult = parseBoundedInt(params.get(config.max), config.limit)
    if (minResult.invalid || maxResult.invalid) hadInvalidParams = true
    if (minResult.value !== undefined || maxResult.value !== undefined) {
      stats[statKey] = {
        ...(minResult.value !== undefined ? { min: minResult.value } : {}),
        ...(maxResult.value !== undefined ? { max: maxResult.value } : {}),
      }
    }
  }

  // Height & Weight ranges
  const minHeight = parseBoundedDecimal(params.get('minHeight'), HEIGHT_LIMIT_METERS)
  const maxHeight = parseBoundedDecimal(params.get('maxHeight'), HEIGHT_LIMIT_METERS)
  if (minHeight.invalid || maxHeight.invalid) hadInvalidParams = true
  const height: RangeFilter = {
    ...(minHeight.value !== undefined ? { min: minHeight.value } : {}),
    ...(maxHeight.value !== undefined ? { max: maxHeight.value } : {}),
  }

  const minWeight = parseBoundedDecimal(params.get('minWeight'), WEIGHT_LIMIT_KG)
  const maxWeight = parseBoundedDecimal(params.get('maxWeight'), WEIGHT_LIMIT_KG)
  if (minWeight.invalid || maxWeight.invalid) hadInvalidParams = true
  const weight: RangeFilter = {
    ...(minWeight.value !== undefined ? { min: minWeight.value } : {}),
    ...(maxWeight.value !== undefined ? { max: maxWeight.value } : {}),
  }

  // Sort & presentation
  const rawSort = params.get('sort')
  let sort: PokemonSortKey = 'number'
  if (rawSort) {
    if ((POKEMON_SORT_KEYS as readonly string[]).includes(rawSort)) sort = rawSort as PokemonSortKey
    else hadInvalidParams = true
  }

  const rawOrder = params.get('order')
  let order: PokemonSortDirection = 'asc'
  if (rawOrder) {
    if (rawOrder === 'asc' || rawOrder === 'desc') order = rawOrder
    else hadInvalidParams = true
  }

  const rawShiny = params.get('shiny')
  const shiny = rawShiny === '1' || rawShiny === 'true'
  if (rawShiny && rawShiny !== '1' && rawShiny !== 'true' && rawShiny !== '0' && rawShiny !== 'false') {
    hadInvalidParams = true
  }

  return {
    query: {
      moves,
      moveScope,
      ability,
      abilityMode,
      types,
      eggGroup,
      habitat,
      color,
      shape,
      growthRate,
      stats,
      height,
      weight,
      sort,
      order,
      shiny,
    },
    hadInvalidParams,
  }
}

export function serializeAdvancedSearchParams(query: AdvancedSearchQuery): URLSearchParams {
  const params = new URLSearchParams()
  if (query.moves.length > 0) params.set('moves', query.moves.slice(0, ADVANCED_SEARCH_MAX_MOVES).join(','))
  if (query.moveScope !== 'any' && query.moves.length > 0) params.set('moveScope', query.moveScope)
  if (query.ability) {
    params.set('ability', query.ability)
    if (query.abilityMode !== 'any') params.set('abilityMode', query.abilityMode)
  }
  if (query.types.length > 0) params.set('types', query.types.slice(0, ADVANCED_SEARCH_MAX_TYPES).join(','))
  if (query.eggGroup) params.set('eggGroup', query.eggGroup)
  if (query.habitat) params.set('habitat', query.habitat)
  if (query.color) params.set('color', query.color)
  if (query.shape) params.set('shape', query.shape)
  if (query.growthRate) params.set('growthRate', query.growthRate)

  for (const statKey of STAT_RANGE_KEYS) {
    const range = query.stats[statKey]
    if (!range) continue
    const config = STAT_PARAM_MAP[statKey]
    if (range.min !== undefined) params.set(config.min, String(range.min))
    if (range.max !== undefined) params.set(config.max, String(range.max))
  }

  if (query.height.min !== undefined) params.set('minHeight', String(query.height.min))
  if (query.height.max !== undefined) params.set('maxHeight', String(query.height.max))
  if (query.weight.min !== undefined) params.set('minWeight', String(query.weight.min))
  if (query.weight.max !== undefined) params.set('maxWeight', String(query.weight.max))

  if (query.sort !== 'number') params.set('sort', query.sort)
  if (query.order !== 'asc') params.set('order', query.order)
  if (query.shiny) params.set('shiny', '1')
  return params
}

export function listActiveCriteria(query: AdvancedSearchQuery): CriterionDescriptor[] {
  const criteria: CriterionDescriptor[] = []
  for (const move of query.moves) {
    criteria.push({ id: `move:${move}`, kind: 'move', value: move })
  }
  if (query.moves.length > 0 && query.moveScope !== 'any') {
    criteria.push({ id: `move-scope:${query.moveScope}`, kind: 'move-scope', value: query.moveScope })
  }
  if (query.ability) {
    criteria.push({ id: `ability:${query.ability}`, kind: 'ability', value: query.ability, mode: query.abilityMode })
  }
  for (const type of query.types) {
    criteria.push({ id: `type:${type}`, kind: 'type', value: type })
  }
  if (query.eggGroup) criteria.push({ id: `egg-group:${query.eggGroup}`, kind: 'egg-group', value: query.eggGroup })
  if (query.habitat) criteria.push({ id: `habitat:${query.habitat}`, kind: 'habitat', value: query.habitat })
  if (query.color) criteria.push({ id: `color:${query.color}`, kind: 'color', value: query.color })
  if (query.shape) criteria.push({ id: `shape:${query.shape}`, kind: 'shape', value: query.shape })
  if (query.growthRate) {
    criteria.push({ id: `growth-rate:${query.growthRate}`, kind: 'growth-rate', value: query.growthRate })
  }
  for (const statKey of STAT_RANGE_KEYS) {
    const range = query.stats[statKey]
    if (range && (range.min !== undefined || range.max !== undefined)) {
      criteria.push({ id: `stat:${statKey}`, kind: 'stat', stat: statKey, min: range.min, max: range.max })
    }
  }
  if (query.height.min !== undefined || query.height.max !== undefined) {
    criteria.push({ id: 'height', kind: 'height', min: query.height.min, max: query.height.max })
  }
  if (query.weight.min !== undefined || query.weight.max !== undefined) {
    criteria.push({ id: 'weight', kind: 'weight', min: query.weight.min, max: query.weight.max })
  }
  return criteria
}

export function hasActiveCriteria(query: AdvancedSearchQuery): boolean {
  return listActiveCriteria(query).length > 0
}

export function hasRangeCriteria(query: AdvancedSearchQuery): boolean {
  return (
    STAT_RANGE_KEYS.some((key) => {
      const range = query.stats[key]
      return Boolean(range && (range.min !== undefined || range.max !== undefined))
    }) ||
    query.height.min !== undefined ||
    query.height.max !== undefined ||
    query.weight.min !== undefined ||
    query.weight.max !== undefined
  )
}

export function removeCriterionFromQuery(query: AdvancedSearchQuery, criterionId: string): AdvancedSearchQuery {
  if (criterionId.startsWith('move:')) {
    const moveToRemove = criterionId.slice(5)
    const nextMoves = query.moves.filter((move) => move !== moveToRemove)
    return { ...query, moves: nextMoves, moveScope: nextMoves.length ? query.moveScope : 'any' }
  }
  if (criterionId.startsWith('move-scope:')) {
    return { ...query, moveScope: 'any' }
  }
  if (criterionId.startsWith('ability:')) {
    return { ...query, ability: '', abilityMode: 'any' }
  }
  if (criterionId.startsWith('type:')) {
    const typeToRemove = criterionId.slice(5)
    return { ...query, types: query.types.filter((type) => type !== typeToRemove) }
  }
  if (criterionId.startsWith('egg-group:')) return { ...query, eggGroup: '' }
  if (criterionId.startsWith('habitat:')) return { ...query, habitat: '' }
  if (criterionId.startsWith('color:')) return { ...query, color: '' }
  if (criterionId.startsWith('shape:')) return { ...query, shape: '' }
  if (criterionId.startsWith('growth-rate:')) return { ...query, growthRate: '' }
  if (criterionId.startsWith('stat:')) {
    const statKey = criterionId.slice(5) as StatRangeKey
    const nextStats = { ...query.stats }
    delete nextStats[statKey]
    return { ...query, stats: nextStats }
  }
  if (criterionId === 'height') return { ...query, height: {} }
  if (criterionId === 'weight') return { ...query, weight: {} }
  return query
}

/** Pure set intersection ordered smallest-set-first for optimal performance. */
export function intersectIdSets(sets: ReadonlyArray<ReadonlySet<number>>): Set<number> {
  if (sets.length === 0) return new Set()
  const ordered = [...sets].sort((left, right) => left.size - right.size)
  const result = new Set<number>()
  const [smallest, ...rest] = ordered
  for (const id of smallest) {
    if (rest.every((set) => set.has(id))) result.add(id)
  }
  return result
}

export function extractStandardPokemonIds(resources: readonly NamedResource[]): Set<number> {
  const ids = new Set<number>()
  for (const resource of resources) {
    const id = idFromUrl(resource.url)
    if (Number.isInteger(id) && id > 0 && id < POKEAPI_ALTERNATE_POKEMON_ID_START) {
      ids.add(id)
    }
  }
  return ids
}

export function getStatValueFromDetails(
  detail: PokemonSortDetails | undefined,
  stat: StatRangeKey,
): number | undefined {
  if (!detail) return undefined
  if (stat === 'bst') return detail.stats.reduce((sum, entry) => sum + entry.base_stat, 0)
  return detail.stats.find((entry) => entry.stat.name === (stat as PokemonStatKey))?.base_stat
}

export function matchesRange(value: number | undefined, range: RangeFilter | undefined): boolean {
  if (!range || (range.min === undefined && range.max === undefined)) return true
  if (value === undefined || !Number.isFinite(value)) return false
  if (range.min !== undefined && value < range.min) return false
  if (range.max !== undefined && value > range.max) return false
  return true
}

export function matchesRangeFilters(detail: PokemonSortDetails | undefined, query: AdvancedSearchQuery): boolean {
  for (const statKey of STAT_RANGE_KEYS) {
    const range = query.stats[statKey]
    if (!range) continue
    if (!matchesRange(getStatValueFromDetails(detail, statKey), range)) return false
  }
  if (query.height.min !== undefined || query.height.max !== undefined) {
    const heightMeters = detail?.height !== null && detail?.height !== undefined ? detail.height / 10 : undefined
    if (!matchesRange(heightMeters, query.height)) return false
  }
  if (query.weight.min !== undefined || query.weight.max !== undefined) {
    const weightKg = detail?.weight !== null && detail?.weight !== undefined ? detail.weight / 10 : undefined
    if (!matchesRange(weightKg, query.weight)) return false
  }
  return true
}

const CRITERION_PRIORITY: Readonly<Record<CriterionDescriptor['kind'], number>> = {
  ability: 1,
  move: 2,
  habitat: 3,
  'egg-group': 4,
  shape: 5,
  color: 6,
  'growth-rate': 7,
  type: 8,
  stat: 9,
  height: 10,
  weight: 11,
  'move-scope': 12,
}

export function suggestRestrictiveCriteria(
  evaluations: readonly CriterionEvaluation[],
  activeCriteria: readonly CriterionDescriptor[],
): CriterionEvaluation[] {
  if (evaluations.length > 0) {
    return [...evaluations]
      .sort((left, right) => {
        if (left.causedEmpty !== right.causedEmpty) return left.causedEmpty ? -1 : 1
        const leftCount = left.matchCount ?? Number.POSITIVE_INFINITY
        const rightCount = right.matchCount ?? Number.POSITIVE_INFINITY
        if (leftCount !== rightCount) return leftCount - rightCount
        return CRITERION_PRIORITY[left.criterion.kind] - CRITERION_PRIORITY[right.criterion.kind]
      })
      .slice(0, 3)
  }
  return [...activeCriteria]
    .sort((left, right) => CRITERION_PRIORITY[left.kind] - CRITERION_PRIORITY[right.kind])
    .slice(0, 3)
    .map((criterion) => ({ criterion, matchCount: null, remainingAfter: 0, causedEmpty: false }))
}

export type AdvancedSearchDeps = {
  fetchCatalog: (signal?: AbortSignal) => Promise<PokemonListItem[]>
  fetchMoveLearners: (move: string, signal?: AbortSignal) => Promise<Set<number>>
  fetchAbilityPokemon: (ability: string, mode: AbilityMatchMode, signal?: AbortSignal) => Promise<Set<number>>
  fetchTypePokemon: (type: PokemonType, signal?: AbortSignal) => Promise<Set<number>>
  fetchSpeciesTraitPokemon: (
    endpoint: 'egg-group' | 'pokemon-habitat' | 'pokemon-color' | 'pokemon-shape' | 'growth-rate',
    value: string,
    signal?: AbortSignal,
  ) => Promise<Set<number>>
  fetchSortDetails: (signal?: AbortSignal) => Promise<Record<string, PokemonSortDetails>>
  filterByMoveScope: (
    candidates: readonly PokemonListItem[],
    moves: readonly string[],
    versionGroups: readonly string[],
    signal?: AbortSignal,
  ) => Promise<Set<number>>
}

const SCOPED_MOVES_QUERY = `query AdvancedSearchScopedMoves($pokemonIds: [Int!]!, $moves: [String!]!, $versionGroups: [String!]!) {
  pokemonmove(
    where: {
      pokemon_id: { _in: $pokemonIds }
      move: { name: { _in: $moves } }
      versiongroup: { name: { _in: $versionGroups } }
    }
  ) {
    pokemon_id
    move { name }
  }
}`

type UnknownRecord = Record<string, unknown>
const isRecord = (value: unknown): value is UnknownRecord =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

export function parseScopedMoveResponse(payload: unknown, requiredMoves: readonly string[]): Set<number> {
  if (
    !isRecord(payload) ||
    (Array.isArray(payload.errors) && payload.errors.length > 0) ||
    !isRecord(payload.data) ||
    !Array.isArray(payload.data.pokemonmove)
  ) {
    throw new ApiError('PokéAPI returned invalid move learnset data.', undefined, 'invalid-response')
  }
  const learnedByPokemon = new Map<number, Set<string>>()
  for (const row of payload.data.pokemonmove) {
    if (
      !isRecord(row) ||
      !Number.isInteger(row.pokemon_id) ||
      !isRecord(row.move) ||
      typeof row.move.name !== 'string'
    ) {
      throw new ApiError('PokéAPI returned invalid move learnset data.', undefined, 'invalid-response')
    }
    const id = Number(row.pokemon_id)
    let moves = learnedByPokemon.get(id)
    if (!moves) {
      moves = new Set()
      learnedByPokemon.set(id, moves)
    }
    moves.add(row.move.name)
  }

  const matched = new Set<number>()
  for (const [id, learned] of learnedByPokemon) {
    if (requiredMoves.every((move) => learned.has(move))) matched.add(id)
  }
  return matched
}

async function filterByMoveScopeRest(
  candidates: readonly PokemonListItem[],
  moves: readonly string[],
  versionGroups: readonly string[],
  signal?: AbortSignal,
): Promise<Set<number>> {
  const versionGroupSet = new Set(versionGroups)
  const matched = new Set<number>()
  let nextIndex = 0
  const workers = Math.min(6, candidates.length)
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (nextIndex < candidates.length) {
        signal?.throwIfAborted()
        const candidate = candidates[nextIndex++]
        const raw = await apiFetch<unknown>(`pokemon/${encodeURIComponent(candidate.name)}`, signal)
        const pokemon: Pokemon = parsePokemon(raw)
        const learnedInScope = new Set<string>()
        for (const moveEntry of pokemon.moves) {
          if (!moves.includes(moveEntry.move.name)) continue
          if (moveEntry.version_group_details.some((detail) => versionGroupSet.has(detail.version_group.name))) {
            learnedInScope.add(moveEntry.move.name)
          }
        }
        if (moves.every((move) => learnedInScope.has(move))) matched.add(candidate.id)
      }
    }),
  )
  return matched
}

async function defaultFilterByMoveScope(
  candidates: readonly PokemonListItem[],
  moves: readonly string[],
  versionGroups: readonly string[],
  signal?: AbortSignal,
): Promise<Set<number>> {
  if (candidates.length === 0 || moves.length === 0) return new Set()
  const controller = new AbortController()
  let timedOut = false
  const onAbort = () => controller.abort()
  signal?.addEventListener('abort', onAbort, { once: true })
  const timeout = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, NETWORK.requestTimeoutMs)

  try {
    const payload = await withNetworkSlot(async () => {
      const response = await fetch(GRAPHQL_API_URL, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: SCOPED_MOVES_QUERY,
          operationName: 'AdvancedSearchScopedMoves',
          variables: {
            pokemonIds: candidates.map((item) => item.id),
            moves,
            versionGroups,
          },
        }),
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      })
      if (response.status === 404 || response.status >= 500) {
        await response.body?.cancel()
        return null
      }
      if (!response.ok) {
        await response.body?.cancel()
        throw new ApiError('PokéAPI did not respond as expected.', response.status)
      }
      return readBoundedJsonResponse(response)
    }, controller.signal)
    if (payload === null) {
      return await filterByMoveScopeRest(candidates, moves, versionGroups, signal)
    }
    return parseScopedMoveResponse(payload, moves)
  } catch (error) {
    if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError')
    if (timedOut) throw new ApiError('PokéAPI took too long to respond.', undefined, 'timeout')
    // Fall back to REST when GraphQL is unavailable or rejects the query shape.
    if (error instanceof ApiError && error.code === 'invalid-response') {
      return await filterByMoveScopeRest(candidates, moves, versionGroups, signal)
    }
    throw error
  } finally {
    window.clearTimeout(timeout)
    signal?.removeEventListener('abort', onAbort)
  }
}

export const defaultAdvancedSearchDeps: AdvancedSearchDeps = {
  async fetchCatalog(signal) {
    const list = parseApiList(await apiFetch<unknown>(`pokemon?limit=${POKEMON_CATALOG_LIMIT}&offset=0`, signal))
    return pokemonListItems(list.results)
  },
  async fetchMoveLearners(move, signal) {
    const data = parseMoveLearners(await apiFetch<unknown>(`move/${encodeURIComponent(move)}`, signal))
    return extractStandardPokemonIds(data.learned_by_pokemon)
  },
  async fetchAbilityPokemon(ability, mode, signal) {
    const data = parseAbilityPokemon(await apiFetch<unknown>(`ability/${encodeURIComponent(ability)}`, signal))
    const filtered = data.pokemon.filter((entry) => {
      if (mode === 'normal') return !entry.is_hidden
      if (mode === 'hidden') return entry.is_hidden
      return true
    })
    return extractStandardPokemonIds(filtered.map((entry) => entry.pokemon))
  },
  async fetchTypePokemon(type, signal) {
    const data = parseTypePokemon(await apiFetch<unknown>(`type/${encodeURIComponent(type)}`, signal))
    return extractStandardPokemonIds(data.pokemon.map((entry) => entry.pokemon))
  },
  async fetchSpeciesTraitPokemon(endpoint, value, signal) {
    const data = parseSpeciesTraitPokemon(await apiFetch<unknown>(`${endpoint}/${encodeURIComponent(value)}`, signal))
    return extractStandardPokemonIds(data.pokemon_species)
  },
  fetchSortDetails: fetchPokemonSortDetails,
  filterByMoveScope: defaultFilterByMoveScope,
}

type SetStep = {
  criterion: CriterionDescriptor
  fetchIds: (signal?: AbortSignal) => Promise<Set<number>>
}

/**
 * Executes an AND-combined reverse Pokémon search in restrictive-first order:
 * ability -> moves -> habitat -> egg-group -> shape -> color -> growth-rate -> types -> stat/physical ranges -> move generation/version scope.
 * Stops early as soon as the running intersection becomes empty to avoid unnecessary network requests.
 */
export async function executeAdvancedSearch(
  query: AdvancedSearchQuery,
  deps: AdvancedSearchDeps = defaultAdvancedSearchDeps,
  signal?: AbortSignal,
): Promise<AdvancedSearchResult> {
  signal?.throwIfAborted()
  const activeCriteria = listActiveCriteria(query)
  if (activeCriteria.length === 0) {
    return { items: [], sortDetails: null, evaluations: [], suggestions: [] }
  }

  // Build ordered set-based steps (most restrictive first).
  const setSteps: SetStep[] = []
  if (query.ability) {
    setSteps.push({
      criterion: { id: `ability:${query.ability}`, kind: 'ability', value: query.ability, mode: query.abilityMode },
      fetchIds: (s) => deps.fetchAbilityPokemon(query.ability, query.abilityMode, s),
    })
  }
  for (const move of query.moves) {
    setSteps.push({
      criterion: { id: `move:${move}`, kind: 'move', value: move },
      fetchIds: (s) => deps.fetchMoveLearners(move, s),
    })
  }
  if (query.habitat) {
    setSteps.push({
      criterion: { id: `habitat:${query.habitat}`, kind: 'habitat', value: query.habitat },
      fetchIds: (s) => deps.fetchSpeciesTraitPokemon('pokemon-habitat', query.habitat, s),
    })
  }
  if (query.eggGroup) {
    setSteps.push({
      criterion: { id: `egg-group:${query.eggGroup}`, kind: 'egg-group', value: query.eggGroup },
      fetchIds: (s) => deps.fetchSpeciesTraitPokemon('egg-group', query.eggGroup, s),
    })
  }
  if (query.shape) {
    setSteps.push({
      criterion: { id: `shape:${query.shape}`, kind: 'shape', value: query.shape },
      fetchIds: (s) => deps.fetchSpeciesTraitPokemon('pokemon-shape', query.shape, s),
    })
  }
  if (query.color) {
    setSteps.push({
      criterion: { id: `color:${query.color}`, kind: 'color', value: query.color },
      fetchIds: (s) => deps.fetchSpeciesTraitPokemon('pokemon-color', query.color, s),
    })
  }
  if (query.growthRate) {
    setSteps.push({
      criterion: { id: `growth-rate:${query.growthRate}`, kind: 'growth-rate', value: query.growthRate },
      fetchIds: (s) => deps.fetchSpeciesTraitPokemon('growth-rate', query.growthRate, s),
    })
  }
  for (const type of query.types) {
    setSteps.push({
      criterion: { id: `type:${type}`, kind: 'type', value: type },
      fetchIds: (s) => deps.fetchTypePokemon(type, s),
    })
  }

  const evaluations: CriterionEvaluation[] = []
  let currentIds: Set<number> | null = null

  for (const step of setSteps) {
    signal?.throwIfAborted()
    const stepIds = await step.fetchIds(signal)
    signal?.throwIfAborted()
    const previousSize = currentIds ? currentIds.size : stepIds.size
    currentIds = currentIds === null ? new Set(stepIds) : intersectIdSets([currentIds, stepIds])
    const causedEmpty = currentIds.size === 0 && (previousSize > 0 || stepIds.size === 0)
    evaluations.push({
      criterion: step.criterion,
      matchCount: stepIds.size,
      remainingAfter: currentIds.size,
      causedEmpty,
    })
    if (currentIds.size === 0) {
      return {
        items: [],
        sortDetails: null,
        evaluations,
        suggestions: suggestRestrictiveCriteria(evaluations, activeCriteria),
      }
    }
  }

  // Load standard catalog so every ID resolves to its canonical routable PokemonListItem.
  const catalog = await deps.fetchCatalog(signal)
  signal?.throwIfAborted()

  let candidates = currentIds === null ? catalog : catalog.filter((item) => currentIds.has(item.id))

  // Apply stat / BST / height / weight range filters if present (or load sort details if sorting needs them).
  const needsRanges = hasRangeCriteria(query)
  const needsSortDetails = needsRanges || (query.sort !== 'number' && query.sort !== 'name')
  let sortDetails: Record<string, PokemonSortDetails> | null = null

  if (needsSortDetails) {
    sortDetails = await deps.fetchSortDetails(signal)
    signal?.throwIfAborted()
  }

  if (needsRanges && sortDetails) {
    const rangeCriteria = activeCriteria.filter(
      (criterion) => criterion.kind === 'stat' || criterion.kind === 'height' || criterion.kind === 'weight',
    )
    for (const criterion of rangeCriteria) {
      const predicate = (item: PokemonListItem): boolean => {
        const detail = sortDetails?.[item.name]
        if (criterion.kind === 'stat') {
          return matchesRange(getStatValueFromDetails(detail, criterion.stat), {
            min: criterion.min,
            max: criterion.max,
          })
        }
        if (criterion.kind === 'height') {
          const heightMeters = detail?.height !== null && detail?.height !== undefined ? detail.height / 10 : undefined
          return matchesRange(heightMeters, { min: criterion.min, max: criterion.max })
        }
        const weightKg = detail?.weight !== null && detail?.weight !== undefined ? detail.weight / 10 : undefined
        return matchesRange(weightKg, { min: criterion.min, max: criterion.max })
      }

      const individualCount = catalog.reduce((count, item) => count + (predicate(item) ? 1 : 0), 0)
      const previousSize = candidates.length
      candidates = candidates.filter(predicate)
      const causedEmpty = candidates.length === 0 && previousSize > 0
      evaluations.push({
        criterion,
        matchCount: individualCount,
        remainingAfter: candidates.length,
        causedEmpty,
      })
      if (candidates.length === 0) {
        return {
          items: [],
          sortDetails,
          evaluations,
          suggestions: suggestRestrictiveCriteria(evaluations, activeCriteria),
        }
      }
    }
  }

  // Apply generation / version-group move scope only on the already-narrowed candidate list.
  const scopeVersionGroups = query.moves.length > 0 ? resolveVersionGroupsForScope(query.moveScope) : null
  if (scopeVersionGroups && candidates.length > 0 && query.moveScope !== 'any') {
    const matchedIds = await deps.filterByMoveScope(candidates, query.moves, scopeVersionGroups, signal)
    signal?.throwIfAborted()
    const previousSize = candidates.length
    candidates = candidates.filter((item) => matchedIds.has(item.id))
    const causedEmpty = candidates.length === 0 && previousSize > 0
    evaluations.push({
      criterion: { id: `move-scope:${query.moveScope}`, kind: 'move-scope', value: query.moveScope },
      matchCount: matchedIds.size,
      remainingAfter: candidates.length,
      causedEmpty,
    })
  }

  const suggestions = candidates.length === 0 ? suggestRestrictiveCriteria(evaluations, activeCriteria) : []

  return {
    items: candidates,
    sortDetails,
    evaluations,
    suggestions,
  }
}
