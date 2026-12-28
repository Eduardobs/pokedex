import { matchesPokemonSpecialGroup, type PokemonSpecialGroup } from '../data/pokemon-special-groups'
import type { Language, Translate } from '../i18n/types'
import { formatDecimal, formatNumber, normalizeSearchText } from './api'
import { POKEMON_REGIONS, type PokemonRarityDetails, type PokemonRegion } from './pokemon-catalog'
import {
  getPokemonEvSortStat,
  getPokemonEvYield,
  POKEMON_STAT_KEYS,
  pokemonSortNeedsDetails,
  type PokemonSortDetails,
  type PokemonSortKey,
  type PokemonStatKey,
} from './pokemon-sort'

export const POKEMON_TYPES = [
  'normal',
  'fire',
  'water',
  'electric',
  'grass',
  'ice',
  'fighting',
  'poison',
  'ground',
  'flying',
  'psychic',
  'bug',
  'rock',
  'ghost',
  'dragon',
  'dark',
  'steel',
  'fairy',
] as const

export type PokemonType = (typeof POKEMON_TYPES)[number]

export const POKEMON_EV_FILTER_KEYS = POKEMON_STAT_KEYS
export type PokemonEvFilter = PokemonStatKey | 'all'

export const POKEMON_GENDER_RATIO_FILTERS = [
  'male-only',
  'female-only',
  'balanced',
  'male-skewed',
  'female-skewed',
  'genderless',
] as const

export type PokemonGenderRatioCategory = (typeof POKEMON_GENDER_RATIO_FILTERS)[number]
export type PokemonGenderRatioFilter = PokemonGenderRatioCategory | 'all'

export function isPokemonEvFilter(value: string): value is PokemonStatKey {
  return (POKEMON_EV_FILTER_KEYS as readonly string[]).includes(value)
}

export function isPokemonGenderRatioFilter(value: string): value is PokemonGenderRatioCategory {
  return (POKEMON_GENDER_RATIO_FILTERS as readonly string[]).includes(value)
}

export function matchesGenderRatioFilter(
  genderRate: number | null | undefined,
  filter: PokemonGenderRatioFilter,
): boolean {
  if (filter === 'all') return true
  if (genderRate === null || genderRate === undefined) return false
  switch (filter) {
    case 'genderless':
      return genderRate === -1
    case 'male-only':
      return genderRate === 0
    case 'female-only':
      return genderRate === 8
    case 'balanced':
      return genderRate === 4
    case 'male-skewed':
      return genderRate >= 1 && genderRate <= 3
    case 'female-skewed':
      return genderRate >= 5 && genderRate <= 7
  }
}

export function parsePokemonTypes(value: string | null): PokemonType[] {
  const types = (value ?? '')
    .slice(0, 200)
    .split(',')
    .filter((type): type is PokemonType => POKEMON_TYPES.some((supported) => supported === type))
  return [...new Set(types)].slice(-2)
}

export function togglePokemonType(types: readonly PokemonType[], type: PokemonType): PokemonType[] {
  return types.includes(type) ? types.filter((selected) => selected !== type) : [...types.slice(-1), type]
}

export function intersectPokemonTypes<T extends { name: string }>(first: T[], second: T[]): T[] {
  const names = new Set(second.map(({ name }) => name))
  return first.filter(({ name }) => names.has(name))
}

export const POKEMON_SORT_KEYS: PokemonSortKey[] = [
  'number',
  'name',
  'total',
  'hp',
  'attack',
  'defense',
  'special-attack',
  'special-defense',
  'speed',
  'height',
  'weight',
  'base-experience',
  'capture-rate',
  'base-happiness',
  'gender-ratio',
  'ev-total',
  'ev-hp',
  'ev-attack',
  'ev-defense',
  'ev-special-attack',
  'ev-special-defense',
  'ev-speed',
]

export function isPokemonRegion(value: string): value is PokemonRegion {
  return POKEMON_REGIONS.some((region) => region.name === value)
}

type CatalogMetadataFilters<T extends { name: string } = { name: string }> = {
  region: PokemonRegion | 'all'
  regionDetails: Record<string, PokemonRegion> | null
  legendary: boolean
  mythical: boolean
  baby: boolean
  rarityDetails: Record<string, PokemonRarityDetails> | null
  group?: PokemonSpecialGroup | 'all'
  evYield?: PokemonEvFilter
  genderRatio?: PokemonGenderRatioFilter
  sortDetails?: Record<string, PokemonSortDetails> | null
  resolveLookupNames?: (entry: T) => readonly string[]
}

export function filterPokemonCatalogMetadata<T extends { name: string }>(
  pokemon: T[],
  {
    region,
    regionDetails,
    legendary,
    mythical,
    baby,
    rarityDetails,
    group = 'all',
    evYield = 'all',
    genderRatio = 'all',
    sortDetails = null,
    resolveLookupNames,
  }: CatalogMetadataFilters<T>,
) {
  return pokemon.filter((entry) => {
    const names = resolveLookupNames ? resolveLookupNames(entry) : [entry.name]
    if (group !== 'all' && !names.some((name) => matchesPokemonSpecialGroup(name, group))) return false
    if (region !== 'all') {
      const matchedRegion = names.map((name) => regionDetails?.[name]).find(Boolean)
      if (matchedRegion !== region) return false
    }
    if (evYield !== 'all') {
      if (!sortDetails) return false
      const detail = names.map((name) => sortDetails[name]).find(Boolean)
      if ((getPokemonEvYield(detail, evYield) ?? 0) <= 0) return false
    }
    if (genderRatio !== 'all') {
      if (!sortDetails) return false
      const detail = names.map((name) => sortDetails[name]).find(Boolean)
      if (!matchesGenderRatioFilter(detail?.genderRate, genderRatio)) return false
    }
    if (!legendary && !mythical && !baby) return true

    const rarity = names.map((name) => rarityDetails?.[name]).find(Boolean)
    return Boolean((legendary && rarity?.isLegendary) || (mythical && rarity?.isMythical) || (baby && rarity?.isBaby))
  })
}

export function pokemonSearchSuggestions<T extends { id: number; name: string }>(
  pokemon: T[],
  query: string,
  searchValues: (pokemon: T) => readonly string[] = ({ name }) => [name],
  limit = 7,
) {
  const normalizedQuery = normalizeSearchText(query)
  if (!normalizedQuery || !/[a-z]/.test(normalizedQuery)) return []

  return pokemon
    .flatMap((entry) => {
      const matches = searchValues(entry).some((value) => normalizeSearchText(value).includes(normalizedQuery))
      return matches ? [{ entry, startsWith: normalizeSearchText(entry.name).startsWith(normalizedQuery) }] : []
    })
    .sort((left, right) => {
      if (left.startsWith !== right.startsWith) return left.startsWith ? -1 : 1
      return left.entry.id - right.entry.id || left.entry.name.localeCompare(right.entry.name)
    })
    .slice(0, limit)
    .map(({ entry }) => entry)
}

const EV_SHORT_LABEL_KEY = {
  hp: 'pokedex.ev.short.hp',
  attack: 'pokedex.ev.short.attack',
  defense: 'pokedex.ev.short.defense',
  'special-attack': 'pokedex.ev.short.specialAttack',
  'special-defense': 'pokedex.ev.short.specialDefense',
  speed: 'pokedex.ev.short.speed',
} as const satisfies Record<PokemonStatKey, string>

export function pokemonSortOptions(t: Translate): { value: PokemonSortKey; label: string; metric?: string }[] {
  return [
    { value: 'number', label: t('pokedex.sort.number') },
    { value: 'name', label: t('pokedex.sort.name') },
    { value: 'total', label: t('pokedex.sort.total'), metric: t('detail.total') },
    { value: 'hp', label: t('pokedex.sort.hp'), metric: t('pokedex.sort.hp') },
    { value: 'attack', label: t('pokedex.sort.attack'), metric: t('stats.attack') },
    { value: 'defense', label: t('pokedex.sort.defense'), metric: t('stats.defense') },
    {
      value: 'special-attack',
      label: t('pokedex.sort.specialAttack'),
      metric: t('stats.specialAttack'),
    },
    {
      value: 'special-defense',
      label: t('pokedex.sort.specialDefense'),
      metric: t('stats.specialDefense'),
    },
    { value: 'speed', label: t('pokedex.sort.speed'), metric: t('stats.speed') },
    { value: 'height', label: t('pokedex.sort.height'), metric: t('pokedex.sort.metric.height') },
    { value: 'weight', label: t('pokedex.sort.weight'), metric: t('pokedex.sort.metric.weight') },
    {
      value: 'base-experience',
      label: t('pokedex.sort.baseExperience'),
      metric: t('pokedex.sort.metric.baseExperience'),
    },
    {
      value: 'capture-rate',
      label: t('pokedex.sort.captureRate'),
      metric: t('pokedex.sort.metric.captureRate'),
    },
    {
      value: 'base-happiness',
      label: t('pokedex.sort.baseHappiness'),
      metric: t('pokedex.sort.metric.baseHappiness'),
    },
    {
      value: 'gender-ratio',
      label: t('pokedex.sort.genderRatio'),
      metric: t('pokedex.sort.metric.genderRatio'),
    },
    { value: 'ev-total', label: t('pokedex.sort.evTotal'), metric: t('pokedex.sort.metric.evTotal') },
    { value: 'ev-hp', label: t('pokedex.sort.evHp'), metric: t('pokedex.sort.metric.ev') },
    { value: 'ev-attack', label: t('pokedex.sort.evAttack'), metric: t('pokedex.sort.metric.ev') },
    { value: 'ev-defense', label: t('pokedex.sort.evDefense'), metric: t('pokedex.sort.metric.ev') },
    {
      value: 'ev-special-attack',
      label: t('pokedex.sort.evSpecialAttack'),
      metric: t('pokedex.sort.metric.ev'),
    },
    {
      value: 'ev-special-defense',
      label: t('pokedex.sort.evSpecialDefense'),
      metric: t('pokedex.sort.metric.ev'),
    },
    { value: 'ev-speed', label: t('pokedex.sort.evSpeed'), metric: t('pokedex.sort.metric.ev') },
  ]
}

export function pokemonSortMetricLabel(sort: PokemonSortKey, t: Translate) {
  return pokemonSortOptions(t).find((option) => option.value === sort)?.metric ?? ''
}

export type FormattedSortMetric = {
  label: string
  value: string
}

export function formatPokemonSortMetricValue(
  sort: PokemonSortKey,
  value: number | undefined,
  t: Translate,
  language: Language,
): string {
  if (value === undefined || !Number.isFinite(value)) return '—'
  if (sort === 'height') return `${formatDecimal(value / 10, language, 1)} m`
  if (sort === 'weight') return `${formatDecimal(value / 10, language, 1)} kg`
  if (sort === 'ev-total') return value > 0 ? `+${formatNumber(value, language)}` : formatNumber(0, language)
  const evStat = getPokemonEvSortStat(sort)
  if (evStat) {
    const shortStat = t(EV_SHORT_LABEL_KEY[evStat])
    return value > 0 ? `+${formatNumber(value, language)} ${shortStat}` : `${formatNumber(0, language)} ${shortStat}`
  }
  if (sort === 'gender-ratio') {
    if (value === -1) return t('pokedex.gender.genderless')
    if (value === 0) return t('pokedex.gender.maleOnly')
    if (value === 8) return t('pokedex.gender.femaleOnly')
    const femalePercent = (value / 8) * 100
    const malePercent = 100 - femalePercent
    return `${formatDecimal(malePercent, language, 1)}% ♂ / ${formatDecimal(femalePercent, language, 1)}% ♀`
  }
  return formatNumber(value, language)
}

export function formatPokemonSortMetric(
  sort: PokemonSortKey,
  value: number | undefined,
  t: Translate,
  language: Language,
): FormattedSortMetric | undefined {
  if (!pokemonSortNeedsDetails(sort)) return undefined
  return {
    label: pokemonSortMetricLabel(sort, t),
    value: formatPokemonSortMetricValue(sort, value, t, language),
  }
}
