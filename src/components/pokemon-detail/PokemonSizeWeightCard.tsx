import { Info, RotateCcw, Ruler, Weight } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { useLanguage } from '../../contexts/LanguageContext'
import type { Language } from '../../i18n/types'
import { formatDecimal, prettyName } from '../../lib/api'
import {
  DEFAULT_TRAINER_HEIGHT_METERS,
  HEAVY_SLAM_RATIO_TIERS,
  LOW_KICK_WEIGHT_TIERS,
  MAX_TRAINER_HEIGHT_METERS,
  MIN_TRAINER_HEIGHT_METERS,
  TRAINER_HEIGHT_STEP_METERS,
  calculateSizeComparison,
  clampTrainerHeightMeters,
  decimetersToMeters,
  heavySlamThresholds,
  hectogramsToKilograms,
  kilogramsToPounds,
  lowKickGrassKnotPower,
  metersToFeet,
  metersToFeetInches,
  type MeasurementUnit,
  type WeightMoveTier,
} from '../../lib/pokemon-size'
import type { Pokemon } from '../../types'

type Props = {
  pokemon: Pokemon
  artwork: string
}

function formatHeight(meters: number, unit: MeasurementUnit, language: Language): string {
  if (unit === 'imperial') {
    const { feet, inches } = metersToFeetInches(meters)
    return `${feet}'${String(inches).padStart(2, '0')}"`
  }
  return `${formatDecimal(meters, language, 2)} m`
}

function formatRulerTick(meters: number, unit: MeasurementUnit, language: Language): string {
  if (unit === 'imperial') {
    return `${formatDecimal(metersToFeet(meters), language, 1)} ft`
  }
  return `${formatDecimal(meters, language, 2)} m`
}

function formatWeight(weightKg: number, unit: MeasurementUnit, language: Language): string {
  if (unit === 'imperial') {
    return `${formatDecimal(kilogramsToPounds(weightKg), language, 1)} lbs`
  }
  return `${formatDecimal(weightKg, language, 1)} kg`
}

function formatBracketWeight(weightKg: number, unit: MeasurementUnit, language: Language): string {
  if (unit === 'imperial') {
    return `${formatDecimal(kilogramsToPounds(weightKg), language, 0)} lbs`
  }
  return `${formatDecimal(weightKg, language, 0)} kg`
}

function TrainerSilhouette() {
  return (
    <svg
      className="size-trainer-svg"
      viewBox="0 0 80 180"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
      focusable="false"
    >
      {/* Cap crown and visor */}
      <path d="M27 14 C27 4, 53 4, 53 14 L63 14 C64 14, 64 18, 61 18 L27 18 Z" fill="currentColor" />
      {/* Head and neck */}
      <circle cx="40" cy="24" r="11" fill="currentColor" />
      <rect x="35" y="34" width="10" height="7" rx="2" fill="currentColor" />
      {/* Torso, jacket shoulders, and arms */}
      <path
        d="M22 44 C22 40, 27 39, 34 39 L46 39 C53 39, 58 40, 58 44 L65 88 C66 93, 61 96, 57 93 L53 66 L53 102 L27 102 L27 66 L23 93 C19 96, 14 93, 15 88 Z"
        fill="currentColor"
      />
      {/* Legs and shoes grounded at y=180 */}
      <path
        d="M27 100 L53 100 L56 173 L61 176 C62 178, 61 180, 58 180 L45 180 C43 180, 42 178, 42 175 L40 124 L38 175 C38 178, 37 180, 35 180 L22 180 C19 180, 18 178, 19 176 L24 173 Z"
        fill="currentColor"
      />
    </svg>
  )
}

export function PokemonSizeWeightCard({ pokemon, artwork }: Props) {
  const { language, t } = useLanguage()
  const headingId = useId()
  const sliderId = useId()
  const [unit, setUnit] = useState<MeasurementUnit>('metric')
  const [trainerHeightMeters, setTrainerHeightMeters] = useState(DEFAULT_TRAINER_HEIGHT_METERS)

  const displayName = prettyName(pokemon.name)
  const pokemonHeightMeters = decimetersToMeters(pokemon.height)
  const pokemonWeightKg = hectogramsToKilograms(pokemon.weight)

  const scale = useMemo(
    () => calculateSizeComparison(pokemonHeightMeters, trainerHeightMeters),
    [pokemonHeightMeters, trainerHeightMeters],
  )
  const lowKickTier = useMemo(() => lowKickGrassKnotPower(pokemonWeightKg), [pokemonWeightKg])
  const slamThresholds = useMemo(() => heavySlamThresholds(pokemonWeightKg), [pokemonWeightKg])

  const formattedPokemonHeight = formatHeight(pokemonHeightMeters, unit, language)
  const formattedTrainerHeight = formatHeight(scale.trainerHeightMeters, unit, language)
  const formattedPokemonWeight = formatWeight(pokemonWeightKg, unit, language)
  const formattedFactor = formatDecimal(scale.factor, language, 1)

  const ratioBadgeLabel =
    scale.relation === 'equal'
      ? t('detail.sizeWeight.ratioEqual')
      : scale.relation === 'taller'
        ? t('detail.sizeWeight.ratioTaller', { factor: formattedFactor })
        : t('detail.sizeWeight.ratioShorter', { factor: formattedFactor })

  const summaryText =
    scale.relation === 'equal'
      ? t('detail.sizeWeight.summaryEqual', {
          name: displayName,
          pokemonHeight: formattedPokemonHeight,
          trainerHeight: formattedTrainerHeight,
          weight: formattedPokemonWeight,
        })
      : scale.relation === 'taller'
        ? t('detail.sizeWeight.summaryTaller', {
            name: displayName,
            pokemonHeight: formattedPokemonHeight,
            trainerHeight: formattedTrainerHeight,
            weight: formattedPokemonWeight,
            factor: formattedFactor,
          })
        : t('detail.sizeWeight.summaryShorter', {
            name: displayName,
            pokemonHeight: formattedPokemonHeight,
            trainerHeight: formattedTrainerHeight,
            weight: formattedPokemonWeight,
            factor: formattedFactor,
          })

  const formatTierLabel = (tier: WeightMoveTier) => {
    if (tier.minKg === 0 && tier.maxKg !== null) {
      return t('detail.sizeWeight.weightBracketUnder', { max: formatBracketWeight(tier.maxKg, unit, language) })
    }
    if (tier.maxKg === null) {
      return t('detail.sizeWeight.weightBracketOver', { min: formatBracketWeight(tier.minKg, unit, language) })
    }
    return t('detail.sizeWeight.weightBracketRange', {
      min: formatBracketWeight(tier.minKg, unit, language),
      max: formatBracketWeight(tier.maxKg, unit, language),
    })
  }

  const isDefaultTrainerHeight = Math.abs(scale.trainerHeightMeters - DEFAULT_TRAINER_HEIGHT_METERS) < 0.005

  return (
    <article className="info-card size-weight-card" aria-labelledby={headingId}>
      <header className="size-weight-header">
        <h2 id={headingId}>
          <Ruler size={18} aria-hidden="true" />
          {t('detail.sizeWeight.title')}
        </h2>
        <div className="size-unit-toggle" role="group" aria-label={t('detail.sizeWeight.unitGroup')}>
          <button
            type="button"
            className={unit === 'metric' ? 'selected' : undefined}
            aria-pressed={unit === 'metric'}
            onClick={() => setUnit('metric')}
          >
            {t('detail.sizeWeight.metric')}
          </button>
          <button
            type="button"
            className={unit === 'imperial' ? 'selected' : undefined}
            aria-pressed={unit === 'imperial'}
            onClick={() => setUnit('imperial')}
          >
            {t('detail.sizeWeight.imperial')}
          </button>
        </div>
      </header>

      <figure className="size-comparison-figure">
        <div className="size-comparison-topline">
          <span className={`size-ratio-badge is-${scale.relation}`}>{ratioBadgeLabel}</span>
          <span className="size-weight-pill">
            <Weight size={13} aria-hidden="true" />
            {formattedPokemonWeight}
          </span>
        </div>

        <div
          className="size-comparison-stage"
          role="img"
          aria-label={t('detail.sizeWeight.stageAriaLabel', { name: displayName })}
        >
          <div className="size-ruler" aria-hidden="true">
            {scale.rulerTicksMeters.map((tick) => {
              const bottomPct = scale.stageMaxMeters > 0 ? (tick / scale.stageMaxMeters) * 100 : 0
              return (
                <div className="size-ruler-tick" key={tick} style={{ bottom: `${bottomPct}%` }}>
                  <span className="size-ruler-label">{formatRulerTick(tick, unit, language)}</span>
                  <span className="size-ruler-line" />
                </div>
              )
            })}
          </div>

          <div className="size-stage-figures" aria-hidden="true">
            <div className="size-figure size-figure-trainer">
              <div className="size-figure-slot">
                <div
                  className={`size-figure-visual ${scale.clampedEntity === 'trainer' ? 'is-clamped' : ''}`}
                  style={{ height: `${scale.trainerVisualPct}%` }}
                >
                  <TrainerSilhouette />
                </div>
              </div>
              <div className="size-figure-caption">
                <span>{t('detail.sizeWeight.trainer')}</span>
                <b>{formattedTrainerHeight}</b>
              </div>
            </div>

            <div className="size-figure size-figure-pokemon">
              <div className="size-figure-slot">
                <div
                  className={`size-figure-visual ${scale.clampedEntity === 'pokemon' ? 'is-clamped' : ''}`}
                  style={{ height: `${scale.pokemonVisualPct}%` }}
                >
                  <img className="size-pokemon-art" src={artwork} alt="" decoding="async" />
                </div>
              </div>
              <div className="size-figure-caption">
                <span>{displayName}</span>
                <b>{formattedPokemonHeight}</b>
              </div>
            </div>
          </div>
        </div>

        <figcaption className="size-comparison-summary" aria-live="polite">
          {summaryText}
        </figcaption>

        {scale.clampedEntity && (
          <p className="size-extreme-note" role="note">
            <Info size={14} aria-hidden="true" />
            <span>{t('detail.sizeWeight.extremeScaleNote')}</span>
          </p>
        )}
      </figure>

      <div className="size-trainer-control">
        <div className="size-trainer-control-header">
          <label htmlFor={sliderId}>{t('detail.sizeWeight.trainerHeightLabel')}</label>
          <div className="size-trainer-control-value">
            <strong>{formattedTrainerHeight}</strong>
            {!isDefaultTrainerHeight && (
              <button
                type="button"
                className="size-reset-button"
                onClick={() => setTrainerHeightMeters(DEFAULT_TRAINER_HEIGHT_METERS)}
              >
                <RotateCcw size={13} aria-hidden="true" />
                {t('detail.sizeWeight.resetHeight')}
              </button>
            )}
          </div>
        </div>
        <input
          id={sliderId}
          className="size-trainer-slider"
          type="range"
          min={MIN_TRAINER_HEIGHT_METERS}
          max={MAX_TRAINER_HEIGHT_METERS}
          step={TRAINER_HEIGHT_STEP_METERS}
          value={scale.trainerHeightMeters}
          aria-valuetext={formattedTrainerHeight}
          onChange={(event) => setTrainerHeightMeters(clampTrainerHeightMeters(Number(event.target.value)))}
        />
        <div className="size-trainer-bounds" aria-hidden="true">
          <span>{formatHeight(MIN_TRAINER_HEIGHT_METERS, unit, language)}</span>
          <span>{formatHeight(DEFAULT_TRAINER_HEIGHT_METERS, unit, language)}</span>
          <span>{formatHeight(MAX_TRAINER_HEIGHT_METERS, unit, language)}</span>
        </div>
      </div>

      <section className="weight-moves-section" aria-label={t('detail.sizeWeight.weightMovesTitle')}>
        <h3>
          <Weight size={16} aria-hidden="true" />
          {t('detail.sizeWeight.weightMovesTitle')}
        </h3>

        <div className="weight-move-block">
          <div className="weight-move-header">
            <div>
              <h4>{t('detail.sizeWeight.lowKickTitle')}</h4>
              <p className="weight-move-subtitle">{t('detail.sizeWeight.lowKickSubtitle', { name: displayName })}</p>
            </div>
            <strong className="weight-power-badge">
              {t('detail.sizeWeight.basePower', { power: lowKickTier.power })}
            </strong>
          </div>

          <ol className="weight-tier-scale">
            {LOW_KICK_WEIGHT_TIERS.map((tier) => {
              const active = tier.tierIndex === lowKickTier.tierIndex
              return (
                <li
                  key={tier.power}
                  className={`weight-tier-step ${active ? 'is-active' : ''}`}
                  aria-current={active ? 'true' : undefined}
                >
                  <b>{t('detail.sizeWeight.powerShort', { power: tier.power })}</b>
                  <span>{formatTierLabel(tier)}</span>
                </li>
              )
            })}
          </ol>
        </div>

        <div className="weight-move-block weight-slam-block">
          <h4>{t('detail.sizeWeight.heavySlamTitle')}</h4>
          <p className="weight-slam-desc">{t('detail.sizeWeight.heavySlamDesc')}</p>
          <ul className="weight-ratio-list">
            {HEAVY_SLAM_RATIO_TIERS.map((tier) => {
              const label =
                tier.minRatio === null
                  ? t('detail.sizeWeight.ratioUnder', { max: tier.maxRatio ?? 2 })
                  : t('detail.sizeWeight.ratioAtLeast', { min: tier.minRatio })
              return (
                <li key={tier.power} className="weight-ratio-chip">
                  <span>{label}</span>
                  <b>{tier.power}</b>
                </li>
              )
            })}
          </ul>
          {pokemonWeightKg > 0 && (
            <p className="weight-slam-thresholds">
              {t('detail.sizeWeight.heavySlamThresholds', {
                maxTarget: formatWeight(slamThresholds.maxTargetWeightForMaxPowerKg, unit, language),
                minAttacker: formatWeight(slamThresholds.minAttackerWeightForMaxDamageKg, unit, language),
              })}
            </p>
          )}
        </div>
      </section>
    </article>
  )
}
