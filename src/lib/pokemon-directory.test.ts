import { describe, expect, it, vi } from 'vitest'
import { filterPokemonCatalogMetadata, pokemonSearchSuggestions } from './pokemon-directory'

const pokemon = [
  { id: 6, name: 'charizard-mega-x' },
  { id: 12, name: 'butterfree-gmax' },
  { id: 26, name: 'raichu-alola' },
]

describe('filterPokemonCatalogMetadata', () => {
  it('combines region and rarity filters without discarding the original entries', () => {
    expect(
      filterPokemonCatalogMetadata(pokemon, {
        region: 'kanto',
        regionDetails: {
          'charizard-mega-x': 'kanto',
          'butterfree-gmax': 'kanto',
          'raichu-alola': 'alola',
        },
        legendary: true,
        mythical: false,
        baby: false,
        rarityDetails: {
          'charizard-mega-x': { isLegendary: true, isMythical: false, isBaby: false },
          'butterfree-gmax': { isLegendary: false, isMythical: false, isBaby: false },
        },
      }),
    ).toEqual([pokemon[0]])
    expect(pokemon).toHaveLength(3)
  })

  it('combines baby and legendary selections while intersecting the region', () => {
    const entries = [{ name: 'pichu' }, { name: 'cleffa' }, { name: 'raikou' }, { name: 'pikachu' }]
    const filters = {
      region: 'johto' as const,
      regionDetails: { pichu: 'johto' as const, cleffa: 'johto' as const, raikou: 'johto' as const },
      legendary: false,
      mythical: false,
      baby: true,
      rarityDetails: {
        pichu: { isLegendary: false, isMythical: false, isBaby: true },
        cleffa: { isLegendary: false, isMythical: false, isBaby: true },
        raikou: { isLegendary: true, isMythical: false, isBaby: false },
      },
    }
    expect(filterPokemonCatalogMetadata(entries, filters)).toEqual(entries.slice(0, 2))
    expect(filterPokemonCatalogMetadata(entries, { ...filters, legendary: true })).toEqual(entries.slice(0, 3))
    expect(filterPokemonCatalogMetadata(entries, { ...filters, region: 'kanto' })).toEqual([])
    expect(filterPokemonCatalogMetadata(entries, { ...filters, rarityDetails: null })).toEqual([])
  })

  it('returns no speculative matches while required metadata is unavailable', () => {
    expect(
      filterPokemonCatalogMetadata(pokemon, {
        region: 'kanto',
        regionDetails: null,
        legendary: false,
        mythical: false,
        baby: false,
        rarityDetails: null,
      }),
    ).toEqual([])
  })

  it('combines special groups with region and rarity filters', () => {
    const entries = [
      { name: 'bulbasaur' },
      { name: 'sprigatito' },
      { name: 'koraidon' },
      { name: 'great-tusk' },
      { name: 'iron-treads' },
      { name: 'dragonite' },
    ]
    const base = {
      region: 'all' as const,
      regionDetails: {
        bulbasaur: 'kanto' as const,
        sprigatito: 'paldea' as const,
        koraidon: 'paldea' as const,
        'great-tusk': 'paldea' as const,
        'iron-treads': 'paldea' as const,
        dragonite: 'kanto' as const,
      },
      legendary: false,
      mythical: false,
      baby: false,
      rarityDetails: {
        koraidon: { isLegendary: true, isMythical: false, isBaby: false },
      },
    }

    expect(filterPokemonCatalogMetadata(entries, { ...base, group: 'starter' })).toEqual([
      { name: 'bulbasaur' },
      { name: 'sprigatito' },
    ])
    expect(filterPokemonCatalogMetadata(entries, { ...base, group: 'starter', region: 'kanto' })).toEqual([
      { name: 'bulbasaur' },
    ])
    expect(filterPokemonCatalogMetadata(entries, { ...base, group: 'paradox' })).toEqual([
      { name: 'koraidon' },
      { name: 'great-tusk' },
      { name: 'iron-treads' },
    ])
    expect(filterPokemonCatalogMetadata(entries, { ...base, group: 'paradox-past' })).toEqual([
      { name: 'koraidon' },
      { name: 'great-tusk' },
    ])
    expect(filterPokemonCatalogMetadata(entries, { ...base, group: 'paradox-past', legendary: true })).toEqual([
      { name: 'koraidon' },
    ])
    expect(filterPokemonCatalogMetadata(entries, { ...base, group: 'pseudo-legendary' })).toEqual([
      { name: 'dragonite' },
    ])
  })
})

describe('pokemonSearchSuggestions', () => {
  it('matches alternate labels, prioritizes names that start with the query and applies a limit', () => {
    expect(
      pokemonSearchSuggestions(
        pokemon,
        'raI',
        (entry) => [entry.name, entry.name === 'charizard-mega-x' ? 'Raio X' : ''],
        2,
      ).map(({ name }) => name),
    ).toEqual(['raichu-alola', 'charizard-mega-x'])
  })

  it('normalizes names a bounded number of times while ranking a large directory', () => {
    const entries = Array.from({ length: 1350 }, (_, index) => ({
      id: (index * 719) % 1350,
      name: `${index % 3 ? 'mega-pokemon' : 'pokemon'}-${index}`,
    }))
    const normalize = vi.spyOn(String.prototype, 'normalize')
    try {
      const suggestions = pokemonSearchSuggestions(entries, 'pokemon')
      expect(suggestions.map(({ id }) => id)).toEqual([0, 3, 6, 9, 12, 15, 18])
      expect(suggestions.every((entry) => entries.includes(entry))).toBe(true)
      expect(normalize.mock.calls.length).toBeLessThanOrEqual(entries.length * 2 + 1)
    } finally {
      normalize.mockRestore()
    }
  })

  it('does not suggest entries for empty or numeric-only queries', () => {
    expect(pokemonSearchSuggestions(pokemon, '')).toEqual([])
    expect(pokemonSearchSuggestions(pokemon, '26')).toEqual([])
  })
})
