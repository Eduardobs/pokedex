import { Search, Sparkles } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { ErrorState } from '../components/ErrorState'
import { EmptyState, InlineRetryError } from '../components/FeedbackState'
import { GenderDifferenceCard } from '../components/GenderDifferenceCard'
import { CardSkeleton } from '../components/Loading'
import { PageHeader } from '../components/PageHeader'
import { PokemonCatalogFilters } from '../components/PokemonCatalogFilters'
import { useLanguage } from '../contexts/LanguageContext'
import { useGenderDifferenceCatalog, useGenderDifferenceSprites } from '../hooks/useGenderDifferences'
import { useInfiniteScroll } from '../hooks/useInfiniteScroll'
import { usePokemonCatalogControls } from '../hooks/usePokemonCatalogControls'
import { usePokemonCatalogDetails } from '../hooks/usePokemonCatalogDetails'
import { formatNumber, normalizeSearchText, prettyName } from '../lib/api'
import {
  filterPokemonCatalogMetadata,
  formatPokemonSortMetric,
  pokemonSearchSuggestions,
} from '../lib/pokemon-directory'
import { getPokemonSortValue, sortPokemonList } from '../lib/pokemon-sort'
import type { PokemonListItem } from '../types'

const PAGE_SIZE = 24

export function GenderDifferencesPage() {
  const { language, t } = useLanguage()
  const location = useLocation()
  const {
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
    visibleCount,
    setVisibleCount,
    updateSearchParam,
    clearSearchParams,
  } = usePokemonCatalogControls(PAGE_SIZE)
  const shiny = searchParams.get('shiny') === '1'
  const { rarity, sorting } = usePokemonCatalogDetails({
    hasRarityFilter,
    region: 'all',
    sort,
    evYield,
    genderRatio,
  })
  const rarityDetails = rarity.data
  const pokemonDetails = useMemo(() => sorting.data ?? {}, [sorting.data])
  const sortingDetails = sorting.loading
  const sortError = sorting.error
  const rarityError = rarity.error

  const { data: catalog, loading, error, retry } = useGenderDifferenceCatalog()

  const hasSortMetadataFilter = evYield !== 'all' || genderRatio !== 'all'

  const scopedEntries = useMemo(() => {
    const base = catalog ?? []
    const byTypeAndRegion = base.filter((entry) => {
      if (region !== 'all' && entry.region !== region) return false
      if (types.length > 0 && !types.every((type) => entry.types.includes(type))) return false
      return true
    })
    if (!hasRarityFilter && group === 'all' && !hasSortMetadataFilter) return byTypeAndRegion
    const mapped = byTypeAndRegion.map((entry) => ({ name: entry.pokemonName, entry }))
    return filterPokemonCatalogMetadata(mapped, {
      region: 'all',
      regionDetails: null,
      legendary,
      mythical,
      baby,
      rarityDetails,
      group,
      evYield,
      genderRatio,
      sortDetails: sorting.data,
    }).map(({ entry }) => entry)
  }, [
    baby,
    catalog,
    evYield,
    genderRatio,
    group,
    hasRarityFilter,
    hasSortMetadataFilter,
    legendary,
    mythical,
    rarityDetails,
    region,
    sorting.data,
    types,
  ])

  const normalizedQuery = normalizeSearchText(deferredQuery)
  const numericQuery = normalizedQuery.replace(/^#/, '')
  const filteredEntries = useMemo(() => {
    if (!normalizedQuery) return scopedEntries
    return scopedEntries.filter(
      (entry) =>
        String(entry.id) === numericQuery ||
        String(entry.id).padStart(4, '0') === numericQuery ||
        normalizeSearchText(entry.speciesName).includes(normalizedQuery) ||
        normalizeSearchText(entry.pokemonName).includes(normalizedQuery),
    )
  }, [normalizedQuery, numericQuery, scopedEntries])

  const suggestions = useMemo(
    () =>
      pokemonSearchSuggestions(
        scopedEntries.map((entry) => ({
          id: entry.id,
          name: entry.speciesName,
          pokemonName: entry.pokemonName,
        })),
        deferredQuery,
        (item) => [item.name, item.pokemonName],
      ),
    [deferredQuery, scopedEntries],
  )

  const sortedEntries = useMemo(() => {
    const byPokemonName = new Map(filteredEntries.map((entry) => [entry.pokemonName, entry]))
    const listItems: PokemonListItem[] = filteredEntries.map((entry) => ({
      id: entry.id,
      name: entry.pokemonName,
      url: '',
    }))
    return sortPokemonList(listItems, sort, direction, pokemonDetails, language).map((item) =>
      byPokemonName.get(item.name)!,
    )
  }, [direction, filteredEntries, language, pokemonDetails, sort])

  const visible = useMemo(() => sortedEntries.slice(0, visibleCount), [sortedEntries, visibleCount])
  const visiblePokemonNames = useMemo(() => visible.map((entry) => entry.pokemonName), [visible])
  const spritesState = useGenderDifferenceSprites(visiblePokemonNames)

  const hasMore = visibleCount < sortedEntries.length
  const totalFiltered = sortedEntries.length
  const loadMore = useCallback(() => {
    if (loading || sortingDetails || spritesState.loading || !hasMore) return
    setVisibleCount((count) => Math.min(count + PAGE_SIZE, totalFiltered))
  }, [hasMore, loading, setVisibleCount, sortingDetails, spritesState.loading, totalFiltered])

  const sentinelRef = useInfiniteScroll<HTMLDivElement>({
    enabled: hasMore && !loading && !sortingDetails && !spritesState.loading,
    onLoadMore: loadMore,
    observationKey: visibleCount,
    rootMargin: '300px',
  })

  const changeQuery = (value: string) => updateSearchParam('q', value)
  const changeSort = (value: typeof sort) => updateSearchParam('sort', value, 'number')
  const changeDirection = (value: typeof direction) => updateSearchParam('order', value, 'asc')
  const changeRegion = (value: string) => updateSearchParam('region', value, 'all')
  const changeRarityFilter = (filter: 'legendary' | 'mythical' | 'baby', checked: boolean) =>
    updateSearchParam(filter, checked ? 'true' : '')
  const changeShiny = (next: boolean) => updateSearchParam('shiny', next ? '1' : '')

  const hasResultFilter = Boolean(
    query || types.length > 0 || region !== 'all' || hasRarityFilter || group !== 'all' || hasSortMetadataFilter,
  )
  const hasActiveFilters = hasResultFilter || sort !== 'number' || direction !== 'asc' || shiny
  const isRarityPending = hasRarityFilter && !rarityDetails && rarity.loading
  const isSortMetadataPending = hasSortMetadataFilter && !sorting.data && sorting.loading
  const isFilterPending = isRarityPending || isSortMetadataPending

  if (loading) {
    return (
      <section className="page content-width catalog-page gender-diff-page">
        <PageHeader
          eyebrow={
            <>
              <Sparkles size={14} aria-hidden="true" /> {t('genderDifferences.eyebrow')}
            </>
          }
          title={t('genderDifferences.title')}
          description={t('genderDifferences.loading')}
        />
        <CardSkeleton count={8} />
      </section>
    )
  }

  if (error || !catalog) {
    return (
      <ErrorState
        title={t('genderDifferences.unavailable')}
        message={t('genderDifferences.unavailableDesc')}
        retry={retry}
      />
    )
  }

  return (
    <section className="page content-width catalog-page gender-diff-page">
      <PageHeader
        eyebrow={
          <>
            <Sparkles size={14} aria-hidden="true" /> {t('genderDifferences.eyebrow')}
          </>
        }
        title={t('genderDifferences.title')}
        description={t('genderDifferences.description')}
        aside={
          <div className="result-count" aria-live="polite">
            <b>
              {isFilterPending ? '…' : formatNumber(hasResultFilter ? sortedEntries.length : catalog.length, language)}
            </b>
            <span>{hasResultFilter ? t('genderDifferences.resultsLabel') : t('genderDifferences.speciesCount')}</span>
          </div>
        }
      />

      <PokemonCatalogFilters
        idPrefix="gender-diff"
        query={query}
        searchLabel={t('genderDifferences.searchLabel')}
        suggestions={suggestions.map((item) => ({
          id: item.id,
          name: item.name,
          label: prettyName(item.name),
        }))}
        onQueryChange={changeQuery}
        types={types}
        typeHelp={t('pokedex.type.help')}
        onTypeChange={selectType}
        region={region}
        onRegionChange={changeRegion}
        regionPending={false}
        sort={sort}
        onSortChange={changeSort}
        direction={direction}
        onDirectionChange={changeDirection}
        sorting={sortingDetails}
        sortError={sortError}
        legendary={legendary}
        mythical={mythical}
        baby={baby}
        onRarityChange={changeRarityFilter}
        rarityPending={isRarityPending}
        group={group}
        onGroupChange={selectGroup}
        evYield={evYield}
        onEvYieldChange={selectEvYield}
        genderRatio={genderRatio}
        onGenderRatioChange={selectGenderRatio}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearSearchParams}
        shiny={shiny}
        onShinyChange={changeShiny}
      />

      {spritesState.error && (
        <InlineRetryError
          message={t('genderDifferences.spritesError')}
          retryLabel={t('common.retry')}
          onRetry={spritesState.retry}
        />
      )}

      {isFilterPending ? (
        <CardSkeleton count={8} />
      ) : rarityError && hasRarityFilter && !rarityDetails ? (
        <InlineRetryError message={t('pokedex.rarity.error')} retryLabel={t('common.retry')} onRetry={rarity.retry} />
      ) : sortError && hasSortMetadataFilter && !sorting.data ? (
        <InlineRetryError message={t('pokedex.sort.error')} retryLabel={t('common.retry')} onRetry={sorting.retry} />
      ) : visible.length > 0 ? (
        <div className="gender-diff-grid">
          {visible.map((entry) => {
            const value = getPokemonSortValue(pokemonDetails[entry.pokemonName], sort)
            const sortMetric = sorting.data ? formatPokemonSortMetric(sort, value, t, language) : undefined
            return (
              <GenderDifferenceCard
                key={entry.id}
                entry={entry}
                sprites={spritesState.data[entry.pokemonName]}
                spritesLoading={spritesState.loading}
                spritesError={Boolean(spritesState.error)}
                onRetrySprites={spritesState.retry}
                globalShiny={shiny}
                catalogSearch={location.search}
                sortMetric={sortMetric}
              />
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={<Search />}
          title={t('genderDifferences.emptyTitle')}
          description={t('genderDifferences.emptyDescription')}
        >
          <button type="button" className="button secondary" onClick={clearSearchParams}>
            {t('genderDifferences.clearFilters')}
          </button>
        </EmptyState>
      )}

      {hasMore && !isFilterPending && (
        <div className="infinite-loader" ref={sentinelRef} role="status" aria-live="polite">
          <span className="pokeball-spinner" />
          <button type="button" onClick={loadMore} disabled={sortingDetails || spritesState.loading}>
            {t('genderDifferences.loadMore')}
          </button>
        </div>
      )}
      {!hasMore && visible.length > PAGE_SIZE && <p className="end-of-list">{t('genderDifferences.end')}</p>}
    </section>
  )
}
