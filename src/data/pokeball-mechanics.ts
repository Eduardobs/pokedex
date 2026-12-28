export type PokeballConditionGroup =
  'standard' | 'turn' | 'weight' | 'type' | 'night-cave' | 'level' | 'status' | 'special'

export const POKEBALL_CONDITION_GROUPS: readonly PokeballConditionGroup[] = [
  'standard',
  'turn',
  'weight',
  'type',
  'night-cave',
  'level',
  'status',
  'special',
] as const

export interface PokeballMechanic {
  /** Base multiplier when the special condition is not met. */
  baseMultiplier: number
  /** Peak catch multiplier when the special condition is satisfied (255 = guaranteed). */
  maxMultiplier: number
  /** Compact tabular display for the multiplier column. */
  multiplierDisplay: string
  /** High-level filter group for the ball's special mechanic. */
  conditionGroup: PokeballConditionGroup
  /** Translation key suffix under `itemCatalog.pokeballs.condition.` */
  conditionCode: string
  /** Generation where the ball was introduced (1–9). */
  introducedGeneration: number
}

/**
 * Auditable static catch-rate formulas for Poké Balls.
 * PokéAPI exposes item cost and prose descriptions, but does not structure
 * numeric catch multipliers or condition categories.
 */
export const POKEBALL_MECHANICS: Readonly<Record<string, PokeballMechanic>> = {
  'poke-ball': {
    baseMultiplier: 1,
    maxMultiplier: 1,
    multiplierDisplay: '1×',
    conditionGroup: 'standard',
    conditionCode: 'pokeBall',
    introducedGeneration: 1,
  },
  'great-ball': {
    baseMultiplier: 1.5,
    maxMultiplier: 1.5,
    multiplierDisplay: '1.5×',
    conditionGroup: 'standard',
    conditionCode: 'greatBall',
    introducedGeneration: 1,
  },
  'ultra-ball': {
    baseMultiplier: 2,
    maxMultiplier: 2,
    multiplierDisplay: '2×',
    conditionGroup: 'standard',
    conditionCode: 'ultraBall',
    introducedGeneration: 1,
  },
  'master-ball': {
    baseMultiplier: 255,
    maxMultiplier: 255,
    multiplierDisplay: '100%',
    conditionGroup: 'standard',
    conditionCode: 'masterBall',
    introducedGeneration: 1,
  },
  'safari-ball': {
    baseMultiplier: 1.5,
    maxMultiplier: 1.5,
    multiplierDisplay: '1.5×',
    conditionGroup: 'special',
    conditionCode: 'safariBall',
    introducedGeneration: 1,
  },
  'premier-ball': {
    baseMultiplier: 1,
    maxMultiplier: 1,
    multiplierDisplay: '1×',
    conditionGroup: 'standard',
    conditionCode: 'premierBall',
    introducedGeneration: 3,
  },
  'net-ball': {
    baseMultiplier: 1,
    maxMultiplier: 3.5,
    multiplierDisplay: '1× / 3.5×',
    conditionGroup: 'type',
    conditionCode: 'netBall',
    introducedGeneration: 3,
  },
  'dive-ball': {
    baseMultiplier: 1,
    maxMultiplier: 3.5,
    multiplierDisplay: '1× / 3.5×',
    conditionGroup: 'special',
    conditionCode: 'diveBall',
    introducedGeneration: 3,
  },
  'nest-ball': {
    baseMultiplier: 1,
    maxMultiplier: 4,
    multiplierDisplay: '1×–4×',
    conditionGroup: 'level',
    conditionCode: 'nestBall',
    introducedGeneration: 3,
  },
  'repeat-ball': {
    baseMultiplier: 1,
    maxMultiplier: 3.5,
    multiplierDisplay: '1× / 3.5×',
    conditionGroup: 'special',
    conditionCode: 'repeatBall',
    introducedGeneration: 3,
  },
  'timer-ball': {
    baseMultiplier: 1,
    maxMultiplier: 4,
    multiplierDisplay: '1×–4×',
    conditionGroup: 'turn',
    conditionCode: 'timerBall',
    introducedGeneration: 3,
  },
  'luxury-ball': {
    baseMultiplier: 1,
    maxMultiplier: 1,
    multiplierDisplay: '1×',
    conditionGroup: 'special',
    conditionCode: 'luxuryBall',
    introducedGeneration: 3,
  },
  'dusk-ball': {
    baseMultiplier: 1,
    maxMultiplier: 3,
    multiplierDisplay: '1× / 3×',
    conditionGroup: 'night-cave',
    conditionCode: 'duskBall',
    introducedGeneration: 4,
  },
  'heal-ball': {
    baseMultiplier: 1,
    maxMultiplier: 1,
    multiplierDisplay: '1×',
    conditionGroup: 'special',
    conditionCode: 'healBall',
    introducedGeneration: 4,
  },
  'quick-ball': {
    baseMultiplier: 1,
    maxMultiplier: 5,
    multiplierDisplay: '1× / 5×',
    conditionGroup: 'turn',
    conditionCode: 'quickBall',
    introducedGeneration: 4,
  },
  'cherish-ball': {
    baseMultiplier: 1,
    maxMultiplier: 1,
    multiplierDisplay: '1×',
    conditionGroup: 'special',
    conditionCode: 'cherishBall',
    introducedGeneration: 4,
  },
  'park-ball': {
    baseMultiplier: 255,
    maxMultiplier: 255,
    multiplierDisplay: '100%',
    conditionGroup: 'special',
    conditionCode: 'parkBall',
    introducedGeneration: 4,
  },
  'sport-ball': {
    baseMultiplier: 1.5,
    maxMultiplier: 1.5,
    multiplierDisplay: '1.5×',
    conditionGroup: 'special',
    conditionCode: 'sportBall',
    introducedGeneration: 4,
  },
  'fast-ball': {
    baseMultiplier: 1,
    maxMultiplier: 4,
    multiplierDisplay: '1× / 4×',
    conditionGroup: 'special',
    conditionCode: 'fastBall',
    introducedGeneration: 2,
  },
  'level-ball': {
    baseMultiplier: 1,
    maxMultiplier: 8,
    multiplierDisplay: '1×–8×',
    conditionGroup: 'level',
    conditionCode: 'levelBall',
    introducedGeneration: 2,
  },
  'lure-ball': {
    baseMultiplier: 1,
    maxMultiplier: 4,
    multiplierDisplay: '1× / 4×',
    conditionGroup: 'special',
    conditionCode: 'lureBall',
    introducedGeneration: 2,
  },
  'heavy-ball': {
    baseMultiplier: 1,
    maxMultiplier: 4,
    multiplierDisplay: '-20 to +30',
    conditionGroup: 'weight',
    conditionCode: 'heavyBall',
    introducedGeneration: 2,
  },
  'love-ball': {
    baseMultiplier: 1,
    maxMultiplier: 8,
    multiplierDisplay: '1× / 8×',
    conditionGroup: 'special',
    conditionCode: 'loveBall',
    introducedGeneration: 2,
  },
  'friend-ball': {
    baseMultiplier: 1,
    maxMultiplier: 1,
    multiplierDisplay: '1×',
    conditionGroup: 'special',
    conditionCode: 'friendBall',
    introducedGeneration: 2,
  },
  'moon-ball': {
    baseMultiplier: 1,
    maxMultiplier: 4,
    multiplierDisplay: '1× / 4×',
    conditionGroup: 'special',
    conditionCode: 'moonBall',
    introducedGeneration: 2,
  },
  'dream-ball': {
    baseMultiplier: 1,
    maxMultiplier: 4,
    multiplierDisplay: '1× / 4×',
    conditionGroup: 'status',
    conditionCode: 'dreamBall',
    introducedGeneration: 5,
  },
  'beast-ball': {
    baseMultiplier: 0.1,
    maxMultiplier: 5,
    multiplierDisplay: '0.1× / 5×',
    conditionGroup: 'special',
    conditionCode: 'beastBall',
    introducedGeneration: 7,
  },
}

export function getPokeballMechanic(slug: string): PokeballMechanic | null {
  return Object.hasOwn(POKEBALL_MECHANICS, slug) ? POKEBALL_MECHANICS[slug] : null
}
