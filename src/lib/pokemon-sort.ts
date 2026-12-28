import type { Pokemon, PokemonListItem } from '../types'
import { normalizeSearchText } from './api'

export const POKEMON_STAT_KEYS = ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed'] as const

export type PokemonStatKey = (typeof POKEMON_STAT_KEYS)[number]

export type PokemonEvSortKey =
  'ev-total' | 'ev-hp' | 'ev-attack' | 'ev-defense' | 'ev-special-attack' | 'ev-special-defense' | 'ev-speed'

export type PokemonSortDetails = Pick<Pokemon, 'stats'> & {
  height?: number | null
  weight?: number | null
  baseExperience?: number | null
  captureRate?: number | null
  baseHappiness?: number | null
  genderRate?: number | null
}

export type PokemonSortKey =
  | 'number'
  | 'name'
  | 'total'
  | PokemonStatKey
  | 'height'
  | 'weight'
  | 'base-experience'
  | 'capture-rate'
  | 'base-happiness'
  | PokemonEvSortKey
  | 'gender-ratio'

export type PokemonSortDirection = 'asc' | 'desc'

export const pokemonSortNeedsDetails = (sort: PokemonSortKey) => sort !== 'number' && sort !== 'name'

const EV_SORT_STAT_MAP: Readonly<Record<Exclude<PokemonEvSortKey, 'ev-total'>, PokemonStatKey>> = {
  'ev-hp': 'hp',
  'ev-attack': 'attack',
  'ev-defense': 'defense',
  'ev-special-attack': 'special-attack',
  'ev-special-defense': 'special-defense',
  'ev-speed': 'speed',
}

export function getPokemonEvSortStat(sort: PokemonSortKey): PokemonStatKey | undefined {
  return sort in EV_SORT_STAT_MAP ? EV_SORT_STAT_MAP[sort as Exclude<PokemonEvSortKey, 'ev-total'>] : undefined
}

export function getPokemonEvYield(pokemon: PokemonSortDetails | undefined, stat: PokemonStatKey): number | undefined {
  if (!pokemon) return undefined
  return pokemon.stats.find((entry) => entry.stat.name === stat)?.effort
}

export function filterPokemonList(pokemon: PokemonListItem[], query: string): PokemonListItem[] {
  const normalizedQuery = normalizeSearchText(query)
  if (!normalizedQuery) return pokemon
  return pokemon.filter(
    (item) => normalizeSearchText(item.name).includes(normalizedQuery) || String(item.id) === normalizedQuery,
  )
}

export function getPokemonSortValue(pokemon: PokemonSortDetails | undefined, sort: PokemonSortKey): number | undefined {
  if (!pokemon || !pokemonSortNeedsDetails(sort)) return undefined
  if (sort === 'total') return pokemon.stats.reduce((total, stat) => total + stat.base_stat, 0)
  if (sort === 'height') return pokemon.height ?? undefined
  if (sort === 'weight') return pokemon.weight ?? undefined
  if (sort === 'base-experience') return pokemon.baseExperience ?? undefined
  if (sort === 'capture-rate') return pokemon.captureRate ?? undefined
  if (sort === 'base-happiness') return pokemon.baseHappiness ?? undefined
  if (sort === 'gender-ratio') return pokemon.genderRate ?? undefined
  if (sort === 'ev-total') return pokemon.stats.reduce((total, stat) => total + stat.effort, 0)
  const evStat = getPokemonEvSortStat(sort)
  if (evStat) return getPokemonEvYield(pokemon, evStat)
  return pokemon.stats.find((stat) => stat.stat.name === sort)?.base_stat
}

const collators = new Map<string, Intl.Collator>()

function nameCollator(locale: string) {
  let collator = collators.get(locale)
  if (!collator) {
    if (collators.size >= 16) collators.delete(collators.keys().next().value as string)
    collator = new Intl.Collator(locale, { sensitivity: 'base' })
    collators.set(locale, collator)
  }
  return collator
}

export function sortPokemonList(
  pokemon: PokemonListItem[],
  sort: PokemonSortKey,
  direction: PokemonSortDirection,
  details: Record<string, PokemonSortDetails>,
  locale: string,
  resolveLookupNames?: (entry: PokemonListItem) => readonly string[],
): PokemonListItem[] {
  const directionMultiplier = direction === 'asc' ? 1 : -1

  if (sort === 'number') return [...pokemon].sort((left, right) => (left.id - right.id) * directionMultiplier)
  if (sort === 'name') {
    const collator = nameCollator(locale)
    return [...pokemon].sort(
      (left, right) => collator.compare(left.name, right.name) * directionMultiplier || left.id - right.id,
    )
  }

  const values = new Map(
    pokemon.map((entry) => {
      const names = resolveLookupNames ? resolveLookupNames(entry) : [entry.name]
      const detail = names.map((name) => details[name]).find(Boolean)
      return [entry.name, getPokemonSortValue(detail, sort)]
    }),
  )
  return [...pokemon].sort((left, right) => {
    const leftValue = values.get(left.name)
    const rightValue = values.get(right.name)
    if (leftValue === undefined && rightValue === undefined) return left.id - right.id
    if (leftValue === undefined) return 1
    if (rightValue === undefined) return -1
    return (leftValue - rightValue) * directionMultiplier || left.id - right.id
  })
}
