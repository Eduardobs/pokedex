import { supplementalAbilityMoveImmunities } from './battle-ability-effects'
import { BATTLE_TYPES, type BattleType } from './type-chart'

export type DefensiveAbilityRuleKey =
  | 'levitate'
  | 'volt-absorb'
  | 'water-absorb'
  | 'flash-fire'
  | 'lightning-rod'
  | 'motor-drive'
  | 'storm-drain'
  | 'sap-sipper'
  | 'earth-eater'
  | 'well-baked-body'
  | 'dry-skin'
  | 'thick-fat'
  | 'heatproof'
  | 'water-bubble'
  | 'fluffy'
  | 'purifying-salt'
  | 'filter'
  | 'solid-rock'
  | 'prism-armor'
  | 'wonder-guard'
  | 'desolate-land'
  | 'primordial-sea'
  | 'delta-stream'

export interface AbilityTypeEffectivenessEntry {
  type: BattleType
  multiplier: number
  baseMultiplier: number
  changed: boolean
}

export interface AbilityTypeEffectivenessDiff {
  type: BattleType
  from: number
  to: number
}

export interface AbilityTypeEffectivenessSummary {
  ability: DefensiveAbilityRuleKey | null
  multipliers: Record<BattleType, number>
  weaknesses: AbilityTypeEffectivenessEntry[]
  resistances: AbilityTypeEffectivenessEntry[]
  immunities: AbilityTypeEffectivenessEntry[]
  neutralized: AbilityTypeEffectivenessEntry[]
  diffs: AbilityTypeEffectivenessDiff[]
}

const FLYING_WEAKNESS_TYPES: ReadonlySet<BattleType> = new Set(['electric', 'ice', 'rock'])

const EXTRA_DEFENSIVE_ABILITIES: readonly DefensiveAbilityRuleKey[] = [
  'thick-fat',
  'heatproof',
  'water-bubble',
  'fluffy',
  'purifying-salt',
  'filter',
  'solid-rock',
  'prism-armor',
  'wonder-guard',
  'desolate-land',
  'primordial-sea',
  'delta-stream',
]

const IMMUNITY_ABILITY_KEYS = Object.keys(supplementalAbilityMoveImmunities).filter(
  (slug): slug is DefensiveAbilityRuleKey => slug !== 'eelevate',
)

export const DEFENSIVE_TYPE_ABILITIES: readonly DefensiveAbilityRuleKey[] = [
  ...IMMUNITY_ABILITY_KEYS,
  ...EXTRA_DEFENSIVE_ABILITIES,
]

const DEFENSIVE_TYPE_ABILITY_SET: ReadonlySet<string> = new Set(DEFENSIVE_TYPE_ABILITIES)

export function normalizeAbilitySlug(slug: string | null | undefined): DefensiveAbilityRuleKey | null {
  if (!slug) return null
  const normalized = slug.trim().toLowerCase()
  return DEFENSIVE_TYPE_ABILITY_SET.has(normalized) ? (normalized as DefensiveAbilityRuleKey) : null
}

export function hasDefensiveTypeEffect(abilitySlug: string, pokemonTypes?: readonly string[]): boolean {
  const normalized = normalizeAbilitySlug(abilitySlug)
  if (!normalized) return false
  if (normalized === 'delta-stream' && pokemonTypes) {
    return pokemonTypes.some((type) => type.toLowerCase() === 'flying')
  }
  return true
}

export function filterDefensiveAbilities<T extends { ability: { name: string } }>(
  abilities: readonly T[],
  pokemonTypes?: readonly string[],
): T[] {
  const seen = new Set<string>()
  const result: T[] = []

  for (const entry of abilities) {
    const slug = entry.ability.name.trim().toLowerCase()
    if (!seen.has(slug) && hasDefensiveTypeEffect(slug, pokemonTypes)) {
      seen.add(slug)
      result.push(entry)
    }
  }

  return result
}

function computeAbilityMultiplier(
  attackingType: BattleType,
  baseMultiplier: number,
  ability: DefensiveAbilityRuleKey,
  defenderTypes: ReadonlySet<string>,
): number {
  const immunity = supplementalAbilityMoveImmunities[ability]
  if (immunity && immunity.type === attackingType) {
    return 0
  }

  switch (ability) {
    case 'dry-skin':
      return attackingType === 'fire' ? baseMultiplier * 1.25 : baseMultiplier
    case 'thick-fat':
      return attackingType === 'fire' || attackingType === 'ice' ? baseMultiplier * 0.5 : baseMultiplier
    case 'heatproof':
    case 'water-bubble':
      return attackingType === 'fire' ? baseMultiplier * 0.5 : baseMultiplier
    case 'fluffy':
      return attackingType === 'fire' ? baseMultiplier * 2 : baseMultiplier
    case 'purifying-salt':
      return attackingType === 'ghost' ? baseMultiplier * 0.5 : baseMultiplier
    case 'filter':
    case 'solid-rock':
    case 'prism-armor':
      return baseMultiplier > 1 ? baseMultiplier * 0.75 : baseMultiplier
    case 'wonder-guard':
      return baseMultiplier <= 1 ? 0 : baseMultiplier
    case 'desolate-land':
      return attackingType === 'water' ? 0 : baseMultiplier
    case 'primordial-sea':
      return attackingType === 'fire' ? 0 : baseMultiplier
    case 'delta-stream':
      return defenderTypes.has('flying') && FLYING_WEAKNESS_TYPES.has(attackingType)
        ? baseMultiplier * 0.5
        : baseMultiplier
    default:
      return baseMultiplier
  }
}

export function applyAbilityToTypeMultipliers(
  pokemonTypes: readonly string[],
  baseMultipliers: Readonly<Record<string, number>>,
  abilitySlug?: string | null,
): AbilityTypeEffectivenessSummary {
  const ability = normalizeAbilitySlug(abilitySlug)
  const defenderTypes = new Set(pokemonTypes.map((type) => type.trim().toLowerCase()))
  const multipliers = {} as Record<BattleType, number>
  const weaknesses: AbilityTypeEffectivenessEntry[] = []
  const resistances: AbilityTypeEffectivenessEntry[] = []
  const immunities: AbilityTypeEffectivenessEntry[] = []
  const neutralized: AbilityTypeEffectivenessEntry[] = []
  const diffs: AbilityTypeEffectivenessDiff[] = []

  for (const type of BATTLE_TYPES) {
    const baseMultiplier = baseMultipliers[type] ?? 1
    const multiplier = ability ? computeAbilityMultiplier(type, baseMultiplier, ability, defenderTypes) : baseMultiplier
    const changed = multiplier !== baseMultiplier
    const entry: AbilityTypeEffectivenessEntry = {
      type,
      multiplier,
      baseMultiplier,
      changed,
    }

    multipliers[type] = multiplier

    if (changed) {
      diffs.push({ type, from: baseMultiplier, to: multiplier })
    }

    if (multiplier === 0) {
      immunities.push(entry)
    } else if (multiplier > 1) {
      weaknesses.push(entry)
    } else if (multiplier < 1) {
      resistances.push(entry)
    } else if (changed) {
      neutralized.push(entry)
    }
  }

  weaknesses.sort((left, right) => right.multiplier - left.multiplier || left.type.localeCompare(right.type))
  resistances.sort((left, right) => left.multiplier - right.multiplier || left.type.localeCompare(right.type))
  immunities.sort((left, right) => left.type.localeCompare(right.type))
  neutralized.sort((left, right) => right.baseMultiplier - left.baseMultiplier || left.type.localeCompare(right.type))

  return {
    ability,
    multipliers,
    weaknesses,
    resistances,
    immunities,
    neutralized,
    diffs,
  }
}
