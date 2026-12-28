export type MeasurementUnit = 'metric' | 'imperial'

export type LowKickPower = 20 | 40 | 60 | 80 | 100 | 120
export type HeavySlamPower = 40 | 60 | 80 | 100 | 120

export type WeightMoveTier = {
  tierIndex: 0 | 1 | 2 | 3 | 4 | 5
  power: LowKickPower
  minKg: number
  maxKg: number | null
}

export type HeavySlamTier = {
  power: HeavySlamPower
  minRatio: number | null
  maxRatio: number | null
}

export type SizeRelation = 'taller' | 'shorter' | 'equal'
export type SizeScaleMode = 'normal' | 'tiny' | 'giant'
export type ClampedEntity = 'pokemon' | 'trainer' | null

export type SizeComparisonScale = {
  pokemonHeightMeters: number
  trainerHeightMeters: number
  stageMaxMeters: number
  rulerTicksMeters: number[]
  pokemonActualPct: number
  trainerActualPct: number
  pokemonVisualPct: number
  trainerVisualPct: number
  clampedEntity: ClampedEntity
  ratio: number
  factor: number
  relation: SizeRelation
  scaleMode: SizeScaleMode
}

export const DEFAULT_TRAINER_HEIGHT_METERS = 1.7
export const MIN_TRAINER_HEIGHT_METERS = 0.8
export const MAX_TRAINER_HEIGHT_METERS = 2.5
export const TRAINER_HEIGHT_STEP_METERS = 0.05

const METERS_TO_INCHES = 39.37007874015748
const KILOGRAMS_TO_POUNDS = 2.20462262185
const EQUAL_HEIGHT_TOLERANCE = 0.02
const MIN_VISUAL_HEIGHT_PCT = 10
const TINY_RATIO_THRESHOLD = 0.25
const GIANT_RATIO_THRESHOLD = 4

export const LOW_KICK_WEIGHT_TIERS: readonly WeightMoveTier[] = [
  { tierIndex: 0, power: 20, minKg: 0, maxKg: 10 },
  { tierIndex: 1, power: 40, minKg: 10, maxKg: 25 },
  { tierIndex: 2, power: 60, minKg: 25, maxKg: 50 },
  { tierIndex: 3, power: 80, minKg: 50, maxKg: 100 },
  { tierIndex: 4, power: 100, minKg: 100, maxKg: 200 },
  { tierIndex: 5, power: 120, minKg: 200, maxKg: null },
] as const

export const HEAVY_SLAM_RATIO_TIERS: readonly HeavySlamTier[] = [
  { power: 40, minRatio: null, maxRatio: 2 },
  { power: 60, minRatio: 2, maxRatio: 3 },
  { power: 80, minRatio: 3, maxRatio: 4 },
  { power: 100, minRatio: 4, maxRatio: 5 },
  { power: 120, minRatio: 5, maxRatio: null },
] as const

const NICE_STAGE_STEPS = [
  0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 16, 20, 24, 25, 30, 40, 50, 60, 80, 100, 120,
] as const

function sanitizeNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0
}

export function decimetersToMeters(decimeters: number): number {
  return Math.round(sanitizeNonNegative(decimeters)) / 10
}

export function hectogramsToKilograms(hectograms: number): number {
  return Math.round(sanitizeNonNegative(hectograms)) / 10
}

export function clampTrainerHeightMeters(meters: number): number {
  if (!Number.isFinite(meters)) return DEFAULT_TRAINER_HEIGHT_METERS
  const clamped = Math.min(MAX_TRAINER_HEIGHT_METERS, Math.max(MIN_TRAINER_HEIGHT_METERS, meters))
  return Math.round(clamped * 100) / 100
}

export function metersToFeetInches(meters: number): { feet: number; inches: number } {
  const safeMeters = sanitizeNonNegative(meters)
  const totalInches = Math.round(safeMeters * METERS_TO_INCHES)
  const feet = Math.floor(totalInches / 12)
  const inches = totalInches % 12
  return { feet, inches }
}

export function metersToFeet(meters: number): number {
  return (sanitizeNonNegative(meters) * METERS_TO_INCHES) / 12
}

export function kilogramsToPounds(kilograms: number): number {
  return sanitizeNonNegative(kilograms) * KILOGRAMS_TO_POUNDS
}

export function lowKickGrassKnotPower(weightKg: number): WeightMoveTier {
  const safeWeight = sanitizeNonNegative(weightKg)
  for (const tier of LOW_KICK_WEIGHT_TIERS) {
    if (tier.maxKg === null || safeWeight < tier.maxKg) {
      return tier
    }
  }
  return LOW_KICK_WEIGHT_TIERS[LOW_KICK_WEIGHT_TIERS.length - 1]
}

export function heavySlamHeatCrashPower(userWeightKg: number, targetWeightKg: number): HeavySlamPower {
  const safeUser = sanitizeNonNegative(userWeightKg)
  const safeTarget = sanitizeNonNegative(targetWeightKg)
  if (safeUser <= 0 || safeTarget <= 0) return 40
  const ratio = safeUser / safeTarget
  if (ratio >= 5) return 120
  if (ratio >= 4) return 100
  if (ratio >= 3) return 80
  if (ratio >= 2) return 60
  return 40
}

export function heavySlamThresholds(pokemonWeightKg: number): {
  maxTargetWeightForMaxPowerKg: number
  minAttackerWeightForMaxDamageKg: number
} {
  const safeWeight = sanitizeNonNegative(pokemonWeightKg)
  return {
    maxTargetWeightForMaxPowerKg: safeWeight / 5,
    minAttackerWeightForMaxDamageKg: safeWeight * 5,
  }
}

function chooseStageMaxMeters(tallestMeters: number): number {
  const required = Math.max(0.5, tallestMeters * 1.08)
  for (const step of NICE_STAGE_STEPS) {
    if (step >= required) return step
  }
  return Math.ceil(required / 20) * 20
}

function buildRulerTicks(stageMaxMeters: number): number[] {
  const divisions = 4
  const step = stageMaxMeters / divisions
  return Array.from({ length: divisions + 1 }, (_, index) => Math.round(step * index * 100) / 100)
}

export function calculateSizeComparison(
  pokemonHeightMeters: number,
  trainerHeightMeters: number = DEFAULT_TRAINER_HEIGHT_METERS,
): SizeComparisonScale {
  const safePokemon = sanitizeNonNegative(pokemonHeightMeters)
  const safeTrainer = clampTrainerHeightMeters(trainerHeightMeters)
  const tallest = Math.max(safePokemon, safeTrainer)
  const stageMaxMeters = chooseStageMaxMeters(tallest)
  const rulerTicksMeters = buildRulerTicks(stageMaxMeters)

  const pokemonActualPct = stageMaxMeters > 0 ? Math.min(100, (safePokemon / stageMaxMeters) * 100) : 0
  const trainerActualPct = stageMaxMeters > 0 ? Math.min(100, (safeTrainer / stageMaxMeters) * 100) : 0

  let pokemonVisualPct = pokemonActualPct
  let trainerVisualPct = trainerActualPct
  let clampedEntity: ClampedEntity = null

  if (safePokemon > 0 && pokemonActualPct < MIN_VISUAL_HEIGHT_PCT) {
    pokemonVisualPct = MIN_VISUAL_HEIGHT_PCT
    clampedEntity = 'pokemon'
  } else if (trainerActualPct < MIN_VISUAL_HEIGHT_PCT) {
    trainerVisualPct = MIN_VISUAL_HEIGHT_PCT
    clampedEntity = 'trainer'
  }

  const ratio = safeTrainer > 0 ? safePokemon / safeTrainer : 0
  let relation: SizeRelation
  let factor: number

  if (safePokemon <= 0) {
    relation = 'shorter'
    factor = 0
  } else if (Math.abs(ratio - 1) <= EQUAL_HEIGHT_TOLERANCE) {
    relation = 'equal'
    factor = 1
  } else if (ratio > 1) {
    relation = 'taller'
    factor = ratio
  } else {
    relation = 'shorter'
    factor = 1 / ratio
  }

  let scaleMode: SizeScaleMode = 'normal'
  if (safePokemon > 0 && ratio < TINY_RATIO_THRESHOLD) {
    scaleMode = 'tiny'
  } else if (ratio > GIANT_RATIO_THRESHOLD) {
    scaleMode = 'giant'
  }

  return {
    pokemonHeightMeters: safePokemon,
    trainerHeightMeters: safeTrainer,
    stageMaxMeters,
    rulerTicksMeters,
    pokemonActualPct: Math.round(pokemonActualPct * 100) / 100,
    trainerActualPct: Math.round(trainerActualPct * 100) / 100,
    pokemonVisualPct: Math.round(pokemonVisualPct * 100) / 100,
    trainerVisualPct: Math.round(trainerVisualPct * 100) / 100,
    clampedEntity,
    ratio,
    factor,
    relation,
    scaleMode,
  }
}
