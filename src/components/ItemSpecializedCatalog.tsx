import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Disc3,
  Gamepad2,
  Info,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tags,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLanguage } from '../contexts/LanguageContext'
import {
  BERRY_FIRMNESSES,
  BERRY_FLAVORS,
  BERRY_PAGE_SIZE,
  EVOLUTION_PAGE_SIZE,
  ITEM_CATALOG_MAX_QUERY,
  MACHINE_PAGE_SIZE,
  filterAndSortBerries,
  filterAndSortEvolutionItems,
  filterAndSortPokeballs,
  parseBerryFirmnessFilter,
  parseBerryFlavorFilter,
  parseEvolutionGroupFilter,
  parseMachineKindFilter,
  parseMachineTypeFilter,
  parseMachineVersionFilter,
  parsePokeballConditionFilter,
  parsePositivePage,
  parseSortDirection,
  parseSortKey,
  sortMachineRows,
  type BerryRow,
  type BerrySortKey,
  type EvolutionFormItemRow,
  type EvolutionSortKey,
  type ItemCatalogView,
  type MachineSortKey,
  type PokeballRow,
  type PokeballSortKey,
  type SortDirection,
} from '../lib/item-catalogs'
import {
  useBerryBattleEffects,
  useBerryCatalog,
  useEvolutionFormItemCatalog,
  useMachineCatalog,
  usePokeballCatalog,
} from '../hooks/useSpecializedItemCatalog'
import { getPokeballMechanic, POKEBALL_CONDITION_GROUPS, type PokeballConditionGroup } from '../data/pokeball-mechanics'
import { MACHINE_KINDS, MACHINE_VERSION_GROUPS } from '../data/machine-versions'
import { EVOLUTION_ITEM_GROUPS } from '../data/evolution-form-items'
import {
  formatNumber,
  localizedApiTerm,
  localizedName,
  localizedTextResult,
  normalizeSearchText,
  prettyName,
} from '../lib/api'
import { defaultPokemonNameForSpecies } from '../lib/pokemon-species'
import { BATTLE_TYPES } from '../lib/type-chart'
import { ItemImage } from './ItemImage'
import { LocalizedResourceName } from './LocalizedResourceName'
import { SearchField } from './SearchField'
import { SelectMenu } from './SelectMenu'
import { Pagination } from './Pagination'
import { TypeBadge, typeLabel } from './TypeBadge'
import { DamageClassBadge } from './SemanticBadges'
import { EmptyState, InlineRetryError } from './FeedbackState'

function SortHeaderButton<K extends string>({
  columnKey,
  label,
  activeKey,
  direction,
  onToggle,
}: {
  columnKey: K
  label: string
  activeKey: K
  direction: SortDirection
  onToggle: (key: K) => void
}) {
  const { t } = useLanguage()
  const active = activeKey === columnKey
  const Icon = active ? (direction === 'ascending' ? ArrowUp : ArrowDown) : ArrowUpDown

  return (
    <button
      type="button"
      className="item-catalog-sort-btn"
      aria-pressed={active}
      aria-label={t('resource.sortColumn', { column: label })}
      onClick={() => onToggle(columnKey)}
    >
      <span>{label}</span>
      <Icon size={14} aria-hidden="true" />
    </button>
  )
}

function TableSkeleton() {
  const { t } = useLanguage()
  return (
    <div className="resource-list-skeleton" role="status" aria-label={t('common.loadingShort')}>
      {Array.from({ length: 6 }, (_, index) => (
        <div className="data-row-skeleton skeleton" key={index} />
      ))}
    </div>
  )
}

function useCatalogParamUpdater() {
  const [searchParams, setSearchParams] = useSearchParams()
  const updateParam = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams)
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setSearchParams(next, { replace: true })
  }
  return { searchParams, updateParam }
}

const POKEBALL_CONDITION_LABEL_KEY = {
  standard: 'itemCatalog.pokeballs.group.standard',
  turn: 'itemCatalog.pokeballs.group.turn',
  weight: 'itemCatalog.pokeballs.group.weight',
  type: 'itemCatalog.pokeballs.group.type',
  'night-cave': 'itemCatalog.pokeballs.group.nightCave',
  level: 'itemCatalog.pokeballs.group.level',
  status: 'itemCatalog.pokeballs.group.status',
  special: 'itemCatalog.pokeballs.group.special',
} as const satisfies Record<PokeballConditionGroup, string>

const POKEBALL_SORT_KEYS: readonly PokeballSortKey[] = ['name', 'multiplier', 'price']

function PokeballsCatalogView() {
  const { apiLanguage, language, t } = useLanguage()
  const { searchParams, updateParam } = useCatalogParamUpdater()
  const query = (searchParams.get('q') ?? '').slice(0, ITEM_CATALOG_MAX_QUERY)
  const condition = parsePokeballConditionFilter(searchParams.get('condition'))
  const sortKey = parseSortKey(searchParams.get('sort'), POKEBALL_SORT_KEYS, 'multiplier')
  const direction = parseSortDirection(searchParams.get('direction'))
  const catalog = usePokeballCatalog(true)

  const rows = useMemo<PokeballRow[]>(
    () =>
      catalog.data.map((entry) => {
        const mechanic = getPokeballMechanic(entry.slug)
        const displayName = localizedName(entry.detail.names, apiLanguage) || prettyName(entry.slug)
        const fallbackEffect =
          localizedTextResult(entry.detail.effect_entries, ['short_effect', 'effect'], apiLanguage).text ||
          localizedTextResult(entry.detail.flavor_text_entries, ['text', 'flavor_text'], apiLanguage).text
        const conditionText = mechanic
          ? t(`itemCatalog.pokeballs.condition.${mechanic.conditionCode}` as never)
          : fallbackEffect || '—'
        return {
          slug: entry.slug,
          resource: entry.resource,
          displayName,
          sprite: entry.detail.sprites?.default ?? null,
          cost: entry.detail.cost,
          mechanic,
          conditionGroup: mechanic?.conditionGroup ?? 'special',
          conditionText,
          multiplierDisplay: mechanic?.multiplierDisplay ?? '—',
          sortMultiplier: mechanic?.maxMultiplier ?? 0,
        }
      }),
    [apiLanguage, catalog.data, t],
  )

  const filtered = useMemo(
    () => filterAndSortPokeballs(rows, { query, condition, sortKey, direction, language }),
    [condition, direction, language, query, rows, sortKey],
  )

  const toggleSort = (key: PokeballSortKey) => {
    const nextDirection: SortDirection = sortKey === key && direction === 'ascending' ? 'descending' : 'ascending'
    updateParam({ sort: key, direction: nextDirection })
  }

  return (
    <section className="item-catalog-section" aria-label={t('itemCatalog.tabs.pokeballs')}>
      <header className="item-catalog-intro">
        <h2>{t('itemCatalog.pokeballs.title')}</h2>
        <p>{t('itemCatalog.pokeballs.subtitle')}</p>
      </header>

      <div className="item-catalog-toolbar">
        <SearchField
          value={query}
          onChange={(value) => updateParam({ q: value.slice(0, ITEM_CATALOG_MAX_QUERY) || null })}
          clearLabel={t('common.clear')}
          compact
          aria-label={t('itemCatalog.pokeballs.searchPlaceholder')}
          placeholder={t('itemCatalog.pokeballs.searchPlaceholder')}
          maxLength={ITEM_CATALOG_MAX_QUERY}
        />
        <div className="item-catalog-chips" role="group" aria-label={t('itemCatalog.pokeballs.conditionFilter')}>
          <button
            type="button"
            className="item-catalog-chip"
            aria-pressed={condition === 'all'}
            onClick={() => updateParam({ condition: null })}
          >
            {t('itemCatalog.filterAll')}
          </button>
          {POKEBALL_CONDITION_GROUPS.map((group) => (
            <button
              key={group}
              type="button"
              className="item-catalog-chip"
              aria-pressed={condition === group}
              onClick={() => updateParam({ condition: condition === group ? null : group })}
            >
              {t(POKEBALL_CONDITION_LABEL_KEY[group])}
            </button>
          ))}
        </div>
      </div>

      <p className="resource-result-summary" role="status">
        {t('resource.collectionCount', { count: formatNumber(filtered.length, language) })}
      </p>

      {catalog.loading && <TableSkeleton />}
      {catalog.error && (
        <InlineRetryError message={t('resource.loadError')} retryLabel={t('common.retry')} onRetry={catalog.retry} />
      )}

      {!catalog.loading && !catalog.error && filtered.length > 0 && (
        <div
          className="item-catalog-table-scroll"
          tabIndex={0}
          role="region"
          aria-label={t('itemCatalog.pokeballs.title')}
        >
          <table className="tool-table item-catalog-table item-catalog-table-pokeballs">
            <thead>
              <tr>
                <th scope="col">
                  <SortHeaderButton
                    columnKey="name"
                    label={t('itemCatalog.columns.item')}
                    activeKey={sortKey}
                    direction={direction}
                    onToggle={toggleSort}
                  />
                </th>
                <th scope="col">
                  <SortHeaderButton
                    columnKey="multiplier"
                    label={t('itemCatalog.columns.multiplier')}
                    activeKey={sortKey}
                    direction={direction}
                    onToggle={toggleSort}
                  />
                </th>
                <th scope="col">{t('itemCatalog.columns.condition')}</th>
                <th scope="col">
                  <SortHeaderButton
                    columnKey="price"
                    label={t('itemCatalog.columns.price')}
                    activeKey={sortKey}
                    direction={direction}
                    onToggle={toggleSort}
                  />
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.slug}>
                  <th scope="row" data-label={t('itemCatalog.columns.item')}>
                    <Link className="item-catalog-item-link" to={`/explore/item/${encodeURIComponent(row.slug)}`}>
                      <span className="item-catalog-sprite">
                        <ItemImage
                          name={row.slug}
                          preferredSource={row.sprite}
                          alt=""
                          width="30"
                          height="30"
                          loading="lazy"
                          decoding="async"
                        />
                      </span>
                      <span className="item-catalog-name">{row.displayName}</span>
                    </Link>
                  </th>
                  <td data-label={t('itemCatalog.columns.multiplier')}>
                    <span className="item-multiplier-badge">{row.multiplierDisplay}</span>
                  </td>
                  <td data-label={t('itemCatalog.columns.condition')}>
                    <div className="item-condition-cell">
                      <span className="item-condition-tag">{t(POKEBALL_CONDITION_LABEL_KEY[row.conditionGroup])}</span>
                      <span>{row.conditionText}</span>
                    </div>
                  </td>
                  <td data-label={t('itemCatalog.columns.price')} className="item-price-cell">
                    {row.cost > 0 ? `₽ ${formatNumber(row.cost, language)}` : t('tools.unavailablePrice')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!catalog.loading && !catalog.error && filtered.length === 0 && (
        <EmptyState icon={<Search />} title={t('resource.emptyPage')}>
          <button type="button" className="button secondary" onClick={() => updateParam({ q: null, condition: null })}>
            {t('ui.clearSearch')}
          </button>
        </EmptyState>
      )}
    </section>
  )
}

const BERRY_SORT_KEYS: readonly BerrySortKey[] = ['name', 'growth', 'naturalGiftPower', 'firmness']

function BerriesCatalogView() {
  const { apiLanguage, language, t } = useLanguage()
  const { searchParams, updateParam } = useCatalogParamUpdater()
  const query = (searchParams.get('q') ?? '').slice(0, ITEM_CATALOG_MAX_QUERY)
  const flavor = parseBerryFlavorFilter(searchParams.get('flavor'))
  const firmness = parseBerryFirmnessFilter(searchParams.get('firmness'))
  const sortKey = parseSortKey(searchParams.get('sort'), BERRY_SORT_KEYS, 'name')
  const direction = parseSortDirection(searchParams.get('direction'))
  const page = parsePositivePage(searchParams.get('page'))
  const catalog = useBerryCatalog(true)

  const baseRows = useMemo<BerryRow[]>(
    () =>
      catalog.data.map(({ detail, flavors }) => ({
        id: detail.id,
        slug: detail.name,
        itemResource: detail.item,
        displayName: prettyName(detail.item.name),
        growthTime: detail.growth_time,
        totalGrowthHours: detail.growth_time * 4,
        firmness: detail.firmness.name,
        flavors,
        naturalGiftPower: detail.natural_gift_power,
        naturalGiftType: detail.natural_gift_type.name,
        battleEffect: '',
      })),
    [catalog.data],
  )

  const filtered = useMemo(
    () => filterAndSortBerries(baseRows, { query, flavor, firmness, sortKey, direction, language }),
    [baseRows, direction, firmness, flavor, language, query, sortKey],
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / BERRY_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const visibleRows = useMemo(
    () => filtered.slice((safePage - 1) * BERRY_PAGE_SIZE, safePage * BERRY_PAGE_SIZE),
    [filtered, safePage],
  )

  const visibleItemResources = useMemo(() => visibleRows.map((row) => row.itemResource), [visibleRows])
  const { effects, loading: effectsLoading } = useBerryBattleEffects(visibleItemResources, apiLanguage)

  const toggleSort = (key: BerrySortKey) => {
    const nextDirection: SortDirection = sortKey === key && direction === 'ascending' ? 'descending' : 'ascending'
    updateParam({ sort: key, direction: nextDirection, page: null })
  }

  return (
    <section className="item-catalog-section" aria-label={t('itemCatalog.tabs.berries')}>
      <header className="item-catalog-intro">
        <h2>{t('itemCatalog.berries.title')}</h2>
        <p>{t('itemCatalog.berries.subtitle')}</p>
      </header>

      <div className="item-catalog-toolbar">
        <div className="item-catalog-controls-row">
          <SearchField
            value={query}
            onChange={(value) => updateParam({ q: value.slice(0, ITEM_CATALOG_MAX_QUERY) || null, page: null })}
            clearLabel={t('common.clear')}
            compact
            aria-label={t('itemCatalog.berries.searchPlaceholder')}
            placeholder={t('itemCatalog.berries.searchPlaceholder')}
            maxLength={ITEM_CATALOG_MAX_QUERY}
          />
          <SelectMenu
            icon={<SlidersHorizontal size={16} />}
            label={t('itemCatalog.columns.firmness')}
            value={firmness}
            onChange={(value) => updateParam({ firmness: value === 'all' ? null : value, page: null })}
            sortOptions={false}
            options={[
              { value: 'all', label: t('itemCatalog.filterAll'), pinned: true },
              ...BERRY_FIRMNESSES.map((value) => ({
                value,
                label: localizedApiTerm(value, language),
              })),
            ]}
          />
        </div>

        <div className="item-catalog-chips" role="group" aria-label={t('itemCatalog.columns.flavors')}>
          <button
            type="button"
            className="item-catalog-chip"
            aria-pressed={flavor === 'all'}
            onClick={() => updateParam({ flavor: null, page: null })}
          >
            {t('itemCatalog.filterAll')}
          </button>
          {BERRY_FLAVORS.map((item) => (
            <button
              key={item}
              type="button"
              className={`item-catalog-chip flavor-chip flavor-${item}`}
              aria-pressed={flavor === item}
              onClick={() => updateParam({ flavor: flavor === item ? null : item, page: null })}
            >
              {t(`itemCatalog.berries.flavor.${item}` as never)}
            </button>
          ))}
        </div>
      </div>

      <p className="resource-result-summary" role="status">
        {t('resource.collectionCount', { count: formatNumber(filtered.length, language) })}
      </p>

      {filtered.length > BERRY_PAGE_SIZE && (
        <Pagination
          className="collection-pagination collection-pagination-top"
          page={safePage}
          pageSize={BERRY_PAGE_SIZE}
          total={filtered.length}
          disabled={catalog.loading}
          onPageChange={(nextPage) => updateParam({ page: nextPage > 1 ? String(nextPage) : null })}
        />
      )}

      {catalog.loading && <TableSkeleton />}
      {catalog.error && (
        <InlineRetryError message={t('resource.loadError')} retryLabel={t('common.retry')} onRetry={catalog.retry} />
      )}

      {!catalog.loading && !catalog.error && visibleRows.length > 0 && (
        <div
          className="item-catalog-table-scroll"
          tabIndex={0}
          role="region"
          aria-label={t('itemCatalog.berries.title')}
        >
          <table className="tool-table item-catalog-table item-catalog-table-berries">
            <thead>
              <tr>
                <th scope="col">
                  <SortHeaderButton
                    columnKey="name"
                    label={t('itemCatalog.columns.berry')}
                    activeKey={sortKey}
                    direction={direction}
                    onToggle={toggleSort}
                  />
                </th>
                <th scope="col">
                  <SortHeaderButton
                    columnKey="growth"
                    label={t('itemCatalog.columns.growthTime')}
                    activeKey={sortKey}
                    direction={direction}
                    onToggle={toggleSort}
                  />
                </th>
                <th scope="col">
                  <SortHeaderButton
                    columnKey="firmness"
                    label={t('itemCatalog.columns.firmness')}
                    activeKey={sortKey}
                    direction={direction}
                    onToggle={toggleSort}
                  />
                </th>
                <th scope="col">{t('itemCatalog.columns.flavors')}</th>
                <th scope="col">
                  <SortHeaderButton
                    columnKey="naturalGiftPower"
                    label={t('itemCatalog.columns.naturalGift')}
                    activeKey={sortKey}
                    direction={direction}
                    onToggle={toggleSort}
                  />
                </th>
                <th scope="col">{t('itemCatalog.columns.battleEffect')}</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => {
                const activeFlavors = BERRY_FLAVORS.filter((key) => row.flavors[key] > 0)
                const effectText = effects[row.itemResource.name]
                return (
                  <tr key={row.slug}>
                    <th scope="row" data-label={t('itemCatalog.columns.berry')}>
                      <Link
                        className="item-catalog-item-link"
                        to={`/explore/item/${encodeURIComponent(row.itemResource.name)}`}
                      >
                        <span className="item-catalog-sprite">
                          <ItemImage
                            name={row.itemResource.name}
                            alt=""
                            width="30"
                            height="30"
                            loading="lazy"
                            decoding="async"
                          />
                        </span>
                        <span className="item-catalog-name">
                          <LocalizedResourceName resource={row.itemResource} />
                        </span>
                      </Link>
                    </th>
                    <td data-label={t('itemCatalog.columns.growthTime')} className="item-tabular-cell">
                      <strong>
                        {t('itemCatalog.berries.hoursTotal', { hours: formatNumber(row.totalGrowthHours, language) })}
                      </strong>
                      <small className="item-sub-meta">
                        {t('itemCatalog.berries.hoursStage', { hours: formatNumber(row.growthTime, language) })}
                      </small>
                    </td>
                    <td data-label={t('itemCatalog.columns.firmness')}>
                      <span className="item-condition-tag">{localizedApiTerm(row.firmness, language)}</span>
                    </td>
                    <td data-label={t('itemCatalog.columns.flavors')}>
                      <div className="berry-flavor-list">
                        {activeFlavors.length > 0 ? (
                          activeFlavors.map((key) => (
                            <span key={key} className={`berry-flavor-pill flavor-${key}`}>
                              {t(`itemCatalog.berries.flavor.${key}` as never)}{' '}
                              {formatNumber(row.flavors[key], language)}
                            </span>
                          ))
                        ) : (
                          <span>—</span>
                        )}
                      </div>
                    </td>
                    <td data-label={t('itemCatalog.columns.naturalGift')}>
                      <div className="berry-natural-gift">
                        <TypeBadge type={row.naturalGiftType} />
                        <strong className="item-tabular-cell">{formatNumber(row.naturalGiftPower, language)}</strong>
                      </div>
                    </td>
                    <td data-label={t('itemCatalog.columns.battleEffect')} className="item-effect-cell">
                      {effectText ? (
                        effectText
                      ) : effectsLoading ? (
                        <i className="ability-description-skeleton skeleton" />
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {!catalog.loading && !catalog.error && filtered.length === 0 && (
        <EmptyState icon={<Search />} title={t('resource.emptyPage')}>
          <button
            type="button"
            className="button secondary"
            onClick={() => updateParam({ q: null, flavor: null, firmness: null, page: null })}
          >
            {t('ui.clearSearch')}
          </button>
        </EmptyState>
      )}

      {filtered.length > BERRY_PAGE_SIZE && (
        <Pagination
          className="collection-pagination collection-pagination-bottom"
          page={safePage}
          pageSize={BERRY_PAGE_SIZE}
          total={filtered.length}
          disabled={catalog.loading}
          onPageChange={(nextPage) => updateParam({ page: nextPage > 1 ? String(nextPage) : null })}
        />
      )}
    </section>
  )
}

const MACHINE_SORT_KEYS: readonly MachineSortKey[] = ['number', 'move', 'power', 'accuracy']

function MachinesCatalogView() {
  const { apiLanguage, language, t } = useLanguage()
  const { searchParams, updateParam } = useCatalogParamUpdater()
  const query = (searchParams.get('q') ?? '').slice(0, ITEM_CATALOG_MAX_QUERY)
  const versionGroup = parseMachineVersionFilter(searchParams.get('version'))
  const kind = parseMachineKindFilter(searchParams.get('kind'))
  const moveType = parseMachineTypeFilter(searchParams.get('type'))
  const sortKey = parseSortKey(searchParams.get('sort'), MACHINE_SORT_KEYS, 'number')
  const direction = parseSortDirection(searchParams.get('direction'))
  const page = parsePositivePage(searchParams.get('page'))

  const catalog = useMachineCatalog(true, versionGroup, kind, page, query, apiLanguage)

  const displayedRows = useMemo(() => {
    const normalizedQuery = normalizeSearchText(query)
    const filtered = catalog.rows.filter((row) => {
      if (moveType !== 'all' && row.moveType !== moveType) return false
      if (!normalizedQuery) return true
      const haystack = normalizeSearchText(`${row.code} ${row.itemSlug} ${row.moveName ?? ''} ${row.moveSlug ?? ''}`)
      return haystack.includes(normalizedQuery)
    })
    return sortMachineRows(filtered, sortKey, direction, language)
  }, [catalog.rows, direction, language, moveType, query, sortKey])

  const toggleSort = (key: MachineSortKey) => {
    const nextDirection: SortDirection = sortKey === key && direction === 'ascending' ? 'descending' : 'ascending'
    updateParam({ sort: key, direction: nextDirection })
  }

  return (
    <section className="item-catalog-section" aria-label={t('itemCatalog.tabs.machines')}>
      <header className="item-catalog-intro">
        <h2>{t('itemCatalog.machines.title')}</h2>
        <p>{t('itemCatalog.machines.subtitle')}</p>
      </header>

      <div className="item-catalog-toolbar">
        <div className="item-catalog-controls-row">
          <SearchField
            value={query}
            onChange={(value) => updateParam({ q: value.slice(0, ITEM_CATALOG_MAX_QUERY) || null, page: null })}
            clearLabel={t('common.clear')}
            compact
            aria-label={t('itemCatalog.machines.searchPlaceholder')}
            placeholder={t('itemCatalog.machines.searchPlaceholder')}
            maxLength={ITEM_CATALOG_MAX_QUERY}
          />
          <SelectMenu
            icon={<Gamepad2 size={16} />}
            label={t('tools.game')}
            value={versionGroup}
            onChange={(value) => updateParam({ version: value, page: null })}
            sortOptions={false}
            options={MACHINE_VERSION_GROUPS.map((group) => ({
              value: group.slug,
              label: `${localizedApiTerm(group.slug, language)} (Gen ${group.generation})`,
            }))}
          />
          <SelectMenu
            icon={<Tags size={16} />}
            label={t('move.type')}
            value={moveType}
            onChange={(value) => updateParam({ type: value === 'all' ? null : value })}
            options={[
              { value: 'all', label: t('itemCatalog.filterAll'), pinned: true },
              ...BATTLE_TYPES.map((type) => ({
                value: type,
                label: typeLabel(type, language),
              })),
            ]}
          />
        </div>

        <div className="item-catalog-chips" role="group" aria-label={t('itemCatalog.machines.kindFilter')}>
          <button
            type="button"
            className="item-catalog-chip"
            aria-pressed={kind === 'all'}
            onClick={() => updateParam({ kind: null, page: null })}
          >
            {t('itemCatalog.filterAll')}
          </button>
          {MACHINE_KINDS.map((item) => (
            <button
              key={item}
              type="button"
              className="item-catalog-chip"
              aria-pressed={kind === item}
              onClick={() => updateParam({ kind: kind === item ? null : item, page: null })}
            >
              {item.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {catalog.historicalNotice && (
        <div className="item-historical-notice" role="status">
          <Info size={18} aria-hidden="true" />
          <div>
            <strong>{t('itemCatalog.historicalNoticeTitle')}</strong>
            <p>
              {catalog.historicalNotice === 'tr-only-sword-shield'
                ? t('itemCatalog.machines.trOnlySwordShield')
                : catalog.historicalNotice === 'hm-discontinued'
                  ? t('itemCatalog.machines.hmDiscontinued')
                  : t('itemCatalog.machines.noMachinesInVersion')}
            </p>
          </div>
        </div>
      )}

      {!catalog.historicalNotice && (
        <>
          <p className="resource-result-summary" role="status">
            {t('resource.collectionCount', { count: formatNumber(catalog.totalCount, language) })}
          </p>

          {catalog.totalCount > MACHINE_PAGE_SIZE && (
            <Pagination
              className="collection-pagination collection-pagination-top"
              page={page}
              pageSize={MACHINE_PAGE_SIZE}
              total={catalog.totalCount}
              disabled={catalog.loading}
              onPageChange={(nextPage) => updateParam({ page: nextPage > 1 ? String(nextPage) : null })}
            />
          )}

          {catalog.loading && <TableSkeleton />}
          {catalog.error && (
            <InlineRetryError
              message={t('resource.loadError')}
              retryLabel={t('common.retry')}
              onRetry={catalog.retry}
            />
          )}

          {!catalog.loading && !catalog.error && displayedRows.length > 0 && (
            <div
              className="item-catalog-table-scroll"
              tabIndex={0}
              role="region"
              aria-label={t('itemCatalog.machines.title')}
            >
              <table className="tool-table item-catalog-table item-catalog-table-machines">
                <thead>
                  <tr>
                    <th scope="col">
                      <SortHeaderButton
                        columnKey="number"
                        label={t('itemCatalog.columns.machine')}
                        activeKey={sortKey}
                        direction={direction}
                        onToggle={toggleSort}
                      />
                    </th>
                    <th scope="col">
                      <SortHeaderButton
                        columnKey="move"
                        label={t('move.name')}
                        activeKey={sortKey}
                        direction={direction}
                        onToggle={toggleSort}
                      />
                    </th>
                    <th scope="col">{t('move.type')}</th>
                    <th scope="col">{t('move.damageClass')}</th>
                    <th scope="col">
                      <SortHeaderButton
                        columnKey="power"
                        label={t('move.power')}
                        activeKey={sortKey}
                        direction={direction}
                        onToggle={toggleSort}
                      />
                    </th>
                    <th scope="col">
                      <SortHeaderButton
                        columnKey="accuracy"
                        label={t('move.accuracy')}
                        activeKey={sortKey}
                        direction={direction}
                        onToggle={toggleSort}
                      />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {displayedRows.map((row) => (
                    <tr key={row.itemSlug}>
                      <th scope="row" data-label={t('itemCatalog.columns.machine')}>
                        <Link
                          className="item-catalog-item-link"
                          to={`/explore/item/${encodeURIComponent(row.itemSlug)}`}
                        >
                          <span className="item-catalog-sprite">
                            <ItemImage
                              name={row.itemSlug}
                              fallbackIcon={Disc3}
                              alt=""
                              width="30"
                              height="30"
                              loading="lazy"
                              decoding="async"
                            />
                          </span>
                          <span className="item-machine-code">{row.code}</span>
                        </Link>
                      </th>
                      <td data-label={t('move.name')}>
                        {row.moveSlug ? (
                          <Link className="item-move-link" to={`/explore/move/${encodeURIComponent(row.moveSlug)}`}>
                            {row.moveName}
                          </Link>
                        ) : (
                          <span className="item-sub-meta">{t('itemCatalog.machines.unavailableInVersion')}</span>
                        )}
                      </td>
                      <td data-label={t('move.type')}>{row.moveType ? <TypeBadge type={row.moveType} /> : '—'}</td>
                      <td data-label={t('move.damageClass')}>
                        {row.damageClass ? <DamageClassBadge value={row.damageClass} compact /> : '—'}
                      </td>
                      <td data-label={t('move.power')} className="item-tabular-cell">
                        {row.power !== null ? formatNumber(row.power, language) : '—'}
                      </td>
                      <td data-label={t('move.accuracy')} className="item-tabular-cell">
                        {row.accuracy !== null ? `${formatNumber(row.accuracy, language)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!catalog.loading && !catalog.error && displayedRows.length === 0 && (
            <EmptyState icon={<Search />} title={t('resource.emptyPage')}>
              <button
                type="button"
                className="button secondary"
                onClick={() => updateParam({ q: null, type: null, kind: null, page: null })}
              >
                {t('ui.clearSearch')}
              </button>
            </EmptyState>
          )}

          {catalog.totalCount > MACHINE_PAGE_SIZE && (
            <Pagination
              className="collection-pagination collection-pagination-bottom"
              page={page}
              pageSize={MACHINE_PAGE_SIZE}
              total={catalog.totalCount}
              disabled={catalog.loading}
              onPageChange={(nextPage) => updateParam({ page: nextPage > 1 ? String(nextPage) : null })}
            />
          )}
        </>
      )}
    </section>
  )
}

const EVOLUTION_SORT_KEYS: readonly EvolutionSortKey[] = ['name', 'group', 'pokemonCount']

function EvolutionFormCatalogView() {
  const { language, t } = useLanguage()
  const { searchParams, updateParam } = useCatalogParamUpdater()
  const query = (searchParams.get('q') ?? '').slice(0, ITEM_CATALOG_MAX_QUERY)
  const group = parseEvolutionGroupFilter(searchParams.get('group'))
  const sortKey = parseSortKey(searchParams.get('sort'), EVOLUTION_SORT_KEYS, 'group')
  const direction = parseSortDirection(searchParams.get('direction'))
  const page = parsePositivePage(searchParams.get('page'))
  const catalog = useEvolutionFormItemCatalog(true)

  const rows = useMemo<EvolutionFormItemRow[]>(
    () =>
      catalog.data.map((entry) => ({
        ...entry,
        displayName: prettyName(entry.slug),
      })),
    [catalog.data],
  )

  const filtered = useMemo(
    () => filterAndSortEvolutionItems(rows, { query, group, sortKey, direction, language }),
    [direction, group, language, query, rows, sortKey],
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / EVOLUTION_PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const visibleRows = useMemo(
    () => filtered.slice((safePage - 1) * EVOLUTION_PAGE_SIZE, safePage * EVOLUTION_PAGE_SIZE),
    [filtered, safePage],
  )

  const groupLabel = (value: EvolutionFormItemRow['group']) =>
    value === 'evolution'
      ? t('itemCatalog.evolution.group.evolution')
      : value === 'mega'
        ? t('itemCatalog.evolution.group.mega')
        : t('itemCatalog.evolution.group.zCrystal')

  return (
    <section className="item-catalog-section" aria-label={t('itemCatalog.tabs.evolution')}>
      <header className="item-catalog-intro">
        <h2>{t('itemCatalog.evolution.title')}</h2>
        <p>{t('itemCatalog.evolution.subtitle')}</p>
      </header>

      <div className="item-catalog-toolbar">
        <div className="item-catalog-controls-row">
          <SearchField
            value={query}
            onChange={(value) => updateParam({ q: value.slice(0, ITEM_CATALOG_MAX_QUERY) || null, page: null })}
            clearLabel={t('common.clear')}
            compact
            aria-label={t('itemCatalog.evolution.searchPlaceholder')}
            placeholder={t('itemCatalog.evolution.searchPlaceholder')}
            maxLength={ITEM_CATALOG_MAX_QUERY}
          />
          <SelectMenu
            icon={<SlidersHorizontal size={16} />}
            label={t('itemCatalog.columns.sortBy')}
            value={sortKey}
            onChange={(value) => updateParam({ sort: value, page: null })}
            sortOptions={false}
            options={[
              { value: 'group', label: t('itemCatalog.evolution.sortGroup') },
              { value: 'name', label: t('itemCatalog.columns.item') },
              { value: 'pokemonCount', label: t('itemCatalog.evolution.sortPokemonCount') },
            ]}
          />
        </div>

        <div className="item-catalog-chips" role="group" aria-label={t('itemCatalog.evolution.groupFilter')}>
          <button
            type="button"
            className="item-catalog-chip"
            aria-pressed={group === 'all'}
            onClick={() => updateParam({ group: null, page: null })}
          >
            {t('itemCatalog.filterAll')}
          </button>
          {EVOLUTION_ITEM_GROUPS.map((item) => (
            <button
              key={item}
              type="button"
              className="item-catalog-chip"
              aria-pressed={group === item}
              onClick={() => updateParam({ group: group === item ? null : item, page: null })}
            >
              {groupLabel(item)}
            </button>
          ))}
        </div>
      </div>

      {(group === 'mega' || group === 'z-crystal') && (
        <div className="item-historical-notice" role="status">
          <Info size={18} aria-hidden="true" />
          <div>
            <strong>{t('itemCatalog.historicalNoticeTitle')}</strong>
            <p>
              {group === 'mega'
                ? t('itemCatalog.evolution.megaHistoricalNote')
                : t('itemCatalog.evolution.zCrystalHistoricalNote')}
            </p>
          </div>
        </div>
      )}

      <p className="resource-result-summary" role="status">
        {t('resource.collectionCount', { count: formatNumber(filtered.length, language) })}
      </p>

      {filtered.length > EVOLUTION_PAGE_SIZE && (
        <Pagination
          className="collection-pagination collection-pagination-top"
          page={safePage}
          pageSize={EVOLUTION_PAGE_SIZE}
          total={filtered.length}
          disabled={catalog.loading}
          onPageChange={(nextPage) => updateParam({ page: nextPage > 1 ? String(nextPage) : null })}
        />
      )}

      {catalog.loading && <TableSkeleton />}
      {catalog.error && (
        <InlineRetryError message={t('resource.loadError')} retryLabel={t('common.retry')} onRetry={catalog.retry} />
      )}

      {!catalog.loading && !catalog.error && visibleRows.length > 0 && (
        <div className="evolution-items-grid">
          {visibleRows.map((row) => (
            <article className={`evolution-item-card group-${row.group}`} key={`${row.group}-${row.slug}`}>
              <div className="evolution-item-card-header">
                <Link className="item-catalog-item-link" to={`/explore/item/${encodeURIComponent(row.slug)}`}>
                  <span className="item-catalog-sprite">
                    <ItemImage
                      name={row.slug}
                      fallbackIcon={Sparkles}
                      alt=""
                      width="32"
                      height="32"
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span className="item-catalog-name">
                    <LocalizedResourceName resource={row.resource} />
                  </span>
                </Link>
                <span className={`evolution-group-badge group-${row.group}`}>{groupLabel(row.group)}</span>
              </div>

              <div className="evolution-item-links">
                {row.group === 'evolution' && row.evolutionPairs.length > 0 && (
                  <ul className="evolution-pair-list">
                    {row.evolutionPairs.map((pair) => (
                      <li key={`${pair.from}-${pair.to}`} className="evolution-pair-row">
                        <Link
                          className="pokemon-pill-link"
                          to={`/pokemon/${encodeURIComponent(defaultPokemonNameForSpecies(pair.from))}`}
                        >
                          {prettyName(pair.from)}
                        </Link>
                        <ArrowRight size={14} aria-hidden="true" />
                        <Link
                          className="pokemon-pill-link is-target"
                          to={`/pokemon/${encodeURIComponent(defaultPokemonNameForSpecies(pair.to))}`}
                        >
                          {prettyName(pair.to)}
                        </Link>
                        <span className="evolution-method-badge">
                          {t(`itemCatalog.evolution.method.${pair.method}` as never)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {row.group === 'mega' && row.megaLink && (
                  <div className="evolution-pair-row">
                    <Link className="pokemon-pill-link" to={`/pokemon/${encodeURIComponent(row.megaLink.basePokemon)}`}>
                      {prettyName(row.megaLink.basePokemon)}
                    </Link>
                    <ArrowRight size={14} aria-hidden="true" />
                    <Link
                      className="pokemon-pill-link is-target"
                      to={`/pokemon/${encodeURIComponent(row.megaLink.megaPokemon)}`}
                    >
                      {prettyName(row.megaLink.megaPokemon)}
                    </Link>
                  </div>
                )}

                {row.group === 'z-crystal' && row.zCrystalLink && (
                  <div className="z-crystal-target">
                    {row.zCrystalLink.pokemon ? (
                      <div className="evolution-pair-row">
                        <Link
                          className="pokemon-pill-link"
                          to={`/pokemon/${encodeURIComponent(row.zCrystalLink.pokemon)}`}
                        >
                          {prettyName(row.zCrystalLink.pokemon)}
                        </Link>
                        {row.zCrystalLink.formPokemon && (
                          <>
                            <ArrowRight size={14} aria-hidden="true" />
                            <Link
                              className="pokemon-pill-link is-target"
                              to={`/pokemon/${encodeURIComponent(row.zCrystalLink.formPokemon)}`}
                            >
                              {prettyName(row.zCrystalLink.formPokemon)}
                            </Link>
                          </>
                        )}
                      </div>
                    ) : row.zCrystalLink.type ? (
                      <div className="z-crystal-type-rule">
                        <TypeBadge type={row.zCrystalLink.type} />
                        <span>
                          {t('itemCatalog.evolution.anyTypeMove', { type: typeLabel(row.zCrystalLink.type, language) })}
                        </span>
                      </div>
                    ) : null}
                  </div>
                )}

                {((row.group === 'evolution' && row.evolutionPairs.length === 0) ||
                  (row.group === 'mega' && !row.megaLink) ||
                  (row.group === 'z-crystal' && !row.zCrystalLink)) && (
                  <p className="item-sub-meta">{t('itemCatalog.evolution.seeItemDetails')}</p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {!catalog.loading && !catalog.error && filtered.length === 0 && (
        <EmptyState icon={<Search />} title={t('resource.emptyPage')}>
          <button
            type="button"
            className="button secondary"
            onClick={() => updateParam({ q: null, group: null, page: null })}
          >
            {t('ui.clearSearch')}
          </button>
        </EmptyState>
      )}

      {filtered.length > EVOLUTION_PAGE_SIZE && (
        <Pagination
          className="collection-pagination collection-pagination-bottom"
          page={safePage}
          pageSize={EVOLUTION_PAGE_SIZE}
          total={filtered.length}
          disabled={catalog.loading}
          onPageChange={(nextPage) => updateParam({ page: nextPage > 1 ? String(nextPage) : null })}
        />
      )}
    </section>
  )
}

export function ItemSpecializedCatalog({ view }: { view: ItemCatalogView }) {
  if (view === 'pokeballs') return <PokeballsCatalogView />
  if (view === 'berries') return <BerriesCatalogView />
  if (view === 'machines') return <MachinesCatalogView />
  return <EvolutionFormCatalogView />
}
