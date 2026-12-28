import { describe, expect, it } from 'vitest'
import referenceSnapshot from '../data/third-party/battle-ability-reference.json'
import {
  applyAbilityToTypeMultipliers,
  DEFENSIVE_TYPE_ABILITIES,
  filterDefensiveAbilities,
  hasDefensiveTypeEffect,
} from './ability-type-effectiveness'
import { BATTLE_TYPES, getDamageMultiplier, type BattleType } from './type-chart'

function baseMultipliersFor(defenderTypes: readonly BattleType[]): Record<BattleType, number> {
  const result = {} as Record<BattleType, number>
  for (const attacking of BATTLE_TYPES) {
    result[attacking] = defenderTypes.reduce(
      (multiplier, defending) => multiplier * getDamageMultiplier(attacking, defending),
      1,
    )
  }
  return result
}

describe('ability-type-effectiveness', () => {
  it('stays consistent with Showdown battle-ability-reference.json for every supported ability', () => {
    const recordsByName = new Map(referenceSnapshot.records.map((record) => [record.name, record.reference]))

    for (const slug of DEFENSIVE_TYPE_ABILITIES) {
      expect(recordsByName.has(slug), `Expected ${slug} in battle-ability-reference.json`).toBe(true)
    }

    // Verify key Showdown rules match our defensive calculations.
    const serialized = (slug: string) => JSON.stringify(recordsByName.get(slug))
    expect(serialized('thick-fat')).toContain("move.type === 'Ice' || move.type === 'Fire'")
    expect(serialized('dry-skin')).toContain("move.type === 'Water'")
    expect(serialized('dry-skin')).toContain("move.type === 'Fire'")
    expect(serialized('fluffy')).toContain("move.type === 'Fire'")
    expect(serialized('purifying-salt')).toContain("move.type === 'Ghost'")
    expect(serialized('water-bubble')).toContain("move.type === 'Fire'")
    expect(serialized('heatproof')).toContain("move.type === 'Fire'")
    expect(serialized('wonder-guard')).toContain('runEffectiveness')
    expect(serialized('filter')).toContain('0.75')
    expect(serialized('solid-rock')).toContain('0.75')
    expect(serialized('prism-armor')).toContain('0.75')
  })

  it('filters only defensive type-affecting abilities and deduplicates slots', () => {
    const abilities = [
      { ability: { name: 'static', url: '' }, is_hidden: false },
      { ability: { name: 'lightning-rod', url: '' }, is_hidden: true },
      { ability: { name: 'lightning-rod', url: '' }, is_hidden: false },
      { ability: { name: 'thermal-exchange', url: '' }, is_hidden: false },
    ]

    expect(filterDefensiveAbilities(abilities, ['electric'])).toEqual([
      { ability: { name: 'lightning-rod', url: '' }, is_hidden: true },
    ])
    expect(hasDefensiveTypeEffect('delta-stream', ['dragon', 'flying'])).toBe(true)
    expect(hasDefensiveTypeEffect('delta-stream', ['dragon'])).toBe(false)
    expect(hasDefensiveTypeEffect('overgrow', ['grass'])).toBe(false)
  })

  it('handles dual-type + Thick Fat (Mega Venusaur neutralizes Fire/Ice; Walrein reduces Ice to 0.125x)', () => {
    const venusaur = applyAbilityToTypeMultipliers(
      ['grass', 'poison'],
      baseMultipliersFor(['grass', 'poison']),
      'thick-fat',
    )
    expect(venusaur.multipliers.fire).toBe(1)
    expect(venusaur.multipliers.ice).toBe(1)
    expect(venusaur.weaknesses.map((entry) => entry.type)).toEqual(['flying', 'psychic'])
    expect(venusaur.neutralized).toEqual([
      { type: 'fire', multiplier: 1, baseMultiplier: 2, changed: true },
      { type: 'ice', multiplier: 1, baseMultiplier: 2, changed: true },
    ])
    expect(venusaur.diffs).toEqual([
      { type: 'fire', from: 2, to: 1 },
      { type: 'ice', from: 2, to: 1 },
    ])

    const walrein = applyAbilityToTypeMultipliers(['ice', 'water'], baseMultipliersFor(['ice', 'water']), 'thick-fat')
    expect(walrein.multipliers.fire).toBe(0.5)
    expect(walrein.multipliers.ice).toBe(0.125)
    expect(walrein.resistances.find((entry) => entry.type === 'ice')).toEqual({
      type: 'ice',
      multiplier: 0.125,
      baseMultiplier: 0.25,
      changed: true,
    })
  })

  it('handles dual-type + Dry Skin (Parasect 4x -> 5x Fire, 0.5x -> 0x Water; Toxicroak 1x -> 1.25x Fire)', () => {
    const parasect = applyAbilityToTypeMultipliers(['bug', 'grass'], baseMultipliersFor(['bug', 'grass']), 'dry-skin')
    expect(parasect.multipliers.fire).toBe(5)
    expect(parasect.multipliers.water).toBe(0)
    expect(parasect.diffs).toEqual([
      { type: 'fire', from: 4, to: 5 },
      { type: 'water', from: 0.5, to: 0 },
    ])

    const toxicroak = applyAbilityToTypeMultipliers(
      ['poison', 'fighting'],
      baseMultipliersFor(['poison', 'fighting']),
      'dry-skin',
    )
    expect(toxicroak.multipliers.fire).toBe(1.25)
    expect(toxicroak.multipliers.water).toBe(0)
    expect(toxicroak.weaknesses.find((entry) => entry.type === 'fire')).toEqual({
      type: 'fire',
      multiplier: 1.25,
      baseMultiplier: 1,
      changed: true,
    })
  })

  it('handles Wonder Guard on Shedinja without marking natural immunities as changed', () => {
    const shedinja = applyAbilityToTypeMultipliers(
      ['bug', 'ghost'],
      baseMultipliersFor(['bug', 'ghost']),
      'wonder-guard',
    )
    expect(shedinja.weaknesses.map((entry) => entry.type)).toEqual(['dark', 'fire', 'flying', 'ghost', 'rock'])
    expect(shedinja.weaknesses.every((entry) => !entry.changed)).toBe(true)
    expect(shedinja.resistances).toEqual([])
    expect(shedinja.immunities).toHaveLength(13)
    expect(shedinja.immunities.find((entry) => entry.type === 'normal')?.changed).toBe(false)
    expect(shedinja.immunities.find((entry) => entry.type === 'fighting')?.changed).toBe(false)
    expect(shedinja.immunities.find((entry) => entry.type === 'grass')).toEqual({
      type: 'grass',
      multiplier: 0,
      baseMultiplier: 0.5,
      changed: true,
    })
    expect(shedinja.diffs).toHaveLength(11)
  })

  it('handles Fluffy, Levitate, Heatproof, Purifying Salt, and Water Bubble', () => {
    const bewear = applyAbilityToTypeMultipliers(
      ['normal', 'fighting'],
      baseMultipliersFor(['normal', 'fighting']),
      'fluffy',
    )
    expect(bewear.diffs).toEqual([{ type: 'fire', from: 1, to: 2 }])

    const bronzongLevitate = applyAbilityToTypeMultipliers(
      ['steel', 'psychic'],
      baseMultipliersFor(['steel', 'psychic']),
      'levitate',
    )
    expect(bronzongLevitate.diffs).toEqual([{ type: 'ground', from: 2, to: 0 }])

    const bronzongHeatproof = applyAbilityToTypeMultipliers(
      ['steel', 'psychic'],
      baseMultipliersFor(['steel', 'psychic']),
      'heatproof',
    )
    expect(bronzongHeatproof.diffs).toEqual([{ type: 'fire', from: 2, to: 1 }])
    expect(bronzongHeatproof.neutralized).toEqual([{ type: 'fire', multiplier: 1, baseMultiplier: 2, changed: true }])

    const garganacl = applyAbilityToTypeMultipliers(['rock'], baseMultipliersFor(['rock']), 'purifying-salt')
    expect(garganacl.diffs).toEqual([{ type: 'ghost', from: 1, to: 0.5 }])

    // Natural immunity stays 0x and is not reported as changed.
    const normalSalt = applyAbilityToTypeMultipliers(['normal'], baseMultipliersFor(['normal']), 'purifying-salt')
    expect(normalSalt.diffs).toEqual([])

    const araquanid = applyAbilityToTypeMultipliers(
      ['water', 'bug'],
      baseMultipliersFor(['water', 'bug']),
      'water-bubble',
    )
    expect(araquanid.diffs).toEqual([{ type: 'fire', from: 1, to: 0.5 }])
  })

  it('handles Filter, Solid Rock, and Prism Armor on 2x and 4x weaknesses', () => {
    for (const ability of ['filter', 'solid-rock', 'prism-armor'] as const) {
      const rhyperior = applyAbilityToTypeMultipliers(
        ['ground', 'rock'],
        baseMultipliersFor(['ground', 'rock']),
        ability,
      )
      expect(rhyperior.multipliers.water).toBe(3)
      expect(rhyperior.multipliers.grass).toBe(3)
      expect(rhyperior.multipliers.ice).toBe(1.5)
      expect(rhyperior.multipliers.normal).toBe(0.5)
      expect(rhyperior.multipliers.electric).toBe(0)
    }
  })

  it('handles type-absorbing immunities and signature weather abilities', () => {
    const immunityCases: Array<[string, BattleType]> = [
      ['volt-absorb', 'electric'],
      ['water-absorb', 'water'],
      ['flash-fire', 'fire'],
      ['lightning-rod', 'electric'],
      ['motor-drive', 'electric'],
      ['storm-drain', 'water'],
      ['sap-sipper', 'grass'],
      ['earth-eater', 'ground'],
      ['well-baked-body', 'fire'],
      ['desolate-land', 'water'],
      ['primordial-sea', 'fire'],
    ]

    for (const [ability, immuneType] of immunityCases) {
      const result = applyAbilityToTypeMultipliers(['normal'], baseMultipliersFor(['normal']), ability)
      expect(result.multipliers[immuneType]).toBe(0)
      expect(result.diffs).toEqual([{ type: immuneType, from: 1, to: 0 }])
    }

    const megaRayquaza = applyAbilityToTypeMultipliers(
      ['dragon', 'flying'],
      baseMultipliersFor(['dragon', 'flying']),
      'delta-stream',
    )
    expect(megaRayquaza.diffs).toEqual([
      { type: 'electric', from: 1, to: 0.5 },
      { type: 'ice', from: 4, to: 2 },
      { type: 'rock', from: 2, to: 1 },
    ])
  })
})
