import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Check,
  ChevronDown,
  Dna,
  Filter,
  Layers3,
  Link2,
  LoaderCircle,
  Plus,
  Search,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react'
import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { EmptyState, InlineRetryError } from '../components/FeedbackState'
import { CardSkeleton } from '../components/Loading'
import { PageHeader } from '../components/PageHeader'
import { PokemonCard } from '../components/PokemonCard'
import { SearchField } from '../components/SearchField'
import { SelectMenu } from '../components/SelectMenu'
import { ShinyToggle } from '../components/ShinyToggle'
import { TypeBadge, typeLabel } from '../components/TypeBadge'
import { TypeIcon } from '../components/TypeIcon'
import { useLanguage } from '../contexts/LanguageContext'
import { useAdvancedPokemonSearch } from '../hooks/useAdvancedPokemonSearch'
import { useApi } from '../hooks/useApi'
import { useInfiniteScroll } from '../hooks/useInfiniteScroll'
import { usePokemonCardDetails } from '../hooks/usePokemonCardDetails'
import type { Language, Translate } from '../i18n/types'
import {
  ADVANCED_SEARCH_COLORS,
  ADVANCED_SEARCH_EGG_GROUPS,
  ADVANCED_SEARCH_GENERATIONS,
  ADVANCED_SEARCH_GROWTH_RATES,
  ADVANCED_SEARCH_HABITATS,
  ADVANCED_SEARCH_MAX_MOVES,
  ADVANCED_SEARCH_PRESETS,
  ADVANCED_SEARCH_SHAPES,
  ADVANCED_SEARCH_VERSION_GROUPS,
  DEFAULT_ADVANCED_SEARCH_QUERY,
  STAT_RANGE_KEYS,
  isValidSlug,
  listActiveCriteria,
  normalizeSlug,
  parseAdvancedSearchParams,
  removeCriterionFromQuery,
  serializeAdvancedSearchParams,
  type AbilityMatchMode,
  type AdvancedSearchColor,
  type AdvancedSearchEggGroup,
  type AdvancedSearchGrowthRate,
  type AdvancedSearchHabitat,
  type AdvancedSearchQuery,
  type AdvancedSearchShape,
  type CriterionDescriptor,
  type MoveScope,
  type StatRangeKey,
} from '../lib/advanced-search'
import { sortByLocalizedLabel } from '../lib/alphabetical-sort'
import { formatDecimal, formatNumber, localizedApiTerm, prettyName } from '../lib/api'
import {
  POKEMON_TYPES,
  formatPokemonSortMetric,
  pokemonSortOptions,
  togglePokemonType,
  type PokemonType,
} from '../lib/pokemon-directory'
import {
  getPokemonSortValue,
  sortPokemonList,
  type PokemonSortDirection,
  type PokemonSortKey,
} from '../lib/pokemon-sort'
import { matchesResource, parseResourceDirectory, RESOURCE_SEARCH_LIMIT } from '../lib/resource-search'

const PAGE_SIZE = 24

const STAT_LABEL_KEYS: Readonly<Record<StatRangeKey, Parameters<Translate>[0]>> = {
  hp: 'pokedex.sort.hp',
  attack: 'pokedex.sort.attack',
  defense: 'pokedex.sort.defense',
  'special-attack': 'pokedex.sort.specialAttack',
  'special-defense': 'pokedex.sort.specialDefense',
  speed: 'pokedex.sort.speed',
  bst: 'advancedSearch.ranges.bst',
}

function formatEggGroupLabel(slug: string, language: Language): string {
  return localizedApiTerm(slug === 'ground' ? 'field' : slug, language)
}

function formatMoveScopeLabel(scope: Exclude<MoveScope, 'any'>, language: Language): string {
  if (scope.startsWith('gen:')) return localizedApiTerm(scope.slice(4), language)
  return prettyName(scope.slice(3))
}

function formatRangeChip(
  label: string,
  min: number | undefined,
  max: number | undefined,
  unit: string,
  t: Translate,
  language: Language,
): string {
  const fmt = (value: number) => (unit ? `${formatDecimal(value, language, 1)} ${unit}` : formatNumber(value, language))
  if (min !== undefined && max !== undefined) {
    return t('advancedSearch.chips.rangeBoth', { label, min: fmt(min), max: fmt(max) })
  }
  if (min !== undefined) return t('advancedSearch.chips.rangeMin', { label, min: fmt(min) })
  return t('advancedSearch.chips.rangeMax', { label, max: fmt(max ?? 0) })
}

function formatCriterionLabel(criterion: CriterionDescriptor, t: Translate, language: Language): string {
  switch (criterion.kind) {
    case 'move':
      return t('advancedSearch.chips.move', { name: prettyName(criterion.value) })
    case 'move-scope':
      return t('advancedSearch.chips.moveScope', { name: formatMoveScopeLabel(criterion.value, language) })
    case 'ability':
      if (criterion.mode === 'any') {
        return t('advancedSearch.chips.ability', { name: prettyName(criterion.value) })
      }
      return t('advancedSearch.chips.abilityWithMode', {
        name: prettyName(criterion.value),
        mode: t(`advancedSearch.ability.mode.${criterion.mode}`),
      })
    case 'type':
      return typeLabel(criterion.value, language)
    case 'egg-group':
      return t('advancedSearch.chips.eggGroup', { name: formatEggGroupLabel(criterion.value, language) })
    case 'habitat':
      return t('advancedSearch.chips.habitat', { name: localizedApiTerm(criterion.value, language) })
    case 'color':
      return t('advancedSearch.chips.color', { name: localizedApiTerm(criterion.value, language) })
    case 'shape':
      return t('advancedSearch.chips.shape', { name: localizedApiTerm(criterion.value, language) })
    case 'growth-rate':
      return t('advancedSearch.chips.growthRate', { name: localizedApiTerm(criterion.value, language) })
    case 'stat':
      return formatRangeChip(t(STAT_LABEL_KEYS[criterion.stat]), criterion.min, criterion.max, '', t, language)
    case 'height':
      return formatRangeChip(t('pokedex.sort.height'), criterion.min, criterion.max, 'm', t, language)
    case 'weight':
      return formatRangeChip(t('pokedex.sort.weight'), criterion.min, criterion.max, 'kg', t, language)
  }
}

type DirectoryComboboxProps = {
  endpoint: 'move' | 'ability'
  label: string
  placeholder: string
  value: string
  disabled?: boolean
  submitLabel?: string
  excluded?: readonly string[]
  onSelect: (slug: string) => void
  onClear?: () => void
}

function DirectoryCombobox({
  endpoint,
  label,
  placeholder,
  value,
  disabled = false,
  submitLabel,
  excluded = [],
  onSelect,
  onClear,
}: DirectoryComboboxProps) {
  const { language, t } = useLanguage()
  const [inputValue, setInputValue] = useState(value)
  const [focused, setFocused] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const id = useId()

  useEffect(() => {
    setInputValue(value)
  }, [value])

  const directory = useApi(
    focused && inputValue.trim().length >= 2 ? `${endpoint}?limit=${RESOURCE_SEARCH_LIMIT}&offset=0` : null,
    parseResourceDirectory,
  )

  const suggestions = useMemo(() => {
    if (!focused || inputValue.trim().length < 2) return []
    const excludedSet = new Set(excluded)
    return sortByLocalizedLabel(
      (directory.data?.results ?? []).filter(
        (entry) => !excludedSet.has(entry.name) && matchesResource(entry.name, entry.url, inputValue),
      ),
      (entry) => prettyName(entry.name),
      language,
    ).slice(0, 6)
  }, [directory.data?.results, excluded, focused, inputValue, language])

  const open = focused && suggestions.length > 0

  const commit = (raw: string) => {
    const slug = normalizeSlug(raw)
    if (!slug || !isValidSlug(slug)) return
    onSelect(slug)
    if (submitLabel) setInputValue('')
    else setInputValue(slug)
    setFocused(false)
    setActiveIndex(-1)
  }

  return (
    <div
      className="advanced-search-combobox"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocused(false)
          setActiveIndex(-1)
        }
      }}
    >
      <div className="advanced-search-combobox-wrap">
        <SearchField
          value={inputValue}
          disabled={disabled}
          onChange={(next) => {
            setInputValue(next)
            setFocused(true)
            setActiveIndex(-1)
            if (!next.trim() && onClear) onClear()
          }}
          onClear={() => {
            setInputValue('')
            setFocused(false)
            setActiveIndex(-1)
            onClear?.()
          }}
          clearLabel={t('common.clear')}
          placeholder={placeholder}
          aria-label={label}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-listbox`}
          aria-activedescendant={open && activeIndex >= 0 ? `${id}-opt-${activeIndex}` : undefined}
          onFocus={() => setFocused(true)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setFocused(false)
              setActiveIndex(-1)
              return
            }
            if (event.key === 'ArrowDown' && open) {
              event.preventDefault()
              setActiveIndex((index) => (index + 1) % suggestions.length)
            } else if (event.key === 'ArrowUp' && open) {
              event.preventDefault()
              setActiveIndex((index) => (index <= 0 ? suggestions.length - 1 : index - 1))
            } else if (event.key === 'Enter') {
              event.preventDefault()
              commit(open && activeIndex >= 0 ? suggestions[activeIndex].name : inputValue)
            }
          }}
        />
        {open && (
          <ul id={`${id}-listbox`} role="listbox" aria-label={label} className="pokemon-suggestions">
            {suggestions.map((entry, index) => (
              <li
                id={`${id}-opt-${index}`}
                key={entry.name}
                role="option"
                aria-selected={index === activeIndex}
                className={index === activeIndex ? 'active' : ''}
                onMouseDown={(event) => {
                  event.preventDefault()
                  commit(entry.name)
                }}
              >
                <span>{prettyName(entry.name)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {submitLabel && (
        <button
          type="button"
          className="button secondary"
          disabled={disabled || !isValidSlug(normalizeSlug(inputValue))}
          onClick={() => commit(inputValue)}
        >
          <Plus size={15} aria-hidden="true" />
          {submitLabel}
        </button>
      )}
    </div>
  )
}

export function AdvancedSearchPage() {
  const { language, t } = useLanguage()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { query, hadInvalidParams } = useMemo(() => parseAdvancedSearchParams(searchParams), [searchParams])

  const [openSections, setOpenSections] = useState(() => ({
    moves: true,
    ability: true,
    types: true,
    biology: Boolean(query.eggGroup || query.habitat || query.color || query.shape || query.growthRate),
    ranges: Boolean(
      Object.keys(query.stats).length > 0 ||
      query.height.min !== undefined ||
      query.height.max !== undefined ||
      query.weight.min !== undefined ||
      query.weight.max !== undefined,
    ),
  }))
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [copied, setCopied] = useState(false)
  const copyTimerRef = useRef<number | null>(null)

  const search = useAdvancedPokemonSearch(query)
  const activeCriteria = useMemo(() => listActiveCriteria(query), [query])
  const pokemonDetails = useMemo(() => search.sortDetails ?? {}, [search.sortDetails])

  const sortedItems = useMemo(
    () => sortPokemonList(search.items, query.sort, query.order, pokemonDetails, language),
    [language, pokemonDetails, query.order, query.sort, search.items],
  )
  const visibleItems = useMemo(() => sortedItems.slice(0, visibleCount), [sortedItems, visibleCount])
  const visibleNames = useMemo(() => visibleItems.map((item) => item.name), [visibleItems])
  const cardDetails = usePokemonCardDetails(visibleNames, 'pokemon')

  const hasMore = visibleCount < sortedItems.length
  const isPaginationBusy = search.loading || cardDetails.loading

  useEffect(() => {
    setVisibleCount(PAGE_SIZE)
  }, [searchParams])

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    },
    [],
  )

  const loadMore = useCallback(() => {
    if (isPaginationBusy || !hasMore) return
    setVisibleCount((current) => Math.min(current + PAGE_SIZE, sortedItems.length))
  }, [hasMore, isPaginationBusy, sortedItems.length])

  const loadMoreRef = useInfiniteScroll<HTMLDivElement>({
    enabled: hasMore && !isPaginationBusy,
    onLoadMore: loadMore,
    observationKey: visibleCount,
  })

  const applyQuery = useCallback(
    (next: AdvancedSearchQuery) => {
      setSearchParams(serializeAdvancedSearchParams(next), { replace: true })
    },
    [setSearchParams],
  )

  const updateQuery = useCallback(
    (updater: (current: AdvancedSearchQuery) => AdvancedSearchQuery) => {
      applyQuery(updater(query))
    },
    [applyQuery, query],
  )

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((current) => ({ ...current, [key]: !current[key] }))
  }

  const addMove = (slug: string) => {
    if (query.moves.includes(slug) || query.moves.length >= ADVANCED_SEARCH_MAX_MOVES) return
    updateQuery((current) => ({ ...current, moves: [...current.moves, slug] }))
  }

  const removeMove = (slug: string) => {
    updateQuery((current) => removeCriterionFromQuery(current, `move:${slug}`))
  }

  const toggleType = (value: PokemonType | 'all') => {
    if (value === 'all') {
      updateQuery((current) => ({ ...current, types: [] }))
      return
    }
    updateQuery((current) => ({ ...current, types: togglePokemonType(current.types, value) }))
  }

  const updateStatBound = (stat: StatRangeKey, bound: 'min' | 'max', raw: string) => {
    const trimmed = raw.trim()
    const limit = stat === 'bst' ? 1530 : 255
    let parsed: number | undefined
    if (trimmed !== '') {
      const num = Number(trimmed)
      if (!Number.isInteger(num) || num < 0 || num > limit) return
      parsed = num
    }
    updateQuery((current) => {
      const nextRange = { ...(current.stats[stat] ?? {}) }
      if (parsed === undefined) delete nextRange[bound]
      else nextRange[bound] = parsed
      const nextStats = { ...current.stats }
      if (nextRange.min === undefined && nextRange.max === undefined) delete nextStats[stat]
      else nextStats[stat] = nextRange
      return { ...current, stats: nextStats }
    })
  }

  const updatePhysicalBound = (field: 'height' | 'weight', bound: 'min' | 'max', raw: string) => {
    const trimmed = raw.trim()
    const limit = field === 'height' ? 100 : 1000
    let parsed: number | undefined
    if (trimmed !== '') {
      const num = Number(trimmed)
      if (!Number.isFinite(num) || num < 0 || num > limit) return
      parsed = Math.round(num * 10) / 10
    }
    updateQuery((current) => {
      const nextRange = { ...current[field] }
      if (parsed === undefined) delete nextRange[bound]
      else nextRange[bound] = parsed
      return { ...current, [field]: nextRange }
    })
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2500)
    } catch {
      // Clipboard API may be unavailable in restricted contexts; URL is already shareable in the address bar.
    }
  }

  const sortOptions = useMemo(() => pokemonSortOptions(t), [t])
  const directionOptions: { value: PokemonSortDirection; label: string }[] = useMemo(
    () => [
      { value: 'asc', label: t('pokedex.sort.ascending') },
      { value: 'desc', label: t('pokedex.sort.descending') },
    ],
    [t],
  )

  const eggGroupOptions = useMemo(
    () =>
      sortByLocalizedLabel(
        ADVANCED_SEARCH_EGG_GROUPS.map((slug) => ({ value: slug, label: formatEggGroupLabel(slug, language) })),
        (item) => item.label,
        language,
      ),
    [language],
  )
  const habitatOptions = useMemo(
    () =>
      sortByLocalizedLabel(
        ADVANCED_SEARCH_HABITATS.map((slug) => ({ value: slug, label: localizedApiTerm(slug, language) })),
        (item) => item.label,
        language,
      ),
    [language],
  )
  const colorOptions = useMemo(
    () =>
      sortByLocalizedLabel(
        ADVANCED_SEARCH_COLORS.map((slug) => ({ value: slug, label: localizedApiTerm(slug, language) })),
        (item) => item.label,
        language,
      ),
    [language],
  )
  const shapeOptions = useMemo(
    () =>
      sortByLocalizedLabel(
        ADVANCED_SEARCH_SHAPES.map((slug) => ({ value: slug, label: localizedApiTerm(slug, language) })),
        (item) => item.label,
        language,
      ),
    [language],
  )
  const growthRateOptions = useMemo(
    () =>
      sortByLocalizedLabel(
        ADVANCED_SEARCH_GROWTH_RATES.map((slug) => ({ value: slug, label: localizedApiTerm(slug, language) })),
        (item) => item.label,
        language,
      ),
    [language],
  )

  const biologyCount = [query.eggGroup, query.habitat, query.color, query.shape, query.growthRate].filter(
    Boolean,
  ).length
  const rangesCount =
    Object.keys(query.stats).length +
    Number(query.height.min !== undefined || query.height.max !== undefined) +
    Number(query.weight.min !== undefined || query.weight.max !== undefined)

  return (
    <section className="page content-width advanced-search-page">
      <PageHeader
        eyebrow={t('advancedSearch.eyebrow')}
        title={t('advancedSearch.title')}
        description={t('advancedSearch.description')}
        aside={
          <div className="result-count" aria-live="polite">
            <b>{!search.active ? '—' : search.loading ? '…' : formatNumber(sortedItems.length, language)}</b>
            <span>{t('advancedSearch.matches')}</span>
          </div>
        }
      />

      <section className="advanced-search-presets" aria-label={t('advancedSearch.presets.label')}>
        <div className="advanced-search-presets-header">
          <span className="advanced-search-presets-label">{t('advancedSearch.presets.label')}</span>
          {activeCriteria.length > 0 && (
            <button type="button" className="clear-filters" onClick={() => applyQuery(DEFAULT_ADVANCED_SEARCH_QUERY)}>
              {t('pokedex.clearFilters')}
            </button>
          )}
        </div>
        <div className="advanced-search-presets-list">
          {ADVANCED_SEARCH_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="advanced-search-preset-btn"
              onClick={() => applyQuery({ ...DEFAULT_ADVANCED_SEARCH_QUERY, ...preset.query })}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>{t(`advancedSearch.presets.${preset.id}` as Parameters<Translate>[0])}</span>
            </button>
          ))}
        </div>
      </section>

      {hadInvalidParams && (
        <div className="advanced-search-notice" role="status">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{t('advancedSearch.invalidParamsNotice')}</span>
        </div>
      )}

      <div className="advanced-search-layout">
        <aside className="advanced-search-builder" aria-label={t('advancedSearch.builder.label')}>
          {/* 1. Moves */}
          <section className="advanced-search-section">
            <button
              type="button"
              className="advanced-search-section-toggle"
              aria-expanded={openSections.moves}
              aria-controls="adv-section-moves"
              onClick={() => toggleSection('moves')}
            >
              <span className="advanced-search-section-title">
                <Swords size={17} aria-hidden="true" />
                <span>{t('advancedSearch.section.moves')}</span>
              </span>
              <span className="advanced-search-section-meta">
                {query.moves.length > 0 && <span>{query.moves.length} / 4</span>}
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={`advanced-search-section-chevron${openSections.moves ? ' open' : ''}`}
                />
              </span>
            </button>
            <div id="adv-section-moves" className="advanced-search-section-body" hidden={!openSections.moves}>
              {query.moves.length > 0 && (
                <div className="advanced-search-selected-moves">
                  {query.moves.map((move) => (
                    <button
                      key={move}
                      type="button"
                      className="advanced-search-move-pill"
                      onClick={() => removeMove(move)}
                      aria-label={t('ui.removeFilter', { name: prettyName(move) })}
                    >
                      <span>{prettyName(move)}</span>
                      <X size={13} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
              <div className="advanced-search-field">
                <label className="advanced-search-field-label">{t('advancedSearch.moves.searchLabel')}</label>
                <DirectoryCombobox
                  endpoint="move"
                  label={t('advancedSearch.moves.searchLabel')}
                  placeholder={t('advancedSearch.moves.placeholder')}
                  value=""
                  disabled={query.moves.length >= ADVANCED_SEARCH_MAX_MOVES}
                  submitLabel={t('advancedSearch.moves.add')}
                  excluded={query.moves}
                  onSelect={addMove}
                />
                {query.moves.length >= ADVANCED_SEARCH_MAX_MOVES && (
                  <small className="muted">{t('advancedSearch.moves.limitReached')}</small>
                )}
              </div>
              <div className="advanced-search-field">
                <label htmlFor="adv-move-scope">{t('advancedSearch.moves.scopeLabel')}</label>
                <select
                  id="adv-move-scope"
                  className="advanced-search-select"
                  value={query.moveScope}
                  onChange={(event) =>
                    updateQuery((current) => ({ ...current, moveScope: event.target.value as MoveScope }))
                  }
                >
                  <option value="any">{t('advancedSearch.moves.scopeAny')}</option>
                  <optgroup label={t('advancedSearch.moves.scopeGenerations')}>
                    {ADVANCED_SEARCH_GENERATIONS.map((gen) => (
                      <option key={gen} value={`gen:${gen}`}>
                        {localizedApiTerm(gen, language)}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={t('advancedSearch.moves.scopeVersions')}>
                    {ADVANCED_SEARCH_VERSION_GROUPS.map((vg) => (
                      <option key={vg} value={`vg:${vg}`}>
                        {prettyName(vg)}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>
          </section>

          {/* 2. Ability */}
          <section className="advanced-search-section">
            <button
              type="button"
              className="advanced-search-section-toggle"
              aria-expanded={openSections.ability}
              aria-controls="adv-section-ability"
              onClick={() => toggleSection('ability')}
            >
              <span className="advanced-search-section-title">
                <Zap size={17} aria-hidden="true" />
                <span>{t('advancedSearch.section.ability')}</span>
              </span>
              <span className="advanced-search-section-meta">
                {query.ability && <span>1</span>}
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={`advanced-search-section-chevron${openSections.ability ? ' open' : ''}`}
                />
              </span>
            </button>
            <div id="adv-section-ability" className="advanced-search-section-body" hidden={!openSections.ability}>
              <div className="advanced-search-field">
                <label className="advanced-search-field-label">{t('advancedSearch.ability.searchLabel')}</label>
                <DirectoryCombobox
                  endpoint="ability"
                  label={t('advancedSearch.ability.searchLabel')}
                  placeholder={t('advancedSearch.ability.placeholder')}
                  value={query.ability}
                  onSelect={(slug) => updateQuery((current) => ({ ...current, ability: slug }))}
                  onClear={() => updateQuery((current) => ({ ...current, ability: '', abilityMode: 'any' }))}
                />
              </div>
              <div className="advanced-search-field">
                <span className="advanced-search-field-label" id="adv-ability-mode-label">
                  {t('advancedSearch.ability.modeLabel')}
                </span>
                <div className="advanced-search-segmented" role="radiogroup" aria-labelledby="adv-ability-mode-label">
                  {(['any', 'normal', 'hidden'] as const).map((mode: AbilityMatchMode) => (
                    <button
                      key={mode}
                      type="button"
                      role="radio"
                      aria-checked={query.abilityMode === mode}
                      onClick={() => updateQuery((current) => ({ ...current, abilityMode: mode }))}
                    >
                      {t(`advancedSearch.ability.mode.${mode}`)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 3. Types */}
          <section className="advanced-search-section">
            <button
              type="button"
              className="advanced-search-section-toggle"
              aria-expanded={openSections.types}
              aria-controls="adv-section-types"
              onClick={() => toggleSection('types')}
            >
              <span className="advanced-search-section-title">
                <Filter size={17} aria-hidden="true" />
                <span>{t('advancedSearch.section.types')}</span>
              </span>
              <span className="advanced-search-section-meta">
                <span>{t('advancedSearch.types.counter', { count: query.types.length })}</span>
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={`advanced-search-section-chevron${openSections.types ? ' open' : ''}`}
                />
              </span>
            </button>
            <div id="adv-section-types" className="advanced-search-section-body" hidden={!openSections.types}>
              <div className="advanced-search-type-grid">
                <button className="type-filter-option type-all" type="button" onClick={() => toggleType('all')}>
                  <span className="type-filter-icon" aria-hidden="true">
                    <Layers3 />
                  </span>
                  <span>{t('pokedex.all')}</span>
                </button>
                {POKEMON_TYPES.map((item) => {
                  const label = typeLabel(item, language)
                  const selectionOrder = query.types.indexOf(item) + 1
                  return (
                    <label className={`type-filter-option type-${item}`} key={item}>
                      <input
                        type="checkbox"
                        name="advanced-search-type"
                        value={item}
                        checked={selectionOrder > 0}
                        onChange={() => toggleType(item)}
                      />
                      <span className="type-filter-icon" aria-hidden="true">
                        <TypeIcon type={item} />
                      </span>
                      <span>{label}</span>
                      <span className="type-filter-check" aria-hidden="true">
                        {selectionOrder || ''}
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
          </section>

          {/* 4. Species Biology */}
          <section className="advanced-search-section">
            <button
              type="button"
              className="advanced-search-section-toggle"
              aria-expanded={openSections.biology}
              aria-controls="adv-section-biology"
              onClick={() => toggleSection('biology')}
            >
              <span className="advanced-search-section-title">
                <Dna size={17} aria-hidden="true" />
                <span>{t('advancedSearch.section.biology')}</span>
              </span>
              <span className="advanced-search-section-meta">
                {biologyCount > 0 && <span>{biologyCount}</span>}
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={`advanced-search-section-chevron${openSections.biology ? ' open' : ''}`}
                />
              </span>
            </button>
            <div id="adv-section-biology" className="advanced-search-section-body" hidden={!openSections.biology}>
              <div className="advanced-search-biology-grid">
                <div className="advanced-search-field">
                  <label htmlFor="adv-egg-group">{t('advancedSearch.biology.eggGroup')}</label>
                  <select
                    id="adv-egg-group"
                    className="advanced-search-select"
                    value={query.eggGroup}
                    onChange={(event) =>
                      updateQuery((current) => ({
                        ...current,
                        eggGroup: event.target.value as AdvancedSearchEggGroup | '',
                      }))
                    }
                  >
                    <option value="">{t('advancedSearch.biology.any')}</option>
                    {eggGroupOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="advanced-search-field">
                  <label htmlFor="adv-habitat">{t('advancedSearch.biology.habitat')}</label>
                  <select
                    id="adv-habitat"
                    className="advanced-search-select"
                    value={query.habitat}
                    onChange={(event) =>
                      updateQuery((current) => ({
                        ...current,
                        habitat: event.target.value as AdvancedSearchHabitat | '',
                      }))
                    }
                  >
                    <option value="">{t('advancedSearch.biology.any')}</option>
                    {habitatOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="advanced-search-field">
                  <label htmlFor="adv-color">{t('advancedSearch.biology.color')}</label>
                  <select
                    id="adv-color"
                    className="advanced-search-select"
                    value={query.color}
                    onChange={(event) =>
                      updateQuery((current) => ({
                        ...current,
                        color: event.target.value as AdvancedSearchColor | '',
                      }))
                    }
                  >
                    <option value="">{t('advancedSearch.biology.any')}</option>
                    {colorOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="advanced-search-field">
                  <label htmlFor="adv-shape">{t('advancedSearch.biology.shape')}</label>
                  <select
                    id="adv-shape"
                    className="advanced-search-select"
                    value={query.shape}
                    onChange={(event) =>
                      updateQuery((current) => ({
                        ...current,
                        shape: event.target.value as AdvancedSearchShape | '',
                      }))
                    }
                  >
                    <option value="">{t('advancedSearch.biology.any')}</option>
                    {shapeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="advanced-search-field advanced-search-field-wide">
                  <label htmlFor="adv-growth-rate">{t('advancedSearch.biology.growthRate')}</label>
                  <select
                    id="adv-growth-rate"
                    className="advanced-search-select"
                    value={query.growthRate}
                    onChange={(event) =>
                      updateQuery((current) => ({
                        ...current,
                        growthRate: event.target.value as AdvancedSearchGrowthRate | '',
                      }))
                    }
                  >
                    <option value="">{t('advancedSearch.biology.any')}</option>
                    {growthRateOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* 5. Base Stats & Physical Ranges */}
          <section className="advanced-search-section">
            <button
              type="button"
              className="advanced-search-section-toggle"
              aria-expanded={openSections.ranges}
              aria-controls="adv-section-ranges"
              onClick={() => toggleSection('ranges')}
            >
              <span className="advanced-search-section-title">
                <BarChart3 size={17} aria-hidden="true" />
                <span>{t('advancedSearch.section.ranges')}</span>
              </span>
              <span className="advanced-search-section-meta">
                {rangesCount > 0 && <span>{rangesCount}</span>}
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={`advanced-search-section-chevron${openSections.ranges ? ' open' : ''}`}
                />
              </span>
            </button>
            <div id="adv-section-ranges" className="advanced-search-section-body" hidden={!openSections.ranges}>
              <div className="advanced-search-ranges-list">
                {STAT_RANGE_KEYS.map((stat) => {
                  const label = t(STAT_LABEL_KEYS[stat])
                  const range = query.stats[stat]
                  const maxLimit = stat === 'bst' ? 1530 : 255
                  return (
                    <div className="advanced-search-range-row" key={stat}>
                      <span className="advanced-search-range-row-label">{label}</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={maxLimit}
                        className="advanced-search-range-input"
                        placeholder={t('advancedSearch.ranges.min')}
                        aria-label={t('advancedSearch.ranges.minLabel', { label })}
                        value={range?.min ?? ''}
                        onChange={(event) => updateStatBound(stat, 'min', event.target.value)}
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={maxLimit}
                        className="advanced-search-range-input"
                        placeholder={t('advancedSearch.ranges.max')}
                        aria-label={t('advancedSearch.ranges.maxLabel', { label })}
                        value={range?.max ?? ''}
                        onChange={(event) => updateStatBound(stat, 'max', event.target.value)}
                      />
                    </div>
                  )
                })}

                <div className="advanced-search-range-row">
                  <span className="advanced-search-range-row-label">{t('advancedSearch.ranges.height')}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step={0.1}
                    className="advanced-search-range-input"
                    placeholder={t('advancedSearch.ranges.min')}
                    aria-label={t('advancedSearch.ranges.minLabel', { label: t('advancedSearch.ranges.height') })}
                    value={query.height.min ?? ''}
                    onChange={(event) => updatePhysicalBound('height', 'min', event.target.value)}
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step={0.1}
                    className="advanced-search-range-input"
                    placeholder={t('advancedSearch.ranges.max')}
                    aria-label={t('advancedSearch.ranges.maxLabel', { label: t('advancedSearch.ranges.height') })}
                    value={query.height.max ?? ''}
                    onChange={(event) => updatePhysicalBound('height', 'max', event.target.value)}
                  />
                </div>

                <div className="advanced-search-range-row">
                  <span className="advanced-search-range-row-label">{t('advancedSearch.ranges.weight')}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={1000}
                    step={0.1}
                    className="advanced-search-range-input"
                    placeholder={t('advancedSearch.ranges.min')}
                    aria-label={t('advancedSearch.ranges.minLabel', { label: t('advancedSearch.ranges.weight') })}
                    value={query.weight.min ?? ''}
                    onChange={(event) => updatePhysicalBound('weight', 'min', event.target.value)}
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={1000}
                    step={0.1}
                    className="advanced-search-range-input"
                    placeholder={t('advancedSearch.ranges.max')}
                    aria-label={t('advancedSearch.ranges.maxLabel', { label: t('advancedSearch.ranges.weight') })}
                    value={query.weight.max ?? ''}
                    onChange={(event) => updatePhysicalBound('weight', 'max', event.target.value)}
                  />
                </div>
              </div>
            </div>
          </section>
        </aside>

        <div className="advanced-search-results">
          {activeCriteria.length > 0 && (
            <div className="advanced-search-active-bar" role="region" aria-label={t('advancedSearch.chips.label')}>
              <div className="advanced-search-active-bar-top">
                <span className="advanced-search-presets-label">{t('advancedSearch.chips.label')}</span>
                <div className="advanced-search-active-actions">
                  <button type="button" className="advanced-search-copy-btn" onClick={handleCopyLink}>
                    {copied ? <Check size={14} aria-hidden="true" /> : <Link2 size={14} aria-hidden="true" />}
                    <span>{t(copied ? 'advancedSearch.copied' : 'advancedSearch.copyLink')}</span>
                  </button>
                </div>
              </div>
              <div className="advanced-search-chips" role="group" aria-label={t('ui.activeFilters')}>
                {activeCriteria.map((criterion, index) => {
                  const label = formatCriterionLabel(criterion, t, language)
                  return (
                    <Fragment key={criterion.id}>
                      {index > 0 && (
                        <span className="advanced-search-and-badge" aria-hidden="true">
                          {t('advancedSearch.chips.and')}
                        </span>
                      )}
                      <button
                        type="button"
                        className="advanced-search-chip"
                        onClick={() => updateQuery((current) => removeCriterionFromQuery(current, criterion.id))}
                        aria-label={t('ui.removeFilter', { name: label })}
                      >
                        {criterion.kind === 'type' ? <TypeBadge type={criterion.value} /> : <span>{label}</span>}
                        <X size={13} aria-hidden="true" />
                      </button>
                    </Fragment>
                  )
                })}
              </div>
            </div>
          )}

          <div className="advanced-search-toolbar">
            <div className="sort-controls">
              <SelectMenu
                icon={search.loading ? <LoaderCircle className="sort-spinner" size={18} /> : <ArrowUpDown size={18} />}
                label={t('pokedex.sort.label')}
                options={sortOptions}
                sortOptions={false}
                value={query.sort}
                onChange={(value: PokemonSortKey) => updateQuery((current) => ({ ...current, sort: value }))}
              />
              <SelectMenu
                className="order-field"
                icon={query.order === 'asc' ? <ArrowUp size={18} /> : <ArrowDown size={18} />}
                label={t('pokedex.sort.direction')}
                options={directionOptions}
                sortOptions={false}
                value={query.order}
                onChange={(value: PokemonSortDirection) => updateQuery((current) => ({ ...current, order: value }))}
              />
            </div>
            <ShinyToggle
              pressed={query.shiny}
              label={t('detail.shiny')}
              accessibleLabel={t(query.shiny ? 'pokedex.showNormal' : 'pokedex.showShiny')}
              onChange={(value) => updateQuery((current) => ({ ...current, shiny: value }))}
            />
          </div>

          {!search.active ? (
            <EmptyState
              icon={<Search />}
              title={t('advancedSearch.idleTitle')}
              description={t('advancedSearch.idleDesc')}
            />
          ) : search.loading ? (
            <CardSkeleton count={12} />
          ) : search.error ? (
            <InlineRetryError
              message={t('advancedSearch.loadError')}
              retryLabel={t('common.retry')}
              onRetry={search.retry}
            />
          ) : visibleItems.length > 0 ? (
            <>
              <div className="pokemon-grid">
                {visibleItems.map((pokemon) => {
                  const value = getPokemonSortValue(pokemonDetails[pokemon.name], query.sort)
                  const sortMetric = search.sortDetails
                    ? formatPokemonSortMetric(query.sort, value, t, language)
                    : undefined
                  return (
                    <PokemonCard
                      key={pokemon.name}
                      id={pokemon.id}
                      name={pokemon.name}
                      details={cardDetails.data[pokemon.name]}
                      loadError={Boolean(cardDetails.error && !cardDetails.data[pokemon.name])}
                      onRetry={cardDetails.retry}
                      sortMetric={sortMetric}
                      shiny={query.shiny}
                      linkState={{ fromCatalog: 'advanced-search', search: location.search }}
                    />
                  )
                })}
              </div>
              {hasMore && (
                <div ref={loadMoreRef} className="infinite-loader" role="status" aria-live="polite">
                  <span className="pokeball-spinner" />
                  <button type="button" onClick={loadMore} disabled={isPaginationBusy}>
                    {cardDetails.loading ? t('pokedex.loadingMore') : t('pokedex.loadMore')}
                  </button>
                </div>
              )}
              {!hasMore && <p className="end-of-list">{t('pokedex.end')}</p>}
            </>
          ) : (
            <EmptyState
              icon={<Search />}
              title={t('advancedSearch.emptyTitle')}
              description={t('advancedSearch.emptyDesc')}
            >
              {search.suggestions.length > 0 && (
                <div className="advanced-search-suggestions-list">
                  {search.suggestions.map(({ criterion, matchCount }) => {
                    const label = formatCriterionLabel(criterion, t, language)
                    return (
                      <button
                        key={criterion.id}
                        type="button"
                        className="advanced-search-suggestion-btn"
                        onClick={() => updateQuery((current) => removeCriterionFromQuery(current, criterion.id))}
                      >
                        <X size={14} aria-hidden="true" />
                        <span>
                          {matchCount !== null
                            ? t('advancedSearch.suggestRemoveWithCount', {
                                criterion: label,
                                count: formatNumber(matchCount, language),
                              })
                            : t('advancedSearch.suggestRemove', { criterion: label })}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
              <button
                type="button"
                className="button secondary"
                onClick={() => applyQuery(DEFAULT_ADVANCED_SEARCH_QUERY)}
              >
                {t('ui.resetResults')}
              </button>
            </EmptyState>
          )}
        </div>
      </div>
    </section>
  )
}
