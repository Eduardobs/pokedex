import { parseApiList } from '../lib/rest-validation'
import { ArrowRight, Crown, Globe2, Layers3, Leaf, Maximize2, Palette, Search, Sparkles, Swords } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState } from '../components/ErrorState'
import { EmptyState, InlineRetryError } from '../components/FeedbackState'
import { CardSkeleton } from '../components/Loading'
import { MegaEvolutionIcon } from '../components/MegaEvolutionIcon'
import { PageHeader } from '../components/PageHeader'
import { PokemonCatalogFilters } from '../components/PokemonCatalogFilters'
import { PokemonCard } from '../components/PokemonCard'
import { useLanguage } from '../contexts/LanguageContext'
import { useApi } from '../hooks/useApi'
import { useInfiniteScroll } from '../hooks/useInfiniteScroll'
import { usePokemonCatalogControls } from '../hooks/usePokemonCatalogControls'
import { usePokemonCatalogDetails } from '../hooks/usePokemonCatalogDetails'
import { usePokemonCardDetails } from '../hooks/usePokemonCardDetails'
import { usePokemonTypeFilter } from '../hooks/usePokemonTypeFilter'
import { formatNumber, idFromUrl, normalizeSearchText } from '../lib/api'
import {
  filterPokemonCatalogMetadata,
  formatPokemonSortMetric,
  pokemonSearchSuggestions,
} from '../lib/pokemon-directory'
import {
  classifyPokemonForm,
  FORM_CATEGORIES,
  formLabels,
  isFormCategory,
  type ClassifiedPokemonForm,
  type FormCategory,
} from '../lib/pokemon-forms'
import { getPokemonSortValue, sortPokemonList } from '../lib/pokemon-sort'
import type { ApiList, NamedResource, PokemonListItem } from '../types'

const PAGE_SIZE = 32
type SelectedCategory = 'all' | FormCategory

export function FormsPage() {
  const { language, t } = useLanguage()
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
    evYield,
    selectEvYield,
    genderRatio,
    selectGenderRatio,
    visibleCount,
    setVisibleCount,
    shiny,
    setShiny,
    updateSearchParam,
    clearSearchParams,
  } = usePokemonCatalogControls(PAGE_SIZE)
  const requestedCategory = searchParams.get('category')
  const category: SelectedCategory = isFormCategory(requestedCategory) ? requestedCategory : 'all'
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
  const { data, loading, error, retry } = useApi<ApiList>('pokemon-form?limit=2000&offset=0', parseApiList)
  const {
    data: speciesData,
    loading: speciesLoading,
    error: speciesError,
    retry: retrySpecies,
  } = useApi<ApiList>('pokemon-species?limit=2000&offset=0', parseApiList)
  const { data: typeData, loading: typeLoading, error: typeError, retry: retryType } = usePokemonTypeFilter(types)

  const categories: {
    value: SelectedCategory
    label: string
    description: string
    icon: typeof Sparkles | typeof MegaEvolutionIcon
  }[] = [
    { value: 'all', label: t('forms.all'), description: t('forms.allDesc'), icon: Layers3 },
    {
      value: 'regional',
      label: t('forms.regional'),
      description: t('forms.regionalDesc'),
      icon: Globe2,
    },
    {
      value: 'mega',
      label: t('forms.mega'),
      description: t('forms.megaDesc'),
      icon: MegaEvolutionIcon,
    },
    { value: 'gmax', label: t('forms.gmax'), description: t('forms.gmaxDesc'), icon: Maximize2 },
    { value: 'battle', label: t('forms.battle'), description: t('forms.battleDesc'), icon: Swords },
    { value: 'seasonal', label: t('forms.seasonal'), description: t('forms.seasonalDesc'), icon: Leaf },
    { value: 'cosmetic', label: t('forms.cosmetic'), description: t('forms.cosmeticDesc'), icon: Palette },
    { value: 'ancient', label: t('forms.ancient'), description: t('forms.ancientDesc'), icon: Crown },
  ]

  const nationalDex = useMemo(
    () => new Map(speciesData?.results.map((species) => [species.name, idFromUrl(species.url)]) ?? []),
    [speciesData],
  )
  const { grouped, specialForms, classifiedByName } = useMemo(() => {
    type IndexedForm = { resource: NamedResource; classified: ClassifiedPokemonForm; id: number }
    const groups: Record<FormCategory, IndexedForm[]> = {
      regional: [],
      mega: [],
      gmax: [],
      battle: [],
      seasonal: [],
      cosmetic: [],
      ancient: [],
    }
    const classifiedMap = new Map<string, ClassifiedPokemonForm>()
    data?.results.forEach((resource) => {
      if (classifiedMap.has(resource.name)) return
      const classified = classifyPokemonForm(resource.name)
      if (!classified) return
      const id = nationalDex.get(classified.baseName) ?? Number.MAX_SAFE_INTEGER
      groups[classified.category].push({ resource, classified, id })
      classifiedMap.set(resource.name, classified)
    })
    const byNationalDex = (left: IndexedForm, right: IndexedForm) =>
      left.id - right.id || left.resource.name.localeCompare(right.resource.name)
    FORM_CATEGORIES.forEach((key) => groups[key].sort(byNationalDex))
    const all = FORM_CATEGORIES.flatMap((key) => groups[key]).sort(byNationalDex)
    const groupedByCategory = Object.fromEntries(
      FORM_CATEGORIES.map((key) => [key, groups[key].map((entry) => ({ ...entry.resource, id: entry.id }))]),
    ) as Record<FormCategory, PokemonListItem[]>
    return {
      grouped: groupedByCategory,
      specialForms: all.map((entry) => ({ ...entry.resource, id: entry.id })),
      classifiedByName: classifiedMap,
    }
  }, [data, nationalDex])

  const resolveLookupNames = useCallback(
    (entry: { name: string }) => {
      const classified = classifiedByName.get(entry.name)
      if (!classified) return [entry.name]
      return [...new Set([entry.name, classified.lookupName, classified.baseName])]
    },
    [classifiedByName],
  )

  const selectedForms = category === 'all' ? specialForms : grouped[category]
  const typeNames = useMemo(() => new Set(typeData?.map((entry) => entry.name) ?? []), [typeData])
  const typedForms = useMemo<PokemonListItem[]>(
    () =>
      types.length > 0
        ? selectedForms.filter((resource) => {
            const classified = classifiedByName.get(resource.name)
            if (classified?.overrideTypes) {
              return types.every((selectedType) => classified.overrideTypes!.includes(selectedType))
            }
            const lookupName = classified?.lookupName ?? resource.name
            return typeNames.has(resource.name) || typeNames.has(lookupName)
          })
        : selectedForms,
    [classifiedByName, selectedForms, types, typeNames],
  )
  const filterableForms = useMemo(
    () =>
      filterPokemonCatalogMetadata(typedForms, {
        region,
        regionDetails,
        legendary,
        mythical,
        baby,
        rarityDetails,
        evYield,
        genderRatio,
        sortDetails: sorting.data,
        resolveLookupNames,
      }),
    [
      evYield,
      genderRatio,
      legendary,
      mythical,
      baby,
      rarityDetails,
      region,
      regionDetails,
      resolveLookupNames,
      sorting.data,
      typedForms,
    ],
  )
  const normalizedQuery = normalizeSearchText(deferredQuery)
  const formSearchValues = useMemo(() => {
    const map = new Map<string, readonly string[]>()
    for (const resource of filterableForms) {
      const classified = classifiedByName.get(resource.name)
      const labels = classified ? formLabels(resource.name, classified.category, t, language) : null
      map.set(resource.name, [resource.name, labels?.pokemon ?? '', labels?.variation ?? ''])
    }
    return map
  }, [classifiedByName, filterableForms, language, t])
  const filtered = useMemo(
    () =>
      !normalizedQuery
        ? filterableForms
        : filterableForms.filter((resource) => {
            const values = formSearchValues.get(resource.name) ?? [resource.name]
            return (
              String(resource.id) === normalizedQuery ||
              values.some((value) => normalizeSearchText(value).includes(normalizedQuery))
            )
          }),
    [filterableForms, formSearchValues, normalizedQuery],
  )
  const suggestions = useMemo(
    () =>
      pokemonSearchSuggestions(
        filterableForms,
        deferredQuery,
        (resource) => formSearchValues.get(resource.name) ?? [resource.name],
      ),
    [deferredQuery, filterableForms, formSearchValues],
  )
  const sorted = useMemo(
    () => sortPokemonList(filtered, sort, direction, pokemonDetails, language, resolveLookupNames),
    [direction, filtered, language, pokemonDetails, resolveLookupNames, sort],
  )
  const visible = useMemo(() => sorted.slice(0, visibleCount), [sorted, visibleCount])
  const visibleNames = useMemo(() => visible.map((resource) => resource.name), [visible])
  const cardDetails = usePokemonCardDetails(visibleNames, 'form')
  const hasMore = visibleCount < sorted.length
  const filteredLength = sorted.length
  const loadMore = useCallback(() => {
    if (loading || speciesLoading || sortingDetails || cardDetails.loading || !hasMore) return
    setVisibleCount((count) => Math.min(count + PAGE_SIZE, filteredLength))
  }, [cardDetails.loading, filteredLength, hasMore, loading, setVisibleCount, sortingDetails, speciesLoading])
  const sentinelRef = useInfiniteScroll<HTMLDivElement>({
    enabled: hasMore && !loading && !speciesLoading && !sortingDetails && !cardDetails.loading,
    onLoadMore: loadMore,
    observationKey: visibleCount,
    rootMargin: '300px',
  })

  const selectCategory = (value: SelectedCategory) => updateSearchParam('category', value, 'all')
  const updateQuery = (value: string) => updateSearchParam('q', value)
  const changeRegion = (value: string) => updateSearchParam('region', value, 'all')
  const changeSort = (value: typeof sort) => updateSearchParam('sort', value, 'number')
  const changeDirection = (value: typeof direction) => updateSearchParam('order', value, 'asc')
  const changeRarityFilter = (filter: 'legendary' | 'mythical' | 'baby', checked: boolean) =>
    updateSearchParam(filter, checked ? 'true' : '')

  const hasSortMetadataFilter = evYield !== 'all' || genderRatio !== 'all'
  const hasResultFilter = Boolean(
    query || category !== 'all' || types.length > 0 || region !== 'all' || hasRarityFilter || hasSortMetadataFilter,
  )
  const hasActiveFilters = hasResultFilter || sort !== 'number' || direction !== 'asc'
  const isRarityPending = hasRarityFilter && !rarityDetails && rarity.loading
  const isRegionPending = region !== 'all' && !regionDetails && regions.loading
  const isSortMetadataPending = hasSortMetadataFilter && !sorting.data && sorting.loading
  const isTypePending = types.length > 0 && !typeData && typeLoading
  const isFilterPending = isRarityPending || isRegionPending || isSortMetadataPending || isTypePending

  if (loading || speciesLoading)
    return (
      <section className="page content-width forms-directory-page">
        <PageHeader
          eyebrow={
            <>
              <Sparkles size={14} /> {t('forms.eyebrow')}
            </>
          }
          title={t('forms.title')}
          description={t('forms.loading')}
        />
        <CardSkeleton count={8} />
      </section>
    )
  if (error || speciesError || !data || !speciesData)
    return (
      <ErrorState
        title={t('forms.unavailable')}
        message={t('forms.unavailableDesc')}
        retry={() => {
          retry()
          retrySpecies()
        }}
      />
    )

  return (
    <section className="page content-width forms-directory-page">
      <PageHeader
        eyebrow={
          <>
            <Sparkles size={14} /> {t('forms.eyebrow')}
          </>
        }
        title={t('forms.title')}
        description={t('forms.description')}
        aside={
          <div className="result-count" aria-live="polite">
            <b>
              {isFilterPending ? '…' : formatNumber(hasResultFilter ? sorted.length : specialForms.length, language)}
            </b>
            <span>{hasResultFilter ? t('forms.resultsLabel') : t('forms.specialCount')}</span>
          </div>
        }
      />
      <div className="forms-gender-shortcut">
        <p>{t('genderDifferences.description')}</p>
        <Link className="button secondary compact-action" to="/gender-differences">
          {t('nav.genderDifferences')}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <PokemonCatalogFilters
        className="forms-directory-toolbar"
        idPrefix="form"
        query={query}
        searchLabel={t('forms.search')}
        suggestions={suggestions.map((resource) => {
          const classified = classifiedByName.get(resource.name)!
          const labels = formLabels(resource.name, classified.category, t, language)
          return {
            id: resource.id,
            name: resource.name,
            label: `${labels.pokemon} · ${labels.variation}`,
          }
        })}
        onQueryChange={updateQuery}
        types={types}
        typeHelp={t('forms.typeHelp')}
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
        evYield={evYield}
        onEvYieldChange={selectEvYield}
        genderRatio={genderRatio}
        onGenderRatioChange={selectGenderRatio}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearSearchParams}
        shiny={shiny}
        onShinyChange={setShiny}
        extraStatus={
          isTypePending ? (
            <p className="sort-status" role="status">
              {t('forms.typeLoading')}
            </p>
          ) : null
        }
      >
        <div className="forms-category-tabs" role="group" aria-label={t('forms.categoryFilter')}>
          {categories.map((item) => {
            const Icon = item.icon
            const count = item.value === 'all' ? specialForms.length : grouped[item.value].length
            return (
              <button
                type="button"
                aria-pressed={category === item.value}
                className={category === item.value ? `active tab-${item.value}` : ''}
                onClick={() => selectCategory(item.value)}
                key={item.value}
              >
                <Icon />
                <span>
                  <b>{item.label}</b>
                  <small>{item.description}</small>
                </span>
                <i aria-label={String(count)}>{count}</i>
              </button>
            )
          })}
        </div>
      </PokemonCatalogFilters>
      <div className="directory-summary">
        <span>{categories.find((item) => item.value === category)?.label}</span>
        <p>{sorted.length === 1 ? t('forms.resultOne') : t('forms.results', { count: sorted.length })}</p>
      </div>
      {isFilterPending ? (
        <CardSkeleton count={8} />
      ) : typeError && types.length > 0 && !typeData ? (
        <InlineRetryError message={t('forms.typeError')} retryLabel={t('common.retry')} onRetry={retryType} />
      ) : regionError && region !== 'all' && !regionDetails ? (
        <InlineRetryError message={t('pokedex.region.error')} retryLabel={t('common.retry')} onRetry={regions.retry} />
      ) : rarityError && hasRarityFilter && !rarityDetails ? (
        <InlineRetryError message={t('pokedex.rarity.error')} retryLabel={t('common.retry')} onRetry={rarity.retry} />
      ) : sortError && hasSortMetadataFilter && !sorting.data ? (
        <InlineRetryError message={t('pokedex.sort.error')} retryLabel={t('common.retry')} onRetry={sorting.retry} />
      ) : visible.length ? (
        <div className="forms-directory-grid">
          {visible.map((resource) => {
            const classified = classifiedByName.get(resource.name)
            const sortDetail = resolveLookupNames(resource)
              .map((name) => pokemonDetails[name])
              .find(Boolean)
            const value = getPokemonSortValue(sortDetail, sort)
            const sortMetric = sorting.data ? formatPokemonSortMetric(sort, value, t, language) : undefined
            return classified ? (
              <PokemonCard
                resource={resource}
                category={classified.category}
                details={cardDetails.data[resource.name]}
                loadError={Boolean(cardDetails.error && !cardDetails.data[resource.name])}
                onRetry={cardDetails.retry}
                shiny={shiny}
                sortMetric={sortMetric}
                key={resource.name}
              />
            ) : null
          })}
        </div>
      ) : (
        <EmptyState icon={<Search />} title={t('forms.empty')} description={t('forms.tryAnother')}>
          <button className="button secondary" onClick={clearSearchParams}>
            {t('ui.resetResults')}
          </button>
        </EmptyState>
      )}
      {hasMore && !isFilterPending && (
        <div className="infinite-loader" ref={sentinelRef} role="status" aria-live="polite">
          <span className="pokeball-spinner" />
          <button onClick={loadMore} disabled={sortingDetails || cardDetails.loading}>
            {t('forms.loadMore')}
          </button>
        </div>
      )}
      {!hasMore && visible.length > PAGE_SIZE && <p className="end-of-list">{t('forms.end')}</p>}
    </section>
  )
}
