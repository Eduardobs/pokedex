import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL, GRAPHQL_API_URL } from '../config/app'
import { ApiError, clearApiCache } from './api-client'
import {
  clearGenderDifferenceCaches,
  fetchGenderDifferenceCatalog,
  fetchGenderSpriteBatch,
  filterGenderDifferenceEntries,
  generationRoman,
  parseGenderDifferenceCatalog,
  parsePokemonSpritePayload,
  resolveGenderComparisonSprites,
  sortGenderDifferenceEntries,
  type GenderDifferenceEntry,
} from './gender-differences'

const SPRITE_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon'

afterEach(() => {
  clearGenderDifferenceCaches()
  clearApiCache()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('gender-differences domain helpers', () => {
  it('prefers high-resolution HOME sprites when both male and female are available', () => {
    const resolved = resolveGenderComparisonSprites(
      {
        front_default: `${SPRITE_BASE}/25.png`,
        front_female: `${SPRITE_BASE}/female/25.png`,
        front_shiny: `${SPRITE_BASE}/shiny/25.png`,
        front_shiny_female: `${SPRITE_BASE}/shiny/female/25.png`,
        other: {
          home: {
            front_default: `${SPRITE_BASE}/other/home/25.png`,
            front_female: `${SPRITE_BASE}/other/home/female/25.png`,
            front_shiny: `${SPRITE_BASE}/other/home/shiny/25.png`,
            front_shiny_female: `${SPRITE_BASE}/other/home/shiny/female/25.png`,
          },
        },
      },
      false,
    )

    expect(resolved).toEqual({
      source: 'home',
      maleUrl: `${SPRITE_BASE}/other/home/25.png`,
      femaleUrl: `${SPRITE_BASE}/other/home/female/25.png`,
      isGameSpriteFallback: false,
      isBackView: false,
      femaleUnavailable: false,
      hasShinyVariant: true,
    })
  })

  it('falls back explicitly to standard game sprites when high-resolution female artwork is unavailable', () => {
    const resolved = resolveGenderComparisonSprites(
      {
        front_default: `${SPRITE_BASE}/445.png`,
        front_female: `${SPRITE_BASE}/female/445.png`,
        front_shiny: `${SPRITE_BASE}/shiny/445.png`,
        front_shiny_female: `${SPRITE_BASE}/shiny/female/445.png`,
        other: {
          home: {
            front_default: `${SPRITE_BASE}/other/home/445.png`,
            front_female: null,
            front_shiny: `${SPRITE_BASE}/other/home/shiny/445.png`,
            front_shiny_female: null,
          },
        },
      },
      true,
    )

    expect(resolved).toEqual({
      source: 'game-sprite',
      maleUrl: `${SPRITE_BASE}/shiny/445.png`,
      femaleUrl: `${SPRITE_BASE}/shiny/female/445.png`,
      isGameSpriteFallback: true,
      isBackView: false,
      femaleUnavailable: false,
      hasShinyVariant: true,
    })
  })

  it('skips broken identical HOME female renders (e.g. Wobbuffet #202) and falls back to game sprites', () => {
    const resolved = resolveGenderComparisonSprites(
      {
        front_default: `${SPRITE_BASE}/202.png`,
        front_female: `${SPRITE_BASE}/female/202.png`,
        front_shiny: `${SPRITE_BASE}/shiny/202.png`,
        front_shiny_female: `${SPRITE_BASE}/shiny/female/202.png`,
        other: {
          home: {
            front_default: `${SPRITE_BASE}/other/home/202.png`,
            front_female: `${SPRITE_BASE}/other/home/female/202.png`,
            front_shiny: `${SPRITE_BASE}/other/home/shiny/202.png`,
            front_shiny_female: `${SPRITE_BASE}/other/home/shiny/female/202.png`,
          },
        },
      },
      false,
      202,
    )

    expect(resolved).toEqual({
      source: 'game-sprite',
      maleUrl: `${SPRITE_BASE}/202.png`,
      femaleUrl: `${SPRITE_BASE}/female/202.png`,
      isGameSpriteFallback: true,
      isBackView: false,
      femaleUnavailable: false,
      hasShinyVariant: true,
    })
  })

  it('uses back game sprites for species whose visual difference is only on the back (e.g. Buizel #418)', () => {
    const resolved = resolveGenderComparisonSprites(
      {
        front_default: `${SPRITE_BASE}/418.png`,
        front_female: `${SPRITE_BASE}/female/418.png`,
        front_shiny: `${SPRITE_BASE}/shiny/418.png`,
        front_shiny_female: `${SPRITE_BASE}/shiny/female/418.png`,
        back_default: `${SPRITE_BASE}/back/418.png`,
        back_female: `${SPRITE_BASE}/back/female/418.png`,
        back_shiny: `${SPRITE_BASE}/back/shiny/418.png`,
        back_shiny_female: `${SPRITE_BASE}/back/shiny/female/418.png`,
        other: {
          home: {
            front_default: `${SPRITE_BASE}/other/home/418.png`,
            front_female: `${SPRITE_BASE}/other/home/female/418.png`,
            front_shiny: `${SPRITE_BASE}/other/home/shiny/418.png`,
            front_shiny_female: `${SPRITE_BASE}/other/home/shiny/female/418.png`,
          },
        },
      },
      false,
      418,
    )

    expect(resolved).toEqual({
      source: 'game-back-sprite',
      maleUrl: `${SPRITE_BASE}/back/418.png`,
      femaleUrl: `${SPRITE_BASE}/back/female/418.png`,
      isGameSpriteFallback: true,
      isBackView: true,
      femaleUnavailable: false,
      hasShinyVariant: true,
    })
  })

  it('never substitutes the male sprite when no female sprite exists', () => {
    const resolved = resolveGenderComparisonSprites(
      {
        front_default: `${SPRITE_BASE}/10033.png`,
        front_female: null,
        front_shiny: `${SPRITE_BASE}/shiny/10033.png`,
        front_shiny_female: null,
        other: {
          'official-artwork': {
            front_default: `${SPRITE_BASE}/other/official-artwork/10033.png`,
            front_shiny: `${SPRITE_BASE}/other/official-artwork/shiny/10033.png`,
          },
        },
      },
      false,
    )

    expect(resolved.source).toBe('male-only')
    expect(resolved.maleUrl).toBe(`${SPRITE_BASE}/other/official-artwork/10033.png`)
    expect(resolved.femaleUrl).toBeNull()
    expect(resolved.femaleUnavailable).toBe(true)
    expect(resolved.isGameSpriteFallback).toBe(false)
  })

  it('rejects untrusted sprite URLs outside the CSP-allowed PokeAPI sprites host', () => {
    const parsed = parsePokemonSpritePayload({
      sprites: {
        front_default: `${SPRITE_BASE}/25.png`,
        front_female: 'https://evil.example.com/female/25.png',
        front_shiny: null,
        front_shiny_female: 'javascript:alert(1)',
        other: {
          home: {
            front_default: 'https://raw.githubusercontent.com/other-org/sprites/25.png',
            front_female: `${SPRITE_BASE}/other/home/female/25.png?cache=1`,
            front_shiny: null,
            front_shiny_female: null,
          },
        },
      },
    })

    expect(parsed.front_default).toBe(`${SPRITE_BASE}/25.png`)
    expect(parsed.front_female).toBeNull()
    expect(parsed.front_shiny_female).toBeNull()
    expect(parsed.other?.home?.front_default).toBeNull()
    expect(parsed.other?.home?.front_female).toBeNull()
  })

  it('parses valid GraphQL catalog payloads and rejects malformed responses', () => {
    const entries = parseGenderDifferenceCatalog({
      data: {
        pokemonspecies: [
          {
            id: 25,
            name: 'pikachu',
            generation: { name: 'generation-i' },
            pokemons: [{ id: 25, name: 'pikachu', pokemontypes: [{ slot: 1, type: { name: 'electric' } }] }],
          },
          {
            id: 678,
            name: 'meowstic',
            generation: { name: 'generation-vi' },
            pokemons: [{ id: 678, name: 'meowstic-male', pokemontypes: [{ slot: 1, type: { name: 'psychic' } }] }],
          },
        ],
      },
    })

    expect(entries).toEqual([
      {
        id: 25,
        speciesName: 'pikachu',
        pokemonId: 25,
        pokemonName: 'pikachu',
        generation: 'generation-i',
        region: 'kanto',
        types: ['electric'],
      },
      {
        id: 678,
        speciesName: 'meowstic',
        pokemonId: 678,
        pokemonName: 'meowstic-male',
        generation: 'generation-vi',
        region: 'kalos',
        types: ['psychic'],
      },
    ])

    expect(() => parseGenderDifferenceCatalog({ errors: [{ message: 'boom' }] })).toThrow(ApiError)
    expect(() => parseGenderDifferenceCatalog({ data: { pokemonspecies: [{ id: 0 }] } })).toThrow(ApiError)
    expect(generationRoman('generation-iv')).toBe('IV')
  })

  it('filters by query, type, and region and sorts by number or name', () => {
    const entries: GenderDifferenceEntry[] = [
      {
        id: 25,
        speciesName: 'pikachu',
        pokemonId: 25,
        pokemonName: 'pikachu',
        generation: 'generation-i',
        region: 'kanto',
        types: ['electric'],
      },
      {
        id: 3,
        speciesName: 'venusaur',
        pokemonId: 3,
        pokemonName: 'venusaur',
        generation: 'generation-i',
        region: 'kanto',
        types: ['grass', 'poison'],
      },
      {
        id: 445,
        speciesName: 'garchomp',
        pokemonId: 445,
        pokemonName: 'garchomp',
        generation: 'generation-iv',
        region: 'sinnoh',
        types: ['dragon', 'ground'],
      },
    ]

    expect(filterGenderDifferenceEntries(entries, { query: '#25', type: 'all', region: 'all' })).toHaveLength(1)
    expect(filterGenderDifferenceEntries(entries, { query: '', type: 'dragon', region: 'sinnoh' })).toEqual([
      entries[2],
    ])
    expect(sortGenderDifferenceEntries(entries, 'number', 'asc', 'en').map((item) => item.id)).toEqual([3, 25, 445])
    expect(sortGenderDifferenceEntries(entries, 'name', 'asc', 'en').map((item) => item.speciesName)).toEqual([
      'garchomp',
      'pikachu',
      'venusaur',
    ])
    expect(sortGenderDifferenceEntries(entries, 'name', 'desc', 'en').map((item) => item.speciesName)).toEqual([
      'venusaur',
      'pikachu',
      'garchomp',
    ])
  })

  it('fetches, caches, and batches catalog and sprite data safely', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url === GRAPHQL_API_URL) {
        return new Response(
          JSON.stringify({
            data: {
              pokemonspecies: [
                {
                  id: 25,
                  name: 'pikachu',
                  generation: { name: 'generation-i' },
                  pokemons: [{ id: 25, name: 'pikachu', pokemontypes: [{ slot: 1, type: { name: 'electric' } }] }],
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (url === `${API_BASE_URL}/pokemon/pikachu`) {
        return new Response(
          JSON.stringify({
            sprites: {
              front_default: `${SPRITE_BASE}/25.png`,
              front_female: `${SPRITE_BASE}/female/25.png`,
              front_shiny: `${SPRITE_BASE}/shiny/25.png`,
              front_shiny_female: `${SPRITE_BASE}/shiny/female/25.png`,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const first = await fetchGenderDifferenceCatalog()
    const second = await fetchGenderDifferenceCatalog()
    expect(first).toHaveLength(1)
    expect(second).toBe(first)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const sprites = await fetchGenderSpriteBatch(['pikachu'])
    expect(sprites.pikachu.front_female).toBe(`${SPRITE_BASE}/female/25.png`)
    expect(fetchMock).toHaveBeenCalledTimes(2)

    await fetchGenderSpriteBatch(['pikachu'])
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
