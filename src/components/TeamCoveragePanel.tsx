import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Swords,
  X,
} from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { TEAM_LIMITS } from '../config/app'
import { useLanguage } from '../contexts/LanguageContext'
import { useApi } from '../hooks/useApi'
import { parseCoverageTypeResource, useTeamCoverageData } from '../hooks/useTeamCoverageData'
import { apiFetch, formatDecimal, formatNumber, localizedApiTerm, prettyName } from '../lib/api'
import {
  analyzeDefensiveCoverage,
  analyzeOffensiveCoverage,
  getDefensiveCounters,
  getOffensiveCounters,
  isBattleType,
  type CoverageMemberInput,
  type CoverageMoveInput,
  type DefensiveCoverageStatus,
  type OffensiveCoverageStatus,
} from '../lib/team-coverage'
import { parseTeamPokemon, parseTeamSpecies, type Team, type TeamPokemon } from '../lib/teams'
import type { BattleType } from '../lib/type-chart'
import { InlineRetryError } from './FeedbackState'
import { SearchField } from './SearchField'
import { TeraTypeBadge } from './TeraTypeBadge'
import { TypeBadge, typeLabel } from './TypeBadge'

type CoverageTab = 'defensive' | 'offensive'
type GapSelection = { mode: CoverageTab; type: BattleType }

function formatMultiplier(multiplier: number, language: 'pt-BR' | 'en' | 'es'): string {
  if (multiplier === 0) return '0×'
  if (multiplier === 0.25) return '¼×'
  if (multiplier === 0.5) return '½×'
  if (multiplier === 1) return '1×'
  if (multiplier === 2) return '2×'
  if (multiplier === 4) return '4×'
  return `${formatDecimal(multiplier, language, 2)}×`
}

function multiplierTone(multiplier: number): string {
  if (multiplier === 0) return 'immune'
  if (multiplier <= 0.25) return 'quad-resist'
  if (multiplier < 1) return 'resist'
  if (multiplier >= 4) return 'quad-weak'
  if (multiplier > 1) return 'weak'
  return 'neutral'
}

function DefensiveStatusBadge({ status }: { status: DefensiveCoverageStatus }) {
  const { t } = useLanguage()
  if (status === 'critical') {
    return (
      <span className="coverage-status-badge critical">
        <AlertTriangle size={14} aria-hidden="true" />
        {t('teams.coverage.statusCritical')}
      </span>
    )
  }
  if (status === 'vulnerable') {
    return (
      <span className="coverage-status-badge vulnerable">
        <ShieldAlert size={14} aria-hidden="true" />
        {t('teams.coverage.statusVulnerable')}
      </span>
    )
  }
  return (
    <span className="coverage-status-badge covered">
      <CheckCircle2 size={14} aria-hidden="true" />
      {t('teams.coverage.statusCovered')}
    </span>
  )
}

function OffensiveStatusBadge({ status }: { status: OffensiveCoverageStatus }) {
  const { t } = useLanguage()
  if (status === 'uncovered') {
    return (
      <span className="coverage-status-badge critical">
        <AlertTriangle size={14} aria-hidden="true" />
        {t('teams.coverage.statusUncovered')}
      </span>
    )
  }
  if (status === 'gap') {
    return (
      <span className="coverage-status-badge vulnerable">
        <ShieldAlert size={14} aria-hidden="true" />
        {t('teams.coverage.statusOffensiveGap')}
      </span>
    )
  }
  return (
    <span className="coverage-status-badge covered">
      <CheckCircle2 size={14} aria-hidden="true" />
      {t('teams.coverage.statusCovered')}
    </span>
  )
}

function CoverageSuggestionDrawer({
  selection,
  team,
  pokemonByName,
  onClose,
  onAddPokemon,
}: {
  selection: GapSelection
  team: Team
  pokemonByName: Record<string, TeamPokemon>
  onClose: () => void
  onAddPokemon?: (pokemon: TeamPokemon, genderRate: number) => void
}) {
  const { language, t } = useLanguage()
  const headingId = useId()
  const [query, setQuery] = useState('')
  const [addingPokemon, setAddingPokemon] = useState<string | null>(null)
  const [addError, setAddError] = useState<string | null>(null)
  const addRequestRef = useRef<AbortController | null>(null)

  const defensiveCounters = useMemo(
    () => (selection.mode === 'defensive' ? getDefensiveCounters(selection.type) : null),
    [selection],
  )
  const offensiveCounters = useMemo(
    () => (selection.mode === 'offensive' ? getOffensiveCounters(selection.type) : null),
    [selection],
  )

  const counterTypes = useMemo(() => {
    if (defensiveCounters) {
      return [...defensiveCounters.immuneTypes, ...defensiveCounters.resistantTypes]
    }
    return offensiveCounters?.superEffectiveTypes ?? []
  }, [defensiveCounters, offensiveCounters])

  const [selectedCounterType, setSelectedCounterType] = useState<BattleType | null>(counterTypes[0] ?? null)

  useEffect(() => {
    setSelectedCounterType(counterTypes[0] ?? null)
    setQuery('')
    setAddError(null)
  }, [selection.mode, selection.type, counterTypes])

  useEffect(() => () => addRequestRef.current?.abort(), [])

  const activeCounterType =
    selectedCounterType && counterTypes.includes(selectedCounterType) ? selectedCounterType : (counterTypes[0] ?? null)

  const typeResource = useApi(
    activeCounterType ? `type/${encodeURIComponent(activeCounterType)}` : null,
    parseCoverageTypeResource,
  )

  const teamPokemonNames = useMemo(() => new Set(team.members.map((member) => member.pokemon)), [team.members])
  const normalizedQuery = query.trim().toLowerCase()

  const filteredPokemon = useMemo(() => {
    if (selection.mode !== 'defensive' || !typeResource.data) return []
    return typeResource.data.pokemon
      .filter(
        (name) =>
          !normalizedQuery ||
          name.includes(normalizedQuery) ||
          prettyName(name).toLowerCase().includes(normalizedQuery),
      )
      .slice(0, 18)
  }, [selection.mode, typeResource.data, normalizedQuery])

  const filteredMoves = useMemo(() => {
    if (selection.mode !== 'offensive' || !typeResource.data) return { learnable: [], other: [] }
    const matching = typeResource.data.moves.filter(
      (name) =>
        !normalizedQuery || name.includes(normalizedQuery) || prettyName(name).toLowerCase().includes(normalizedQuery),
    )

    const learnable: { name: string; members: string[] }[] = []
    const other: string[] = []

    for (const moveName of matching) {
      const learners = team.members
        .filter((member) => pokemonByName[member.pokemon]?.moves.includes(moveName))
        .map((member) => prettyName(member.pokemon))
      if (learners.length) {
        learnable.push({ name: moveName, members: [...new Set(learners)] })
      } else {
        other.push(moveName)
      }
    }

    return {
      learnable: learnable.slice(0, 14),
      other: other.slice(0, 14),
    }
  }, [selection.mode, typeResource.data, normalizedQuery, team.members, pokemonByName])

  const handleAdd = async (pokemonName: string) => {
    if (!onAddPokemon || team.members.length >= TEAM_LIMITS.members || addingPokemon) return
    addRequestRef.current?.abort()
    const controller = new AbortController()
    addRequestRef.current = controller
    setAddingPokemon(pokemonName)
    setAddError(null)
    try {
      const rawPokemon = await apiFetch<unknown>(`pokemon/${encodeURIComponent(pokemonName)}`, controller.signal)
      const parsedPokemon = parseTeamPokemon(rawPokemon)
      const rawSpecies = await apiFetch<unknown>(
        `pokemon-species/${encodeURIComponent(parsedPokemon.species)}`,
        controller.signal,
      )
      const parsedSpecies = parseTeamSpecies(rawSpecies)
      if (!controller.signal.aborted) {
        onAddPokemon(parsedPokemon, parsedSpecies.genderRate)
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        setAddError(pokemonName)
      }
    } finally {
      if (addRequestRef.current === controller) addRequestRef.current = null
      if (!controller.signal.aborted) setAddingPokemon(null)
    }
  }

  const targetLabel = typeLabel(selection.type, language)

  return (
    <section className="coverage-suggestions" aria-labelledby={headingId}>
      <header className="coverage-suggestions-header">
        <div>
          <h3 id={headingId}>
            {t(
              selection.mode === 'defensive'
                ? 'teams.coverage.suggestionsTitleDefensive'
                : 'teams.coverage.suggestionsTitleOffensive',
              { type: targetLabel },
            )}
          </h3>
        </div>
        <button
          type="button"
          className="team-icon-action"
          aria-label={t('teams.coverage.closeSuggestions')}
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="coverage-counter-groups">
        {defensiveCounters && defensiveCounters.immuneTypes.length > 0 && (
          <div className="coverage-counter-group">
            <span className="coverage-counter-label">{t('teams.coverage.immuneTypes')}</span>
            <div className="coverage-counter-pills">
              {defensiveCounters.immuneTypes.map((type) => (
                <button
                  key={type}
                  type="button"
                  className="coverage-counter-pill"
                  aria-pressed={activeCounterType === type}
                  onClick={() => setSelectedCounterType(type)}
                >
                  <TypeBadge type={type} />
                </button>
              ))}
            </div>
          </div>
        )}
        {defensiveCounters && defensiveCounters.resistantTypes.length > 0 && (
          <div className="coverage-counter-group">
            <span className="coverage-counter-label">{t('teams.coverage.resistantTypes')}</span>
            <div className="coverage-counter-pills">
              {defensiveCounters.resistantTypes.map((type) => (
                <button
                  key={type}
                  type="button"
                  className="coverage-counter-pill"
                  aria-pressed={activeCounterType === type}
                  onClick={() => setSelectedCounterType(type)}
                >
                  <TypeBadge type={type} />
                </button>
              ))}
            </div>
          </div>
        )}
        {offensiveCounters && (
          <div className="coverage-counter-group">
            <span className="coverage-counter-label">{t('teams.coverage.superEffectiveTypes')}</span>
            <div className="coverage-counter-pills">
              {offensiveCounters.superEffectiveTypes.map((type) => (
                <button
                  key={type}
                  type="button"
                  className="coverage-counter-pill"
                  aria-pressed={activeCounterType === type}
                  onClick={() => setSelectedCounterType(type)}
                >
                  <TypeBadge type={type} />
                </button>
              ))}
            </div>
          </div>
        )}
        {defensiveCounters && defensiveCounters.abilities.length > 0 && (
          <div className="coverage-counter-group">
            <span className="coverage-counter-label">{t('teams.coverage.defensiveAbilities')}</span>
            <div className="coverage-ability-list">
              {defensiveCounters.abilities.map((ability) => (
                <Link
                  key={ability}
                  className="coverage-ability-chip"
                  to={`/explore/ability/${encodeURIComponent(ability)}`}
                >
                  {localizedApiTerm(ability, language)}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {activeCounterType && (
        <div className="coverage-suggestions-body">
          <div className="coverage-suggestions-toolbar">
            <SearchField
              value={query}
              onChange={setQuery}
              clearLabel={t('common.clear')}
              aria-label={t('teams.coverage.filterResults')}
              placeholder={t('teams.coverage.filterResults')}
              maxLength={60}
            />
            {selection.mode === 'defensive' ? (
              <Link
                className="button secondary compact-button"
                to={`/pokemon?type=${encodeURIComponent(activeCounterType)}`}
              >
                {t('teams.coverage.openPokedex')}
                <ExternalLink size={14} aria-hidden="true" />
              </Link>
            ) : (
              <Link
                className="button secondary compact-button"
                to={`/explore/move?filter.type=${encodeURIComponent(typeLabel(activeCounterType, language))}`}
              >
                {t('teams.coverage.openMoveCatalog')}
                <ExternalLink size={14} aria-hidden="true" />
              </Link>
            )}
          </div>

          {typeResource.loading && <p role="status">{t('common.loading')}</p>}
          {typeResource.error && (
            <InlineRetryError
              message={t('error.message')}
              retryLabel={t('common.retry')}
              onRetry={typeResource.retry}
            />
          )}
          {addError && <p role="alert">{t('teams.coverage.addError', { name: prettyName(addError) })}</p>}

          {selection.mode === 'defensive' && typeResource.data && (
            <div>
              <h4 className="coverage-suggestions-subtitle">
                {t('teams.coverage.suggestedPokemon', { type: typeLabel(activeCounterType, language) })}
              </h4>
              {filteredPokemon.length === 0 ? (
                <p className="team-hint">{t('teams.coverage.noSuggestions')}</p>
              ) : (
                <ul className="coverage-suggestion-grid">
                  {filteredPokemon.map((pokemonName) => {
                    const inTeam = teamPokemonNames.has(pokemonName)
                    const canAdd = Boolean(onAddPokemon) && !inTeam && team.members.length < TEAM_LIMITS.members
                    return (
                      <li key={pokemonName} className="coverage-suggestion-item">
                        <Link to={`/pokemon/${encodeURIComponent(pokemonName)}`}>{prettyName(pokemonName)}</Link>
                        {inTeam ? (
                          <span className="coverage-suggestion-tag">{t('teams.coverage.alreadyInTeam')}</span>
                        ) : (
                          canAdd && (
                            <button
                              type="button"
                              className="button secondary compact-button"
                              disabled={addingPokemon !== null}
                              onClick={() => handleAdd(pokemonName)}
                            >
                              <Plus size={14} aria-hidden="true" />
                              {addingPokemon === pokemonName
                                ? t('teams.coverage.addingPokemon')
                                : t('teams.coverage.addToTeam')}
                            </button>
                          )
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          )}

          {selection.mode === 'offensive' && typeResource.data && (
            <div className="coverage-move-suggestions">
              {filteredMoves.learnable.length > 0 && (
                <div>
                  <h4 className="coverage-suggestions-subtitle">{t('teams.coverage.teamLearnableMoves')}</h4>
                  <ul className="coverage-suggestion-grid">
                    {filteredMoves.learnable.map((entry) => (
                      <li key={entry.name} className="coverage-suggestion-item coverage-suggestion-move">
                        <Link to={`/explore/move/${encodeURIComponent(entry.name)}`}>{prettyName(entry.name)}</Link>
                        <small>{t('teams.coverage.learnedBy', { members: entry.members.join(', ') })}</small>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <h4 className="coverage-suggestions-subtitle">
                  {filteredMoves.learnable.length > 0
                    ? t('teams.coverage.allTypeMoves')
                    : t('teams.coverage.suggestedMoves', { type: typeLabel(activeCounterType, language) })}
                </h4>
                {filteredMoves.other.length === 0 && filteredMoves.learnable.length === 0 ? (
                  <p className="team-hint">{t('teams.coverage.noSuggestions')}</p>
                ) : (
                  <ul className="coverage-suggestion-grid">
                    {filteredMoves.other.map((moveName) => (
                      <li key={moveName} className="coverage-suggestion-item">
                        <Link to={`/explore/move/${encodeURIComponent(moveName)}`}>{prettyName(moveName)}</Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export function TeamCoveragePanel({
  team,
  onAddPokemon,
}: {
  team: Team
  onAddPokemon?: (pokemon: TeamPokemon, genderRate: number) => void
}) {
  const { language, t } = useLanguage()
  const [activeTab, setActiveTab] = useState<CoverageTab>('defensive')
  const [teraSimulatedIds, setTeraSimulatedIds] = useState<Record<string, boolean>>({})
  const [gapSelection, setGapSelection] = useState<GapSelection | null>(null)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  const { pokemonByName, movesByName, loading, hasError, retry } = useTeamCoverageData(team.members)

  const defensiveInputs = useMemo<CoverageMemberInput[]>(
    () =>
      team.members.flatMap((member) => {
        const data = pokemonByName[member.pokemon]
        if (!data) return []
        const ability = data.abilities.includes(member.ability) ? member.ability : data.abilities[0]
        return [
          {
            id: member.id,
            pokemon: member.pokemon,
            types: data.types,
            ability,
            tera: member.tera,
            teraActive: Boolean(teraSimulatedIds[member.id]),
          },
        ]
      }),
    [team.members, pokemonByName, teraSimulatedIds],
  )

  const offensiveInputs = useMemo<CoverageMoveInput[]>(
    () =>
      team.members.flatMap((member) =>
        member.moves.flatMap((moveName) => {
          if (!moveName) return []
          const move = movesByName[moveName]
          if (!move) return []
          return [
            {
              memberId: member.id,
              pokemon: member.pokemon,
              name: move.name,
              type: move.type,
              damageClass: move.damageClass,
              power: move.power,
            },
          ]
        }),
      ),
    [team.members, movesByName],
  )

  const defensive = useMemo(() => analyzeDefensiveCoverage(defensiveInputs), [defensiveInputs])
  const offensive = useMemo(() => analyzeOffensiveCoverage(offensiveInputs), [offensiveInputs])

  const memberAbilityById = useMemo(
    () => Object.fromEntries(defensiveInputs.map((member) => [member.id, member.ability ?? ''])),
    [defensiveInputs],
  )

  const toggleTera = (memberId: string) => {
    setTeraSimulatedIds((prev) => ({ ...prev, [memberId]: !prev[memberId] }))
  }

  const tabs: { id: CoverageTab; label: string; badge: number }[] = [
    { id: 'defensive', label: t('teams.coverage.defensiveTab'), badge: defensive.criticalWeaknesses.length },
    { id: 'offensive', label: t('teams.coverage.offensiveTab'), badge: offensive.gapTypes.length },
  ]

  if (!team.members.length) {
    return <p className="team-hint">{t('teams.coverage.emptyTeam')}</p>
  }

  return (
    <div className="team-coverage-panel">
      <div className="coverage-tabs" role="tablist" aria-label={t('teams.coverage.tabsLabel')}>
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            ref={(node) => {
              tabRefs.current[index] = node
            }}
            type="button"
            role="tab"
            id={`coverage-tab-${tab.id}`}
            aria-controls={`coverage-panel-${tab.id}`}
            aria-selected={activeTab === tab.id}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => {
              setActiveTab(tab.id)
              setGapSelection(null)
            }}
            onKeyDown={(event) => {
              const next =
                event.key === 'ArrowRight'
                  ? (index + 1) % tabs.length
                  : event.key === 'ArrowLeft'
                    ? (index - 1 + tabs.length) % tabs.length
                    : event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? tabs.length - 1
                        : null
              if (next !== null) {
                event.preventDefault()
                setActiveTab(tabs[next].id)
                setGapSelection(null)
                tabRefs.current[next]?.focus()
              }
            }}
          >
            {tab.id === 'defensive' ? <Shield size={16} aria-hidden="true" /> : <Swords size={16} aria-hidden="true" />}
            <span>{tab.label}</span>
            {tab.badge > 0 && (
              <span className="coverage-tab-badge" aria-label={formatNumber(tab.badge, language)}>
                {formatNumber(tab.badge, language)}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading && (
        <p className="coverage-loading" role="status">
          {t('common.loading')}
        </p>
      )}
      {hasError && (
        <InlineRetryError message={t('teams.coverage.loadError')} retryLabel={t('common.retry')} onRetry={retry} />
      )}

      <div
        id="coverage-panel-defensive"
        role="tabpanel"
        aria-labelledby="coverage-tab-defensive"
        hidden={activeTab !== 'defensive'}
        tabIndex={0}
      >
        {activeTab === 'defensive' && (
          <div className="coverage-view">
            <div className="coverage-tera-bar" role="group" aria-label={t('teams.coverage.teraControls')}>
              <div className="coverage-tera-header">
                <strong>
                  <Sparkles size={15} aria-hidden="true" /> {t('teams.coverage.teraControls')}
                </strong>
                <span>{t('teams.coverage.teraHint')}</span>
              </div>
              <div className="coverage-tera-toggles">
                {team.members.map((member) => {
                  const active = Boolean(teraSimulatedIds[member.id])
                  const isStellar = !isBattleType(member.tera)
                  return (
                    <button
                      key={member.id}
                      type="button"
                      className="coverage-tera-toggle"
                      aria-pressed={active}
                      aria-label={t('teams.coverage.teraToggle', {
                        type: typeLabel(member.tera, language),
                        name: prettyName(member.pokemon),
                      })}
                      title={isStellar ? t('teams.coverage.teraStellarNote') : undefined}
                      onClick={() => toggleTera(member.id)}
                    >
                      <span className="coverage-tera-member">{prettyName(member.pokemon)}</span>
                      <TeraTypeBadge type={member.tera} />
                    </button>
                  )
                })}
              </div>
            </div>

            {defensive.criticalWeaknesses.length > 0 ? (
              <div className="coverage-banner critical" role="status" aria-live="polite">
                <div className="coverage-banner-title">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <strong>
                    {t('teams.coverage.criticalBanner', {
                      count: formatNumber(defensive.criticalWeaknesses.length, language),
                    })}
                  </strong>
                </div>
                <div className="coverage-banner-chips">
                  {defensive.criticalWeaknesses.map((type) => (
                    <button
                      key={type}
                      type="button"
                      className="coverage-gap-chip"
                      aria-label={t('teams.coverage.inspectGap', { type: typeLabel(type, language) })}
                      onClick={() => setGapSelection({ mode: 'defensive', type })}
                    >
                      <TypeBadge type={type} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              defensive.memberCount > 0 && (
                <p className="coverage-banner ok" role="status">
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span>{t('teams.coverage.noCritical')}</span>
                </p>
              )
            )}

            <div
              className="coverage-table-scroll"
              tabIndex={0}
              role="region"
              aria-label={t('teams.coverage.defensiveTableLabel')}
            >
              <table className="coverage-table">
                <caption className="sr-only">{t('teams.coverage.defensiveTableLabel')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('teams.coverage.attackingType')}</th>
                    {defensiveInputs.map((member) => (
                      <th key={member.id} scope="col" className="coverage-member-col">
                        <span>{prettyName(member.pokemon)}</span>
                        {member.teraActive && isBattleType(member.tera ?? '') && (
                          <small className="coverage-tera-active-pill">{typeLabel(member.tera!, language)}</small>
                        )}
                      </th>
                    ))}
                    <th scope="col">{t('teams.coverage.weak')}</th>
                    <th scope="col">{t('teams.coverage.neutral')}</th>
                    <th scope="col">{t('teams.coverage.resistant')}</th>
                    <th scope="col">{t('teams.coverage.immune')}</th>
                    <th scope="col">{t('teams.coverage.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {defensive.rows.map((row) => (
                    <tr
                      key={row.type}
                      data-status={row.status}
                      data-selected={gapSelection?.type === row.type || undefined}
                    >
                      <th scope="row">
                        <button
                          type="button"
                          className="coverage-type-trigger"
                          aria-expanded={gapSelection?.mode === 'defensive' && gapSelection.type === row.type}
                          aria-label={t('teams.coverage.inspectGap', { type: typeLabel(row.type, language) })}
                          onClick={() =>
                            setGapSelection((prev) =>
                              prev?.mode === 'defensive' && prev.type === row.type
                                ? null
                                : { mode: 'defensive', type: row.type },
                            )
                          }
                        >
                          <TypeBadge type={row.type} />
                        </button>
                      </th>
                      {row.members.map((cell) => {
                        const abilityName = memberAbilityById[cell.memberId]
                        const formatted = formatMultiplier(cell.multiplier, language)
                        const cellLabel = cell.abilityApplied
                          ? t('teams.coverage.abilityApplied', {
                              name: prettyName(cell.pokemon),
                              multiplier: formatted.replace('×', ''),
                              ability: localizedApiTerm(abilityName, language),
                            })
                          : t('teams.coverage.memberMultiplier', {
                              name: prettyName(cell.pokemon),
                              multiplier: formatted.replace('×', ''),
                            })
                        return (
                          <td key={cell.memberId} className="coverage-member-cell">
                            <span
                              className={`coverage-mult ${multiplierTone(cell.multiplier)}`}
                              aria-label={cellLabel}
                              title={cellLabel}
                            >
                              {formatted}
                              {cell.abilityApplied && <span className="coverage-ability-dot" aria-hidden="true" />}
                            </span>
                          </td>
                        )
                      })}
                      <td className={`coverage-count ${row.weakCount > 0 ? 'weak' : ''}`}>
                        {formatNumber(row.weakCount, language)}
                      </td>
                      <td className="coverage-count">{formatNumber(row.neutralCount, language)}</td>
                      <td className={`coverage-count ${row.resistantCount > 0 ? 'resist' : ''}`}>
                        {formatNumber(row.resistantCount, language)}
                      </td>
                      <td className={`coverage-count ${row.immuneCount > 0 ? 'immune' : ''}`}>
                        {formatNumber(row.immuneCount, language)}
                      </td>
                      <td className="coverage-status-cell">
                        <DefensiveStatusBadge status={row.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div
        id="coverage-panel-offensive"
        role="tabpanel"
        aria-labelledby="coverage-tab-offensive"
        hidden={activeTab !== 'offensive'}
        tabIndex={0}
      >
        {activeTab === 'offensive' && (
          <div className="coverage-view">
            <p className="coverage-summary-line" role="status">
              {t('teams.coverage.offensiveSummary', {
                offensive: formatNumber(offensive.offensiveMoveCount, language),
                ignored: formatNumber(offensive.ignoredStatusMoveCount, language),
              })}
            </p>

            {offensive.offensiveMoveCount === 0 ? (
              <p className="team-hint">{t('teams.coverage.noOffensiveMoves')}</p>
            ) : (
              <>
                {offensive.gapTypes.length > 0 ? (
                  <div className="coverage-banner vulnerable" role="status" aria-live="polite">
                    <div className="coverage-banner-title">
                      <ShieldAlert size={18} aria-hidden="true" />
                      <strong>
                        {t('teams.coverage.offensiveGapsBanner', {
                          count: formatNumber(offensive.gapTypes.length, language),
                        })}
                      </strong>
                    </div>
                    <div className="coverage-banner-chips">
                      {offensive.gapTypes.map((type) => (
                        <button
                          key={type}
                          type="button"
                          className="coverage-gap-chip"
                          aria-label={t('teams.coverage.inspectGap', { type: typeLabel(type, language) })}
                          onClick={() => setGapSelection({ mode: 'offensive', type })}
                        >
                          <TypeBadge type={type} />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="coverage-banner ok" role="status">
                    <CheckCircle2 size={18} aria-hidden="true" />
                    <span>{t('teams.coverage.noOffensiveGaps')}</span>
                  </p>
                )}

                <div
                  className="coverage-table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label={t('teams.coverage.offensiveTableLabel')}
                >
                  <table className="coverage-table">
                    <caption className="sr-only">{t('teams.coverage.offensiveTableLabel')}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t('teams.coverage.defendingType')}</th>
                        <th scope="col">{t('teams.coverage.superEffective')}</th>
                        <th scope="col">{t('teams.coverage.neutral')}</th>
                        <th scope="col">{t('teams.coverage.poorAnswer')}</th>
                        <th scope="col">{t('teams.coverage.bestHit')}</th>
                        <th scope="col">{t('teams.coverage.status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {offensive.rows.map((row) => (
                        <tr
                          key={row.type}
                          data-status={row.status}
                          data-selected={gapSelection?.type === row.type || undefined}
                        >
                          <th scope="row">
                            <button
                              type="button"
                              className="coverage-type-trigger"
                              aria-expanded={gapSelection?.mode === 'offensive' && gapSelection.type === row.type}
                              aria-label={t('teams.coverage.inspectGap', { type: typeLabel(row.type, language) })}
                              onClick={() =>
                                setGapSelection((prev) =>
                                  prev?.mode === 'offensive' && prev.type === row.type
                                    ? null
                                    : { mode: 'offensive', type: row.type },
                                )
                              }
                            >
                              <TypeBadge type={row.type} />
                            </button>
                          </th>
                          <td className={`coverage-count ${row.superEffectiveCount > 0 ? 'resist' : ''}`}>
                            {formatNumber(row.superEffectiveCount, language)}
                          </td>
                          <td className="coverage-count">{formatNumber(row.neutralCount, language)}</td>
                          <td
                            className={`coverage-count ${row.poorAnswerCount > 0 && row.superEffectiveCount === 0 ? 'weak' : ''}`}
                          >
                            {formatNumber(row.poorAnswerCount, language)}
                          </td>
                          <td className="coverage-member-cell">
                            {row.bestMultiplier !== null ? (
                              <span
                                className={`coverage-mult ${
                                  row.bestMultiplier > 1
                                    ? 'resist'
                                    : row.bestMultiplier === 1
                                      ? 'neutral'
                                      : row.bestMultiplier === 0
                                        ? 'immune'
                                        : 'weak'
                                }`}
                              >
                                {formatMultiplier(row.bestMultiplier, language)}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="coverage-status-cell">
                            <OffensiveStatusBadge status={row.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {gapSelection && (
        <CoverageSuggestionDrawer
          selection={gapSelection}
          team={team}
          pokemonByName={pokemonByName}
          onClose={() => setGapSelection(null)}
          onAddPokemon={onAddPokemon}
        />
      )}
    </div>
  )
}
