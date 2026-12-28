import { ArrowLeftRight, Filter, Layers, Search, Sparkles } from 'lucide-react'
import { useMemo, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import { EmptyState, InlineRetryError } from '../components/FeedbackState'
import { Loading } from '../components/Loading'
import { PageHeader } from '../components/PageHeader'
import { SearchField } from '../components/SearchField'
import { SelectMenu } from '../components/SelectMenu'
import { typeLabel } from '../components/TypeBadge'
import { VersionExclusiveCard } from '../components/VersionExclusiveCard'
import { useLanguage } from '../contexts/LanguageContext'
import {
  countFilteredExclusives,
  DEFAULT_VERSION_PAIR_ID,
  filterVersionComparisonRows,
  getPairPokemonSlugs,
  getVersionPair,
  parseVersionPairId,
  VERSION_PAIRS,
  type FilteredComparisonRow,
  type VersionExclusivesStageMode,
} from '../data/version-exclusives'
import { useChunkedPokemonCardDetails } from '../hooks/useChunkedPokemonCardDetails'
import { useSearchParamUpdater } from '../hooks/useSearchParamUpdater'
import { formatNumber } from '../lib/api'
import { BATTLE_TYPES, type BattleType } from '../lib/type-chart'

type MobileViewMode = 'both' | 'left' | 'right'

function ComparisonRowView({
  item,
  pairId,
  leftVersion,
  rightVersion,
  detailsBySlug,
  loading,
  loadError,
  highlightExpansions,
  mobileView,
  noCounterpartLabel,
  counterpartLabel,
}: {
  item: FilteredComparisonRow
  pairId: ReturnType<typeof parseVersionPairId>
  leftVersion: { name: string; accent: string }
  rightVersion: { name: string; accent: string }
  detailsBySlug: ReturnType<typeof useChunkedPokemonCardDetails>['data']
  loading: boolean
  loadError: boolean
  highlightExpansions: boolean
  mobileView: MobileViewMode
  noCounterpartLabel: string
  counterpartLabel: string
}) {
  const { row, leftMatches, rightMatches } = item
  const isExpansion = row.scope !== 'base'
  const showLeft = mobileView !== 'right'
  const showRight = mobileView !== 'left'

  if (mobileView === 'left' && (!row.left || !leftMatches)) return null
  if (mobileView === 'right' && (!row.right || !rightMatches)) return null

  return (
    <div
      role="row"
      className={`version-comparison-row${row.counterpart ? ' is-counterpart-row' : ''}${
        highlightExpansions && isExpansion ? ' is-expansion-row' : ''
      } mobile-view-${mobileView}`}
    >
      {showLeft && (
        <div role="cell" className="version-comparison-cell version-comparison-cell-left">
          {row.left ? (
            <VersionExclusiveCard
              entry={row.left}
              pairId={pairId}
              versionName={leftVersion.name}
              versionAccent={leftVersion.accent}
              details={detailsBySlug[row.left.slug]}
              loading={loading}
              loadError={loadError}
              scope={row.scope}
              expansion={row.expansion}
              highlightExpansion={highlightExpansions}
              muted={!leftMatches}
              counterpartEntry={row.counterpart ? row.right : null}
              showCounterpartHint={mobileView === 'left' || !rightMatches}
            />
          ) : (
            <div className="version-comparison-empty-cell" aria-label={noCounterpartLabel}>
              <span aria-hidden="true">—</span>
            </div>
          )}
        </div>
      )}

      {mobileView === 'both' && (
        <div role="cell" className="version-comparison-connector" aria-hidden={!row.counterpart}>
          {row.counterpart ? (
            <span className="counterpart-connector-badge" title={counterpartLabel} aria-label={counterpartLabel}>
              <ArrowLeftRight size={15} aria-hidden="true" />
            </span>
          ) : (
            <span className="counterpart-connector-empty" aria-hidden="true">
              ·
            </span>
          )}
        </div>
      )}

      {showRight && (
        <div role="cell" className="version-comparison-cell version-comparison-cell-right">
          {row.right ? (
            <VersionExclusiveCard
              entry={row.right}
              pairId={pairId}
              versionName={rightVersion.name}
              versionAccent={rightVersion.accent}
              details={detailsBySlug[row.right.slug]}
              loading={loading}
              loadError={loadError}
              scope={row.scope}
              expansion={row.expansion}
              highlightExpansion={highlightExpansions}
              muted={!rightMatches}
              counterpartEntry={row.counterpart ? row.left : null}
              showCounterpartHint={mobileView === 'right' || !leftMatches}
            />
          ) : (
            <div className="version-comparison-empty-cell" aria-label={noCounterpartLabel}>
              <span aria-hidden="true">—</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function VersionExclusivesPage() {
  const { language, t } = useLanguage()
  const [, setSearchParams] = useSearchParams()
  const { searchParams, updateSearchParam } = useSearchParamUpdater()
  const [mobileView, setMobileView] = useState<MobileViewMode>('both')

  const pairId = parseVersionPairId(searchParams.get('pair'))
  const pair = getVersionPair(pairId)
  const query = searchParams.get('q') ?? ''
  const rawType = searchParams.get('type') ?? ''
  const selectedType = (BATTLE_TYPES as readonly string[]).includes(rawType) ? (rawType as BattleType) : ''
  const stageMode: VersionExclusivesStageMode = searchParams.get('stage') === 'base' ? 'base' : 'all'
  const highlightExpansions = searchParams.get('dlc') === '1'

  const pairSlugs = useMemo(() => getPairPokemonSlugs(pair), [pair])
  const { data: detailsBySlug, error, loading, retry } = useChunkedPokemonCardDetails(pairSlugs)

  const filteredRows = useMemo(
    () =>
      filterVersionComparisonRows(
        pair.rows,
        {
          query,
          type: selectedType,
          stageMode,
          highlightExpansions,
        },
        detailsBySlug,
      ),
    [detailsBySlug, highlightExpansions, pair.rows, query, selectedType, stageMode],
  )

  const counts = useMemo(() => countFilteredExclusives(filteredRows), [filteredRows])
  const baseRows = useMemo(
    () =>
      highlightExpansions && pair.hasExpansions
        ? filteredRows.filter((item) => item.row.scope === 'base')
        : filteredRows,
    [filteredRows, highlightExpansions, pair.hasExpansions],
  )
  const expansionRows = useMemo(
    () => (highlightExpansions && pair.hasExpansions ? filteredRows.filter((item) => item.row.scope !== 'base') : []),
    [filteredRows, highlightExpansions, pair.hasExpansions],
  )
  const expansionTotalInPair = useMemo(() => pair.rows.filter((row) => row.scope !== 'base').length, [pair.rows])

  const typeOptions: Array<{ value: BattleType | ''; label: string; pinned?: boolean }> = useMemo(
    () => [
      { value: '', label: t('versionExclusives.allTypes'), pinned: true },
      ...BATTLE_TYPES.map((type) => ({
        value: type,
        label: typeLabel(type, language),
      })),
    ],
    [language, t],
  )

  const hasActiveFilters = Boolean(query || selectedType || stageMode === 'base' || highlightExpansions)
  const waitingForTypeFilter = Boolean(selectedType) && loading && filteredRows.length === 0

  const selectPair = (nextPairId: typeof pairId) => {
    setMobileView('both')
    updateSearchParam('pair', nextPairId, '')
  }

  const clearFilters = () => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('q')
        next.delete('type')
        next.delete('stage')
        next.delete('dlc')
        return next
      },
      { replace: true },
    )
  }

  return (
    <section className="page content-width version-exclusives-page">
      <PageHeader
        eyebrow={t('versionExclusives.eyebrow')}
        title={t('versionExclusives.title')}
        description={t('versionExclusives.description')}
      />

      <nav className="version-pair-selector" aria-label={t('versionExclusives.pairSelector')}>
        {VERSION_PAIRS.map((option) => {
          const active = option.id === pair.id
          return (
            <button
              key={option.id}
              type="button"
              className={`version-pair-pill${active ? ' is-active' : ''}`}
              aria-pressed={active}
              onClick={() => selectPair(option.id)}
              style={
                {
                  '--pair-left': option.leftVersion.accent,
                  '--pair-right': option.rightVersion.accent,
                } as CSSProperties
              }
            >
              <span className="version-pair-gen">
                {t('versionExclusives.genShort', { roman: option.romanGeneration })}
              </span>
              <span className="version-pair-label">
                <span className="version-dot version-dot-left" aria-hidden="true" />
                {option.leftVersion.name}
                <span className="version-pair-vs" aria-hidden="true">
                  /
                </span>
                <span className="version-dot version-dot-right" aria-hidden="true" />
                {option.rightVersion.name}
              </span>
            </button>
          )
        })}
      </nav>

      <div className="version-exclusives-toolbar">
        <SearchField
          value={query}
          onChange={(value) => updateSearchParam('q', value)}
          clearLabel={t('common.clear')}
          compact
          aria-label={t('versionExclusives.searchLabel')}
          placeholder={t('versionExclusives.searchPlaceholder')}
        />

        <SelectMenu
          className="version-type-select"
          icon={<Filter size={16} aria-hidden="true" />}
          label={t('versionExclusives.typeFilter')}
          options={typeOptions}
          value={selectedType}
          onChange={(value) => updateSearchParam('type', value)}
        />

        <div className="version-stage-toggle" role="group" aria-label={t('versionExclusives.stageFilter')}>
          <button
            type="button"
            aria-pressed={stageMode === 'all'}
            onClick={() => updateSearchParam('stage', 'all', 'all')}
          >
            <Layers size={15} aria-hidden="true" />
            {t('versionExclusives.stageAll')}
          </button>
          <button
            type="button"
            aria-pressed={stageMode === 'base'}
            onClick={() => updateSearchParam('stage', 'base', 'all')}
          >
            {t('versionExclusives.stageBase')}
          </button>
        </div>

        <button
          type="button"
          className={`version-dlc-toggle${highlightExpansions ? ' is-active' : ''}`}
          aria-pressed={highlightExpansions}
          disabled={!pair.hasExpansions}
          onClick={() => updateSearchParam('dlc', highlightExpansions ? '' : '1')}
          title={pair.hasExpansions ? t('versionExclusives.highlightDlc') : t('versionExclusives.noDlcInPair')}
        >
          <Sparkles size={15} aria-hidden="true" />
          <span>{t('versionExclusives.highlightDlc')}</span>
          {pair.hasExpansions && (
            <span className="version-dlc-count">{formatNumber(expansionTotalInPair, language)}</span>
          )}
        </button>
      </div>

      <div className="version-exclusives-summary-bar">
        <p className="version-exclusives-status" role="status" aria-live="polite">
          {t('versionExclusives.summary', {
            total: formatNumber(counts.total, language),
            leftVersion: pair.leftVersion.name,
            leftCount: formatNumber(counts.left, language),
            rightVersion: pair.rightVersion.name,
            rightCount: formatNumber(counts.right, language),
          })}
        </p>
        {hasActiveFilters && (
          <button type="button" className="button secondary compact-action" onClick={clearFilters}>
            {t('versionExclusives.clearFilters')}
          </button>
        )}
      </div>

      {error && (
        <InlineRetryError
          message={t('versionExclusives.detailsError')}
          retryLabel={t('common.retry')}
          onRetry={retry}
        />
      )}

      <div className="version-mobile-switcher" role="tablist" aria-label={t('versionExclusives.mobileViewLabel')}>
        <button type="button" role="tab" aria-selected={mobileView === 'both'} onClick={() => setMobileView('both')}>
          {t('versionExclusives.mobileBoth')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileView === 'left'}
          onClick={() => setMobileView('left')}
          style={{ '--tab-accent': pair.leftVersion.accent } as CSSProperties}
        >
          {pair.leftVersion.name} ({formatNumber(counts.left, language)})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileView === 'right'}
          onClick={() => setMobileView('right')}
          style={{ '--tab-accent': pair.rightVersion.accent } as CSSProperties}
        >
          {pair.rightVersion.name} ({formatNumber(counts.right, language)})
        </button>
      </div>

      {waitingForTypeFilter ? (
        <Loading />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={<Search />}
          title={t('versionExclusives.emptyTitle')}
          description={t('versionExclusives.emptyDescription')}
        >
          <button type="button" className="button secondary" onClick={clearFilters}>
            {t('versionExclusives.clearFilters')}
          </button>
          {pair.id !== DEFAULT_VERSION_PAIR_ID && (
            <button type="button" className="button secondary" onClick={() => selectPair(DEFAULT_VERSION_PAIR_ID)}>
              {t('versionExclusives.resetPair')}
            </button>
          )}
        </EmptyState>
      ) : (
        <div
          className={`version-comparison-ledger mobile-view-${mobileView}`}
          role="table"
          aria-label={t('versionExclusives.tableLabel', {
            leftVersion: pair.leftVersion.name,
            rightVersion: pair.rightVersion.name,
          })}
        >
          <div role="rowgroup" className="version-comparison-head">
            <div role="row" className="version-comparison-header-row">
              <div
                role="columnheader"
                className="version-column-header version-column-header-left"
                style={{ '--version-accent': pair.leftVersion.accent } as CSSProperties}
              >
                <span className="version-column-title">Pokémon {pair.leftVersion.name}</span>
                <span className="version-column-count">
                  {t('versionExclusives.columnCount', { count: formatNumber(counts.left, language) })}
                </span>
              </div>
              <div role="columnheader" className="version-column-header-center">
                <ArrowLeftRight size={15} aria-hidden="true" />
                <span className="sr-only">{t('versionExclusives.counterpartColumn')}</span>
              </div>
              <div
                role="columnheader"
                className="version-column-header version-column-header-right"
                style={{ '--version-accent': pair.rightVersion.accent } as CSSProperties}
              >
                <span className="version-column-title">Pokémon {pair.rightVersion.name}</span>
                <span className="version-column-count">
                  {t('versionExclusives.columnCount', { count: formatNumber(counts.right, language) })}
                </span>
              </div>
            </div>
          </div>

          {highlightExpansions && pair.hasExpansions ? (
            <>
              {baseRows.length > 0 && (
                <div role="rowgroup" className="version-comparison-group">
                  <div className="version-comparison-section-bar">
                    <span>{t('versionExclusives.sectionBase')}</span>
                    <span>{formatNumber(baseRows.length, language)}</span>
                  </div>
                  {baseRows.map((item) => (
                    <ComparisonRowView
                      key={item.row.id}
                      item={item}
                      pairId={pair.id}
                      leftVersion={pair.leftVersion}
                      rightVersion={pair.rightVersion}
                      detailsBySlug={detailsBySlug}
                      loading={loading}
                      loadError={Boolean(error)}
                      highlightExpansions={highlightExpansions}
                      mobileView={mobileView}
                      noCounterpartLabel={t('versionExclusives.noCounterpart')}
                      counterpartLabel={t('versionExclusives.counterpartLabel')}
                    />
                  ))}
                </div>
              )}

              {expansionRows.length > 0 && (
                <div role="rowgroup" className="version-comparison-group is-expansion-group">
                  <div className="version-comparison-section-bar is-expansion-bar">
                    <span>
                      <Sparkles size={14} aria-hidden="true" /> {t('versionExclusives.sectionDlc')}
                    </span>
                    <span>{formatNumber(expansionRows.length, language)}</span>
                  </div>
                  {expansionRows.map((item) => (
                    <ComparisonRowView
                      key={item.row.id}
                      item={item}
                      pairId={pair.id}
                      leftVersion={pair.leftVersion}
                      rightVersion={pair.rightVersion}
                      detailsBySlug={detailsBySlug}
                      loading={loading}
                      loadError={Boolean(error)}
                      highlightExpansions={highlightExpansions}
                      mobileView={mobileView}
                      noCounterpartLabel={t('versionExclusives.noCounterpart')}
                      counterpartLabel={t('versionExclusives.counterpartLabel')}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div role="rowgroup" className="version-comparison-group">
              {filteredRows.map((item) => (
                <ComparisonRowView
                  key={item.row.id}
                  item={item}
                  pairId={pair.id}
                  leftVersion={pair.leftVersion}
                  rightVersion={pair.rightVersion}
                  detailsBySlug={detailsBySlug}
                  loading={loading}
                  loadError={Boolean(error)}
                  highlightExpansions={highlightExpansions}
                  mobileView={mobileView}
                  noCounterpartLabel={t('versionExclusives.noCounterpart')}
                  counterpartLabel={t('versionExclusives.counterpartLabel')}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
