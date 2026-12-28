import type { NamedResource, Pokemon } from '../types'
import { idFromUrl, normalizeSearchText, pokemonArtwork } from './api'
import { BATTLE_TYPES, getDamageMultiplier, type BattleType } from './type-chart'

export const MIN_COMPARED_POKEMON = 2
export const MAX_COMPARED_POKEMON = 4

export const COMPARISON_STAT_ORDER = ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed'] as const

export type ComparisonStatName = (typeof COMPARISON_STAT_ORDER)[number]
export type ComparisonMetricKey = ComparisonStatName | 'total'

export const COMPARISON_RADAR_COLORS = ['#0f766e', '#dc2626', '#2563eb', '#d97706'] as const

const FORM_QUERY_ALIASES: Record<string, string> = {
  alolan: 'alola',
  galarian: 'galar',
  hisuian: 'hisui',
  paldean: 'paldea',
  gigantamax: 'gmax',
}

export interface StatHighlight {
  stat: ComparisonMetricKey
  values: number[]
  min: number
  max: number
  highestIndices: number[]
  lowestIndices: number[]
}

export interface DefensiveEffectivenessEntry {
  type: BattleType
  multiplier: number
}

export interface DefensiveProfile {
  multipliers: Record<BattleType, number>
  weaknesses: DefensiveEffectivenessEntry[]
  resistances: DefensiveEffectivenessEntry[]
  immunities: DefensiveEffectivenessEntry[]
}

export interface EvYieldEntry {
  stat: string
  effort: number
}

export interface MoveComparisonResult {
  commonMoves: string[]
  exclusiveMoves: Record<string, string[]>
  allCounts: Record<string, number>
}

export interface PokemonPickerCandidate {
  id: number
  name: string
  url: string
}

export function pokemonIdentifier(value: string): string | null {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, '-')
  return /^(?:[a-z][a-z0-9-]{0,99}|[1-9]\d{0,5})$/.test(normalized) ? normalized : null
}

export function parseComparedPokemonParam(value: string | null): string[] {
  if (!value) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const part of value.slice(0, 500).split(',')) {
    const id = pokemonIdentifier(part)
    if (!id || seen.has(id)) continue
    seen.add(id)
    result.push(id)
    if (result.length >= MAX_COMPARED_POKEMON) break
  }
  return result
}

export function serializeComparedPokemonParam(names: readonly string[]): string {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of names) {
    const id = pokemonIdentifier(raw)
    if (!id || seen.has(id)) continue
    seen.add(id)
    result.push(id)
    if (result.length >= MAX_COMPARED_POKEMON) break
  }
  return result.join(',')
}

export function getPokemonStatValue(pokemon: Pick<Pokemon, 'stats'>, statName: string): number {
  return pokemon.stats.find(({ stat }) => stat.name === statName)?.base_stat ?? 0
}

export function getPokemonBaseStatTotal(pokemon: Pick<Pokemon, 'stats'>): number {
  return COMPARISON_STAT_ORDER.reduce((sum, statName) => sum + getPokemonStatValue(pokemon, statName), 0)
}

export function computeStatHighlights(
  pokemonList: readonly Pick<Pokemon, 'stats'>[],
): Record<ComparisonMetricKey, StatHighlight> {
  const keys: ComparisonMetricKey[] = [...COMPARISON_STAT_ORDER, 'total']
  const result = {} as Record<ComparisonMetricKey, StatHighlight>

  for (const key of keys) {
    const values = pokemonList.map((pokemon) =>
      key === 'total' ? getPokemonBaseStatTotal(pokemon) : getPokemonStatValue(pokemon, key),
    )
    if (values.length === 0) {
      result[key] = { stat: key, values: [], min: 0, max: 0, highestIndices: [], lowestIndices: [] }
      continue
    }
    const min = Math.min(...values)
    const max = Math.max(...values)
    const hasSpread = values.length >= MIN_COMPARED_POKEMON && min !== max
    result[key] = {
      stat: key,
      values,
      min,
      max,
      highestIndices: hasSpread ? values.flatMap((v, idx) => (v === max ? [idx] : [])) : [],
      lowestIndices: hasSpread ? values.flatMap((v, idx) => (v === min ? [idx] : [])) : [],
    }
  }

  return result
}

function isBattleType(value: string): value is BattleType {
  return (BATTLE_TYPES as readonly string[]).includes(value)
}

export function computeDefensiveProfile(types: readonly string[]): DefensiveProfile {
  const defendingTypes = [...new Set(types.map((t) => t.toLowerCase()).filter(isBattleType))]
  const multipliers = {} as Record<BattleType, number>
  const weaknesses: DefensiveEffectivenessEntry[] = []
  const resistances: DefensiveEffectivenessEntry[] = []
  const immunities: DefensiveEffectivenessEntry[] = []

  for (const attacking of BATTLE_TYPES) {
    let multiplier = 1
    for (const defending of defendingTypes) {
      multiplier *= getDamageMultiplier(attacking, defending)
    }
    multipliers[attacking] = multiplier
    if (multiplier === 0) {
      immunities.push({ type: attacking, multiplier })
    } else if (multiplier > 1) {
      weaknesses.push({ type: attacking, multiplier })
    } else if (multiplier < 1) {
      resistances.push({ type: attacking, multiplier })
    }
  }

  weaknesses.sort((a, b) => b.multiplier - a.multiplier || a.type.localeCompare(b.type))
  resistances.sort((a, b) => a.multiplier - b.multiplier || a.type.localeCompare(b.type))
  immunities.sort((a, b) => a.type.localeCompare(b.type))

  return { multipliers, weaknesses, resistances, immunities }
}

export function getPokemonEvYieldList(pokemon: Pick<Pokemon, 'stats'>): EvYieldEntry[] {
  return pokemon.stats.filter(({ effort }) => effort > 0).map(({ stat, effort }) => ({ stat: stat.name, effort }))
}

export function getPokemonComparisonArtwork(
  pokemon: Pick<Pokemon, 'id' | 'sprites'>,
  shiny: boolean,
): { src: string; hasShiny: boolean } {
  const normal =
    pokemon.sprites.other?.['official-artwork']?.front_default ??
    pokemon.sprites.front_default ??
    pokemonArtwork(pokemon.id)
  const shinyArt = pokemon.sprites.other?.['official-artwork']?.front_shiny ?? pokemon.sprites.front_shiny ?? null
  return {
    src: shiny && shinyArt ? shinyArt : normal,
    hasShiny: Boolean(shinyArt),
  }
}

export function computeMoveComparison(pokemonList: readonly Pick<Pokemon, 'name' | 'moves'>[]): MoveComparisonResult {
  const moveSets = pokemonList.map((pokemon) => ({
    name: pokemon.name,
    moves: new Set(pokemon.moves.map(({ move }) => move.name)),
  }))

  const allCounts: Record<string, number> = {}
  const exclusiveMoves: Record<string, string[]> = {}

  for (const entry of moveSets) {
    allCounts[entry.name] = entry.moves.size
  }

  if (moveSets.length === 0) {
    return { commonMoves: [], exclusiveMoves, allCounts }
  }

  if (moveSets.length === 1) {
    exclusiveMoves[moveSets[0].name] = [...moveSets[0].moves].sort((a, b) => a.localeCompare(b))
    return { commonMoves: [], exclusiveMoves, allCounts }
  }

  const [first, ...rest] = moveSets
  const commonMoves = [...first.moves]
    .filter((move) => rest.every((other) => other.moves.has(move)))
    .sort((a, b) => a.localeCompare(b))

  for (const entry of moveSets) {
    const others = moveSets.filter((other) => other.name !== entry.name)
    exclusiveMoves[entry.name] = [...entry.moves]
      .filter((move) => others.every((other) => !other.moves.has(move)))
      .sort((a, b) => a.localeCompare(b))
  }

  return { commonMoves, exclusiveMoves, allCounts }
}

export function filterPokemonPickerSuggestions(
  entries: readonly NamedResource[],
  query: string,
  excludedNames: ReadonlySet<string> = new Set(),
  limit = 8,
): PokemonPickerCandidate[] {
  const normalizedQuery = normalizeSearchText(query).replace(/-/g, ' ')
  if (!normalizedQuery) return []

  const tokens = normalizedQuery
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => FORM_QUERY_ALIASES[token] ?? token)

  if (tokens.length === 0) return []
  const isNumericQuery = /^\d+$/.test(normalizedQuery)

  const matches: { candidate: PokemonPickerCandidate; rank: number }[] = []

  for (const entry of entries) {
    if (excludedNames.has(entry.name)) continue
    const id = idFromUrl(entry.url)
    const normalizedName = normalizeSearchText(entry.name).replace(/-/g, ' ')

    if (isNumericQuery) {
      if (String(id) === normalizedQuery) {
        matches.push({ candidate: { id, name: entry.name, url: entry.url }, rank: 0 })
      } else if (String(id).startsWith(normalizedQuery)) {
        matches.push({ candidate: { id, name: entry.name, url: entry.url }, rank: 1 })
      }
      continue
    }

    if (tokens.every((token) => normalizedName.includes(token))) {
      const exactStart = normalizedName.startsWith(tokens.join(' ')) || entry.name.startsWith(tokens.join('-'))
      const firstTokenStart = normalizedName.startsWith(tokens[0])
      const rank = exactStart ? 0 : firstTokenStart ? 1 : 2
      matches.push({ candidate: { id, name: entry.name, url: entry.url }, rank })
    }
  }

  matches.sort(
    (a, b) => a.rank - b.rank || a.candidate.id - b.candidate.id || a.candidate.name.localeCompare(b.candidate.name),
  )

  return matches.slice(0, limit).map(({ candidate }) => candidate)
}
