import { useCallback, useDeferredValue, useState } from 'react'
import { parsePokemonSpecialGroup, type PokemonSpecialGroup } from '../data/pokemon-special-groups'
import type { PokemonRegion } from '../lib/pokemon-catalog'
import {
  isPokemonEvFilter,
  isPokemonGenderRatioFilter,
  isPokemonRegion,
  parsePokemonTypes,
  POKEMON_SORT_KEYS,
  togglePokemonType,
  type PokemonEvFilter,
  type PokemonGenderRatioFilter,
  type PokemonType,
} from '../lib/pokemon-directory'
import type { PokemonSortDirection, PokemonSortKey } from '../lib/pokemon-sort'
import { useSearchParamUpdater } from './useSearchParamUpdater'

export type PokedexViewMode = 'grid' | 'evolution-line'

export function parsePokedexViewMode(value: string | null): PokedexViewMode {
  return value === 'evolution-line' ? 'evolution-line' : 'grid'
}

export function usePokemonCatalogControls(pageSize: number) {
  const [visibleCount, setVisibleCount] = useState(pageSize)
  const [shiny, setShiny] = useState(false)
  const resetPagination = useCallback(() => setVisibleCount(pageSize), [pageSize])
  const { searchParams, updateSearchParam, clearSearchParams } = useSearchParamUpdater(resetPagination)

  const query = (searchParams.get('q') ?? '').slice(0, 100)
  const deferredQuery = useDeferredValue(query)
  const types = parsePokemonTypes(searchParams.get('type'))
  const selectType = (type: PokemonType | 'all') =>
    updateSearchParam('type', type === 'all' ? '' : togglePokemonType(types, type).join(','))
  const requestedRegion = searchParams.get('region') ?? 'all'
  const region: PokemonRegion | 'all' = isPokemonRegion(requestedRegion) ? requestedRegion : 'all'
  const requestedSort = searchParams.get('sort') as PokemonSortKey | null
  const sort = requestedSort && POKEMON_SORT_KEYS.includes(requestedSort) ? requestedSort : 'number'
  const direction: PokemonSortDirection = searchParams.get('order') === 'desc' ? 'desc' : 'asc'
  const legendary = searchParams.get('legendary') === 'true'
  const mythical = searchParams.get('mythical') === 'true'
  const baby = searchParams.get('baby') === 'true'
  const hasRarityFilter = legendary || mythical || baby
  const group = parsePokemonSpecialGroup(searchParams.get('group'))
  const selectGroup = (nextGroup: PokemonSpecialGroup | 'all') =>
    updateSearchParam('group', nextGroup, 'all', { replace: false })
  const requestedEv = searchParams.get('ev') ?? 'all'
  const evYield: PokemonEvFilter = isPokemonEvFilter(requestedEv) ? requestedEv : 'all'
  const selectEvYield = (nextEv: PokemonEvFilter) => updateSearchParam('ev', nextEv, 'all')
  const requestedGender = searchParams.get('gender') ?? 'all'
  const genderRatio: PokemonGenderRatioFilter = isPokemonGenderRatioFilter(requestedGender) ? requestedGender : 'all'
  const selectGenderRatio = (nextGender: PokemonGenderRatioFilter) => updateSearchParam('gender', nextGender, 'all')
  const view = parsePokedexViewMode(searchParams.get('view'))
  const selectView = (nextView: PokedexViewMode) => updateSearchParam('view', nextView, 'grid', { replace: false })

  return {
    searchParams,
    query,
    deferredQuery,
    types,
    selectType,
    region,
    sort,
    direction,
    legendary,
    mythical,
    baby,
    hasRarityFilter,
    group,
    selectGroup,
    evYield,
    selectEvYield,
    genderRatio,
    selectGenderRatio,
    view,
    selectView,
    visibleCount,
    setVisibleCount,
    shiny,
    setShiny,
    updateSearchParam,
    clearSearchParams,
  }
}
