import type { Pokemon, PokemonListItem } from '../types'
import { normalizeSearchText } from './api'

export type PokemonSortDetails = Pick<Pokemon, 'stats'>

export type PokemonSortKey =
  'number' | 'name' | 'total' | 'hp' | 'attack' | 'defense' | 'special-attack' | 'special-defense' | 'speed'

export type PokemonSortDirection = 'asc' | 'desc'

export const pokemonSortNeedsDetails = (sort: PokemonSortKey) => sort !== 'number' && sort !== 'name'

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
