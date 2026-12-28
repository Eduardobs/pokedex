import { describe, expect, it } from 'vitest'
import {
  buildCatchTargetSpecs,
  calculateCatchRate,
  DEFAULT_CATCH_BALL_CONTEXT,
  DEFAULT_CATCH_MODIFIERS,
  estimateThrowsForConfidence,
  estimateWildMaxHp,
  getHeavyBallModifier,
  isMoonStoneSpecies,
  isUltraBeastSpecies,
  pokeRound4096,
  rankBestPokeballs,
  type CatchCalculationInput,
  type CatchTargetSpecs,
} from './catch-rate'
import type { Pokemon, Species } from '../types'

const BELDUM: CatchTargetSpecs = {
  captureRate: 3,
  baseHp: 40,
  baseSpeed: 30,
  weightKg: 95.2,
  types: ['steel', 'psychic'],
  speciesName: 'beldum',
}

const MAGIKARP: CatchTargetSpecs = {
  captureRate: 255,
  baseHp: 20,
  baseSpeed: 80,
  weightKg: 10,
  types: ['water'],
  speciesName: 'magikarp',
}

const MEWTWO: CatchTargetSpecs = {
  captureRate: 3,
  baseHp: 106,
  baseSpeed: 130,
  weightKg: 122,
  types: ['psychic'],
  speciesName: 'mewtwo',
}

const SNORLAX: CatchTargetSpecs = {
  captureRate: 25,
  baseHp: 160,
  baseSpeed: 30,
  weightKg: 460,
  types: ['normal'],
  speciesName: 'snorlax',
}

function makeInput(overrides: Partial<CatchCalculationInput> = {}): CatchCalculationInput {
  return {
    target: BELDUM,
    generation: 'gen8-9',
    targetLevel: 50,
    hpPercent: 100,
    forceOneHp: false,
    status: 'none',
    ball: 'poke-ball',
    context: { ...DEFAULT_CATCH_BALL_CONTEXT },
    modifiers: { ...DEFAULT_CATCH_MODIFIERS, pokedexCaughtTier: '0-30' },
    ...overrides,
  }
}

describe('catch-rate math engine', () => {
  it('guarantees 100% capture with Master Ball across all generations', () => {
    for (const generation of ['gen3-4', 'gen5-7', 'gen8-9'] as const) {
      const result = calculateCatchRate(makeInput({ target: BELDUM, generation, ball: 'master-ball' }))
      expect(result.guaranteed).toBe(true)
      expect(result.captureChance).toBe(1)
      expect(result.ballsFor50).toBe(1)
      expect(result.ballsFor90).toBe(1)
      expect(result.ballsFor99).toBe(1)
    }
  })

  it('calculates Beldum (catch rate 3) at full HP with Poké Ball accurately across generations', () => {
    // At full HP (100%), (3M - 2H)/(3M) = 1/3, so a = floor(3 * 1/3) = 1.
    const gen34 = calculateCatchRate(makeInput({ target: BELDUM, generation: 'gen3-4', ball: 'poke-ball' }))
    expect(gen34.modifiedCatchRate).toBe(1)
    expect(gen34.criticalCaptureChance).toBe(0)
    // Known Bulbapedia value for a = 1 in Gen 3–4: ~0.39% (approx 1/255).
    expect(gen34.captureChance).toBeGreaterThan(0.003)
    expect(gen34.captureChance).toBeLessThan(0.005)
    expect(gen34.ballsFor90).toBeGreaterThan(500)

    const gen89 = calculateCatchRate(makeInput({ target: BELDUM, generation: 'gen8-9', ball: 'poke-ball' }))
    expect(gen89.modifiedCatchRate).toBeCloseTo(1, 2)
    expect(gen89.captureChance).toBeGreaterThan(0.003)
    expect(gen89.captureChance).toBeLessThan(0.005)
  })

  it('gives Beldum a much higher capture chance at 1 HP + Sleep in Gen 5+ vs Gen 3–4 (2.5× vs 2×)', () => {
    const gen34 = calculateCatchRate(
      makeInput({
        target: BELDUM,
        generation: 'gen3-4',
        forceOneHp: true,
        status: 'sleep-freeze',
        ball: 'ultra-ball',
      }),
    )
    const gen89 = calculateCatchRate(
      makeInput({
        target: BELDUM,
        generation: 'gen8-9',
        forceOneHp: true,
        status: 'sleep-freeze',
        ball: 'ultra-ball',
      }),
    )
    expect(gen34.statusMultiplier).toBe(2)
    expect(gen89.statusMultiplier).toBe(2.5)
    expect(gen89.captureChance).toBeGreaterThan(gen34.captureChance)
  })

  it('applies Quick Ball 5× on Turn 1 in Gen 5+ and 4× on Turn 1 in Gen 3–4, dropping to 1× on Turn 2', () => {
    const turn1Gen89 = calculateCatchRate(
      makeInput({
        target: BELDUM,
        generation: 'gen8-9',
        ball: 'quick-ball',
        context: { ...DEFAULT_CATCH_BALL_CONTEXT, turn: 1 },
      }),
    )
    const turn1Gen34 = calculateCatchRate(
      makeInput({
        target: BELDUM,
        generation: 'gen3-4',
        ball: 'quick-ball',
        context: { ...DEFAULT_CATCH_BALL_CONTEXT, turn: 1 },
      }),
    )
    const turn2 = calculateCatchRate(
      makeInput({
        target: BELDUM,
        generation: 'gen8-9',
        ball: 'quick-ball',
        context: { ...DEFAULT_CATCH_BALL_CONTEXT, turn: 2 },
      }),
    )

    expect(turn1Gen89.ballMultiplier).toBe(5)
    expect(turn1Gen34.ballMultiplier).toBe(4)
    expect(turn2.ballMultiplier).toBe(1)
    expect(turn1Gen89.captureChance).toBeGreaterThan(turn1Gen34.captureChance)
    expect(turn1Gen89.captureChance).toBeGreaterThan(turn2.captureChance)
  })

  it('scales Timer Ball by turn count and caps at 4× on Turn 11 in Gen 5+', () => {
    const turn1 = calculateCatchRate(
      makeInput({ ball: 'timer-ball', context: { ...DEFAULT_CATCH_BALL_CONTEXT, turn: 1 } }),
    )
    const turn6 = calculateCatchRate(
      makeInput({ ball: 'timer-ball', context: { ...DEFAULT_CATCH_BALL_CONTEXT, turn: 6 } }),
    )
    const turn11 = calculateCatchRate(
      makeInput({ ball: 'timer-ball', context: { ...DEFAULT_CATCH_BALL_CONTEXT, turn: 11 } }),
    )
    const turn25 = calculateCatchRate(
      makeInput({ ball: 'timer-ball', context: { ...DEFAULT_CATCH_BALL_CONTEXT, turn: 25 } }),
    )

    expect(turn1.ballMultiplier).toBe(1)
    expect(turn6.ballMultiplier).toBeCloseTo(2.5, 2)
    expect(turn11.ballMultiplier).toBe(4)
    expect(turn25.ballMultiplier).toBe(4)
  })

  it('handles Dusk Ball, Repeat Ball, Net Ball, Dive Ball, Nest Ball, Level Ball, Fast Ball, Moon Ball, and Love Ball', () => {
    const duskGen57 = calculateCatchRate(
      makeInput({
        generation: 'gen5-7',
        ball: 'dusk-ball',
        context: { ...DEFAULT_CATCH_BALL_CONTEXT, isNightOrCave: true },
      }),
    )
    const duskGen89 = calculateCatchRate(
      makeInput({
        generation: 'gen8-9',
        ball: 'dusk-ball',
        context: { ...DEFAULT_CATCH_BALL_CONTEXT, isNightOrCave: true },
      }),
    )
    expect(duskGen57.ballMultiplier).toBe(3.5)
    expect(duskGen89.ballMultiplier).toBe(3)

    const repeat = calculateCatchRate(
      makeInput({ ball: 'repeat-ball', context: { ...DEFAULT_CATCH_BALL_CONTEXT, isAlreadyCaught: true } }),
    )
    expect(repeat.ballMultiplier).toBe(3.5)

    const netOnWater = calculateCatchRate(makeInput({ target: MAGIKARP, ball: 'net-ball' }))
    const netOnPsychic = calculateCatchRate(makeInput({ target: MEWTWO, ball: 'net-ball' }))
    expect(netOnWater.ballMultiplier).toBe(3.5)
    expect(netOnPsychic.ballMultiplier).toBe(1)

    const dive = calculateCatchRate(
      makeInput({ ball: 'dive-ball', context: { ...DEFAULT_CATCH_BALL_CONTEXT, isWaterEncounter: true } }),
    )
    expect(dive.ballMultiplier).toBe(3.5)

    const nestLow = calculateCatchRate(makeInput({ ball: 'nest-ball', targetLevel: 5 }))
    const nestHigh = calculateCatchRate(makeInput({ ball: 'nest-ball', targetLevel: 35 }))
    expect(nestLow.ballMultiplier).toBeCloseTo(3.6, 5)
    expect(nestHigh.ballMultiplier).toBe(1)

    const level8x = calculateCatchRate(
      makeInput({ ball: 'level-ball', targetLevel: 10, context: { ...DEFAULT_CATCH_BALL_CONTEXT, playerLevel: 40 } }),
    )
    const level4x = calculateCatchRate(
      makeInput({ ball: 'level-ball', targetLevel: 10, context: { ...DEFAULT_CATCH_BALL_CONTEXT, playerLevel: 20 } }),
    )
    const level2x = calculateCatchRate(
      makeInput({ ball: 'level-ball', targetLevel: 10, context: { ...DEFAULT_CATCH_BALL_CONTEXT, playerLevel: 15 } }),
    )
    const level1x = calculateCatchRate(
      makeInput({ ball: 'level-ball', targetLevel: 10, context: { ...DEFAULT_CATCH_BALL_CONTEXT, playerLevel: 10 } }),
    )
    expect(level8x.ballMultiplier).toBe(8)
    expect(level4x.ballMultiplier).toBe(4)
    expect(level2x.ballMultiplier).toBe(2)
    expect(level1x.ballMultiplier).toBe(1)

    const fastMewtwo = calculateCatchRate(makeInput({ target: MEWTWO, ball: 'fast-ball' }))
    const fastBeldum = calculateCatchRate(makeInput({ target: BELDUM, ball: 'fast-ball' }))
    expect(fastMewtwo.ballMultiplier).toBe(4)
    expect(fastBeldum.ballMultiplier).toBe(1)

    const moon = calculateCatchRate(
      makeInput({ ball: 'moon-ball', context: { ...DEFAULT_CATCH_BALL_CONTEXT, isMoonStoneFamily: true } }),
    )
    expect(moon.ballMultiplier).toBe(4)

    const love = calculateCatchRate(
      makeInput({
        ball: 'love-ball',
        context: { ...DEFAULT_CATCH_BALL_CONTEXT, isOppositeGenderSameSpecies: true },
      }),
    )
    expect(love.ballMultiplier).toBe(8)
  })

  it('applies Heavy Ball additive weight modifiers by generation', () => {
    expect(getHeavyBallModifier(50, 'gen8-9')).toBe(-20)
    expect(getHeavyBallModifier(150, 'gen8-9')).toBe(0)
    expect(getHeavyBallModifier(250, 'gen8-9')).toBe(20)
    expect(getHeavyBallModifier(460, 'gen8-9')).toBe(30)

    expect(getHeavyBallModifier(150, 'gen3-4')).toBe(-20)
    expect(getHeavyBallModifier(460, 'gen3-4')).toBe(40)

    const heavySnorlax = calculateCatchRate(makeInput({ target: SNORLAX, ball: 'heavy-ball', forceOneHp: true }))
    const pokeSnorlax = calculateCatchRate(makeInput({ target: SNORLAX, ball: 'poke-ball', forceOneHp: true }))
    expect(heavySnorlax.heavyModifier).toBe(30)
    expect(heavySnorlax.captureChance).toBeGreaterThan(pokeSnorlax.captureChance)
  })

  it('computes Critical Capture and Catching Charm + Capture Power in Gen V–IX', () => {
    const base = calculateCatchRate(
      makeInput({
        target: SNORLAX,
        generation: 'gen8-9',
        forceOneHp: true,
        ball: 'ultra-ball',
        modifiers: { catchingCharm: false, pokedexCaughtTier: '601+', capturePower: 'none' },
      }),
    )
    const withCharm = calculateCatchRate(
      makeInput({
        target: SNORLAX,
        generation: 'gen8-9',
        forceOneHp: true,
        ball: 'ultra-ball',
        modifiers: { catchingCharm: true, pokedexCaughtTier: '601+', capturePower: 'none' },
      }),
    )
    const withPower = calculateCatchRate(
      makeInput({
        target: SNORLAX,
        generation: 'gen8-9',
        forceOneHp: true,
        ball: 'ultra-ball',
        modifiers: { catchingCharm: false, pokedexCaughtTier: '601+', capturePower: 'lv3' },
      }),
    )

    expect(base.criticalCaptureChance).toBeGreaterThan(0)
    expect(withCharm.criticalTriggerChance).toBeGreaterThan(base.criticalTriggerChance)
    expect(withCharm.captureChance).toBeGreaterThan(base.captureChance)
    expect(withPower.capturePowerMultiplier).toBe(2.5)
    expect(withPower.captureChance).toBeGreaterThan(base.captureChance)
  })

  it('guarantees capture when modified catch rate reaches 255 (e.g. Magikarp at 1 HP)', () => {
    const result = calculateCatchRate(
      makeInput({ target: MAGIKARP, forceOneHp: true, status: 'sleep-freeze', ball: 'ultra-ball' }),
    )
    expect(result.guaranteed).toBe(true)
    expect(result.captureChance).toBe(1)
    expect(result.ballsFor50).toBe(1)
    expect(result.ballsFor90).toBe(1)
    expect(result.ballsFor99).toBe(1)
  })

  it('ranks the top 3 non-guaranteed Poké Balls for the current scenario', () => {
    const topMewtwo = rankBestPokeballs(
      {
        target: MEWTWO,
        generation: 'gen8-9',
        targetLevel: 70,
        hpPercent: 100,
        forceOneHp: false,
        status: 'none',
        context: { ...DEFAULT_CATCH_BALL_CONTEXT, turn: 1, isNightOrCave: true },
        modifiers: { ...DEFAULT_CATCH_MODIFIERS },
      },
      3,
    )

    expect(topMewtwo).toHaveLength(3)
    expect(topMewtwo.every((entry) => entry.ball !== 'master-ball')).toBe(true)
    expect(topMewtwo[0].ball).toBe('quick-ball')
    expect(topMewtwo[1].ball).toBe('fast-ball')
    expect(topMewtwo[2].ball).toBe('dusk-ball')
  })

  it('handles helpers: Shedinja HP, pokeRound4096, throw confidence, species helpers, and PokéAPI extraction', () => {
    expect(estimateWildMaxHp(1, 50)).toBe(1)
    expect(estimateWildMaxHp(100, 50)).toBe(167)
    expect(pokeRound4096(4096 + 2048)).toBe(1)
    expect(pokeRound4096(4096 + 2049)).toBe(2)
    expect(estimateThrowsForConfidence(0.5, 0.5)).toBe(1)
    expect(estimateThrowsForConfidence(0.5, 0.9)).toBe(4)
    expect(estimateThrowsForConfidence(0, 0.5)).toBeNull()
    expect(isMoonStoneSpecies('clefairy')).toBe(true)
    expect(isMoonStoneSpecies('beldum')).toBe(false)
    expect(isUltraBeastSpecies('nihilego')).toBe(true)
    expect(isUltraBeastSpecies('mewtwo')).toBe(false)

    const pokemon = {
      weight: 952,
      types: [{ slot: 1, type: { name: 'steel', url: '' } }],
      stats: [
        { base_stat: 40, effort: 0, stat: { name: 'hp', url: '' } },
        { base_stat: 30, effort: 0, stat: { name: 'speed', url: '' } },
      ],
      species: { name: 'beldum', url: '' },
    } as Pokemon
    const species = { name: 'beldum', capture_rate: 3 } as Species
    expect(buildCatchTargetSpecs(pokemon, species)).toEqual({
      captureRate: 3,
      baseHp: 40,
      baseSpeed: 30,
      weightKg: 95.2,
      types: ['steel'],
      speciesName: 'beldum',
    })
  })
})
