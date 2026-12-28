import { BATTLE_TYPES, type BattleType } from './type-chart'
import type { TypeDamageRelations } from '../types'

export interface TypeEffectivenessResult {
  type: string
  multiplier: number
}

function calculateMultipliers(relations: TypeDamageRelations[]) {
  const multipliers = new Map<string, number>()

  const applyMultiplier = (types: TypeDamageRelations['double_damage_from'], multiplier: number) => {
    types.forEach(({ name }) => {
      multipliers.set(name, (multipliers.get(name) ?? 1) * multiplier)
    })
  }

  relations.forEach((relation) => {
    applyMultiplier(relation.double_damage_from, 2)
    applyMultiplier(relation.half_damage_from, 0.5)
    applyMultiplier(relation.no_damage_from, 0)
  })

  return multipliers
}

export function calculateTypeMultipliers(relations: TypeDamageRelations[]): Record<BattleType, number> {
  const multipliers = calculateMultipliers(relations)
  const result = {} as Record<BattleType, number>

  for (const type of BATTLE_TYPES) {
    result[type] = multipliers.get(type) ?? 1
  }

  return result
}

export function calculateWeaknesses(relations: TypeDamageRelations[]): TypeEffectivenessResult[] {
  const multipliers = calculateMultipliers(relations)

  return [...multipliers]
    .filter(([, multiplier]) => multiplier > 1)
    .map(([type, multiplier]) => ({ type, multiplier }))
    .sort((left, right) => right.multiplier - left.multiplier || left.type.localeCompare(right.type))
}

export function calculateImmunities(relations: TypeDamageRelations[]): TypeEffectivenessResult[] {
  const multipliers = calculateMultipliers(relations)

  return [...multipliers]
    .filter(([, multiplier]) => multiplier === 0)
    .map(([type, multiplier]) => ({ type, multiplier }))
    .sort((left, right) => left.type.localeCompare(right.type))
}

export function calculateResistances(relations: TypeDamageRelations[]): TypeEffectivenessResult[] {
  const multipliers = calculateMultipliers(relations)

  return [...multipliers]
    .filter(([, multiplier]) => multiplier > 0 && multiplier < 1)
    .map(([type, multiplier]) => ({ type, multiplier }))
    .sort((left, right) => left.multiplier - right.multiplier || left.type.localeCompare(right.type))
}
