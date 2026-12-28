import { describe, expect, it, vi } from 'vitest'
import { messages } from '../i18n/messages'
import type { Language, Translate } from '../i18n/types'
import {
  filterPokemonCatalogMetadata,
  formatPokemonSortMetric,
  matchesGenderRatioFilter,
  pokemonSearchSuggestions,
} from './pokemon-directory'
import type { PokemonSortDetails } from './pokemon-sort'

function createTranslator(language: Language): Translate {
  return (key, values) => {
    const template = messages[language][key] ?? key
    return values
      ? template.replace(/\{(\w+)\}/g, (_, token: string) => String(values[token] ?? `{${token}}`))
      : template
  }
}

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

describe('EV yield and gender ratio filtering', () => {
  const makeDetail = (efforts: Partial<Record<string, number>>, genderRate: number | null): PokemonSortDetails => ({
    stats: ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed'].map((name) => ({
      base_stat: 50,
      effort: efforts[name] ?? 0,
      stat: { name, url: '' },
    })),
    genderRate,
  })

  const entries = [
    { name: 'pikachu' },
    { name: 'chansey' },
    { name: 'nidoking' },
    { name: 'ditto' },
    { name: 'missing' },
  ]
  const sortDetails: Record<string, PokemonSortDetails> = {
    pikachu: makeDetail({ speed: 2 }, 4),
    chansey: makeDetail({ hp: 2 }, 8),
    nidoking: makeDetail({ attack: 3 }, 0),
    ditto: makeDetail({ hp: 1 }, -1),
    missing: makeDetail({}, null),
  }

  const base = {
    region: 'all' as const,
    regionDetails: null,
    legendary: false,
    mythical: false,
    baby: false,
    rarityDetails: null,
    sortDetails,
  }

  it('filters by EV yield stat and requires loaded sortDetails', () => {
    expect(filterPokemonCatalogMetadata(entries, { ...base, evYield: 'speed' })).toEqual([{ name: 'pikachu' }])
    expect(filterPokemonCatalogMetadata(entries, { ...base, evYield: 'hp' })).toEqual([
      { name: 'chansey' },
      { name: 'ditto' },
    ])
    expect(filterPokemonCatalogMetadata(entries, { ...base, evYield: 'speed', sortDetails: null })).toEqual([])
  })

  it('filters by gender ratio category and excludes missing gender rates', () => {
    expect(filterPokemonCatalogMetadata(entries, { ...base, genderRatio: 'balanced' })).toEqual([{ name: 'pikachu' }])
    expect(filterPokemonCatalogMetadata(entries, { ...base, genderRatio: 'female-only' })).toEqual([
      { name: 'chansey' },
    ])
    expect(filterPokemonCatalogMetadata(entries, { ...base, genderRatio: 'male-only' })).toEqual([{ name: 'nidoking' }])
    expect(filterPokemonCatalogMetadata(entries, { ...base, genderRatio: 'genderless' })).toEqual([{ name: 'ditto' }])
    expect(matchesGenderRatioFilter(1, 'male-skewed')).toBe(true)
    expect(matchesGenderRatioFilter(6, 'female-skewed')).toBe(true)
    expect(matchesGenderRatioFilter(null, 'genderless')).toBe(false)
  })
})

describe('formatPokemonSortMetric', () => {
  it('formats localized metrics and displays an em dash for missing values', () => {
    const tPt = createTranslator('pt-BR')
    const tEn = createTranslator('en')
    const tEs = createTranslator('es')

    expect(formatPokemonSortMetric('weight', 1205, tPt, 'pt-BR')).toEqual({ label: 'Peso', value: '120,5 kg' })
    expect(formatPokemonSortMetric('height', 17, tEn, 'en')).toEqual({ label: 'Height', value: '1.7 m' })
    expect(formatPokemonSortMetric('capture-rate', 45, tPt, 'pt-BR')).toEqual({ label: 'Captura', value: '45' })
    expect(formatPokemonSortMetric('base-happiness', 70, tEs, 'es')).toEqual({ label: 'Felicidad', value: '70' })
    expect(formatPokemonSortMetric('base-experience', undefined, tPt, 'pt-BR')).toEqual({
      label: 'Exp. base',
      value: '—',
    })
    expect(formatPokemonSortMetric('ev-speed', 2, tPt, 'pt-BR')).toEqual({ label: 'EV', value: '+2 Vel' })
    expect(formatPokemonSortMetric('ev-speed', 2, tEn, 'en')).toEqual({ label: 'EV', value: '+2 Spe' })
    expect(formatPokemonSortMetric('ev-total', 3, tPt, 'pt-BR')).toEqual({ label: 'EV total', value: '+3' })
    expect(formatPokemonSortMetric('gender-ratio', -1, tPt, 'pt-BR')).toEqual({ label: 'Gênero', value: 'Sem gênero' })
    expect(formatPokemonSortMetric('gender-ratio', 1, tPt, 'pt-BR')).toEqual({
      label: 'Gênero',
      value: '87,5% ♂ / 12,5% ♀',
    })
    expect(formatPokemonSortMetric('gender-ratio', undefined, tEn, 'en')).toEqual({ label: 'Gender', value: '—' })
    expect(formatPokemonSortMetric('number', 1, tPt, 'pt-BR')).toBeUndefined()
  })
})
