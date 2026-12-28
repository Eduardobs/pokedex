import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL, GRAPHQL_API_URL } from '../config/app'
import { clearApiCache } from './api-client'
import {
  classifyEggMoveParents,
  clearEggMoveParentsCache,
  fetchEggMoveParents,
  getEggBreedingStatus,
  intersectEggGroupMoveLearners,
  parseEggMoveParentLearnMethods,
} from './egg-move-parents'

const resource = (endpoint: string, id: number, name: string) => ({
  name,
  url: `${API_BASE_URL}/${endpoint}/${id}/`,
})

function minimalPokemonPayload(id: number, name: string, moveName: string, versionGroup: string, method: string) {
  return {
    id,
    name,
    height: 4,
    weight: 60,
    base_experience: 112,
    order: id,
    is_default: true,
    location_area_encounters: `${API_BASE_URL}/pokemon/${id}/encounters`,
    sprites: { front_default: null, front_shiny: null },
    types: [{ slot: 1, type: resource('type', 13, 'electric') }],
    stats: [
      { base_stat: 35, effort: 0, stat: resource('stat', 1, 'hp') },
      { base_stat: 55, effort: 0, stat: resource('stat', 2, 'attack') },
      { base_stat: 40, effort: 0, stat: resource('stat', 3, 'defense') },
      { base_stat: 50, effort: 0, stat: resource('stat', 4, 'special-attack') },
      { base_stat: 50, effort: 0, stat: resource('stat', 5, 'special-defense') },
      { base_stat: 90, effort: 2, stat: resource('stat', 6, 'speed') },
    ],
    abilities: [{ is_hidden: false, slot: 1, ability: resource('ability', 9, 'static') }],
    moves: [
      {
        move: resource('move', 273, moveName),
        version_group_details: [
          {
            level_learned_at: method === 'level-up' ? 12 : 0,
            move_learn_method: resource('move-learn-method', 1, method),
            version_group: resource('version-group', 25, versionGroup),
          },
        ],
      },
    ],
    species: resource('pokemon-species', id, name),
    forms: [resource('pokemon-form', id, name)],
    game_indices: [],
  }
}

beforeEach(() => {
  clearApiCache()
  clearEggMoveParentsCache()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  clearApiCache()
  clearEggMoveParentsCache()
})

describe('getEggBreedingStatus', () => {
  it('detects Ditto, Undiscovered, Undiscovered baby, and breedable species', () => {
    expect(
      getEggBreedingStatus({ name: 'ditto', egg_groups: [resource('egg-group', 13, 'ditto')], is_baby: false }),
    ).toBe('ditto')
    expect(
      getEggBreedingStatus({ name: 'mewtwo', egg_groups: [resource('egg-group', 15, 'no-eggs')], is_baby: false }),
    ).toBe('undiscovered')
    expect(
      getEggBreedingStatus({
        name: 'unown',
        egg_groups: [resource('egg-group', 15, 'undiscovered')],
        is_baby: false,
      }),
    ).toBe('undiscovered')
    expect(
      getEggBreedingStatus({ name: 'pichu', egg_groups: [resource('egg-group', 15, 'no-eggs')], is_baby: true }),
    ).toBe('undiscovered-baby')
    expect(
      getEggBreedingStatus({
        name: 'pikachu',
        egg_groups: [resource('egg-group', 5, 'ground'), resource('egg-group', 6, 'fairy')],
        is_baby: false,
      }),
    ).toBe('breedable')
  })
})

describe('intersectEggGroupMoveLearners', () => {
  it('intersects multiple Egg Groups with learned_by_pokemon, deduplicates, and excludes self', () => {
    const result = intersectEggGroupMoveLearners({
      currentPokemonName: 'pikachu',
      currentSpeciesName: 'pikachu',
      eggGroups: [
        {
          id: 5,
          name: 'ground',
          pokemon_species: [
            resource('pokemon-species', 25, 'pikachu'),
            resource('pokemon-species', 26, 'raichu'),
            resource('pokemon-species', 133, 'eevee'),
            resource('pokemon-species', 702, 'dedenne'),
          ],
        },
        {
          id: 6,
          name: 'fairy',
          pokemon_species: [
            resource('pokemon-species', 25, 'pikachu'),
            resource('pokemon-species', 35, 'clefairy'),
            resource('pokemon-species', 702, 'dedenne'),
          ],
        },
      ],
      learnedByPokemon: [
        resource('pokemon', 25, 'pikachu'),
        resource('pokemon', 26, 'raichu'),
        resource('pokemon', 35, 'clefairy'),
        resource('pokemon', 702, 'dedenne'),
        resource('pokemon', 150, 'mewtwo'),
      ],
    })

    expect(result).toEqual([
      { id: 26, pokemonName: 'raichu', speciesName: 'raichu', sharedEggGroups: ['ground'] },
      { id: 35, pokemonName: 'clefairy', speciesName: 'clefairy', sharedEggGroups: ['fairy'] },
      { id: 702, pokemonName: 'dedenne', speciesName: 'dedenne', sharedEggGroups: ['ground', 'fairy'] },
    ])
  })

  it('matches default suffixed varieties and breedable regional forms while skipping battle-only forms', () => {
    const result = intersectEggGroupMoveLearners({
      currentPokemonName: 'pikachu',
      currentSpeciesName: 'pikachu',
      eggGroups: [
        {
          id: 5,
          name: 'ground',
          pokemon_species: [
            resource('pokemon-species', 37, 'vulpix'),
            resource('pokemon-species', 678, 'meowstic'),
            resource('pokemon-species', 137, 'porygon'),
          ],
        },
      ],
      learnedByPokemon: [
        resource('pokemon', 37, 'vulpix'),
        resource('pokemon', 10103, 'vulpix-alola'),
        resource('pokemon', 678, 'meowstic-male'),
        resource('pokemon', 10025, 'meowstic-female'),
        resource('pokemon', 474, 'porygon-z'),
        resource('pokemon', 10034, 'vulpix-mega'),
        resource('pokemon', 10199, 'pikachu-gmax'),
      ],
    })

    expect(result.map((entry) => entry.pokemonName)).toEqual([
      'vulpix',
      'meowstic-male',
      'meowstic-female',
      'vulpix-alola',
    ])
  })
})

describe('classifyEggMoveParents', () => {
  it('separates direct parents from egg-only chain parents for the selected version group', () => {
    const candidates = [
      { id: 35, pokemonName: 'clefairy', speciesName: 'clefairy', sharedEggGroups: ['fairy'] },
      { id: 133, pokemonName: 'eevee', speciesName: 'eevee', sharedEggGroups: ['ground'] },
      { id: 176, pokemonName: 'togetic', speciesName: 'togetic', sharedEggGroups: ['fairy'] },
      { id: 702, pokemonName: 'dedenne', speciesName: 'dedenne', sharedEggGroups: ['ground', 'fairy'] },
    ]

    const { directParents, chainParents } = classifyEggMoveParents(
      candidates,
      {
        clefairy: { 'scarlet-violet': ['level-up', 'egg'] },
        eevee: { 'scarlet-violet': ['egg'] },
        togetic: { 'scarlet-violet': ['machine', 'tutor'] },
        dedenne: { 'sword-shield': ['level-up'] },
      },
      'scarlet-violet',
    )

    expect(directParents).toEqual([
      {
        id: 35,
        pokemonName: 'clefairy',
        speciesName: 'clefairy',
        sharedEggGroups: ['fairy'],
        methods: ['level-up'],
        category: 'direct',
      },
      {
        id: 176,
        pokemonName: 'togetic',
        speciesName: 'togetic',
        sharedEggGroups: ['fairy'],
        methods: ['machine', 'tutor'],
        category: 'direct',
      },
    ])
    expect(chainParents).toEqual([
      {
        id: 133,
        pokemonName: 'eevee',
        speciesName: 'eevee',
        sharedEggGroups: ['ground'],
        methods: ['egg'],
        category: 'chain',
      },
    ])
  })
})

describe('parseEggMoveParentLearnMethods', () => {
  it('validates GraphQL payloads and rejects errors or unexpected pokemon names', () => {
    const parsed = parseEggMoveParentLearnMethods(
      {
        data: {
          pokemon: [
            {
              id: 35,
              name: 'clefairy',
              pokemonmoves: [
                { movelearnmethod: { name: 'level-up' }, versiongroup: { name: 'scarlet-violet' } },
                { movelearnmethod: { name: 'level-up' }, versiongroup: { name: 'scarlet-violet' } },
              ],
            },
          ],
        },
      },
      ['clefairy'],
    )
    expect(parsed).toEqual({ clefairy: { 'scarlet-violet': ['level-up'] } })

    expect(() => parseEggMoveParentLearnMethods({ errors: [{ message: 'failed' }], data: null }, ['clefairy'])).toThrow(
      /invalid egg move parent/i,
    )
    expect(() =>
      parseEggMoveParentLearnMethods({ data: { pokemon: [{ id: 1, name: 'unexpected', pokemonmoves: [] }] } }, [
        'clefairy',
      ]),
    ).toThrow(/invalid egg move parent/i)
  })
})

describe('fetchEggMoveParents', () => {
  it('short-circuits without network requests for Undiscovered and Ditto species', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const undiscovered = await fetchEggMoveParents({
      moveName: 'wish',
      versionGroup: 'scarlet-violet',
      currentPokemonName: 'pichu',
      species: { name: 'pichu', egg_groups: [resource('egg-group', 15, 'no-eggs')], is_baby: true },
    })
    const ditto = await fetchEggMoveParents({
      moveName: 'wish',
      versionGroup: 'scarlet-violet',
      currentPokemonName: 'ditto',
      species: { name: 'ditto', egg_groups: [resource('egg-group', 13, 'ditto')], is_baby: false },
    })

    expect(undiscovered.status).toBe('undiscovered-baby')
    expect(ditto.status).toBe('ditto')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('intersects egg-group and move learners, classifies via GraphQL, and caches results', async () => {
    const fetchMock = vi.fn((input: string | URL | Request) => {
      const url = String(input)
      if (url === `${API_BASE_URL}/move/wish`) {
        return Promise.resolve(
          Response.json({
            id: 273,
            name: 'wish',
            learned_by_pokemon: [
              resource('pokemon', 25, 'pikachu'),
              resource('pokemon', 35, 'clefairy'),
              resource('pokemon', 133, 'eevee'),
            ],
          }),
        )
      }
      if (url === `${API_BASE_URL}/egg-group/ground`) {
        return Promise.resolve(
          Response.json({
            id: 5,
            name: 'ground',
            pokemon_species: [resource('pokemon-species', 25, 'pikachu'), resource('pokemon-species', 133, 'eevee')],
          }),
        )
      }
      if (url === `${API_BASE_URL}/egg-group/fairy`) {
        return Promise.resolve(
          Response.json({
            id: 6,
            name: 'fairy',
            pokemon_species: [resource('pokemon-species', 25, 'pikachu'), resource('pokemon-species', 35, 'clefairy')],
          }),
        )
      }
      if (url === GRAPHQL_API_URL) {
        return Promise.resolve(
          Response.json({
            data: {
              pokemon: [
                {
                  id: 35,
                  name: 'clefairy',
                  pokemonmoves: [{ movelearnmethod: { name: 'level-up' }, versiongroup: { name: 'scarlet-violet' } }],
                },
                {
                  id: 133,
                  name: 'eevee',
                  pokemonmoves: [{ movelearnmethod: { name: 'egg' }, versiongroup: { name: 'scarlet-violet' } }],
                },
              ],
            },
          }),
        )
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`))
    })
    vi.stubGlobal('fetch', fetchMock)

    const species = {
      name: 'pikachu',
      egg_groups: [resource('egg-group', 5, 'ground'), resource('egg-group', 6, 'fairy')],
      is_baby: false,
    }

    const first = await fetchEggMoveParents({
      moveName: 'wish',
      versionGroup: 'scarlet-violet',
      currentPokemonName: 'pikachu',
      species,
    })

    expect(first.status).toBe('breedable')
    expect(first.methodDataSource).toBe('graphql')
    expect(first.directParents.map((entry) => entry.pokemonName)).toEqual(['clefairy'])
    expect(first.chainParents.map((entry) => entry.pokemonName)).toEqual(['eevee'])
    expect(fetchMock).toHaveBeenCalledTimes(4)

    // Second call hits in-memory caches for REST + GraphQL without any extra network calls.
    const second = await fetchEggMoveParents({
      moveName: 'wish',
      versionGroup: 'scarlet-violet',
      currentPokemonName: 'pikachu',
      species,
    })
    expect(second.directParents.map((entry) => entry.pokemonName)).toEqual(['clefairy'])
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  it('falls back to REST pokemon details when GraphQL is unavailable', async () => {
    const fetchMock = vi.fn((input: string | URL | Request) => {
      const url = String(input)
      if (url === `${API_BASE_URL}/move/wish`) {
        return Promise.resolve(
          Response.json({
            id: 273,
            name: 'wish',
            learned_by_pokemon: [resource('pokemon', 35, 'clefairy'), resource('pokemon', 133, 'eevee')],
          }),
        )
      }
      if (url === `${API_BASE_URL}/egg-group/ground`) {
        return Promise.resolve(
          Response.json({
            id: 5,
            name: 'ground',
            pokemon_species: [resource('pokemon-species', 133, 'eevee')],
          }),
        )
      }
      if (url === `${API_BASE_URL}/egg-group/fairy`) {
        return Promise.resolve(
          Response.json({
            id: 6,
            name: 'fairy',
            pokemon_species: [resource('pokemon-species', 35, 'clefairy')],
          }),
        )
      }
      if (url === GRAPHQL_API_URL) {
        return Promise.resolve(new Response('{}', { status: 503 }))
      }
      if (url === `${API_BASE_URL}/pokemon/clefairy`) {
        return Promise.resolve(
          Response.json(minimalPokemonPayload(35, 'clefairy', 'wish', 'scarlet-violet', 'level-up')),
        )
      }
      if (url === `${API_BASE_URL}/pokemon/eevee`) {
        return Promise.resolve(Response.json(minimalPokemonPayload(133, 'eevee', 'wish', 'scarlet-violet', 'egg')))
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`))
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await fetchEggMoveParents({
      moveName: 'wish',
      versionGroup: 'scarlet-violet',
      currentPokemonName: 'pikachu',
      species: {
        name: 'pikachu',
        egg_groups: [resource('egg-group', 5, 'ground'), resource('egg-group', 6, 'fairy')],
        is_baby: false,
      },
    })

    expect(result.methodDataSource).toBe('rest')
    expect(result.directParents.map((entry) => entry.pokemonName)).toEqual(['clefairy'])
    expect(result.chainParents.map((entry) => entry.pokemonName)).toEqual(['eevee'])
  })
})
