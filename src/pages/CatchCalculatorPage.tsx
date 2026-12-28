import {
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  ExternalLink,
  Heart,
  Info,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, InlineRetryError } from '../components/FeedbackState'
import { ItemImage } from '../components/ItemImage'
import { Loading } from '../components/Loading'
import { NotebookSection } from '../components/NotebookSection'
import { PageHeader } from '../components/PageHeader'
import { PokemonPicker } from '../components/PokemonPicker'
import { TypeBadge } from '../components/TypeBadge'
import { POKEMON_CATALOG_LIMIT } from '../config/app'
import { useLanguage } from '../contexts/LanguageContext'
import { useApi } from '../hooks/useApi'
import { useSearchParamUpdater } from '../hooks/useSearchParamUpdater'
import { formatDecimal, formatNumber, pokemonArtwork, prettyName } from '../lib/api'
import {
  buildCatchTargetSpecs,
  calculateCatchRate,
  CAPTURE_POWER_LEVELS,
  CATCH_BALL_MAP,
  CATCH_BALLS,
  CATCH_GENERATION_RULESETS,
  CATCH_STATUS_CONDITIONS,
  clampInt,
  DEFAULT_CATCH_BALL_CONTEXT,
  DEFAULT_CATCH_MODIFIERS,
  getStatusMultiplier,
  isMoonStoneSpecies,
  isUltraBeastSpecies,
  POKEDEX_CAUGHT_TIERS,
  rankBestPokeballs,
  type CapturePowerLevel,
  type CatchBallContext,
  type CatchBallId,
  type CatchGenerationRuleset,
  type CatchModifiers,
  type CatchStatusCondition,
  type PokedexCaughtTier,
} from '../lib/catch-rate'
import { pokemonIdentifier } from '../lib/pokemon-comparison'
import { parseApiList, parsePokemon, parseSpecies } from '../lib/rest-validation'
import type { ApiList, Pokemon, Species } from '../types'

const QUICK_PRESETS = [
  { slug: 'beldum', label: 'Beldum' },
  { slug: 'mewtwo', label: 'Mewtwo' },
  { slug: 'snorlax', label: 'Snorlax' },
  { slug: 'magikarp', label: 'Magikarp' },
] as const

const DEFAULT_POKEMON_SLUG = 'beldum'

function formatPercent(probability: number, language: 'pt-BR' | 'en' | 'es'): string {
  const pct = probability * 100
  if (pct >= 100) return '100%'
  if (pct <= 0) return '0%'
  if (pct < 0.01) return `< ${formatDecimal(0.01, language)}%`
  const digits = pct < 10 ? 2 : 1
  return `${formatDecimal(Number(pct.toFixed(digits)), language)}%`
}

function formatMultiplier(multiplier: number, heavyModifier: number, language: 'pt-BR' | 'en' | 'es'): string {
  if (heavyModifier !== 0) {
    return heavyModifier > 0 ? `+${heavyModifier}` : `${heavyModifier}`
  }
  if (multiplier >= 255) return '100%'
  const rounded = Number(multiplier.toFixed(2))
  return `${formatDecimal(rounded, language)}×`
}

export function CatchCalculatorPage() {
  const { language, t } = useLanguage()
  const { searchParams, updateSearchParam } = useSearchParamUpdater()
  const rawPokemonParam = searchParams.get('pokemon')
  const selectedSlug = useMemo(() => {
    if (!rawPokemonParam) return DEFAULT_POKEMON_SLUG
    return pokemonIdentifier(rawPokemonParam) ?? DEFAULT_POKEMON_SLUG
  }, [rawPokemonParam])

  const [generation, setGeneration] = useState<CatchGenerationRuleset>('gen8-9')
  const [rulesExpanded, setRulesExpanded] = useState(false)
  const [targetLevel, setTargetLevel] = useState(50)
  const [hpPercent, setHpPercent] = useState(100)
  const [forceOneHp, setForceOneHp] = useState(false)
  const [status, setStatus] = useState<CatchStatusCondition>('none')
  const [ball, setBall] = useState<CatchBallId>('ultra-ball')
  const [context, setContext] = useState<CatchBallContext>({ ...DEFAULT_CATCH_BALL_CONTEXT })
  const [modifiers, setModifiers] = useState<CatchModifiers>({ ...DEFAULT_CATCH_MODIFIERS })

  const levelInputId = useId()
  const hpSliderId = useId()
  const turnInputId = useId()
  const playerLevelInputId = useId()
  const dexTierId = useId()
  const capturePowerId = useId()

  const directory = useApi<ApiList>(`pokemon?limit=${POKEMON_CATALOG_LIMIT}&offset=0`, parseApiList)
  const directoryEntries = directory.data?.results ?? []

  const pokemonRequest = useApi<Pokemon>(
    selectedSlug ? `pokemon/${encodeURIComponent(selectedSlug)}` : null,
    parsePokemon,
  )
  const speciesRequest = useApi<Species>(pokemonRequest.data?.species.url ?? null, parseSpecies)

  const pokemon = pokemonRequest.data
  const species = speciesRequest.data

  useEffect(() => {
    const speciesName = species?.name ?? pokemon?.species.name
    if (!speciesName) return
    setContext((current) => ({
      ...current,
      isMoonStoneFamily: isMoonStoneSpecies(speciesName),
      isUltraBeast: isUltraBeastSpecies(speciesName),
    }))
  }, [pokemon?.species.name, species?.name])

  const handleSelectPokemon = (slug: string) => {
    updateSearchParam('pokemon', slug)
  }

  const targetSpecs = useMemo(() => {
    if (!pokemon) return null
    return buildCatchTargetSpecs(pokemon, species)
  }, [pokemon, species])

  const calculation = useMemo(() => {
    if (!targetSpecs) return null
    return calculateCatchRate({
      target: targetSpecs,
      generation,
      targetLevel,
      hpPercent,
      forceOneHp,
      status,
      ball,
      context,
      modifiers,
    })
  }, [targetSpecs, generation, targetLevel, hpPercent, forceOneHp, status, ball, context, modifiers])

  const topBalls = useMemo(() => {
    if (!targetSpecs) return []
    return rankBestPokeballs(
      {
        target: targetSpecs,
        generation,
        targetLevel,
        hpPercent,
        forceOneHp,
        status,
        context,
        modifiers,
      },
      3,
    )
  }, [targetSpecs, generation, targetLevel, hpPercent, forceOneHp, status, context, modifiers])

  const selectedBallDef = CATCH_BALL_MAP[ball]
  const hasContextFields = selectedBallDef.contextFields.length > 0
  const isGen34 = generation === 'gen3-4'
  const effectiveHpPercent = forceOneHp
    ? Math.max(1, Math.round((1 / Math.max(1, calculation?.estimatedMaxHp ?? 100)) * 100))
    : hpPercent
  const hpTone = effectiveHpPercent <= 20 ? 'critical' : effectiveHpPercent <= 50 ? 'warning' : 'healthy'

  const artwork = pokemon
    ? (pokemon.sprites.other?.['official-artwork']?.front_default ??
      pokemon.sprites.front_default ??
      pokemonArtwork(pokemon.id))
    : null

  return (
    <section className="page content-width catch-calculator-page">
      <PageHeader
        eyebrow={t('catchCalculator.eyebrow')}
        title={t('catchCalculator.title')}
        description={t('catchCalculator.description')}
        aside={
          <div className="catch-presets" role="group" aria-label={t('catchCalculator.presetsLabel')}>
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.slug}
                type="button"
                className={`catch-preset-pill${selectedSlug === preset.slug ? ' active' : ''}`}
                aria-pressed={selectedSlug === preset.slug}
                onClick={() => handleSelectPokemon(preset.slug)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="catch-layout">
        <div className="catch-controls-column">
          <NotebookSection
            index={1}
            title={t('catchCalculator.section.target')}
            description={t('catchCalculator.section.targetDesc')}
          >
            <div className="catch-target-grid">
              <PokemonPicker
                name={selectedSlug}
                label={t('catchCalculator.targetPickerLabel')}
                directory={directoryEntries}
                directoryLoading={directory.loading}
                directoryError={directory.error}
                onRetryDirectory={directory.retry}
                onSelect={(value) => handleSelectPokemon(value || DEFAULT_POKEMON_SLUG)}
              />

              {pokemonRequest.loading && <Loading label={t('detail.loading')} />}

              {pokemonRequest.error && (
                <InlineRetryError
                  message={t('detail.notFoundDesc', { name: selectedSlug })}
                  retryLabel={t('common.retry')}
                  onRetry={pokemonRequest.retry}
                />
              )}

              {pokemon && targetSpecs && (
                <article className="catch-specimen-card">
                  <div className="catch-specimen-head">
                    {artwork && (
                      <img
                        src={artwork}
                        alt={prettyName(pokemon.name)}
                        width={64}
                        height={64}
                        loading="eager"
                        decoding="async"
                      />
                    )}
                    <div className="catch-specimen-meta">
                      <span className="catch-specimen-id">#{String(pokemon.id).padStart(4, '0')}</span>
                      <div className="catch-specimen-title-row">
                        <h3>{prettyName(pokemon.name)}</h3>
                        <Link
                          className="catch-detail-link"
                          to={`/pokemon/${encodeURIComponent(pokemon.name)}`}
                          aria-label={t('catchCalculator.openDetail', { name: prettyName(pokemon.name) })}
                        >
                          <ExternalLink size={15} aria-hidden="true" />
                          <span>{t('catchCalculator.viewPokemon')}</span>
                        </Link>
                      </div>
                      <div className="type-row">
                        {pokemon.types.map(({ type }) => (
                          <TypeBadge key={type.name} type={type.name} />
                        ))}
                      </div>
                    </div>
                  </div>
                  <dl className="catch-specimen-stats">
                    <div>
                      <dt>{t('catchCalculator.baseCatchRate')}</dt>
                      <dd>{speciesRequest.loading ? '…' : formatNumber(targetSpecs.captureRate, language)}</dd>
                    </div>
                    <div>
                      <dt>{t('detail.weight')}</dt>
                      <dd>{formatDecimal(targetSpecs.weightKg, language)} kg</dd>
                    </div>
                    <div>
                      <dt>{t('stats.speed')}</dt>
                      <dd>{formatNumber(targetSpecs.baseSpeed, language)}</dd>
                    </div>
                    <div>
                      <dt>{t('pokedex.sort.hp')}</dt>
                      <dd>{formatNumber(targetSpecs.baseHp, language)}</dd>
                    </div>
                  </dl>
                  {speciesRequest.error && (
                    <InlineRetryError
                      message={t('catchCalculator.speciesFallbackError')}
                      retryLabel={t('common.retry')}
                      onRetry={speciesRequest.retry}
                    />
                  )}
                </article>
              )}
            </div>
          </NotebookSection>

          <NotebookSection
            index={2}
            title={t('catchCalculator.section.conditions')}
            description={t('catchCalculator.section.conditionsDesc')}
          >
            <div className="catch-field-group">
              <div className="catch-field-header">
                <span className="catch-field-label" id="catch-gen-label">
                  {t('catchCalculator.generationLabel')}
                </span>
                <button
                  type="button"
                  className="text-action catch-rules-toggle"
                  aria-expanded={rulesExpanded}
                  aria-controls="catch-generation-notes"
                  onClick={() => setRulesExpanded((value) => !value)}
                >
                  <Info size={15} aria-hidden="true" />
                  <span>{t('catchCalculator.generationDifferences')}</span>
                  {rulesExpanded ? (
                    <ChevronUp size={15} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={15} aria-hidden="true" />
                  )}
                </button>
              </div>
              <div className="catch-segmented" role="group" aria-labelledby="catch-gen-label">
                {CATCH_GENERATION_RULESETS.map((ruleset) => (
                  <button
                    key={ruleset}
                    type="button"
                    className={`catch-segment${generation === ruleset ? ' active' : ''}`}
                    aria-pressed={generation === ruleset}
                    onClick={() => setGeneration(ruleset)}
                  >
                    {t(`catchCalculator.gen.${ruleset}`)}
                  </button>
                ))}
              </div>
              {rulesExpanded && (
                <div id="catch-generation-notes" className="catch-rules-note">
                  <p>{t(`catchCalculator.genNote.${generation}`)}</p>
                </div>
              )}
            </div>

            <div className="catch-two-col-controls">
              <div className="catch-field-group">
                <div className="catch-field-header">
                  <label className="catch-field-label" htmlFor={levelInputId}>
                    {t('catchCalculator.targetLevel')}
                  </label>
                  <span className="catch-field-value">Lv. {targetLevel}</span>
                </div>
                <div className="catch-slider-row">
                  <input
                    id={levelInputId}
                    type="range"
                    min={1}
                    max={100}
                    value={targetLevel}
                    onChange={(event) => setTargetLevel(clampInt(Number(event.target.value), 1, 100))}
                    aria-valuetext={`Lv. ${targetLevel}`}
                  />
                  <input
                    type="number"
                    className="catch-number-input"
                    min={1}
                    max={100}
                    value={targetLevel}
                    aria-label={t('catchCalculator.targetLevel')}
                    onChange={(event) => setTargetLevel(clampInt(Number(event.target.value), 1, 100))}
                  />
                </div>
              </div>

              <div className="catch-field-group">
                <div className="catch-field-header">
                  <label className="catch-field-label" htmlFor={hpSliderId}>
                    {t('catchCalculator.remainingHp')}
                  </label>
                  <span className="catch-field-value">
                    {forceOneHp
                      ? `1 / ${calculation?.estimatedMaxHp ?? '—'} HP`
                      : `${hpPercent}% (${calculation?.estimatedCurrentHp ?? '—'} / ${calculation?.estimatedMaxHp ?? '—'} HP)`}
                  </span>
                </div>
                <div className="catch-hp-bar-track" aria-hidden="true">
                  <span
                    className={`catch-hp-bar-fill ${hpTone}`}
                    style={{ width: `${Math.max(2, effectiveHpPercent)}%` }}
                  />
                </div>
                <div className="catch-slider-row">
                  <input
                    id={hpSliderId}
                    type="range"
                    min={1}
                    max={100}
                    value={forceOneHp ? 1 : hpPercent}
                    onChange={(event) => {
                      setForceOneHp(false)
                      setHpPercent(clampInt(Number(event.target.value), 1, 100))
                    }}
                    aria-valuetext={forceOneHp ? '1 HP' : `${hpPercent}%`}
                  />
                  <button
                    type="button"
                    className={`catch-false-swipe-btn${forceOneHp ? ' active' : ''}`}
                    aria-pressed={forceOneHp}
                    onClick={() => setForceOneHp((value) => !value)}
                  >
                    <Heart size={15} aria-hidden="true" />
                    <span>{t('catchCalculator.falseSwipe')}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="catch-field-group">
              <span className="catch-field-label" id="catch-status-label">
                {t('catchCalculator.statusLabel')}
              </span>
              <div className="catch-segmented catch-status-group" role="group" aria-labelledby="catch-status-label">
                {CATCH_STATUS_CONDITIONS.map((cond) => {
                  const mult = getStatusMultiplier(cond, generation)
                  return (
                    <button
                      key={cond}
                      type="button"
                      className={`catch-segment${status === cond ? ' active' : ''}`}
                      aria-pressed={status === cond}
                      onClick={() => setStatus(cond)}
                    >
                      <span>{t(`catchCalculator.status.${cond}`)}</span>
                      <small>{formatDecimal(mult, language)}×</small>
                    </button>
                  )
                })}
              </div>
            </div>
          </NotebookSection>

          <NotebookSection
            index={3}
            title={t('catchCalculator.section.pokeball')}
            description={t('catchCalculator.section.pokeballDesc')}
          >
            <div className="catch-ball-grid" role="group" aria-label={t('catchCalculator.section.pokeball')}>
              {CATCH_BALLS.map((entry) => {
                const isSelected = ball === entry.id
                const preview = targetSpecs
                  ? calculateCatchRate({
                      target: targetSpecs,
                      generation,
                      targetLevel,
                      hpPercent,
                      forceOneHp,
                      status,
                      ball: entry.id,
                      context,
                      modifiers,
                    })
                  : null
                return (
                  <button
                    key={entry.id}
                    type="button"
                    className={`catch-ball-card${isSelected ? ' selected' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => setBall(entry.id)}
                  >
                    <ItemImage name={entry.id} alt="" width={22} height={22} loading="lazy" decoding="async" />
                    <span className="catch-ball-name">{prettyName(entry.id)}</span>
                    {preview && (
                      <small className="catch-ball-rate">
                        {formatMultiplier(preview.ballMultiplier, preview.heavyModifier, language)}
                      </small>
                    )}
                  </button>
                )
              })}
            </div>

            {hasContextFields && (
              <div className="catch-context-panel" aria-live="polite">
                <h3>{t('catchCalculator.contextTitle', { ball: prettyName(ball) })}</h3>
                <div className="catch-context-controls">
                  {selectedBallDef.contextFields.includes('turn') && (
                    <div className="catch-context-field">
                      <label htmlFor={turnInputId}>{t('catchCalculator.context.turn')}</label>
                      <div className="catch-slider-row">
                        <input
                          id={turnInputId}
                          type="range"
                          min={1}
                          max={30}
                          value={context.turn}
                          onChange={(event) =>
                            setContext((prev) => ({
                              ...prev,
                              turn: clampInt(Number(event.target.value), 1, 99),
                            }))
                          }
                        />
                        <input
                          type="number"
                          className="catch-number-input"
                          min={1}
                          max={99}
                          value={context.turn}
                          aria-label={t('catchCalculator.context.turn')}
                          onChange={(event) =>
                            setContext((prev) => ({
                              ...prev,
                              turn: clampInt(Number(event.target.value), 1, 99),
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {selectedBallDef.contextFields.includes('playerLevel') && (
                    <div className="catch-context-field">
                      <label htmlFor={playerLevelInputId}>{t('catchCalculator.context.playerLevel')}</label>
                      <div className="catch-slider-row">
                        <input
                          id={playerLevelInputId}
                          type="range"
                          min={1}
                          max={100}
                          value={context.playerLevel}
                          onChange={(event) =>
                            setContext((prev) => ({
                              ...prev,
                              playerLevel: clampInt(Number(event.target.value), 1, 100),
                            }))
                          }
                        />
                        <input
                          type="number"
                          className="catch-number-input"
                          min={1}
                          max={100}
                          value={context.playerLevel}
                          aria-label={t('catchCalculator.context.playerLevel')}
                          onChange={(event) =>
                            setContext((prev) => ({
                              ...prev,
                              playerLevel: clampInt(Number(event.target.value), 1, 100),
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}

                  {selectedBallDef.contextFields.includes('isNightOrCave') && (
                    <label className="catch-checkbox-row">
                      <input
                        type="checkbox"
                        checked={context.isNightOrCave}
                        onChange={(event) => setContext((prev) => ({ ...prev, isNightOrCave: event.target.checked }))}
                      />
                      <span>{t('catchCalculator.context.nightOrCave')}</span>
                    </label>
                  )}

                  {selectedBallDef.contextFields.includes('isAlreadyCaught') && (
                    <label className="catch-checkbox-row">
                      <input
                        type="checkbox"
                        checked={context.isAlreadyCaught}
                        onChange={(event) => setContext((prev) => ({ ...prev, isAlreadyCaught: event.target.checked }))}
                      />
                      <span>{t('catchCalculator.context.alreadyCaught')}</span>
                    </label>
                  )}

                  {selectedBallDef.contextFields.includes('isWaterEncounter') && (
                    <label className="catch-checkbox-row">
                      <input
                        type="checkbox"
                        checked={context.isWaterEncounter}
                        onChange={(event) =>
                          setContext((prev) => ({ ...prev, isWaterEncounter: event.target.checked }))
                        }
                      />
                      <span>{t('catchCalculator.context.waterEncounter')}</span>
                    </label>
                  )}

                  {selectedBallDef.contextFields.includes('isMoonStoneFamily') && (
                    <label className="catch-checkbox-row">
                      <input
                        type="checkbox"
                        checked={context.isMoonStoneFamily}
                        onChange={(event) =>
                          setContext((prev) => ({ ...prev, isMoonStoneFamily: event.target.checked }))
                        }
                      />
                      <span>{t('catchCalculator.context.moonStoneFamily')}</span>
                    </label>
                  )}

                  {selectedBallDef.contextFields.includes('isOppositeGenderSameSpecies') && (
                    <label className="catch-checkbox-row">
                      <input
                        type="checkbox"
                        checked={context.isOppositeGenderSameSpecies}
                        onChange={(event) =>
                          setContext((prev) => ({ ...prev, isOppositeGenderSameSpecies: event.target.checked }))
                        }
                      />
                      <span>{t('catchCalculator.context.oppositeGender')}</span>
                    </label>
                  )}

                  {selectedBallDef.contextFields.includes('isUltraBeast') && (
                    <label className="catch-checkbox-row">
                      <input
                        type="checkbox"
                        checked={context.isUltraBeast}
                        onChange={(event) => setContext((prev) => ({ ...prev, isUltraBeast: event.target.checked }))}
                      />
                      <span>{t('catchCalculator.context.ultraBeast')}</span>
                    </label>
                  )}
                </div>
              </div>
            )}
          </NotebookSection>

          <NotebookSection
            index={4}
            title={t('catchCalculator.section.modifiers')}
            description={t('catchCalculator.section.modifiersDesc')}
          >
            {isGen34 ? (
              <p className="catch-modifiers-unavailable">{t('catchCalculator.modifiersGen34Note')}</p>
            ) : (
              <div className="catch-modifiers-grid">
                <label className="catch-checkbox-row">
                  <input
                    type="checkbox"
                    checked={modifiers.catchingCharm}
                    onChange={(event) => setModifiers((prev) => ({ ...prev, catchingCharm: event.target.checked }))}
                  />
                  <span>
                    <strong>{t('catchCalculator.catchingCharm')}</strong>
                    <small>{t('catchCalculator.catchingCharmHint')}</small>
                  </span>
                </label>

                <div className="catch-select-field">
                  <label htmlFor={dexTierId}>{t('catchCalculator.pokedexTierLabel')}</label>
                  <select
                    id={dexTierId}
                    value={modifiers.pokedexCaughtTier}
                    onChange={(event) =>
                      setModifiers((prev) => ({
                        ...prev,
                        pokedexCaughtTier: event.target.value as PokedexCaughtTier,
                      }))
                    }
                  >
                    {POKEDEX_CAUGHT_TIERS.map((tier) => (
                      <option key={tier} value={tier}>
                        {t(`catchCalculator.dexTier.${tier}`)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="catch-select-field">
                  <label htmlFor={capturePowerId}>{t('catchCalculator.capturePowerLabel')}</label>
                  <select
                    id={capturePowerId}
                    value={modifiers.capturePower}
                    onChange={(event) =>
                      setModifiers((prev) => ({
                        ...prev,
                        capturePower: event.target.value as CapturePowerLevel,
                      }))
                    }
                  >
                    {CAPTURE_POWER_LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {t(`catchCalculator.capturePower.${level}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </NotebookSection>
        </div>

        <aside className="catch-results-column" aria-label={t('catchCalculator.resultsRegion')}>
          {!calculation || !pokemon ? (
            <EmptyState icon={<Target />} title={t('catchCalculator.emptyTitle')}>
              <p className="muted">{t('catchCalculator.emptyDesc')}</p>
            </EmptyState>
          ) : (
            <div className="catch-results-sticky">
              <section className="catch-result-card" aria-live="polite" aria-atomic="true">
                <div className="catch-result-head">
                  <div className="catch-result-ball-badge">
                    <ItemImage name={ball} alt="" width={28} height={28} />
                    <span>{prettyName(ball)}</span>
                  </div>
                  {calculation.guaranteed && (
                    <span className="catch-guaranteed-badge">
                      <Check size={14} aria-hidden="true" />
                      {t('catchCalculator.guaranteed')}
                    </span>
                  )}
                </div>

                <div className="catch-primary-metric">
                  <span className="catch-metric-label">{t('catchCalculator.captureChanceLabel')}</span>
                  <strong className="catch-metric-value">{formatPercent(calculation.captureChance, language)}</strong>
                  <div className="catch-probability-bar" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, Math.max(1, calculation.captureChance * 100))}%` }} />
                  </div>
                </div>

                <div className="catch-secondary-metrics">
                  <div className="catch-secondary-tile">
                    <span>
                      <Sparkles size={15} aria-hidden="true" />
                      {t('catchCalculator.criticalCaptureLabel')}
                    </span>
                    <strong>
                      {isGen34
                        ? t('catchCalculator.notAvailable')
                        : formatPercent(calculation.criticalCaptureChance, language)}
                    </strong>
                  </div>
                  <div className="catch-secondary-tile">
                    <span>
                      <Crosshair size={15} aria-hidden="true" />
                      {t('catchCalculator.ballBonusLabel')}
                    </span>
                    <strong>{formatMultiplier(calculation.ballMultiplier, calculation.heavyModifier, language)}</strong>
                  </div>
                </div>

                <div className="catch-cumulative-block">
                  <h3>{t('catchCalculator.ballsNeededTitle')}</h3>
                  <dl className="catch-cumulative-grid">
                    <div>
                      <dt>50%</dt>
                      <dd>{calculation.ballsFor50 == null ? '—' : formatNumber(calculation.ballsFor50, language)}</dd>
                    </div>
                    <div>
                      <dt>90%</dt>
                      <dd>{calculation.ballsFor90 == null ? '—' : formatNumber(calculation.ballsFor90, language)}</dd>
                    </div>
                    <div>
                      <dt>99%</dt>
                      <dd>{calculation.ballsFor99 == null ? '—' : formatNumber(calculation.ballsFor99, language)}</dd>
                    </div>
                  </dl>
                </div>

                <dl className="catch-formula-telemetry">
                  <div>
                    <dt>{t('catchCalculator.modifiedRateLabel')}</dt>
                    <dd>{formatDecimal(Number(calculation.modifiedCatchRate.toFixed(2)), language)}</dd>
                  </div>
                  <div>
                    <dt>{t('catchCalculator.singleShakeLabel')}</dt>
                    <dd>{formatPercent(calculation.singleShakeChance, language)}</dd>
                  </div>
                </dl>
              </section>

              <section className="catch-top-balls-card" aria-label={t('catchCalculator.topBallsTitle')}>
                <div className="catch-top-balls-head">
                  <h2>
                    <Zap size={17} aria-hidden="true" />
                    {t('catchCalculator.topBallsTitle')}
                  </h2>
                  <p className="muted">{t('catchCalculator.topBallsHint')}</p>
                </div>
                <ol className="catch-top-balls-list">
                  {topBalls.map((entry, idx) => {
                    const isCurrent = entry.ball === ball
                    return (
                      <li key={entry.ball}>
                        <button
                          type="button"
                          className={`catch-top-ball-row${isCurrent ? ' active' : ''}`}
                          onClick={() => setBall(entry.ball)}
                          aria-pressed={isCurrent}
                        >
                          <span className="catch-top-rank">#{idx + 1}</span>
                          <ItemImage name={entry.ball} alt="" width={22} height={22} />
                          <span className="catch-top-ball-copy">
                            <strong>{prettyName(entry.ball)}</strong>
                            <small>{formatMultiplier(entry.ballMultiplier, entry.heavyModifier, language)}</small>
                          </span>
                          <span className="catch-top-ball-chance">{formatPercent(entry.captureChance, language)}</span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              </section>
            </div>
          )}
        </aside>
      </div>
    </section>
  )
}
