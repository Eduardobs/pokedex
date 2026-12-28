import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '../config/app'
import type { EvolutionChain, EvolutionNode } from '../types'
import { ApiError } from './api-client'
import {
  buildCompactEvolutionRoots,
  fetchEvolutionChainsBatch,
  filterAndSortEvolutionFamilies,
  MAX_EVOLUTION_CHAIN_BATCH_SIZE,
  parsePokemonEvolutionIndex,
  pruneEvolutionRootsToMatches,
} from './evolution-line-catalog'

const makeNode = (name: string, id: number, evolves_to: EvolutionNode[] = []): EvolutionNode => ({
  is_baby: name === 'pichu',
  species: { name, url: `${API_BASE_URL}/pokemon-species/${id}/` },
  evolves_to,
  evolution_details: [],
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.resetModules()
})

describe('evolution-line-catalog', () => {
  const samplePayload = {
    data: {
      pokemonspecies: [
        {
          id: 25,
          name: 'pikachu',
          evolution_chain_id: 10,
          pokemons: [{ id: 25, name: 'pikachu' }],
        },
        {
          id: 26,
          name: 'raichu',
          evolution_chain_id: 10,
          pokemons: [
            { id: 26, name: 'raichu' },
            { id: 10100, name: 'raichu-alola' },
          ],
        },
        {
          id: 172,
          name: 'pichu',
          evolution_chain_id: 10,
          pokemons: [{ id: 172, name: 'pichu' }],
        },
        {
          id: 133,
          name: 'eevee',
          evolution_chain_id: 67,
          pokemons: [{ id: 133, name: 'eevee' }],
        },
        {
          id: 134,
          name: 'vaporeon',
          evolution_chain_id: 67,
          pokemons: [{ id: 134, name: 'vaporeon' }],
        },
        {
          id: 132,
          name: 'ditto',
          evolution_chain_id: null,
          pokemons: [{ id: 132, name: 'ditto' }],
        },
      ],
    },
  }

  it('parses and groups species by evolution chain ID ordered by lowest national number', () => {
    const index = parsePokemonEvolutionIndex(samplePayload)
    expect(index.families.map((family) => [family.key, family.minSpeciesId, family.leadSpeciesName])).toEqual([
      ['chain-10', 25, 'pikachu'],
      ['species-132', 132, 'ditto'],
      ['chain-67', 133, 'eevee'],
    ])
    expect(index.pokemonIdByName['raichu-alola']).toBe(10100)
    expect(index.familyKeyByPokemon['pichu']).toBe('chain-10')
  })

  it('rejects malformed payloads, GraphQL errors, and duplicate species or varieties', () => {
    expect(() => parsePokemonEvolutionIndex({ errors: [{ message: 'fail' }], data: samplePayload.data })).toThrow(
      ApiError,
    )
    expect(() => parsePokemonEvolutionIndex({ data: { pokemonspecies: [] } })).toThrow(ApiError)
    expect(() =>
      parsePokemonEvolutionIndex({
        data: {
          pokemonspecies: [
            { id: 1, name: '__proto__', evolution_chain_id: 1, pokemons: [{ id: 1, name: 'bulbasaur' }] },
          ],
        },
      }),
    ).toThrow(ApiError)
    expect(() =>
      parsePokemonEvolutionIndex({
        data: {
          pokemonspecies: [
            { id: 1, name: 'bulbasaur', evolution_chain_id: 1, pokemons: [{ id: 1, name: 'bulbasaur' }] },
            { id: 1, name: 'ivysaur', evolution_chain_id: 1, pokemons: [{ id: 2, name: 'ivysaur' }] },
          ],
        },
      }),
    ).toThrow(ApiError)
  })

  it('filters families with active matches and sorts by number, name, or stat metric', () => {
    const index = parsePokemonEvolutionIndex(samplePayload)
    const catalogNames = new Set(['pichu', 'pikachu', 'raichu', 'raichu-alola', 'ditto', 'eevee', 'vaporeon'])

    const filtered = filterAndSortEvolutionFamilies({
      families: index.families,
      catalogNames,
      matchedNames: new Set(['raichu-alola']),
      hasFilter: true,
      sort: 'number',
      direction: 'asc',
      details: {},
      locale: 'en',
    })
    expect(filtered).toHaveLength(1)
    expect(filtered[0].family.key).toBe('chain-10')
    expect([...filtered[0].matchedNames]).toEqual(['raichu-alola'])

    const byNameDesc = filterAndSortEvolutionFamilies({
      families: index.families,
      catalogNames,
      matchedNames: catalogNames,
      hasFilter: false,
      sort: 'name',
      direction: 'desc',
      details: {},
      locale: 'en',
    })
    expect(byNameDesc.map((item) => item.family.leadSpeciesName)).toEqual(['pikachu', 'eevee', 'ditto'])

    const makeStats = (hp: number) => ({
      stats: [
        { base_stat: hp, effort: 0, stat: { name: 'hp', url: '' } },
        { base_stat: 50, effort: 0, stat: { name: 'attack', url: '' } },
        { base_stat: 50, effort: 0, stat: { name: 'defense', url: '' } },
        { base_stat: 50, effort: 0, stat: { name: 'special-attack', url: '' } },
        { base_stat: 50, effort: 0, stat: { name: 'special-defense', url: '' } },
        { base_stat: 50, effort: 0, stat: { name: 'speed', url: '' } },
      ],
    })
    const byHpDesc = filterAndSortEvolutionFamilies({
      families: index.families,
      catalogNames,
      matchedNames: catalogNames,
      hasFilter: false,
      sort: 'hp',
      direction: 'desc',
      details: {
        vaporeon: makeStats(130),
        raichu: makeStats(60),
        ditto: makeStats(48),
      },
      locale: 'en',
    })
    expect(byHpDesc.map((item) => [item.family.key, item.sortMetricValue])).toEqual([
      ['chain-67', 130],
      ['chain-10', 60],
      ['species-132', 48],
    ])
  })

  it('expands regional varieties and prunes to matching nodes only when requested', () => {
    const index = parsePokemonEvolutionIndex(samplePayload)
    const family = index.families[0]
    const chain: EvolutionChain = {
      id: 10,
      baby_trigger_item: null,
      chain: makeNode('pichu', 172, [makeNode('pikachu', 25, [makeNode('raichu', 26)])]),
    }

    const roots = buildCompactEvolutionRoots(chain, family)
    expect(roots).toHaveLength(1)
    expect(roots[0].evolves_to[0].evolves_to.map((node) => node.variety)).toEqual(['raichu', 'raichu-alola'])

    const pruned = pruneEvolutionRootsToMatches(roots, new Set(['raichu-alola']))
    expect(pruned.map((node) => node.variety)).toEqual(['raichu-alola'])
  })

  it('rejects oversized or invalid chain batches and caches REST chain fetches', async () => {
    const oversized = Array.from({ length: MAX_EVOLUTION_CHAIN_BATCH_SIZE + 1 }, (_, i) => i + 1)
    await expect(fetchEvolutionChainsBatch(oversized)).rejects.toThrow(ApiError)
    await expect(fetchEvolutionChainsBatch([0])).rejects.toThrow(ApiError)

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({
        id: 10,
        baby_trigger_item: null,
        chain: makeNode('pichu', 172, [makeNode('pikachu', 25, [makeNode('raichu', 26)])]),
      }),
    )

    const { fetchEvolutionChainsBatch: freshFetch } = await import('./evolution-line-catalog')
    const first = await freshFetch([10])
    const second = await freshFetch([10])
    expect(first[10].id).toBe(10)
    expect(second[10].id).toBe(10)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
