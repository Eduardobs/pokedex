import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bone,
  ChevronDown,
  Clock,
  Crown,
  GitBranch,
  GitCompareArrows,
  Layers3,
  LayoutGrid,
  LoaderCircle,
  MapPin,
  Orbit,
  SlidersHorizontal,
  Sprout,
  X,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { useLanguage } from '../contexts/LanguageContext'
import {
  getSpecialGroupCount,
  isParadoxGroup,
  PRIMARY_SPECIAL_GROUPS,
  type PokemonSpecialGroup,
  type PrimarySpecialGroup,
} from '../data/pokemon-special-groups'
import { POKEMON_REGIONS, type PokemonRegion } from '../lib/pokemon-catalog'
import {
  POKEMON_EV_FILTER_KEYS,
  POKEMON_GENDER_RATIO_FILTERS,
  POKEMON_TYPES,
  pokemonSortOptions,
  type PokemonEvFilter,
  type PokemonGenderRatioCategory,
  type PokemonGenderRatioFilter,
  type PokemonType,
} from '../lib/pokemon-directory'
import type { PokemonSortDirection, PokemonSortKey, PokemonStatKey } from '../lib/pokemon-sort'
import type { PokedexViewMode } from '../hooks/usePokemonCatalogControls'
import { sortByLocalizedLabel } from '../lib/alphabetical-sort'
import { SearchField } from './SearchField'
import { SelectMenu } from './SelectMenu'
import { ShinyToggle } from './ShinyToggle'
import { TypeBadge, typeLabel } from './TypeBadge'
import { TypeIcon } from './TypeIcon'

type CatalogSuggestion = {
  id: number
  name: string
  label: ReactNode
}

type Props = {
  className?: string
  children?: ReactNode
  idPrefix: string
  query: string
  searchLabel: string
  suggestions: CatalogSuggestion[]
  onQueryChange: (value: string) => void
  types: readonly PokemonType[]
  typeHelp: string
  onTypeChange: (value: PokemonType | 'all') => void
  region: PokemonRegion | 'all'
  onRegionChange: (value: string) => void
  regionPending: boolean
  sort: PokemonSortKey
  onSortChange: (value: PokemonSortKey) => void
  direction: PokemonSortDirection
  onDirectionChange: (value: PokemonSortDirection) => void
  sorting: boolean
  sortError: boolean
  legendary: boolean
  mythical: boolean
  baby: boolean
  onRarityChange: (filter: 'legendary' | 'mythical' | 'baby', checked: boolean) => void
  rarityPending: boolean
  group?: PokemonSpecialGroup | 'all'
  onGroupChange?: (value: PokemonSpecialGroup | 'all') => void
  evYield?: PokemonEvFilter
  onEvYieldChange?: (value: PokemonEvFilter) => void
  genderRatio?: PokemonGenderRatioFilter
  onGenderRatioChange?: (value: PokemonGenderRatioFilter) => void
  view?: PokedexViewMode
  onViewChange?: (value: PokedexViewMode) => void
  hasActiveFilters: boolean
  onClearFilters: () => void
  shiny: boolean
  onShinyChange: (value: boolean) => void
  extraStatus?: ReactNode
}

const EV_FILTER_LABEL_KEY = {
  hp: 'pokedex.sort.hp',
  attack: 'pokedex.sort.attack',
  defense: 'pokedex.sort.defense',
  'special-attack': 'pokedex.sort.specialAttack',
  'special-defense': 'pokedex.sort.specialDefense',
  speed: 'pokedex.sort.speed',
} as const satisfies Record<PokemonStatKey, string>

const GENDER_FILTER_LABEL_KEY = {
  'male-only': 'pokedex.gender.maleOnly',
  'female-only': 'pokedex.gender.femaleOnly',
  balanced: 'pokedex.gender.balanced',
  'male-skewed': 'pokedex.gender.maleSkewed',
  'female-skewed': 'pokedex.gender.femaleSkewed',
  genderless: 'pokedex.gender.genderless',
} as const satisfies Record<PokemonGenderRatioCategory, string>

const SPECIAL_GROUP_ICONS: Record<PrimarySpecialGroup, typeof Sprout> = {
  starter: Sprout,
  'pseudo-legendary': Crown,
  'ultra-beast': Orbit,
  paradox: Clock,
  fossil: Bone,
  convergent: GitCompareArrows,
}

export function PokemonCatalogFilters({
  className = '',
  children,
  idPrefix,
  query,
  searchLabel,
  suggestions,
  onQueryChange,
  types,
  typeHelp,
  onTypeChange,
  region,
  onRegionChange,
  regionPending,
  sort,
  onSortChange,
  direction,
  onDirectionChange,
  sorting,
  sortError,
  legendary,
  mythical,
  baby,
  onRarityChange,
  rarityPending,
  group = 'all',
  onGroupChange,
  evYield = 'all',
  onEvYieldChange,
  genderRatio = 'all',
  onGenderRatioChange,
  view,
  onViewChange,
  hasActiveFilters,
  onClearFilters,
  shiny,
  onShinyChange,
  extraStatus,
}: Props) {
  const { language, t } = useLanguage()
  const [additionalFiltersOpen, setAdditionalFiltersOpen] = useState(false)
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [activeSuggestion, setActiveSuggestion] = useState(-1)
  const options = pokemonSortOptions(t)
  const directionOptions: { value: PokemonSortDirection; label: string }[] = [
    { value: 'asc', label: t('pokedex.sort.ascending') },
    { value: 'desc', label: t('pokedex.sort.descending') },
  ]
  const regionOptions = [
    { value: 'all', label: t('pokedex.region.all'), pinned: true },
    ...POKEMON_REGIONS.map(({ name }) => ({
      value: name,
      label: t(`pokedex.region.${name}`),
    })),
  ]
  const suggestionListId = `${idPrefix}-suggestions`
  const additionalFiltersId = `additional-${idPrefix}-filters`
  const typeHelpId = `${idPrefix}-type-filter-help`
  const additionalFilterCount =
    types.length +
    Number(legendary) +
    Number(mythical) +
    Number(baby) +
    Number(group !== 'all') +
    Number(evYield !== 'all') +
    Number(genderRatio !== 'all')
  const orderedSuggestions = sortByLocalizedLabel(suggestions, (suggestion) => suggestion.name, language)

  const selectSuggestion = (name: string) => {
    onQueryChange(name)
    setSuggestionsOpen(false)
    setActiveSuggestion(-1)
  }
  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setSuggestionsOpen(false)
      setActiveSuggestion(-1)
      return
    }
    if (!orderedSuggestions.length || !suggestionsOpen) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveSuggestion((current) => (current + 1) % orderedSuggestions.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveSuggestion((current) => (current <= 0 ? orderedSuggestions.length - 1 : current - 1))
    } else if (event.key === 'Enter' && activeSuggestion >= 0) {
      event.preventDefault()
      selectSuggestion(orderedSuggestions[activeSuggestion].name)
    }
  }

  return (
    <div className={`filter-panel${className ? ` ${className}` : ''}`}>
      {children}
      <div className="filter-primary">
        <div className="pokemon-search">
          <SearchField
            value={query}
            onChange={(value) => {
              onQueryChange(value)
              setSuggestionsOpen(true)
              setActiveSuggestion(-1)
            }}
            onClear={() => {
              onQueryChange('')
              setSuggestionsOpen(false)
              setActiveSuggestion(-1)
            }}
            clearLabel={t('common.clear')}
            iconSize={20}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={suggestionsOpen && orderedSuggestions.length > 0}
            aria-controls={suggestionListId}
            aria-activedescendant={activeSuggestion >= 0 ? `${idPrefix}-suggestion-${activeSuggestion}` : undefined}
            aria-label={searchLabel}
            onFocus={() => setSuggestionsOpen(true)}
            onBlur={() => setSuggestionsOpen(false)}
            onKeyDown={handleSearchKeyDown}
            placeholder={t('notebook.searchPlaceholder')}
            autoComplete="off"
          />
          {suggestionsOpen && orderedSuggestions.length > 0 && (
            <ul id={suggestionListId} className="pokemon-suggestions" role="listbox">
              {orderedSuggestions.map((suggestion, index) => (
                <li
                  id={`${idPrefix}-suggestion-${index}`}
                  key={suggestion.name}
                  role="option"
                  aria-selected={index === activeSuggestion}
                  className={index === activeSuggestion ? 'active' : ''}
                  onMouseDown={(event) => {
                    event.preventDefault()
                    selectSuggestion(suggestion.name)
                  }}
                >
                  <span>{suggestion.label}</span>
                  <small>#{String(suggestion.id).padStart(4, '0')}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
        <SelectMenu
          className="region-field"
          icon={regionPending ? <LoaderCircle className="sort-spinner" size={18} /> : <MapPin size={18} />}
          label={t('pokedex.region.label')}
          options={regionOptions}
          value={region}
          onChange={onRegionChange}
        />
        <div className="sort-controls">
          <SelectMenu
            icon={sorting ? <LoaderCircle className="sort-spinner" size={18} /> : <ArrowUpDown size={18} />}
            label={t('pokedex.sort.label')}
            options={options}
            sortOptions={false}
            value={sort}
            onChange={onSortChange}
          />
          <SelectMenu
            className="order-field"
            icon={direction === 'asc' ? <ArrowUp size={18} /> : <ArrowDown size={18} />}
            label={t('pokedex.sort.direction')}
            options={directionOptions}
            sortOptions={false}
            value={direction}
            onChange={onDirectionChange}
          />
        </div>
      </div>
      <div className="filter-actions">
        <button
          className="filter-toggle"
          type="button"
          aria-expanded={additionalFiltersOpen}
          aria-controls={additionalFiltersId}
          onClick={() => setAdditionalFiltersOpen((open) => !open)}
        >
          <SlidersHorizontal size={18} aria-hidden="true" />
          <span>{additionalFiltersOpen ? t('pokedex.hideFilters') : t('pokedex.showFilters')}</span>
          {additionalFilterCount > 0 && (
            <span
              className="active-filter-count"
              aria-label={
                additionalFilterCount === 1
                  ? t('pokedex.activeFilterOne')
                  : t('pokedex.activeFilterCount', { count: additionalFilterCount })
              }
            >
              {additionalFilterCount}
            </span>
          )}
          <ChevronDown className={additionalFiltersOpen ? 'open' : ''} size={17} aria-hidden="true" />
        </button>
        <div className="filter-end-actions">
          {view && onViewChange && (
            <div className="pokedex-view-switcher" role="group" aria-label={t('pokedex.view.label')}>
              {(
                [
                  ['grid', t('pokedex.view.grid'), LayoutGrid],
                  ['evolution-line', t('pokedex.view.evolutionLine'), GitBranch],
                ] as const
              ).map(([mode, label, Icon], index, modes) => (
                <button
                  key={mode}
                  type="button"
                  className={`pokedex-view-option${view === mode ? ' active' : ''}`}
                  aria-pressed={view === mode}
                  onClick={() => onViewChange(mode)}
                  onKeyDown={(event) => {
                    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
                    event.preventDefault()
                    const nextIndex =
                      event.key === 'Home'
                        ? 0
                        : event.key === 'End'
                          ? modes.length - 1
                          : (index + (event.key === 'ArrowRight' ? 1 : -1) + modes.length) % modes.length
                    onViewChange(modes[nextIndex][0])
                    const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('button')
                    buttons?.[nextIndex]?.focus()
                  }}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
          {hasActiveFilters && (
            <button className="clear-filters" type="button" onClick={onClearFilters}>
              {t('pokedex.clearFilters')}
            </button>
          )}
          <ShinyToggle
            pressed={shiny}
            label={t('detail.shiny')}
            accessibleLabel={t(shiny ? 'pokedex.showNormal' : 'pokedex.showShiny')}
            onChange={onShinyChange}
          />
        </div>
      </div>
      {(query ||
        region !== 'all' ||
        types.length > 0 ||
        legendary ||
        mythical ||
        baby ||
        group !== 'all' ||
        evYield !== 'all' ||
        genderRatio !== 'all') && (
        <div className="catalog-active-filters" role="group" aria-label={t('ui.activeFilters')}>
          {query && (
            <button type="button" onClick={() => onQueryChange('')} aria-label={t('ui.removeFilter', { name: query })}>
              {query}
              <X size={14} aria-hidden="true" />
            </button>
          )}
          {group !== 'all' && onGroupChange && (
            <button
              type="button"
              onClick={() => onGroupChange('all')}
              aria-label={t('ui.removeFilter', { name: t(`pokedex.group.${group}`) })}
            >
              {t(`pokedex.group.${group}`)}
              <X size={14} aria-hidden="true" />
            </button>
          )}
          {evYield !== 'all' && onEvYieldChange && (
            <button
              type="button"
              onClick={() => onEvYieldChange('all')}
              aria-label={t('ui.removeFilter', {
                name: t('pokedex.ev.activeChip', { stat: t(EV_FILTER_LABEL_KEY[evYield]) }),
              })}
            >
              {t('pokedex.ev.activeChip', { stat: t(EV_FILTER_LABEL_KEY[evYield]) })}
              <X size={14} aria-hidden="true" />
            </button>
          )}
          {genderRatio !== 'all' && onGenderRatioChange && (
            <button
              type="button"
              onClick={() => onGenderRatioChange('all')}
              aria-label={t('ui.removeFilter', { name: t(GENDER_FILTER_LABEL_KEY[genderRatio]) })}
            >
              {t(GENDER_FILTER_LABEL_KEY[genderRatio])}
              <X size={14} aria-hidden="true" />
            </button>
          )}
          {region !== 'all' && (
            <button
              type="button"
              onClick={() => onRegionChange('all')}
              aria-label={t('ui.removeFilter', { name: t(`pokedex.region.${region}`) })}
            >
              {t(`pokedex.region.${region}`)}
              <X size={14} aria-hidden="true" />
            </button>
          )}
          {types.map((type, index) => (
            <button
              key={type}
              type="button"
              onClick={() => onTypeChange(type)}
              aria-label={t('ui.removeFilter', { name: typeLabel(type, language) })}
            >
              <span>{index + 1}</span>
              <TypeBadge type={type} />
              <X size={14} aria-hidden="true" />
            </button>
          ))}
          {(['legendary', 'mythical', 'baby'] as const)
            .filter((key) => ({ legendary, mythical, baby })[key])
            .map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => onRarityChange(key, false)}
                aria-label={t('ui.removeFilter', { name: t(`pokedex.rarity.${key}`) })}
              >
                {t(`pokedex.rarity.${key}`)}
                <X size={14} aria-hidden="true" />
              </button>
            ))}
        </div>
      )}
      <div id={additionalFiltersId} className="additional-filters" hidden={!additionalFiltersOpen}>
        <fieldset className="type-filter" aria-describedby={typeHelpId}>
          <legend>{t('pokedex.type.label')}</legend>
          <p id={typeHelpId}>{typeHelp}</p>
          <div className="type-filter-grid">
            <button className="type-filter-option type-all" type="button" onClick={() => onTypeChange('all')}>
              <span className="type-filter-icon" aria-hidden="true">
                <Layers3 />
              </span>
              <span>{t('pokedex.all')}</span>
            </button>
            {POKEMON_TYPES.map((item) => {
              const label = typeLabel(item, language)
              const selectionOrder = types.indexOf(item) + 1
              const selectionId = `${idPrefix}-type-${item}-selection`
              return (
                <label className={`type-filter-option type-${item}`} key={item}>
                  <input
                    type="checkbox"
                    name={`${idPrefix}-type`}
                    value={item}
                    checked={selectionOrder > 0}
                    aria-describedby={selectionOrder > 0 ? selectionId : undefined}
                    onChange={() => onTypeChange(item)}
                  />
                  <span className="type-filter-icon" aria-hidden="true">
                    <TypeIcon type={item} />
                  </span>
                  <span>{label}</span>
                  <span className="type-filter-check" aria-hidden="true">
                    {selectionOrder || ''}
                  </span>
                  {selectionOrder > 0 && (
                    <span hidden id={selectionId}>
                      {t('pokedex.type.selectionOrder', { order: selectionOrder })}
                    </span>
                  )}
                </label>
              )
            })}
          </div>
        </fieldset>
        <div className="rarity-filter" role="group" aria-label={t('pokedex.rarity.label')}>
          <span>{t('pokedex.rarity.label')}</span>
          <label>
            <input
              type="checkbox"
              checked={legendary}
              onChange={(event) => onRarityChange('legendary', event.target.checked)}
            />
            {t('pokedex.rarity.legendary')}
          </label>
          <label>
            <input
              type="checkbox"
              checked={mythical}
              onChange={(event) => onRarityChange('mythical', event.target.checked)}
            />
            {t('pokedex.rarity.mythical')}
          </label>
          <label>
            <input type="checkbox" checked={baby} onChange={(event) => onRarityChange('baby', event.target.checked)} />
            {t('pokedex.rarity.baby')}
          </label>
        </div>
        {onEvYieldChange && (
          <div className="special-group-filter ev-yield-filter" role="group" aria-label={t('pokedex.ev.filterLabel')}>
            <span>{t('pokedex.ev.filterLabel')}</span>
            <div className="special-group-chips">
              {POKEMON_EV_FILTER_KEYS.map((stat) => {
                const selected = evYield === stat
                return (
                  <button
                    key={stat}
                    type="button"
                    className={`special-group-chip${selected ? ' active' : ''}`}
                    aria-pressed={selected}
                    onClick={() => onEvYieldChange(selected ? 'all' : stat)}
                  >
                    <span>{t(EV_FILTER_LABEL_KEY[stat])}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
        {onGenderRatioChange && (
          <div
            className="special-group-filter gender-ratio-filter"
            role="group"
            aria-label={t('pokedex.gender.filterLabel')}
          >
            <span>{t('pokedex.gender.filterLabel')}</span>
            <div className="special-group-chips">
              {POKEMON_GENDER_RATIO_FILTERS.map((category) => {
                const selected = genderRatio === category
                return (
                  <button
                    key={category}
                    type="button"
                    className={`special-group-chip${selected ? ' active' : ''}`}
                    aria-pressed={selected}
                    onClick={() => onGenderRatioChange(selected ? 'all' : category)}
                  >
                    <span>{t(GENDER_FILTER_LABEL_KEY[category])}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
        {onGroupChange && (
          <div className="special-group-filter" role="group" aria-label={t('pokedex.group.label')}>
            <span>{t('pokedex.group.label')}</span>
            <div className="special-group-chips">
              {PRIMARY_SPECIAL_GROUPS.map((item) => {
                const Icon = SPECIAL_GROUP_ICONS[item]
                const selected = item === 'paradox' ? isParadoxGroup(group) : group === item
                const count = getSpecialGroupCount(item)
                return (
                  <button
                    key={item}
                    type="button"
                    className={`special-group-chip${selected ? ' active' : ''}`}
                    aria-pressed={selected}
                    onClick={() => onGroupChange(selected ? 'all' : item)}
                  >
                    <Icon size={15} aria-hidden="true" />
                    <span>{t(`pokedex.group.${item}`)}</span>
                    <small>{count}</small>
                  </button>
                )
              })}
            </div>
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
                    onClick={() => onGroupChange(value)}
                  >
                    {t(labelKey)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      {sorting && (
        <p className="sort-status" role="status">
          {t('pokedex.sort.loading')}
        </p>
      )}
      {sortError && (
        <p className="sort-status inline-sort-error" role="alert">
          {t('pokedex.sort.error')}
        </p>
      )}
      {rarityPending && (
        <p className="sort-status" role="status">
          {t('pokedex.rarity.loading')}
        </p>
      )}
      {regionPending && (
        <p className="sort-status" role="status">
          {t('pokedex.region.loading')}
        </p>
      )}
      {extraStatus}
    </div>
  )
}
