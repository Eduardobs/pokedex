import { describe, expect, it } from 'vitest'
import {
  analyzeDefensiveCoverage,
  analyzeOffensiveCoverage,
  calculateMemberDefensiveMultipliers,
  getDefensiveCounters,
  getOffensiveCounters,
  resolveDefensiveTypes,
  type CoverageMemberInput,
  type CoverageMoveInput,
} from './team-coverage'

describe('team-coverage defensive analysis', () => {
  it('handles an empty team cleanly across all 18 types', () => {
    const summary = analyzeDefensiveCoverage([])

    expect(summary.memberCount).toBe(0)
    expect(summary.rows).toHaveLength(18)
    expect(summary.criticalWeaknesses).toEqual([])
    expect(summary.vulnerabilities).toEqual([])
    expect(summary.rows.every((row) => row.status === 'empty' && !row.hasGap && row.weakCount === 0)).toBe(true)
  })

  it('aggregates partial teams with dual types, quad weaknesses, and immunities', () => {
    const members: CoverageMemberInput[] = [
      { id: '1', pokemon: 'charizard', types: ['fire', 'flying'], ability: 'blaze' },
      { id: '2', pokemon: 'garchomp', types: ['dragon', 'ground'], ability: 'rough-skin' },
    ]

    const summary = analyzeDefensiveCoverage(members)
    const rock = summary.rows.find((row) => row.type === 'rock')!
    const ground = summary.rows.find((row) => row.type === 'ground')!
    const ice = summary.rows.find((row) => row.type === 'ice')!

    expect(rock.weakCount).toBe(1)
    expect(rock.quadWeakCount).toBe(1)
    expect(rock.resistantCount).toBe(1)
    expect(rock.status).toBe('covered')

    expect(ground.immuneCount).toBe(1)
    expect(ground.neutralCount).toBe(1)
    expect(ground.weakCount).toBe(0)

    expect(ice.weakCount).toBe(1)
    expect(ice.quadWeakCount).toBe(1)
    expect(ice.neutralCount).toBe(1)
    expect(ice.status).toBe('vulnerable')
  })

  it('flags critical weaknesses when 3 or more members are weak with no resistance or immunity', () => {
    const members: CoverageMemberInput[] = [
      { id: '1', pokemon: 'pikachu', types: ['electric'] },
      { id: '2', pokemon: 'arcanine', types: ['fire'] },
      { id: '3', pokemon: 'tyranitar', types: ['rock', 'dark'] },
      { id: '4', pokemon: 'magnezone', types: ['electric', 'steel'] },
      { id: '5', pokemon: 'muk', types: ['poison'] },
      { id: '6', pokemon: 'gengar', types: ['ghost', 'poison'], ability: 'cursed-body' },
    ]

    const summary = analyzeDefensiveCoverage(members)
    const ground = summary.rows.find((row) => row.type === 'ground')!

    expect(summary.memberCount).toBe(6)
    expect(ground.weakCount).toBe(6)
    expect(ground.quadWeakCount).toBe(1)
    expect(ground.resistantCount).toBe(0)
    expect(ground.immuneCount).toBe(0)
    expect(ground.status).toBe('critical')
    expect(ground.hasGap).toBe(true)
    expect(summary.criticalWeaknesses).toContain('ground')
  })

  it('applies defensive immunity and resistance abilities', () => {
    const members: CoverageMemberInput[] = [
      { id: '1', pokemon: 'rotom-wash', types: ['electric', 'water'], ability: 'levitate' },
      { id: '2', pokemon: 'heatran', types: ['fire', 'steel'], ability: 'flash-fire' },
      { id: '3', pokemon: 'vaporeon', types: ['water'], ability: 'water-absorb' },
      { id: '4', pokemon: 'jolteon', types: ['electric'], ability: 'volt-absorb' },
      { id: '5', pokemon: 'snorlax', types: ['normal'], ability: 'thick-fat' },
      { id: '6', pokemon: 'shedinja', types: ['bug', 'ghost'], ability: 'wonder-guard' },
    ]

    const summary = analyzeDefensiveCoverage(members)

    const ground = summary.rows.find((row) => row.type === 'ground')!
    expect(ground.members[0]).toMatchObject({ multiplier: 0, category: 'immune', abilityApplied: true })
    expect(ground.members[5]).toMatchObject({ multiplier: 0, category: 'immune', abilityApplied: true })

    const fire = summary.rows.find((row) => row.type === 'fire')!
    expect(fire.members[1]).toMatchObject({ multiplier: 0, category: 'immune', abilityApplied: true })
    expect(fire.members[4]).toMatchObject({ multiplier: 0.5, category: 'resistant', abilityApplied: true })
    expect(fire.members[5]).toMatchObject({ multiplier: 2, category: 'weak', abilityApplied: false })

    const water = summary.rows.find((row) => row.type === 'water')!
    expect(water.members[2]).toMatchObject({ multiplier: 0, category: 'immune', abilityApplied: true })

    const electric = summary.rows.find((row) => row.type === 'electric')!
    expect(electric.members[3]).toMatchObject({ multiplier: 0, category: 'immune', abilityApplied: true })
  })

  it('applies non-immunity ability modifiers like dry-skin, fluffy, and filter', () => {
    const drySkin = calculateMemberDefensiveMultipliers({ types: ['poison', 'fighting'], ability: 'dry-skin' })
    expect(drySkin.water).toEqual({ multiplier: 0, abilityApplied: true })
    expect(drySkin.fire).toEqual({ multiplier: 1.25, abilityApplied: true })

    const fluffy = calculateMemberDefensiveMultipliers({ types: ['normal', 'fighting'], ability: 'fluffy' })
    expect(fluffy.fire).toEqual({ multiplier: 2, abilityApplied: true })

    const filter = calculateMemberDefensiveMultipliers({ types: ['steel', 'rock'], ability: 'filter' })
    expect(filter.ground).toEqual({ multiplier: 3, abilityApplied: true })
    expect(filter.water).toEqual({ multiplier: 1.5, abilityApplied: true })
    expect(filter.grass).toEqual({ multiplier: 1, abilityApplied: false })
  })

  it('simulates Tera Type activation and keeps original defensive types for Stellar Tera', () => {
    const baseTeam: CoverageMemberInput[] = [
      { id: '1', pokemon: 'pikachu', types: ['electric'], tera: 'flying', teraActive: false },
      { id: '2', pokemon: 'arcanine', types: ['fire'], tera: 'grass', teraActive: false },
      { id: '3', pokemon: 'magnezone', types: ['electric', 'steel'], tera: 'stellar', teraActive: true },
    ]

    const beforeTera = analyzeDefensiveCoverage(baseTeam)
    expect(beforeTera.criticalWeaknesses).toContain('ground')
    expect(resolveDefensiveTypes(baseTeam[2])).toEqual(['electric', 'steel'])

    const withTera = analyzeDefensiveCoverage([{ ...baseTeam[0], teraActive: true }, baseTeam[1], baseTeam[2]])
    const groundAfter = withTera.rows.find((row) => row.type === 'ground')!
    expect(groundAfter.immuneCount).toBe(1)
    expect(groundAfter.weakCount).toBe(2)
    expect(withTera.criticalWeaknesses).not.toContain('ground')
  })
})

describe('team-coverage offensive analysis', () => {
  it('handles empty move lists and ignores status moves', () => {
    const empty = analyzeOffensiveCoverage([])
    expect(empty.offensiveMoveCount).toBe(0)
    expect(empty.ignoredStatusMoveCount).toBe(0)
    expect(empty.rows.every((row) => row.status === 'empty' && row.bestMultiplier === null)).toBe(true)

    const statusOnly = analyzeOffensiveCoverage([
      { memberId: '1', pokemon: 'pikachu', name: 'thunder-wave', type: 'electric', damageClass: 'status', power: null },
      { memberId: '1', pokemon: 'pikachu', name: 'protect', type: 'normal', damageClass: 'status', power: null },
    ])
    expect(statusOnly.offensiveMoveCount).toBe(0)
    expect(statusOnly.ignoredStatusMoveCount).toBe(2)
    expect(statusOnly.rows.every((row) => row.status === 'empty')).toBe(true)
  })

  it('aggregates offensive moves across a team and highlights uncovered types and gaps', () => {
    const moves: CoverageMoveInput[] = [
      { memberId: '1', pokemon: 'pikachu', name: 'thunderbolt', type: 'electric', damageClass: 'special', power: 90 },
      { memberId: '1', pokemon: 'pikachu', name: 'thunder-wave', type: 'electric', damageClass: 'status', power: null },
      { memberId: '2', pokemon: 'snorlax', name: 'body-slam', type: 'normal', damageClass: 'physical', power: 85 },
      {
        memberId: '3',
        pokemon: 'machamp',
        name: 'close-combat',
        type: 'fighting',
        damageClass: 'physical',
        power: 120,
      },
    ]

    const summary = analyzeOffensiveCoverage(moves)
    expect(summary.offensiveMoveCount).toBe(3)
    expect(summary.ignoredStatusMoveCount).toBe(1)

    const water = summary.rows.find((row) => row.type === 'water')!
    expect(water.superEffectiveCount).toBe(1)
    expect(water.neutralCount).toBe(2)
    expect(water.poorAnswerCount).toBe(0)
    expect(water.bestMultiplier).toBe(2)
    expect(water.status).toBe('covered')
    expect(water.superEffectiveMoves).toEqual([
      { memberId: '1', pokemon: 'pikachu', name: 'thunderbolt', type: 'electric' },
    ])

    const ghost = summary.rows.find((row) => row.type === 'ghost')!
    expect(ghost.superEffectiveCount).toBe(0)
    expect(ghost.neutralCount).toBe(1)
    expect(ghost.immuneCount).toBe(2)
    expect(ghost.poorAnswerCount).toBe(2)
    expect(ghost.status).toBe('gap')

    const ground = summary.rows.find((row) => row.type === 'ground')!
    expect(ground.superEffectiveCount).toBe(0)
    expect(ground.neutralCount).toBe(2)
    expect(ground.immuneCount).toBe(1)
    expect(ground.status).toBe('gap')

    // With only normal + fighting moves, ghost is completely uncovered (no neutral or SE answer)
    const normalFightingOnly = analyzeOffensiveCoverage(moves.slice(2))
    expect(normalFightingOnly.uncoveredTypes).toContain('ghost')
    expect(normalFightingOnly.rows.find((row) => row.type === 'ghost')!.status).toBe('uncovered')
  })

  it('handles a full 24-move team cleanly', () => {
    const types = [
      'fire',
      'water',
      'grass',
      'electric',
      'ice',
      'fighting',
      'ground',
      'flying',
      'psychic',
      'bug',
      'rock',
      'ghost',
      'dragon',
      'dark',
      'steel',
      'fairy',
      'poison',
      'normal',
    ]
    const moves: CoverageMoveInput[] = Array.from({ length: 24 }, (_, index) => ({
      memberId: String(Math.floor(index / 4) + 1),
      pokemon: `member-${Math.floor(index / 4) + 1}`,
      name: `move-${index + 1}`,
      type: types[index % types.length],
      damageClass: index % 6 === 0 ? 'status' : 'special',
      power: index % 6 === 0 ? null : 80,
    }))

    const summary = analyzeOffensiveCoverage(moves)
    expect(summary.offensiveMoveCount).toBe(20)
    expect(summary.ignoredStatusMoveCount).toBe(4)
    expect(summary.rows).toHaveLength(18)
  })
})

describe('team-coverage counter suggestions', () => {
  it('returns immune types, resistant types, and defensive abilities for an attacking type', () => {
    const groundCounters = getDefensiveCounters('ground')
    expect(groundCounters.immuneTypes).toEqual(['flying'])
    expect(groundCounters.resistantTypes).toEqual(['grass', 'bug'])
    expect(groundCounters.abilities).toEqual(['levitate', 'earth-eater'])

    const fireCounters = getDefensiveCounters('fire')
    expect(fireCounters.immuneTypes).toEqual([])
    expect(fireCounters.resistantTypes).toEqual(['fire', 'water', 'rock', 'dragon'])
    expect(fireCounters.abilities).toEqual(['flash-fire', 'well-baked-body', 'thick-fat', 'heatproof', 'water-bubble'])
  })

  it('returns super-effective attacking types for a defending type', () => {
    const steelCounters = getOffensiveCounters('steel')
    expect(steelCounters.superEffectiveTypes).toEqual(['fire', 'fighting', 'ground'])

    const normalCounters = getOffensiveCounters('normal')
    expect(normalCounters.superEffectiveTypes).toEqual(['fighting'])
  })
})
