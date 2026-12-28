import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TRAINER_HEIGHT_METERS,
  MAX_TRAINER_HEIGHT_METERS,
  MIN_TRAINER_HEIGHT_METERS,
  calculateSizeComparison,
  clampTrainerHeightMeters,
  decimetersToMeters,
  heavySlamHeatCrashPower,
  heavySlamThresholds,
  hectogramsToKilograms,
  kilogramsToPounds,
  lowKickGrassKnotPower,
  metersToFeet,
  metersToFeetInches,
} from './pokemon-size'

describe('pokemon-size utilities', () => {
  describe('unit conversions', () => {
    it('converts PokéAPI decimeters and hectograms to meters and kilograms', () => {
      expect(decimetersToMeters(4)).toBe(0.4)
      expect(decimetersToMeters(145)).toBe(14.5)
      expect(decimetersToMeters(0)).toBe(0)
      expect(decimetersToMeters(-5)).toBe(0)
      expect(decimetersToMeters(Number.NaN)).toBe(0)

      expect(hectogramsToKilograms(60)).toBe(6)
      expect(hectogramsToKilograms(9999)).toBe(999.9)
      expect(hectogramsToKilograms(-10)).toBe(0)
    })

    it('converts meters to feet and inches including 12-inch rollover', () => {
      expect(metersToFeetInches(1.7)).toEqual({ feet: 5, inches: 7 })
      expect(metersToFeetInches(0.1)).toEqual({ feet: 0, inches: 4 })
      expect(metersToFeetInches(0.3048)).toEqual({ feet: 1, inches: 0 })
      // 0.91 m is 35.83 in -> rounds to 36 in -> 3 ft 0 in (not 2 ft 12 in)
      expect(metersToFeetInches(0.91)).toEqual({ feet: 3, inches: 0 })
      expect(metersToFeetInches(0)).toEqual({ feet: 0, inches: 0 })
      expect(metersToFeet(1.7)).toBeCloseTo(5.577, 2)
    })

    it('converts kilograms to pounds', () => {
      expect(kilogramsToPounds(6)).toBeCloseTo(13.23, 2)
      expect(kilogramsToPounds(100)).toBeCloseTo(220.46, 2)
      expect(kilogramsToPounds(0)).toBe(0)
      expect(kilogramsToPounds(-3)).toBe(0)
    })

    it('clamps trainer height to supported bounds', () => {
      expect(clampTrainerHeightMeters(1.7)).toBe(1.7)
      expect(clampTrainerHeightMeters(0.2)).toBe(MIN_TRAINER_HEIGHT_METERS)
      expect(clampTrainerHeightMeters(4.5)).toBe(MAX_TRAINER_HEIGHT_METERS)
      expect(clampTrainerHeightMeters(Number.NaN)).toBe(DEFAULT_TRAINER_HEIGHT_METERS)
    })
  })

  describe('lowKickGrassKnotPower', () => {
    it.each([
      { weightKg: 0, power: 20, tierIndex: 0 },
      { weightKg: 0.1, power: 20, tierIndex: 0 },
      { weightKg: 6.0, power: 20, tierIndex: 0 },
      { weightKg: 9.9, power: 20, tierIndex: 0 },
      { weightKg: 10.0, power: 40, tierIndex: 1 },
      { weightKg: 24.9, power: 40, tierIndex: 1 },
      { weightKg: 25.0, power: 60, tierIndex: 2 },
      { weightKg: 49.9, power: 60, tierIndex: 2 },
      { weightKg: 50.0, power: 80, tierIndex: 3 },
      { weightKg: 99.9, power: 80, tierIndex: 3 },
      { weightKg: 100.0, power: 100, tierIndex: 4 },
      { weightKg: 199.9, power: 100, tierIndex: 4 },
      { weightKg: 200.0, power: 120, tierIndex: 5 },
      { weightKg: 999.9, power: 120, tierIndex: 5 },
    ])('returns $power base power for $weightKg kg (tier $tierIndex)', ({ weightKg, power, tierIndex }) => {
      const result = lowKickGrassKnotPower(weightKg)
      expect(result.power).toBe(power)
      expect(result.tierIndex).toBe(tierIndex)
    })

    it('falls back to the lowest tier for invalid or negative weight', () => {
      expect(lowKickGrassKnotPower(-15).power).toBe(20)
      expect(lowKickGrassKnotPower(Number.NaN).power).toBe(20)
    })
  })

  describe('heavySlamHeatCrashPower', () => {
    it('calculates base power across all official weight ratio tiers', () => {
      expect(heavySlamHeatCrashPower(100, 100)).toBe(40)
      expect(heavySlamHeatCrashPower(199, 100)).toBe(40)
      expect(heavySlamHeatCrashPower(200, 100)).toBe(60)
      expect(heavySlamHeatCrashPower(299, 100)).toBe(60)
      expect(heavySlamHeatCrashPower(300, 100)).toBe(80)
      expect(heavySlamHeatCrashPower(399, 100)).toBe(80)
      expect(heavySlamHeatCrashPower(400, 100)).toBe(100)
      expect(heavySlamHeatCrashPower(499, 100)).toBe(100)
      expect(heavySlamHeatCrashPower(500, 100)).toBe(120)
      expect(heavySlamHeatCrashPower(999.9, 10)).toBe(120)
    })

    it('returns minimum power when either weight is zero or invalid', () => {
      expect(heavySlamHeatCrashPower(0, 50)).toBe(40)
      expect(heavySlamHeatCrashPower(50, 0)).toBe(40)
      expect(heavySlamHeatCrashPower(Number.NaN, 50)).toBe(40)
    })

    it('computes practical 120-power attack and defense weight thresholds', () => {
      expect(heavySlamThresholds(100)).toEqual({
        maxTargetWeightForMaxPowerKg: 20,
        minAttackerWeightForMaxDamageKg: 500,
      })
    })
  })

  describe('calculateSizeComparison', () => {
    it('computes proportional heights for a typical Pokémon like Pikachu (0.4 m)', () => {
      const result = calculateSizeComparison(0.4, 1.7)
      expect(result.relation).toBe('shorter')
      expect(result.scaleMode).toBe('tiny')
      expect(result.factor).toBeCloseTo(4.25, 2)
      expect(result.clampedEntity).toBeNull()
      expect(result.stageMaxMeters).toBe(2)
      expect(result.trainerActualPct).toBe(85)
      expect(result.pokemonActualPct).toBe(20)
      expect(result.pokemonVisualPct).toBe(20)
      expect(result.rulerTicksMeters).toEqual([0, 0.5, 1, 1.5, 2])
    })

    it('recognizes equal height when Pokémon matches trainer height (Charizard 1.7 m)', () => {
      const result = calculateSizeComparison(1.7, 1.7)
      expect(result.relation).toBe('equal')
      expect(result.scaleMode).toBe('normal')
      expect(result.factor).toBe(1)
      expect(result.clampedEntity).toBeNull()
      expect(result.pokemonVisualPct).toBe(result.trainerVisualPct)
    })

    it('clamps visual height for tiny Pokémon like Joltik (0.1 m) while preserving real ratio', () => {
      const result = calculateSizeComparison(0.1, 1.7)
      expect(result.relation).toBe('shorter')
      expect(result.scaleMode).toBe('tiny')
      expect(result.factor).toBeCloseTo(17, 2)
      expect(result.pokemonActualPct).toBe(5)
      expect(result.pokemonVisualPct).toBe(10)
      expect(result.clampedEntity).toBe('pokemon')
    })

    it('handles giant Pokémon like Wailord (14.5 m) and Eternatus (20.0 m)', () => {
      const wailord = calculateSizeComparison(14.5, 1.7)
      expect(wailord.relation).toBe('taller')
      expect(wailord.scaleMode).toBe('giant')
      expect(wailord.factor).toBeCloseTo(8.53, 2)
      expect(wailord.stageMaxMeters).toBe(16)
      expect(wailord.trainerActualPct).toBeCloseTo(10.63, 1)
      expect(wailord.clampedEntity).toBeNull()

      const eternatus = calculateSizeComparison(20, 1.7)
      expect(eternatus.relation).toBe('taller')
      expect(eternatus.scaleMode).toBe('giant')
      expect(eternatus.factor).toBeCloseTo(11.76, 2)
      expect(eternatus.stageMaxMeters).toBe(24)
      expect(eternatus.trainerActualPct).toBeCloseTo(7.08, 1)
      expect(eternatus.trainerVisualPct).toBe(10)
      expect(eternatus.clampedEntity).toBe('trainer')
    })

    it('recalculates cleanly when trainer height changes', () => {
      const custom = calculateSizeComparison(1.0, 2.0)
      expect(custom.relation).toBe('shorter')
      expect(custom.factor).toBe(2)
      expect(custom.scaleMode).toBe('normal')
      expect(custom.pokemonVisualPct).toBeCloseTo(custom.trainerVisualPct / 2, 2)
    })
  })
})
