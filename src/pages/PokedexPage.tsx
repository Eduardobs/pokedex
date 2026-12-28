import { parseApiList } from '../lib/rest-validation'
import {
  Bone,
  Clock,
  Crown,
  Filter,
  GitCompareArrows,
  Layers3,
  Orbit,
  Search,
  SlidersHorizontal,
  Sprout,
} from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EvolutionLineCard } from '../components/EvolutionLineCard'
import { EmptyState, InlineRetryError } from '../components/FeedbackState'
import { CardSkeleton } from '../components/Loading'
import { PageHeader } from '../components/PageHeader'
import { PokemonCatalogFilters } from '../components/PokemonCatalogFilters'
import { PokemonCard, type PokemonCardGroupBadge } from '../components/PokemonCard'
import { useLanguage } from '../contexts/LanguageContext'
import {
  GENERATION_ROMAN,
  getConvergentEntry,
  getFossilEntry,
  getParadoxEntry,
  getPseudoLegendaryEntry,
  getSpecialGroupCount,
  getStarterEntry,
  getUltraBeastEntry,
  groupStartersByGeneration,
  isParadoxGroup,
  type PokemonSpecialGroup,
} from '../data/pokemon-special-groups'
import type { Translate } from '../i18n/types'
import { useApi } from '../hooks/useApi'
import { useEvolutionChainsBatch, usePokemonEvolutionIndex } from '../hooks/useEvolutionLines'
import { useInfiniteScroll } from '../hooks/useInfiniteScroll'
import { usePokemonCatalogControls } from '../hooks/usePokemonCatalogControls'
import { usePokemonCatalogDetails } from '../hooks/usePokemonCatalogDetails'
import { usePokemonCardDetails } from '../hooks/usePokemonCardDetails'
import { usePokemonTypeFilter } from '../hooks/usePokemonTypeFilter'
import { formatNumber, pokemonListItems, prettyName } from '../lib/api'
import { EVOLUTION_LINE_PAGE_SIZE, filterAndSortEvolutionFamilies } from '../lib/evolution-line-catalog'
import {
  filterPokemonCatalogMetadata,
  formatPokemonSortMetric,
  pokemonSearchSuggestions,
} from '../lib/pokemon-directory'
import { filterPokemonList, getPokemonSortValue, sortPokemonList } from '../lib/pokemon-sort'
import { POKEMON_CATALOG_LIMIT } from '../config/app'
import type { ApiList, PokemonListItem } from '../types'

const LIMIT = 24

function SpecialGroupIcon({ group, size }: { group: PokemonSpecialGroup; size: number }) {
  switch (group) {
    case 'starter':
      return <Sprout size={size} />
    case 'pseudo-legendary':
      return <Crown size={size} />
    case 'ultra-beast':
      return <Orbit size={size} />
    case 'paradox':
    case 'paradox-past':
    case 'paradox-future':
      return <Clock size={size} />
    case 'fossil':
      return <Bone size={size} />
    case 'convergent':
      return <GitCompareArrows size={size} />
  }
}

function pokemonGroupBadge(
  name: string,
  group: PokemonSpecialGroup | 'all',
  t: Translate,
): PokemonCardGroupBadge | undefined {
  if (group === 'all') return undefined
  if (group === 'starter') {
    const entry = getStarterEntry(name)
    if (!entry) return undefined
    return {
      label: t('pokedex.group.starterBadge', {
        roman: GENERATION_ROMAN[entry.generation],
        region: t(`pokedex.region.${entry.region}`),
      }),
      tone: 'starter',
    }
  }
  if (group === 'pseudo-legendary') {
    const entry = getPseudoLegendaryEntry(name)
    if (!entry) return undefined
    return { label: t('pokedex.group.pseudoBadge'), tone: 'pseudo' }
  }
  if (group === 'ultra-beast') {
    const entry = getUltraBeastEntry(name)
    if (!entry) return undefined
    return { label: entry.code, tone: 'ultra-beast' }
  }
  if (isParadoxGroup(group)) {
    const entry = getParadoxEntry(name)
    if (!entry) return undefined
    return {
      label: t(entry.era === 'past' ? 'pokedex.group.paradoxEra.past' : 'pokedex.group.paradoxEra.future'),
      tone: entry.era === 'past' ? 'paradox-past' : 'paradox-future',
    }
  }
  if (group === 'fossil') {
    const entry = getFossilEntry(name)
    if (!entry) return undefined
    const fossilNames = entry.fossils.map((item) => t(`pokedex.fossil.${item}`)).join(' + ')
    return {
      label: fossilNames,
      title: t('pokedex.group.fossilTooltip', { item: fossilNames }),
      tone: 'fossil',
    }
  }
  const entry = getConvergentEntry(name)
  if (!entry) return undefined
  const counterpartName = prettyName(entry.counterpart)
  return {
    label: t('pokedex.group.convergentBadge', { name: counterpartName }),
    title: t('pokedex.group.convergentTooltip', { name: counterpartName }),
    tone: 'convergent',
  }
}

export function PokedexPage() {
  const { language, t } = useLanguage()
  const [groupStartersByGen, setGroupStartersByGen] = useState(true)
  const [showMatchesOnly, setShowMatchesOnly] = useState(false)
  const {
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
  } = usePokemonCatalogControls(LIMIT)
  const isEvolutionLineView = view === 'evolution-line'
  const { rarity, regions, sorting } = usePokemonCatalogDetails({
    hasRarityFilter,
    region,
    sort,
    evYield,
    genderRatio,
  })
  const rarityDetails = rarity.data
  const regionDetails = regions.data
  const pokemonDetails = useMemo(() => sorting.data ?? {}, [sorting.data])
  const sortingDetails = sorting.loading
  const sortError = sorting.error
  const rarityError = rarity.error
  const regionError = regions.error
  const list = useApi<ApiList>(types.length ? null : `pokemon?limit=${POKEMON_CATALOG_LIMIT}&offset=0`, parseApiList)
  const typeFilter = usePokemonTypeFilter(types)
  const { loading, error, retry } = types.length ? typeFilter : list
  const resources = types.length ? typeFilter.data : list.data?.results
  const catalog = useMemo<PokemonListItem[]>(() => pokemonListItems(resources ?? []), [resources])
  const scopedCatalog = useMemo(
    () =>
      filterPokemonCatalogMetadata(catalog, {
        region,
        regionDetails,
        legendary,
        mythical,
        baby,
        rarityDetails,
        group,
        evYield,
        genderRatio,
        sortDetails: sorting.data,
      }),
    [
      catalog,
      evYield,
      genderRatio,
      group,
      legendary,
      mythical,
      baby,
      rarityDetails,
      region,
      regionDetails,
      sorting.data,
    ],
  )
  const filteredPokemon = useMemo(() => filterPokemonList(scopedCatalog, deferredQuery), [deferredQuery, scopedCatalog])
  const suggestions = useMemo(
    () => pokemonSearchSuggestions(scopedCatalog, deferredQuery),
    [deferredQuery, scopedCatalog],
  )
  const sortedPokemon = useMemo(
    () => sortPokemonList(filteredPokemon, sort, direction, pokemonDetails, language),
    [direction, filteredPokemon, language, pokemonDetails, sort],
  )
  const effectiveVisibleCount = group === 'starter' && groupStartersByGen ? Math.max(visibleCount, 27) : visibleCount
  const visiblePokemon = useMemo(
    () => sortedPokemon.slice(0, effectiveVisibleCount),
    [effectiveVisibleCount, sortedPokemon],
  )
  const starterGroups = useMemo(
    () => (group === 'starter' && groupStartersByGen ? groupStartersByGeneration(visiblePokemon) : []),
    [group, groupStartersByGen, visiblePokemon],
  )
  const visibleNames = useMemo(
    () => (isEvolutionLineView ? [] : visiblePokemon.map((pokemon) => pokemon.name)),
    [isEvolutionLineView, visiblePokemon],
  )
  const cardDetails = usePokemonCardDetails(visibleNames, 'pokemon')
  const evolutionIndex = usePokemonEvolutionIndex(isEvolutionLineView)
  const catalogNames = useMemo(() => new Set(catalog.map((pokemon) => pokemon.name)), [catalog])
  const matchedNames = useMemo(() => new Set(filteredPokemon.map((pokemon) => pokemon.name)), [filteredPokemon])
  const hasSortMetadataFilter = evYield !== 'all' || genderRatio !== 'all'
  const hasResultFilter = Boolean(
    query || types.length > 0 || region !== 'all' || hasRarityFilter || group !== 'all' || hasSortMetadataFilter,
  )
  const hasActiveFilters = hasResultFilter || sort !== 'number' || direction !== 'asc'
  const evolutionFamilies = useMemo(
    () =>
      isEvolutionLineView && evolutionIndex.data
        ? filterAndSortEvolutionFamilies({
            families: evolutionIndex.data.families,
            catalogNames,
            matchedNames,
            hasFilter: hasResultFilter,
            sort,
            direction,
            details: pokemonDetails,
            locale: language,
          })
        : [],
    [
      catalogNames,
      direction,
      evolutionIndex.data,
      hasResultFilter,
      isEvolutionLineView,
      language,
      matchedNames,
      pokemonDetails,
      sort,
    ],
  )
  const visibleFamilyCount = Math.max(
    EVOLUTION_LINE_PAGE_SIZE,
    Math.ceil(visibleCount / (LIMIT / EVOLUTION_LINE_PAGE_SIZE)),
  )
  const visibleFamilies = useMemo(
    () => evolutionFamilies.slice(0, visibleFamilyCount),
    [evolutionFamilies, visibleFamilyCount],
  )
  const visibleChainIds = useMemo(
    () => visibleFamilies.map(({ family }) => family.chainId).filter((id): id is number => id !== null),
    [visibleFamilies],
  )
  const evolutionChains = useEvolutionChainsBatch(visibleChainIds, isEvolutionLineView)
  const total = catalog.length
  const hasMore = isEvolutionLineView
    ? visibleFamilyCount < evolutionFamilies.length
    : effectiveVisibleCount < sortedPokemon.length
  const isPaginationBusy =
    loading ||
    sortingDetails ||
    (isEvolutionLineView ? evolutionIndex.loading || evolutionChains.loading : cardDetails.loading)

  const loadMore = useCallback(() => {
    if (isPaginationBusy || !hasMore) return
    if (isEvolutionLineView) {
      setVisibleCount((current) => current + LIMIT)
      return
    }
    setVisibleCount((current) => Math.min(current + LIMIT, sortedPokemon.length))
  }, [hasMore, isEvolutionLineView, isPaginationBusy, setVisibleCount, sortedPokemon.length])

  const loadMoreRef = useInfiniteScroll<HTMLDivElement>({
    enabled: hasMore && !isPaginationBusy,
    onLoadMore: loadMore,
    observationKey: visibleCount,
  })

  const changeQuery = (value: string) => updateSearchParam('q', value)
  const changeSort = (value: typeof sort) => updateSearchParam('sort', value, 'number')
  const changeDirection = (value: typeof direction) => updateSearchParam('order', value, 'asc')
  const changeRegion = (value: string) => updateSearchParam('region', value, 'all')
  const changeRarityFilter = (filter: 'legendary' | 'mythical' | 'baby', checked: boolean) =>
    updateSearchParam(filter, checked ? 'true' : '')

  const isRarityPending = hasRarityFilter && !rarityDetails && rarity.loading
  const isRegionPending = region !== 'all' && !regionDetails && regions.loading
  const isSortMetadataPending = hasSortMetadataFilter && !sorting.data && sorting.loading
  const isEvolutionIndexPending = isEvolutionLineView && !evolutionIndex.data && evolutionIndex.loading
  const isFilterPending = isRarityPending || isRegionPending || isSortMetadataPending || isEvolutionIndexPending
  const groupCatalogTotal = group !== 'all' ? getSpecialGroupCount(group) : 0
  const hasAdditionalFiltersWithGroup = Boolean(
    query || types.length > 0 || region !== 'all' || hasRarityFilter || hasSortMetadataFilter,
  )

  const renderPokemonCard = (pokemon: PokemonListItem) => {
    const value = getPokemonSortValue(pokemonDetails[pokemon.name], sort)
    const sortMetric = sorting.data ? formatPokemonSortMetric(sort, value, t, language) : undefined
    return (
      <PokemonCard
        key={pokemon.name}
        id={pokemon.id}
        name={pokemon.name}
        details={cardDetails.data[pokemon.name]}
        loadError={Boolean(cardDetails.error && !cardDetails.data[pokemon.name])}
        onRetry={cardDetails.retry}
        sortMetric={sortMetric}
        groupBadge={pokemonGroupBadge(pokemon.name, group, t)}
        shiny={shiny}
      />
    )
  }

  return (
    <section className="page content-width catalog-page">
      <PageHeader
        eyebrow={t('pokedex.eyebrow')}
        title={t('pokedex.title')}
        description={t('pokedex.description')}
        aside={
          <div className="result-count" aria-live="polite">
            <b>
              {isFilterPending
                ? '…'
                : formatNumber(
                    isEvolutionLineView ? evolutionFamilies.length : hasResultFilter ? filteredPokemon.length : total,
                    language,
                  )}
            </b>
            <span>
              {isEvolutionLineView
                ? t('pokedex.evolutionLine.familiesLabel')
                : hasResultFilter
                  ? t('pokedex.results')
                  : t('pokedex.registered')}
            </span>
          </div>
        }
      />
      <PokemonCatalogFilters
        idPrefix="pokemon"
        query={query}
        searchLabel={t('pokedex.filter')}
        suggestions={suggestions.map((pokemon) => ({
          id: pokemon.id,
          name: pokemon.name,
          label: prettyName(pokemon.name),
        }))}
        onQueryChange={changeQuery}
        types={types}
        typeHelp={t('pokedex.type.help')}
        onTypeChange={selectType}
        region={region}
        onRegionChange={changeRegion}
        regionPending={isRegionPending}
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
        view={view}
        onViewChange={selectView}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearSearchParams}
        shiny={shiny}
        onShinyChange={setShiny}
        extraStatus={
          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
            <Link className="button secondary" to="/advanced-search">
              <SlidersHorizontal size={16} aria-hidden="true" />
              {t('advancedSearch.openFromPokedex')}
            </Link>
          </div>
        }
      />
      {group !== 'all' && (
        <div className="special-group-banner" role="region" aria-label={t(`pokedex.group.${group}`)}>
          <div className="special-group-banner-copy">
            <span className="special-group-banner-icon" aria-hidden="true">
              <SpecialGroupIcon group={group} size={18} />
            </span>
            <div>
              <div className="special-group-banner-title">
                <h2>{t(`pokedex.group.${group}`)}</h2>
                <span className="special-group-count-badge">
                  {isFilterPending
                    ? '…'
                    : hasAdditionalFiltersWithGroup
                      ? t('pokedex.group.filteredCount', {
                          visible: formatNumber(filteredPokemon.length, language),
                          total: formatNumber(groupCatalogTotal, language),
                        })
                      : filteredPokemon.length === 1
                        ? t('pokedex.group.countOne')
                        : t('pokedex.group.countMany', { count: formatNumber(filteredPokemon.length, language) })}
                </span>
              </div>
              <p>{t(`pokedex.group.${group}.desc`)}</p>
            </div>
          </div>
          {group === 'starter' && (
            <button
              type="button"
              className={`special-group-view-toggle${groupStartersByGen ? ' active' : ''}`}
              aria-pressed={groupStartersByGen}
              onClick={() => setGroupStartersByGen((current) => !current)}
            >
              <Layers3 size={15} aria-hidden="true" />
              <span>{t('pokedex.group.groupByGeneration')}</span>
            </button>
          )}
          {isParadoxGroup(group) && (
            <div className="paradox-era-filter" role="group" aria-label={t('pokedex.group.paradoxEra.label')}>
              {(
                [
                  ['paradox', 'pokedex.group.paradoxEra.all'],
                  ['paradox-past', 'pokedex.group.paradoxEra.past'],
                  ['paradox-future', 'pokedex.group.paradoxEra.future'],
                ] as const
              ).map(([value, labelKey]) => (
                <button
                  key={value}
                  type="button"
                  className={`paradox-era-chip era-${value}${group === value ? ' active' : ''}`}
                  aria-pressed={group === value}
                  onClick={() => selectGroup(value)}
                >
                  {t(labelKey)}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {(loading && !catalog.length) || isFilterPending ? (
        <CardSkeleton count={12} />
      ) : regionError && region !== 'all' && !regionDetails ? (
        <InlineRetryError message={t('pokedex.region.error')} retryLabel={t('common.retry')} onRetry={regions.retry} />
      ) : rarityError && hasRarityFilter && !rarityDetails ? (
        <InlineRetryError message={t('pokedex.rarity.error')} retryLabel={t('common.retry')} onRetry={rarity.retry} />
      ) : sortError && hasSortMetadataFilter && !sorting.data ? (
        <InlineRetryError message={t('pokedex.sort.error')} retryLabel={t('common.retry')} onRetry={sorting.retry} />
      ) : isEvolutionLineView && evolutionIndex.error && !evolutionIndex.data ? (
        <InlineRetryError
          message={t('pokedex.evolutionLine.indexError')}
          retryLabel={t('common.retry')}
          onRetry={evolutionIndex.retry}
        />
      ) : error && !catalog.length ? (
        <InlineRetryError message={t('pokedex.loadError')} retryLabel={t('common.retry')} onRetry={retry} />
      ) : isEvolutionLineView ? (
        visibleFamilies.length ? (
          <>
            {hasResultFilter && (
              <div className="evolution-lines-toolbar" role="region" aria-label={t('pokedex.evolutionLine.filterBar')}>
                <div className="evolution-lines-toolbar-copy">
                  <Filter size={15} aria-hidden="true" />
                  <span>
                    {t('pokedex.evolutionLine.filterSummary', {
                      families: formatNumber(evolutionFamilies.length, language),
                      pokemon: formatNumber(filteredPokemon.length, language),
                    })}
                  </span>
                </div>
                <button
                  type="button"
                  className={`evolution-lines-matches-toggle${showMatchesOnly ? ' active' : ''}`}
                  aria-pressed={showMatchesOnly}
                  onClick={() => setShowMatchesOnly((current) => !current)}
                >
                  {t('pokedex.evolutionLine.showMatchesOnly')}
                </button>
              </div>
            )}
            <div className="evolution-lines-list">
              {visibleFamilies.map(({ family, matchedNames: familyMatches, sortMetricValue }) => (
                <EvolutionLineCard
                  key={family.key}
                  family={family}
                  chain={family.chainId !== null ? (evolutionChains.data[family.chainId] ?? null) : null}
                  chainLoading={evolutionChains.loading}
                  chainError={Boolean(family.chainId !== null && evolutionChains.failedIds[family.chainId])}
                  onRetryChain={evolutionChains.retry}
                  matchedNames={familyMatches}
                  hasFilter={hasResultFilter}
                  showMatchesOnly={showMatchesOnly}
                  shiny={shiny}
                  sortMetric={sorting.data ? formatPokemonSortMetric(sort, sortMetricValue, t, language) : undefined}
                />
              ))}
            </div>
          </>
        ) : (
          <EmptyState icon={<Search />} title={t('pokedex.empty')} description={t('pokedex.tryAnother')}>
            <button className="button secondary" onClick={clearSearchParams}>
              {t('ui.resetResults')}
            </button>
          </EmptyState>
        )
      ) : visiblePokemon.length ? (
        group === 'starter' && groupStartersByGen ? (
          <div className="starter-generations-list">
            {starterGroups.map(({ generation, region: starterRegion, items }) => (
              <section key={generation} className="starter-generation-section">
                <header className="starter-generation-header">
                  <h3>
                    {t('pokedex.group.generationHeading', {
                      roman: GENERATION_ROMAN[generation],
                      region: t(`pokedex.region.${starterRegion}`),
                    })}
                  </h3>
                  <span>{formatNumber(items.length, language)}</span>
                </header>
                <div className="pokemon-grid">{items.map(renderPokemonCard)}</div>
              </section>
            ))}
          </div>
        ) : (
          <div className="pokemon-grid">{visiblePokemon.map(renderPokemonCard)}</div>
        )
      ) : (
        <EmptyState icon={<Search />} title={t('pokedex.empty')} description={t('pokedex.tryAnother')}>
          <button className="button secondary" onClick={clearSearchParams}>
            {t('ui.resetResults')}
          </button>
        </EmptyState>
      )}
      {hasMore && (
        <div ref={loadMoreRef} className="infinite-loader" role="status" aria-live="polite">
          <span className="pokeball-spinner" />
          <button onClick={loadMore} disabled={isPaginationBusy}>
            {loading || (isEvolutionLineView && evolutionChains.loading)
              ? t('pokedex.loadingMore')
              : sortingDetails
                ? t('pokedex.sort.loading')
                : t('pokedex.loadMore')}
          </button>
        </div>
      )}
      {!hasMore && (isEvolutionLineView ? visibleFamilies.length > 0 : visiblePokemon.length > 0) && (
        <p className="end-of-list">{t('pokedex.end')}</p>
      )}
    </section>
  )
}
