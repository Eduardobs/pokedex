import type { Pokemon, Species } from '../types'

/**
 * Supported generation rulesets for the Bulbapedia catch rate formula.
 *
 * - `gen3-4`: Generations III–IV (RSE/FRLG/DPPt/HGSS). Integer floor arithmetic,
 *   Sleep/Freeze = 2×, 4 shake checks, no Critical Capture, no Capture Power.
 * - `gen5-7`: Generations V–VII (BW/B2W2/XY/ORAS/SM/USUM). 4096-based fixed-point
 *   arithmetic (round-half-down), Sleep/Freeze = 2.5×, Quick Ball = 5×, Critical
 *   Capture introduced, O-Power / Roto Catch supported.
 * - `gen8-9`: Generations VIII–IX (SwSh/BDSP/SV). 4096-based fixed-point
 *   arithmetic, Dusk Ball = 3×, modern Heavy Ball brackets, Catching Charm
 *   doubles Critical Capture odds, Capture Power supported.
 */
export type CatchGenerationRuleset = 'gen3-4' | 'gen5-7' | 'gen8-9'

export const CATCH_GENERATION_RULESETS: readonly CatchGenerationRuleset[] = ['gen3-4', 'gen5-7', 'gen8-9'] as const

export type CatchStatusCondition = 'none' | 'sleep-freeze' | 'paralyze-poison-burn'

export const CATCH_STATUS_CONDITIONS: readonly CatchStatusCondition[] = [
  'none',
  'sleep-freeze',
  'paralyze-poison-burn',
] as const

export type CapturePowerLevel = 'none' | 'lv1' | 'lv2' | 'lv3'

export const CAPTURE_POWER_LEVELS: readonly CapturePowerLevel[] = ['none', 'lv1', 'lv2', 'lv3'] as const

/** Pokédex species-caught tiers governing the Critical Capture multiplier in Gen V–IX. */
export type PokedexCaughtTier = '0-30' | '31-150' | '151-300' | '301-450' | '451-600' | '601+'

export const POKEDEX_CAUGHT_TIERS: readonly PokedexCaughtTier[] = [
  '0-30',
  '31-150',
  '151-300',
  '301-450',
  '451-600',
  '601+',
] as const

export type CatchBallId =
  | 'poke-ball'
  | 'great-ball'
  | 'ultra-ball'
  | 'master-ball'
  | 'quick-ball'
  | 'dusk-ball'
  | 'net-ball'
  | 'nest-ball'
  | 'dive-ball'
  | 'timer-ball'
  | 'repeat-ball'
  | 'heavy-ball'
  | 'fast-ball'
  | 'level-ball'
  | 'moon-ball'
  | 'love-ball'
  | 'dream-ball'
  | 'beast-ball'
  | 'luxury-ball'
  | 'premier-ball'

export type BallContextField =
  | 'turn'
  | 'isNightOrCave'
  | 'isAlreadyCaught'
  | 'playerLevel'
  | 'isWaterEncounter'
  | 'isMoonStoneFamily'
  | 'isOppositeGenderSameSpecies'
  | 'isUltraBeast'

export interface CatchBallDefinition {
  id: CatchBallId
  guaranteed?: boolean
  contextFields: readonly BallContextField[]
}

export const CATCH_BALLS: readonly CatchBallDefinition[] = [
  { id: 'poke-ball', contextFields: [] },
  { id: 'great-ball', contextFields: [] },
  { id: 'ultra-ball', contextFields: [] },
  { id: 'master-ball', guaranteed: true, contextFields: [] },
  { id: 'quick-ball', contextFields: ['turn'] },
  { id: 'dusk-ball', contextFields: ['isNightOrCave'] },
  { id: 'net-ball', contextFields: [] },
  { id: 'nest-ball', contextFields: [] },
  { id: 'dive-ball', contextFields: ['isWaterEncounter'] },
  { id: 'timer-ball', contextFields: ['turn'] },
  { id: 'repeat-ball', contextFields: ['isAlreadyCaught'] },
  { id: 'heavy-ball', contextFields: [] },
  { id: 'fast-ball', contextFields: [] },
  { id: 'level-ball', contextFields: ['playerLevel'] },
  { id: 'moon-ball', contextFields: ['isMoonStoneFamily'] },
  { id: 'love-ball', contextFields: ['isOppositeGenderSameSpecies'] },
  { id: 'dream-ball', contextFields: [] },
  { id: 'beast-ball', contextFields: ['isUltraBeast'] },
  { id: 'luxury-ball', contextFields: [] },
  { id: 'premier-ball', contextFields: [] },
] as const

export const CATCH_BALL_MAP: Readonly<Record<CatchBallId, CatchBallDefinition>> = Object.fromEntries(
  CATCH_BALLS.map((ball) => [ball.id, ball]),
) as Record<CatchBallId, CatchBallDefinition>

/** Species slugs belonging to Moon Stone evolution families (for auto-detecting Moon Ball). */
export const MOON_STONE_SPECIES: ReadonlySet<string> = new Set([
  'nidoran-f',
  'nidorina',
  'nidoqueen',
  'nidoran-m',
  'nidorino',
  'nidoking',
  'cleffa',
  'clefairy',
  'clefable',
  'igglybuff',
  'jigglypuff',
  'wigglytuff',
  'skitty',
  'delcatty',
  'munna',
  'musharna',
])

/** Species slugs classified as Ultra Beasts (for auto-detecting Beast Ball). */
export const ULTRA_BEAST_SPECIES: ReadonlySet<string> = new Set([
  'nihilego',
  'buzzwole',
  'pheromosa',
  'xurkitree',
  'celesteela',
  'kartana',
  'guzzlord',
  'poipole',
  'naganadel',
  'stakataka',
  'blacephalon',
])

export interface CatchTargetSpecs {
  /** Base species capture rate from PokéAPI (3–255). */
  captureRate: number
  /** Base HP stat (used to estimate Max HP at the selected level). */
  baseHp: number
  /** Base Speed stat (used by Fast Ball: >= 100 gives 4×). */
  baseSpeed: number
  /** Weight in kilograms (PokéAPI weight / 10, used by Heavy Ball). */
  weightKg: number
  /** Lowercase type slugs (e.g. ['water', 'bug'], used by Net Ball). */
  types: readonly string[]
  /** Optional species slug for auto-detecting Moon Stone / Ultra Beast families. */
  speciesName?: string
}

export interface CatchBallContext {
  /** Current battle turn (1-indexed; Turn 1 triggers Quick Ball, Turn 11+ caps Timer Ball). */
  turn: number
  /** Nighttime or inside a cave / dark area (Dusk Ball). */
  isNightOrCave: boolean
  /** Species already registered as caught in the Pokédex (Repeat Ball). */
  isAlreadyCaught: boolean
  /** Player's active Pokémon level, 1–100 (Level Ball). */
  playerLevel: number
  /** Wild encounter on water, surfing, fishing, or underwater (Dive Ball). */
  isWaterEncounter: boolean
  /** Target belongs to a Moon Stone evolution family (Moon Ball). */
  isMoonStoneFamily: boolean
  /** Target is same species and opposite gender as player's active Pokémon (Love Ball). */
  isOppositeGenderSameSpecies: boolean
  /** Target is an Ultra Beast (Beast Ball). */
  isUltraBeast: boolean
}

export interface CatchModifiers {
  /** Catching Charm active (doubles Critical Capture chance in Gen VIII–IX). */
  catchingCharm: boolean
  /** Pokédex caught count tier for Critical Capture scaling (Gen V–IX). */
  pokedexCaughtTier: PokedexCaughtTier
  /** Capture O-Power / Roto Catch / Capture Power level (Gen V–IX). */
  capturePower: CapturePowerLevel
}

export interface CatchCalculationInput {
  target: CatchTargetSpecs
  generation: CatchGenerationRuleset
  targetLevel: number
  /** Remaining HP percentage (1–100). Ignored when `forceOneHp` is true. */
  hpPercent: number
  /** Shortcut for False Swipe / Hold Back: forces current HP to exactly 1. */
  forceOneHp: boolean
  status: CatchStatusCondition
  ball: CatchBallId
  context: CatchBallContext
  modifiers: CatchModifiers
}

export interface BallComparisonEntry {
  ball: CatchBallId
  captureChance: number
  criticalCaptureChance: number
  ballMultiplier: number
  heavyModifier: number
  ballsFor90: number | null
}

export interface CatchCalculationResult {
  /** Overall probability of capturing the target on a single throw (0–1). */
  captureChance: number
  /** Probability of a successful Critical Capture on a single throw (0–1). */
  criticalCaptureChance: number
  /** Raw probability that the Critical Capture roll triggers before its single shake check (0–1). */
  criticalTriggerChance: number
  /** Probability of passing a single shake check (0–1). */
  singleShakeChance: number
  /** Modified catch rate `a` normalized to the 0–255 scale. */
  modifiedCatchRate: number
  /** 16-bit shake threshold `b` (0–65536). */
  shakeThreshold: number
  /** Effective ball multiplier (1 for Heavy Ball since Heavy Ball is additive). */
  ballMultiplier: number
  /** Additive Heavy Ball modifier applied to base capture rate (-20 to +40, 0 for other balls). */
  heavyModifier: number
  /** Effective status multiplier for the selected generation. */
  statusMultiplier: number
  /** Effective Capture Power / O-Power multiplier. */
  capturePowerMultiplier: number
  /** Estimated Max HP at the selected level. */
  estimatedMaxHp: number
  /** Estimated Current HP used in the calculation. */
  estimatedCurrentHp: number
  /** Guaranteed capture (Master Ball or `a >= 255`). */
  guaranteed: boolean
  /** Estimated balls needed to reach 50%, 90%, and 99% cumulative capture probability. */
  ballsFor50: number | null
  ballsFor90: number | null
  ballsFor99: number | null
}

/** 12-bit fixed-point scale used by Generations V–IX (`4096 = 1.0`). */
export const FIXED_POINT_SCALE = 4096

/** 16-bit shake check domain (`0..65535`, 65536 total outcomes). */
export const SHAKE_CHECK_DOMAIN = 65536

/** Maximum modified catch rate in 8-bit units (`255`). */
export const MAX_CATCH_RATE = 255

/** Maximum modified catch rate in 12-bit fixed-point units (`255 * 4096 = 1,044,480`). */
export const MAX_CATCH_RATE_FIXED = MAX_CATCH_RATE * FIXED_POINT_SCALE

/** Gen III–IV shake threshold numerator: `0xFFFF0 = 1,048,560`. */
const GEN34_SHAKE_NUMERATOR = 1_048_560

/** Gen III–IV inner square-root numerator: `0xFF0000 = 16,711,680`. */
const GEN34_INNER_NUMERATOR = 16_711_680

/** Wild Pokémon average IV assumed when estimating Max HP from Base HP and Level. */
const WILD_AVERAGE_HP_IV = 15

/**
 * Bulbapedia `pokeRound` (round-half-down in 4096 fixed-point arithmetic).
 * Used in Generations V–IX whenever applying a 4096-scaled multiplier.
 */
export function pokeRound4096(value: number): number {
  return Math.floor((value + 2047) / FIXED_POINT_SCALE)
}

/** Clamp an integer to `[min, max]`. */
export function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}

/**
 * Estimate Max HP for a wild Pokémon at `level` (1–100) using standard main-series
 * HP scaling with average wild IV (15) and 0 EVs. Shedinja (base HP 1) always has 1 HP.
 */
export function estimateWildMaxHp(baseHp: number, level: number): number {
  const safeBaseHp = clampInt(baseHp, 1, 255)
  const safeLevel = clampInt(level, 1, 100)
  if (safeBaseHp === 1) return 1
  return Math.floor(((2 * safeBaseHp + WILD_AVERAGE_HP_IV) * safeLevel) / 100) + safeLevel + 10
}

/** Compute current HP from estimated Max HP, slider percentage (1–100), and False Swipe toggle. */
export function resolveCurrentHp(maxHp: number, hpPercent: number, forceOneHp: boolean): number {
  const safeMax = Math.max(1, Math.round(maxHp))
  if (forceOneHp) return 1
  const safePercent = clampInt(hpPercent, 1, 100)
  if (safePercent >= 100) return safeMax
  return Math.max(1, Math.min(safeMax, Math.round((safeMax * safePercent) / 100)))
}

/**
 * Status condition multiplier per Bulbapedia:
 * - Gen III–IV: Sleep/Freeze = 2×, Paralyze/Poison/Burn = 1.5×
 * - Gen V–IX:   Sleep/Freeze = 2.5×, Paralyze/Poison/Burn = 1.5×
 */
export function getStatusMultiplier(status: CatchStatusCondition, generation: CatchGenerationRuleset): number {
  if (status === 'none') return 1
  if (status === 'paralyze-poison-burn') return 1.5
  return generation === 'gen3-4' ? 2 : 2.5
}

/** Capture Power / O-Power multiplier (Gen V–IX only; 1× in Gen III–IV). */
export function getCapturePowerMultiplier(capturePower: CapturePowerLevel, generation: CatchGenerationRuleset): number {
  if (generation === 'gen3-4') return 1
  switch (capturePower) {
    case 'lv1':
      return 1.5
    case 'lv2':
      return 2
    case 'lv3':
      return 2.5
    default:
      return 1
  }
}

/** Pokédex caught-species multiplier for Critical Capture (Gen V–IX). */
export function getPokedexCriticalMultiplier(tier: PokedexCaughtTier): number {
  switch (tier) {
    case '0-30':
      return 0
    case '31-150':
      return 0.5
    case '151-300':
      return 1
    case '301-450':
      return 1.5
    case '451-600':
      return 2
    case '601+':
      return 2.5
  }
}

/**
 * Heavy Ball additive modifier applied directly to base capture rate before
 * the HP/status formula (Bulbapedia):
 * - Gen IV–VI (`gen3-4`): < 204.8 kg → -20; 204.8–307.1 kg → +20; 307.2–409.5 kg → +30; >= 409.6 kg → +40
 * - Gen VII–IX (`gen5-7`, `gen8-9`): < 100.0 kg → -20; 100.0–199.9 kg → 0; 200.0–299.9 kg → +20; >= 300.0 kg → +30
 */
export function getHeavyBallModifier(weightKg: number, generation: CatchGenerationRuleset): number {
  const safeWeight = Number.isFinite(weightKg) ? Math.max(0, weightKg) : 0
  if (generation === 'gen3-4') {
    if (safeWeight < 204.8) return -20
    if (safeWeight < 307.2) return 20
    if (safeWeight < 409.6) return 30
    return 40
  }
  if (safeWeight < 100) return -20
  if (safeWeight < 200) return 0
  if (safeWeight < 300) return 20
  return 30
}

/**
 * Evaluate the effective Poké Ball multiplier (or additive Heavy Ball modifier)
 * according to Bulbapedia's generation-specific Poké Ball rules.
 */
export function getBallModifier(
  ball: CatchBallId,
  input: Pick<CatchCalculationInput, 'target' | 'generation' | 'targetLevel' | 'status' | 'context'>,
): { multiplier: number; heavyModifier: number; guaranteed: boolean } {
  const { target, generation, targetLevel, status, context } = input
  const level = clampInt(targetLevel, 1, 100)
  const turn = clampInt(context.turn, 1, 999)
  const playerLevel = clampInt(context.playerLevel, 1, 100)
  const types = target.types.map((value) => value.toLowerCase())

  switch (ball) {
    case 'master-ball':
      return { multiplier: 255, heavyModifier: 0, guaranteed: true }
    case 'great-ball':
      return { multiplier: 1.5, heavyModifier: 0, guaranteed: false }
    case 'ultra-ball':
      return { multiplier: 2, heavyModifier: 0, guaranteed: false }
    case 'quick-ball': {
      // Gen IV: 4× on Turn 1; Gen V+: 5× on Turn 1.
      const bonus = generation === 'gen3-4' ? 4 : 5
      return { multiplier: turn === 1 ? bonus : 1, heavyModifier: 0, guaranteed: false }
    }
    case 'dusk-ball': {
      // Gen IV–VI: 3.5× at night or in a cave; Gen VII–IX: 3×.
      const bonus = generation === 'gen8-9' ? 3 : 3.5
      return { multiplier: context.isNightOrCave ? bonus : 1, heavyModifier: 0, guaranteed: false }
    }
    case 'net-ball': {
      // Gen III–VI: 3× on Water/Bug; Gen VII+: 3.5× on Water/Bug.
      const isMatch = types.includes('water') || types.includes('bug')
      const bonus = generation === 'gen3-4' ? 3 : 3.5
      return { multiplier: isMatch ? bonus : 1, heavyModifier: 0, guaranteed: false }
    }
    case 'nest-ball': {
      // Gen III–IV: max((40 - L) / 10, 1); Gen V+: (41 - L) / 10 for L < 30 (capped at 4×), else 1×.
      if (generation === 'gen3-4') {
        return { multiplier: Math.max(1, (40 - level) / 10), heavyModifier: 0, guaranteed: false }
      }
      const mult = level < 30 ? Math.min(4, Math.max(1, (41 - level) / 10)) : 1
      return { multiplier: mult, heavyModifier: 0, guaranteed: false }
    }
    case 'dive-ball':
      return { multiplier: context.isWaterEncounter ? 3.5 : 1, heavyModifier: 0, guaranteed: false }
    case 'timer-ball': {
      // Turns passed = turn - 1 (Turn 1 = 0 turns passed → 1×).
      const turnsPassed = Math.max(0, turn - 1)
      if (generation === 'gen3-4') {
        return { multiplier: Math.min(4, (turnsPassed + 10) / 10), heavyModifier: 0, guaranteed: false }
      }
      // Gen V+: 1 + turnsPassed * (1229 / 4096), capped at 4× on Turn 11 (10 turns passed).
      const mult = Math.min(4, 1 + (turnsPassed * 1229) / FIXED_POINT_SCALE)
      return { multiplier: mult, heavyModifier: 0, guaranteed: false }
    }
    case 'repeat-ball': {
      // Gen III–VI: 3× if already caught; Gen VII+: 3.5×.
      const bonus = generation === 'gen3-4' ? 3 : 3.5
      return { multiplier: context.isAlreadyCaught ? bonus : 1, heavyModifier: 0, guaranteed: false }
    }
    case 'heavy-ball':
      return {
        multiplier: 1,
        heavyModifier: getHeavyBallModifier(target.weightKg, generation),
        guaranteed: false,
      }
    case 'fast-ball':
      return { multiplier: target.baseSpeed >= 100 ? 4 : 1, heavyModifier: 0, guaranteed: false }
    case 'level-ball': {
      let mult = 1
      if (playerLevel >= level * 4) mult = 8
      else if (playerLevel >= level * 2) mult = 4
      else if (playerLevel > level) mult = 2
      return { multiplier: mult, heavyModifier: 0, guaranteed: false }
    }
    case 'moon-ball':
      return { multiplier: context.isMoonStoneFamily ? 4 : 1, heavyModifier: 0, guaranteed: false }
    case 'love-ball':
      return { multiplier: context.isOppositeGenderSameSpecies ? 8 : 1, heavyModifier: 0, guaranteed: false }
    case 'dream-ball': {
      // Gen VIII–IX: 4× when target is asleep (approximated by Sleep/Freeze bucket); 1× in earlier gens.
      const bonus = generation === 'gen8-9' && status === 'sleep-freeze' ? 4 : 1
      return { multiplier: bonus, heavyModifier: 0, guaranteed: false }
    }
    case 'beast-ball': {
      // Gen VII+: 5× on Ultra Beasts, 0.1× on non-Ultra Beasts; 1× fallback in Gen III–IV.
      if (generation === 'gen3-4') return { multiplier: 1, heavyModifier: 0, guaranteed: false }
      return { multiplier: context.isUltraBeast ? 5 : 0.1, heavyModifier: 0, guaranteed: false }
    }
    case 'luxury-ball':
    case 'premier-ball':
    case 'poke-ball':
    default:
      return { multiplier: 1, heavyModifier: 0, guaranteed: false }
  }
}

/**
 * Smallest integer number of throws `n >= 1` required to achieve at least
 * `targetProbability` cumulative capture chance: `1 - (1 - p)^n >= T`.
 */
export function estimateThrowsForConfidence(singleThrowChance: number, targetProbability: number): number | null {
  if (!Number.isFinite(singleThrowChance) || singleThrowChance <= 0) return null
  if (singleThrowChance >= 1 || singleThrowChance >= targetProbability) return 1
  const throws = Math.ceil(Math.log(1 - targetProbability) / Math.log(1 - singleThrowChance))
  return Number.isFinite(throws) && throws >= 1 ? throws : null
}

/**
 * Calculate per-throw capture probability, Critical Capture chance, and cumulative
 * ball estimates using the official Bulbapedia formulas for Gen III–IV, V–VII, and VIII–IX.
 */
export function calculateCatchRate(input: CatchCalculationInput): CatchCalculationResult {
  const { target, generation, targetLevel, hpPercent, forceOneHp, status, ball, modifiers } = input
  const baseRate = clampInt(target.captureRate, 1, MAX_CATCH_RATE)
  const maxHp = estimateWildMaxHp(target.baseHp, targetLevel)
  const currentHp = resolveCurrentHp(maxHp, hpPercent, forceOneHp)
  const statusMultiplier = getStatusMultiplier(status, generation)
  const capturePowerMultiplier = getCapturePowerMultiplier(modifiers.capturePower, generation)
  const { multiplier: ballMultiplier, heavyModifier, guaranteed: ballGuaranteed } = getBallModifier(ball, input)

  if (ballGuaranteed) {
    return {
      captureChance: 1,
      criticalCaptureChance: 0,
      criticalTriggerChance: 0,
      singleShakeChance: 1,
      modifiedCatchRate: MAX_CATCH_RATE,
      shakeThreshold: SHAKE_CHECK_DOMAIN,
      ballMultiplier,
      heavyModifier: 0,
      statusMultiplier,
      capturePowerMultiplier,
      estimatedMaxHp: maxHp,
      estimatedCurrentHp: currentHp,
      guaranteed: true,
      ballsFor50: 1,
      ballsFor90: 1,
      ballsFor99: 1,
    }
  }

  // Heavy Ball modifies base capture rate additively, clamped to [1, 255].
  const effectiveBaseRate = clampInt(baseRate + heavyModifier, 1, MAX_CATCH_RATE)

  if (generation === 'gen3-4') {
    // Bulbapedia Gen III–IV integer arithmetic:
    // a = floor(floor((3 * M - 2 * H) * rate * ballBonus / (3 * M)) * statusBonus)
    const hpWeighted = Math.floor(((3 * maxHp - 2 * currentHp) * effectiveBaseRate * ballMultiplier) / (3 * maxHp))
    const a = Math.max(1, Math.floor(hpWeighted * statusMultiplier))

    if (a >= MAX_CATCH_RATE) {
      return {
        captureChance: 1,
        criticalCaptureChance: 0,
        criticalTriggerChance: 0,
        singleShakeChance: 1,
        modifiedCatchRate: MAX_CATCH_RATE,
        shakeThreshold: SHAKE_CHECK_DOMAIN,
        ballMultiplier,
        heavyModifier,
        statusMultiplier,
        capturePowerMultiplier,
        estimatedMaxHp: maxHp,
        estimatedCurrentHp: currentHp,
        guaranteed: true,
        ballsFor50: 1,
        ballsFor90: 1,
        ballsFor99: 1,
      }
    }

    // Gen III–IV shake threshold:
    // b = floor(1048560 / floor(sqrt(floor(sqrt(floor(16711680 / a))))))
    const inner = Math.floor(Math.sqrt(Math.floor(Math.sqrt(Math.floor(GEN34_INNER_NUMERATOR / a)))))
    const b = Math.min(SHAKE_CHECK_DOMAIN, Math.floor(GEN34_SHAKE_NUMERATOR / Math.max(1, inner)))
    const singleShakeChance = Math.min(1, b / SHAKE_CHECK_DOMAIN)
    const captureChance = Math.pow(singleShakeChance, 4)

    return {
      captureChance,
      criticalCaptureChance: 0,
      criticalTriggerChance: 0,
      singleShakeChance,
      modifiedCatchRate: a,
      shakeThreshold: b,
      ballMultiplier,
      heavyModifier,
      statusMultiplier,
      capturePowerMultiplier,
      estimatedMaxHp: maxHp,
      estimatedCurrentHp: currentHp,
      guaranteed: false,
      ballsFor50: estimateThrowsForConfidence(captureChance, 0.5),
      ballsFor90: estimateThrowsForConfidence(captureChance, 0.9),
      ballsFor99: estimateThrowsForConfidence(captureChance, 0.99),
    }
  }

  // Generations V–IX (4096 fixed-point arithmetic):
  // Step 1: ((3 * M - 2 * H) * 4096) / (3 * M) rounded down, then multiplied by rate and ball.
  const ballFixed = Math.round(ballMultiplier * FIXED_POINT_SCALE)
  const statusFixed = Math.round(statusMultiplier * FIXED_POINT_SCALE)
  const powerFixed = Math.round(capturePowerMultiplier * FIXED_POINT_SCALE)

  // Compute raw HP-scaled value in 4096-units (round down on division by 3 * maxHp).
  let aFixed = Math.floor(((3 * maxHp - 2 * currentHp) * FIXED_POINT_SCALE * effectiveBaseRate) / (3 * maxHp))
  aFixed = pokeRound4096(aFixed * ballFixed)
  aFixed = pokeRound4096(aFixed * statusFixed)
  if (powerFixed !== FIXED_POINT_SCALE) {
    aFixed = pokeRound4096(aFixed * powerFixed)
  }
  aFixed = Math.max(FIXED_POINT_SCALE, aFixed)

  const modifiedCatchRate = Math.min(MAX_CATCH_RATE, aFixed / FIXED_POINT_SCALE)

  // Critical capture threshold (Gen V–IX):
  // c = floor((min(255, a) * dexMultiplier * charmMultiplier) / 6)
  // Trigger probability = min(1, c / 256).
  const dexMultiplier = getPokedexCriticalMultiplier(modifiers.pokedexCaughtTier)
  const charmMultiplier = modifiers.catchingCharm ? 2 : 1
  const critThreshold = Math.floor((Math.min(MAX_CATCH_RATE, modifiedCatchRate) * dexMultiplier * charmMultiplier) / 6)
  const criticalTriggerChance = Math.min(1, Math.max(0, critThreshold / 256))

  if (aFixed >= MAX_CATCH_RATE_FIXED) {
    return {
      captureChance: 1,
      criticalCaptureChance: criticalTriggerChance,
      criticalTriggerChance,
      singleShakeChance: 1,
      modifiedCatchRate: MAX_CATCH_RATE,
      shakeThreshold: SHAKE_CHECK_DOMAIN,
      ballMultiplier,
      heavyModifier,
      statusMultiplier,
      capturePowerMultiplier,
      estimatedMaxHp: maxHp,
      estimatedCurrentHp: currentHp,
      guaranteed: true,
      ballsFor50: 1,
      ballsFor90: 1,
      ballsFor99: 1,
    }
  }

  // Shake threshold (Gen VI–IX standard 4-check formula):
  // b = floor(65536 / (1044480 / aFixed)^(1/4)) = floor(65536 * (aFixed / 1044480)^(0.25))
  const ratio = MAX_CATCH_RATE_FIXED / aFixed
  const b = Math.min(SHAKE_CHECK_DOMAIN, Math.floor(SHAKE_CHECK_DOMAIN / Math.pow(ratio, 0.25)))
  const singleShakeChance = Math.min(1, b / SHAKE_CHECK_DOMAIN)

  // Critical capture requires only 1 shake check; normal capture requires 4 shake checks.
  const criticalCaptureChance = criticalTriggerChance * singleShakeChance
  const normalCaptureChance = (1 - criticalTriggerChance) * Math.pow(singleShakeChance, 4)
  const captureChance = Math.min(1, criticalCaptureChance + normalCaptureChance)

  return {
    captureChance,
    criticalCaptureChance,
    criticalTriggerChance,
    singleShakeChance,
    modifiedCatchRate,
    shakeThreshold: b,
    ballMultiplier,
    heavyModifier,
    statusMultiplier,
    capturePowerMultiplier,
    estimatedMaxHp: maxHp,
    estimatedCurrentHp: currentHp,
    guaranteed: false,
    ballsFor50: estimateThrowsForConfidence(captureChance, 0.5),
    ballsFor90: estimateThrowsForConfidence(captureChance, 0.9),
    ballsFor99: estimateThrowsForConfidence(captureChance, 0.99),
  }
}

/**
 * Evaluate all non-guaranteed Poké Balls for the current scenario and return
 * the top `limit` recommendations ordered by capture chance, then multiplier.
 */
export function rankBestPokeballs(input: Omit<CatchCalculationInput, 'ball'>, limit = 3): BallComparisonEntry[] {
  const candidates = CATCH_BALLS.filter((ball) => !ball.guaranteed).map((ball): BallComparisonEntry => {
    const result = calculateCatchRate({ ...input, ball: ball.id })
    return {
      ball: ball.id,
      captureChance: result.captureChance,
      criticalCaptureChance: result.criticalCaptureChance,
      ballMultiplier: result.ballMultiplier,
      heavyModifier: result.heavyModifier,
      ballsFor90: result.ballsFor90,
    }
  })

  candidates.sort(
    (a, b) =>
      b.captureChance - a.captureChance ||
      b.ballMultiplier - a.ballMultiplier ||
      b.heavyModifier - a.heavyModifier ||
      a.ball.localeCompare(b.ball),
  )

  return candidates.slice(0, Math.max(1, limit))
}

/** Extract CatchTargetSpecs from PokéAPI Pokemon and Species payloads. */
export function buildCatchTargetSpecs(pokemon: Pokemon, species: Species | null): CatchTargetSpecs {
  const baseHp = pokemon.stats.find((entry) => entry.stat.name === 'hp')?.base_stat ?? 80
  const baseSpeed = pokemon.stats.find((entry) => entry.stat.name === 'speed')?.base_stat ?? 50
  const speciesName = species?.name ?? pokemon.species.name
  return {
    captureRate: species?.capture_rate ?? 45,
    baseHp,
    baseSpeed,
    weightKg: pokemon.weight / 10,
    types: pokemon.types.map((entry) => entry.type.name),
    speciesName,
  }
}

export function isMoonStoneSpecies(speciesName: string | undefined): boolean {
  return Boolean(speciesName && MOON_STONE_SPECIES.has(speciesName.toLowerCase()))
}

export function isUltraBeastSpecies(speciesName: string | undefined): boolean {
  return Boolean(speciesName && ULTRA_BEAST_SPECIES.has(speciesName.toLowerCase()))
}

export const DEFAULT_CATCH_BALL_CONTEXT: CatchBallContext = {
  turn: 1,
  isNightOrCave: false,
  isAlreadyCaught: false,
  playerLevel: 50,
  isWaterEncounter: false,
  isMoonStoneFamily: false,
  isOppositeGenderSameSpecies: false,
  isUltraBeast: false,
}

export const DEFAULT_CATCH_MODIFIERS: CatchModifiers = {
  catchingCharm: false,
  pokedexCaughtTier: '601+',
  capturePower: 'none',
}
