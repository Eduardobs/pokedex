import { describe, expect, it } from 'vitest'
import { API_BASE_URL } from '../config/app'
import {
  computeDefensiveProfile,
  computeMoveComparison,
  computeStatHighlights,
  filterPokemonPickerSuggestions,
  getPokemonBaseStatTotal,
  getPokemonComparisonArtwork,
  getPokemonEvYieldList,
  getPokemonStatValue,
  parseComparedPokemonParam,
  pokemonIdentifier,
  serializeComparedPokemonParam,
} from './pokemon-comparison'

const makeStat = (name: string, base_stat: number, effort = 0) => ({
  base_stat,
  effort,
  stat: { name, url: `${API_BASE_URL}/stat/1/` },
})

const makePokemon = (
  name: string,
  stats: [number, number, number, number, number, number],
  moves: string[] = [],
  effort: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0],
) => ({
  name,
  stats: [
    makeStat('hp', stats[0], effort[0]),
    makeStat('attack', stats[1], effort[1]),
    makeStat('defense', stats[2], effort[2]),
    makeStat('special-attack', stats[3], effort[3]),
    makeStat('special-defense', stats[4], effort[4]),
    makeStat('speed', stats[5], effort[5]),
  ],
  moves: moves.map((moveName) => ({
    move: { name: moveName, url: `${API_BASE_URL}/move/1/` },
    version_group_details: [],
  })),
})

describe('pokemonIdentifier and URL serialization', () => {
  it('validates and normalizes safe Pokémon identifiers including forms', () => {
    expect(pokemonIdentifier('Charizard')).toBe('charizard')
    expect(pokemonIdentifier('  charizard mega x ')).toBe('charizard-mega-x')
    expect(pokemonIdentifier('raichu-alola')).toBe('raichu-alola')
    expect(pokemonIdentifier('6')).toBe('6')
    expect(pokemonIdentifier('../etc/passwd')).toBeNull()
    expect(pokemonIdentifier('')).toBeNull()
    expect(pokemonIdentifier('0')).toBeNull()
  })

  it('parses, deduplicates, and caps compared Pokémon query parameters at 4', () => {
    expect(parseComparedPokemonParam(null)).toEqual([])
    expect(parseComparedPokemonParam('Charizard,blastoise,charizard,venusaur,pikachu,mewtwo')).toEqual([
      'charizard',
      'blastoise',
      'venusaur',
      'pikachu',
    ])
    expect(parseComparedPokemonParam('valid-form,../bad,raichu-alola')).toEqual(['valid-form', 'raichu-alola'])
  })

  it('serializes unique valid Pokémon names up to 4 entries', () => {
    expect(serializeComparedPokemonParam(['charizard', 'blastoise', 'charizard', 'venusaur'])).toBe(
      'charizard,blastoise,venusaur',
    )
    expect(serializeComparedPokemonParam(['', '  '])).toBe('')
  })
})

describe('base stat calculations and highlights', () => {
  const charizard = makePokemon('charizard', [78, 84, 78, 109, 85, 100], [], [0, 0, 0, 3, 0, 0])
  const blastoise = makePokemon('blastoise', [79, 83, 100, 85, 105, 78], [], [0, 0, 0, 0, 3, 0])
  const venusaur = makePokemon('venusaur', [80, 82, 83, 100, 100, 80], [], [0, 0, 0, 2, 1, 0])

  it('reads individual stats, BST, and EV yield', () => {
    expect(getPokemonStatValue(charizard, 'special-attack')).toBe(109)
    expect(getPokemonBaseStatTotal(charizard)).toBe(534)
    expect(getPokemonBaseStatTotal(blastoise)).toBe(530)
    expect(getPokemonBaseStatTotal(venusaur)).toBe(525)
    expect(getPokemonEvYieldList(venusaur)).toEqual([
      { stat: 'special-attack', effort: 2 },
      { stat: 'special-defense', effort: 1 },
    ])
  })

  it('computes highest and lowest indices for each stat and BST', () => {
    const highlights = computeStatHighlights([charizard, blastoise, venusaur])
    expect(highlights.hp.highestIndices).toEqual([2])
    expect(highlights.hp.lowestIndices).toEqual([0])
    expect(highlights['special-attack'].highestIndices).toEqual([0])
    expect(highlights['special-attack'].lowestIndices).toEqual([1])
    expect(highlights.total.highestIndices).toEqual([0])
    expect(highlights.total.lowestIndices).toEqual([2])
  })

  it('omits highlights when all compared values are tied or fewer than 2 Pokémon exist', () => {
    const single = computeStatHighlights([charizard])
    expect(single.hp.highestIndices).toEqual([])
    expect(single.hp.lowestIndices).toEqual([])

    const tied = computeStatHighlights([charizard, charizard])
    expect(tied.hp.highestIndices).toEqual([])
    expect(tied.total.highestIndices).toEqual([])
  })
})

describe('computeDefensiveProfile', () => {
  it('calculates 4x weaknesses, resistances, and immunities for dual types', () => {
    const profile = computeDefensiveProfile(['fire', 'flying'])
    expect(profile.weaknesses).toEqual([
      { type: 'rock', multiplier: 4 },
      { type: 'electric', multiplier: 2 },
      { type: 'water', multiplier: 2 },
    ])
    expect(profile.immunities).toEqual([{ type: 'ground', multiplier: 0 }])
    expect(profile.resistances).toContainEqual({ type: 'bug', multiplier: 0.25 })
    expect(profile.resistances).toContainEqual({ type: 'grass', multiplier: 0.25 })
    expect(profile.multipliers.rock).toBe(4)
    expect(profile.multipliers.ground).toBe(0)
  })
})

describe('computeMoveComparison', () => {
  it('computes common intersection and exclusive learnset moves', () => {
    const a = makePokemon('charizard', [78, 84, 78, 109, 85, 100], ['protect', 'toxic', 'flamethrower', 'air-slash'])
    const b = makePokemon('blastoise', [79, 83, 100, 85, 105, 78], ['protect', 'toxic', 'surf', 'ice-beam'])
    const c = makePokemon('venusaur', [80, 82, 83, 100, 100, 80], ['protect', 'solar-beam', 'sludge-bomb'])

    const result = computeMoveComparison([a, b, c])
    expect(result.commonMoves).toEqual(['protect'])
    expect(result.exclusiveMoves.charizard).toEqual(['air-slash', 'flamethrower'])
    expect(result.exclusiveMoves.blastoise).toEqual(['ice-beam', 'surf'])
    expect(result.exclusiveMoves.venusaur).toEqual(['sludge-bomb', 'solar-beam'])
    expect(result.allCounts).toEqual({ charizard: 4, blastoise: 4, venusaur: 3 })
  })
})

describe('getPokemonComparisonArtwork', () => {
  it('returns shiny artwork when toggled and falls back to normal when unavailable', () => {
    const withShiny = {
      id: 6,
      sprites: {
        front_default: 'https://img.example/6.png',
        front_shiny: 'https://img.example/6-shiny.png',
        other: {
          'official-artwork': {
            front_default: 'https://img.example/art-6.png',
            front_shiny: 'https://img.example/art-6-shiny.png',
          },
        },
      },
    }
    expect(getPokemonComparisonArtwork(withShiny, false)).toEqual({
      src: 'https://img.example/art-6.png',
      hasShiny: true,
    })
    expect(getPokemonComparisonArtwork(withShiny, true)).toEqual({
      src: 'https://img.example/art-6-shiny.png',
      hasShiny: true,
    })

    const withoutShiny = {
      id: 6,
      sprites: {
        front_default: 'https://img.example/6.png',
        front_shiny: null,
      },
    }
    expect(getPokemonComparisonArtwork(withoutShiny, true)).toEqual({
      src: 'https://img.example/6.png',
      hasShiny: false,
    })
  })
})

describe('filterPokemonPickerSuggestions', () => {
  const entries = [
    { name: 'charizard', url: `${API_BASE_URL}/pokemon/6/` },
    { name: 'charizard-mega-x', url: `${API_BASE_URL}/pokemon/10034/` },
    { name: 'charizard-gmax', url: `${API_BASE_URL}/pokemon/10196/` },
    { name: 'raichu', url: `${API_BASE_URL}/pokemon/26/` },
    { name: 'raichu-alola', url: `${API_BASE_URL}/pokemon/10100/` },
  ]

  it('matches special forms using natural aliases like Alolan, Mega, and Gigantamax', () => {
    expect(filterPokemonPickerSuggestions(entries, 'alolan raichu').map((e) => e.name)).toEqual(['raichu-alola'])
    expect(filterPokemonPickerSuggestions(entries, 'mega charizard').map((e) => e.name)).toEqual(['charizard-mega-x'])
    expect(filterPokemonPickerSuggestions(entries, 'gigantamax charizard').map((e) => e.name)).toEqual([
      'charizard-gmax',
    ])
  })

  it('supports numeric search and excludes already selected Pokémon', () => {
    expect(filterPokemonPickerSuggestions(entries, '6').map((e) => e.name)).toEqual(['charizard'])
    expect(filterPokemonPickerSuggestions(entries, 'charizard', new Set(['charizard'])).map((e) => e.name)).toEqual([
      'charizard-mega-x',
      'charizard-gmax',
    ])
  })
})
