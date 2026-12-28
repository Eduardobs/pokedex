import { BATTLE_TYPES, getDamageMultiplier, type BattleType } from './type-chart'
import { calculateTypeMultipliers } from './type-effectiveness'
import type { NamedResource, TypeDamageRelations } from '../types'

const BATTLE_TYPE_SET = new Set<string>(BATTLE_TYPES)

export function isBattleType(value: string): value is BattleType {
  return BATTLE_TYPE_SET.has(value)
}

const typeRef = (name: BattleType): NamedResource => ({ name, url: `type/${name}` })

const TYPE_DAMAGE_RELATIONS: Readonly<Record<BattleType, TypeDamageRelations>> = Object.fromEntries(
  BATTLE_TYPES.map((defending) => {
    const doubleFrom: NamedResource[] = []
    const halfFrom: NamedResource[] = []
    const noFrom: NamedResource[] = []

    for (const attacking of BATTLE_TYPES) {
      const multiplier = getDamageMultiplier(attacking, defending)
      if (multiplier === 2) doubleFrom.push(typeRef(attacking))
      else if (multiplier === 0.5) halfFrom.push(typeRef(attacking))
      else if (multiplier === 0) noFrom.push(typeRef(attacking))
    }

    return [
      defending,
      {
        double_damage_from: doubleFrom,
        half_damage_from: halfFrom,
        no_damage_from: noFrom,
      } satisfies TypeDamageRelations,
    ]
  }),
) as Record<BattleType, TypeDamageRelations>

type DefensiveAbilityRule = {
  typeModifiers?: Partial<Record<BattleType, number>>
  wonderGuard?: boolean
  reduceSuperEffective?: number
}

const DEFENSIVE_ABILITY_RULES: Readonly<Record<string, DefensiveAbilityRule>> = {
  levitate: { typeModifiers: { ground: 0 } },
  'earth-eater': { typeModifiers: { ground: 0 } },
  'flash-fire': { typeModifiers: { fire: 0 } },
  'well-baked-body': { typeModifiers: { fire: 0 } },
  'water-absorb': { typeModifiers: { water: 0 } },
  'storm-drain': { typeModifiers: { water: 0 } },
  'dry-skin': { typeModifiers: { water: 0, fire: 1.25 } },
  'volt-absorb': { typeModifiers: { electric: 0 } },
  'lightning-rod': { typeModifiers: { electric: 0 } },
  'motor-drive': { typeModifiers: { electric: 0 } },
  'sap-sipper': { typeModifiers: { grass: 0 } },
  'thick-fat': { typeModifiers: { fire: 0.5, ice: 0.5 } },
  heatproof: { typeModifiers: { fire: 0.5 } },
  'water-bubble': { typeModifiers: { fire: 0.5 } },
  'purifying-salt': { typeModifiers: { ghost: 0.5 } },
  fluffy: { typeModifiers: { fire: 2 } },
  filter: { reduceSuperEffective: 0.75 },
  'solid-rock': { reduceSuperEffective: 0.75 },
  'prism-armor': { reduceSuperEffective: 0.75 },
  'wonder-guard': { wonderGuard: true },
}

export type DefensiveCategory = 'weak' | 'neutral' | 'resistant' | 'immune'
export type DefensiveCoverageStatus = 'empty' | 'critical' | 'vulnerable' | 'covered'
export type OffensiveCoverageStatus = 'empty' | 'uncovered' | 'gap' | 'covered'

export interface CoverageMemberInput {
  id: string
  pokemon: string
  types: readonly string[]
  ability?: string
  tera?: string
  teraActive?: boolean
}

export interface CoverageMoveInput {
  memberId: string
  pokemon: string
  name: string
  type: string
  damageClass: string
  power?: number | null
}

export interface MemberDefensiveMatchup {
  memberId: string
  pokemon: string
  multiplier: number
  category: DefensiveCategory
  abilityApplied: boolean
}

export interface DefensiveTypeCoverage {
  type: BattleType
  weakCount: number
  quadWeakCount: number
  neutralCount: number
  resistantCount: number
  quadResistantCount: number
  immuneCount: number
  netScore: number
  status: DefensiveCoverageStatus
  hasGap: boolean
  members: MemberDefensiveMatchup[]
}

export interface DefensiveCoverageSummary {
  memberCount: number
  rows: DefensiveTypeCoverage[]
  criticalWeaknesses: BattleType[]
  vulnerabilities: BattleType[]
}

export interface OffensiveMoveMatch {
  memberId: string
  pokemon: string
  name: string
  type: BattleType
}

export interface OffensiveTypeCoverage {
  type: BattleType
  superEffectiveCount: number
  neutralCount: number
  notVeryEffectiveCount: number
  immuneCount: number
  poorAnswerCount: number
  bestMultiplier: number | null
  status: OffensiveCoverageStatus
  hasGap: boolean
  superEffectiveMoves: OffensiveMoveMatch[]
}

export interface OffensiveCoverageSummary {
  offensiveMoveCount: number
  ignoredStatusMoveCount: number
  rows: OffensiveTypeCoverage[]
  uncoveredTypes: BattleType[]
  gapTypes: BattleType[]
}

export interface DefensiveCounterSuggestion {
  attackingType: BattleType
  immuneTypes: BattleType[]
  resistantTypes: BattleType[]
  abilities: string[]
}

export interface OffensiveCounterSuggestion {
  defendingType: BattleType
  superEffectiveTypes: BattleType[]
}

export function resolveDefensiveTypes(
  member: Pick<CoverageMemberInput, 'types' | 'tera' | 'teraActive'>,
): BattleType[] {
  if (member.teraActive && member.tera && isBattleType(member.tera)) {
    return [member.tera]
  }
  return member.types.filter(isBattleType)
}

export function applyDefensiveAbilityModifier(
  ability: string | undefined,
  attackingType: BattleType,
  baseMultiplier: number,
): { multiplier: number; applied: boolean } {
  if (!ability) return { multiplier: baseMultiplier, applied: false }
  const rule = DEFENSIVE_ABILITY_RULES[ability]
  if (!rule) return { multiplier: baseMultiplier, applied: false }

  if (rule.wonderGuard) {
    if (baseMultiplier <= 1) {
      return { multiplier: 0, applied: baseMultiplier !== 0 }
    }
    return { multiplier: baseMultiplier, applied: false }
  }

  const typeModifier = rule.typeModifiers?.[attackingType]
  if (typeModifier !== undefined) {
    const next = baseMultiplier * typeModifier
    return { multiplier: next, applied: next !== baseMultiplier }
  }

  if (rule.reduceSuperEffective !== undefined && baseMultiplier > 1) {
    return { multiplier: baseMultiplier * rule.reduceSuperEffective, applied: true }
  }

  return { multiplier: baseMultiplier, applied: false }
}

export function categorizeDefensiveMultiplier(multiplier: number): DefensiveCategory {
  if (multiplier === 0) return 'immune'
  if (multiplier < 1) return 'resistant'
  if (multiplier > 1) return 'weak'
  return 'neutral'
}

export function calculateMemberDefensiveMultipliers(
  member: Pick<CoverageMemberInput, 'types' | 'ability' | 'tera' | 'teraActive'>,
): Record<BattleType, { multiplier: number; abilityApplied: boolean }> {
  const defendingTypes = resolveDefensiveTypes(member)
  const baseMultipliers = calculateTypeMultipliers(defendingTypes.map((type) => TYPE_DAMAGE_RELATIONS[type]))

  const result = {} as Record<BattleType, { multiplier: number; abilityApplied: boolean }>
  for (const attackingType of BATTLE_TYPES) {
    const { multiplier, applied } = applyDefensiveAbilityModifier(
      member.ability,
      attackingType,
      baseMultipliers[attackingType],
    )
    result[attackingType] = { multiplier, abilityApplied: applied }
  }
  return result
}

export function analyzeDefensiveCoverage(members: readonly CoverageMemberInput[]): DefensiveCoverageSummary {
  const memberMultipliers = members.map((member) => ({
    member,
    matchups: calculateMemberDefensiveMultipliers(member),
  }))

  const rows: DefensiveTypeCoverage[] = BATTLE_TYPES.map((attackingType) => {
    let weakCount = 0
    let quadWeakCount = 0
    let neutralCount = 0
    let resistantCount = 0
    let quadResistantCount = 0
    let immuneCount = 0

    const matchups: MemberDefensiveMatchup[] = memberMultipliers.map(({ member, matchups: map }) => {
      const { multiplier, abilityApplied } = map[attackingType]
      const category = categorizeDefensiveMultiplier(multiplier)

      if (category === 'weak') {
        weakCount += 1
        if (multiplier >= 4) quadWeakCount += 1
      } else if (category === 'resistant') {
        resistantCount += 1
        if (multiplier <= 0.25) quadResistantCount += 1
      } else if (category === 'immune') {
        immuneCount += 1
      } else {
        neutralCount += 1
      }

      return {
        memberId: member.id,
        pokemon: member.pokemon,
        multiplier,
        category,
        abilityApplied,
      }
    })

    const mitigationCount = resistantCount + immuneCount
    const netScore = mitigationCount - weakCount

    let status: DefensiveCoverageStatus = 'covered'
    if (members.length === 0) {
      status = 'empty'
    } else if (weakCount >= 3 && mitigationCount === 0) {
      status = 'critical'
    } else if ((weakCount > 0 && mitigationCount === 0) || (weakCount >= 3 && weakCount > mitigationCount)) {
      status = 'vulnerable'
    }

    return {
      type: attackingType,
      weakCount,
      quadWeakCount,
      neutralCount,
      resistantCount,
      quadResistantCount,
      immuneCount,
      netScore,
      status,
      hasGap: status === 'critical' || status === 'vulnerable',
      members: matchups,
    }
  })

  return {
    memberCount: members.length,
    rows,
    criticalWeaknesses: rows.filter((row) => row.status === 'critical').map((row) => row.type),
    vulnerabilities: rows.filter((row) => row.hasGap).map((row) => row.type),
  }
}

export function analyzeOffensiveCoverage(moves: readonly CoverageMoveInput[]): OffensiveCoverageSummary {
  const offensiveMoves: (CoverageMoveInput & { type: BattleType })[] = []
  let ignoredStatusMoveCount = 0

  for (const move of moves) {
    if (move.damageClass === 'status') {
      ignoredStatusMoveCount += 1
      continue
    }
    if (!isBattleType(move.type)) continue
    offensiveMoves.push({ ...move, type: move.type })
  }

  const rows: OffensiveTypeCoverage[] = BATTLE_TYPES.map((defendingType) => {
    let superEffectiveCount = 0
    let neutralCount = 0
    let notVeryEffectiveCount = 0
    let immuneCount = 0
    let bestMultiplier: number | null = null
    const superEffectiveMoves: OffensiveMoveMatch[] = []

    for (const move of offensiveMoves) {
      const multiplier = getDamageMultiplier(move.type, defendingType)
      if (bestMultiplier === null || multiplier > bestMultiplier) {
        bestMultiplier = multiplier
      }

      if (multiplier > 1) {
        superEffectiveCount += 1
        superEffectiveMoves.push({
          memberId: move.memberId,
          pokemon: move.pokemon,
          name: move.name,
          type: move.type,
        })
      } else if (multiplier === 1) {
        neutralCount += 1
      } else if (multiplier === 0) {
        immuneCount += 1
      } else {
        notVeryEffectiveCount += 1
      }
    }

    let status: OffensiveCoverageStatus = 'covered'
    if (offensiveMoves.length === 0) {
      status = 'empty'
    } else if (superEffectiveCount === 0 && neutralCount === 0) {
      status = 'uncovered'
    } else if (superEffectiveCount === 0) {
      status = 'gap'
    }

    return {
      type: defendingType,
      superEffectiveCount,
      neutralCount,
      notVeryEffectiveCount,
      immuneCount,
      poorAnswerCount: notVeryEffectiveCount + immuneCount,
      bestMultiplier,
      status,
      hasGap: status === 'uncovered' || status === 'gap',
      superEffectiveMoves,
    }
  })

  return {
    offensiveMoveCount: offensiveMoves.length,
    ignoredStatusMoveCount,
    rows,
    uncoveredTypes: rows.filter((row) => row.status === 'uncovered').map((row) => row.type),
    gapTypes: rows.filter((row) => row.hasGap).map((row) => row.type),
  }
}

export function getDefensiveCounterAbilities(attackingType: BattleType): string[] {
  return Object.entries(DEFENSIVE_ABILITY_RULES)
    .filter(([, rule]) => {
      const modifier = rule.typeModifiers?.[attackingType]
      return modifier !== undefined && modifier < 1
    })
    .map(([ability]) => ability)
}

export function getDefensiveCounters(attackingType: BattleType): DefensiveCounterSuggestion {
  const immuneTypes: BattleType[] = []
  const resistantTypes: BattleType[] = []

  for (const candidateType of BATTLE_TYPES) {
    const multiplier = getDamageMultiplier(attackingType, candidateType)
    if (multiplier === 0) immuneTypes.push(candidateType)
    else if (multiplier < 1) resistantTypes.push(candidateType)
  }

  return {
    attackingType,
    immuneTypes,
    resistantTypes,
    abilities: getDefensiveCounterAbilities(attackingType),
  }
}

export function getOffensiveCounters(defendingType: BattleType): OffensiveCounterSuggestion {
  const superEffectiveTypes = BATTLE_TYPES.filter(
    (attackingType) => getDamageMultiplier(attackingType, defendingType) > 1,
  )

  return {
    defendingType,
    superEffectiveTypes,
  }
}
