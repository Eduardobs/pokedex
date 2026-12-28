import { describe, expect, it, vi } from 'vitest'
import type { PokemonListItem } from '../types'
import type { PokemonSortDetails } from './pokemon-sort'
import {
  DEFAULT_ADVANCED_SEARCH_QUERY,
  executeAdvancedSearch,
  intersectIdSets,
  listActiveCriteria,
  parseAdvancedSearchParams,
  parseScopedMoveResponse,
  removeCriterionFromQuery,
  resolveVersionGroupsForScope,
  serializeAdvancedSearchParams,
  type AdvancedSearchDeps,
  type AdvancedSearchQuery,
} from './advanced-search'

function makeStats(hp: number, atk: number, def: number, spa: number, spd: number, spe: number) {
  return [
    { base_stat: hp, effort: 0, stat: { name: 'hp', url: '' } },
    { base_stat: atk, effort: 0, stat: { name: 'attack', url: '' } },
    { base_stat: def, effort: 0, stat: { name: 'defense', url: '' } },
    { base_stat: spa, effort: 0, stat: { name: 'special-attack', url: '' } },
    { base_stat: spd, effort: 0, stat: { name: 'special-defense', url: '' } },
    { base_stat: spe, effort: 0, stat: { name: 'speed', url: '' } },
  ]
}

const SAMPLE_CATALOG: PokemonListItem[] = [
  { id: 80, name: 'slowbro', url: 'https://pokeapi.co/api/v2/pokemon/80/' },
  { id: 130, name: 'gyarados', url: 'https://pokeapi.co/api/v2/pokemon/130/' },
  { id: 386, name: 'deoxys-normal', url: 'https://pokeapi.co/api/v2/pokemon/386/' },
  { id: 445, name: 'garchomp', url: 'https://pokeapi.co/api/v2/pokemon/445/' },
  { id: 591, name: 'amoonguss', url: 'https://pokeapi.co/api/v2/pokemon/591/' },
  { id: 748, name: 'toxapex', url: 'https://pokeapi.co/api/v2/pokemon/748/' },
]

const SAMPLE_SORT_DETAILS: Record<string, PokemonSortDetails> = {
  slowbro: { stats: makeStats(95, 75, 110, 100, 80, 30), height: 16, weight: 785 }, // BST 490, 1.6m, 78.5kg
  gyarados: { stats: makeStats(95, 125, 79, 60, 100, 81), height: 65, weight: 2350 }, // BST 540, 6.5m, 235kg
  'deoxys-normal': { stats: makeStats(50, 150, 50, 150, 50, 150), height: 17, weight: 608 }, // BST 600, 1.7m, 60.8kg
  garchomp: { stats: makeStats(108, 130, 95, 80, 85, 102), height: 19, weight: 950 }, // BST 600, 1.9m, 95kg
  amoonguss: { stats: makeStats(114, 85, 70, 85, 80, 30), height: 6, weight: 105 }, // BST 464, 0.6m, 10.5kg
  toxapex: { stats: makeStats(50, 63, 152, 53, 142, 35), height: 7, weight: 145 }, // BST 495, 0.7m, 14.5kg
}

function createMockDeps(overrides: Partial<AdvancedSearchDeps> = {}): AdvancedSearchDeps {
  return {
    fetchCatalog: vi.fn(async () => SAMPLE_CATALOG),
    fetchMoveLearners: vi.fn(async (move: string): Promise<Set<number>> => {
      if (move === 'scald') return new Set<number>([80, 130, 748])
      if (move === 'ice-beam') return new Set<number>([80, 130, 386])
      if (move === 'spore') return new Set<number>([591])
      return new Set<number>()
    }),
    fetchAbilityPokemon: vi.fn(async (ability: string, mode): Promise<Set<number>> => {
      if (ability === 'regenerator') {
        if (mode === 'hidden') return new Set<number>([80, 591, 748])
        if (mode === 'normal') return new Set<number>([])
        return new Set<number>([80, 591, 748])
      }
      return new Set<number>()
    }),
    fetchTypePokemon: vi.fn(async (type): Promise<Set<number>> => {
      if (type === 'water') return new Set<number>([80, 130, 748])
      if (type === 'psychic') return new Set<number>([80, 386])
      if (type === 'dragon') return new Set<number>([445])
      if (type === 'fire') return new Set<number>([])
      return new Set<number>()
    }),
    fetchSpeciesTraitPokemon: vi.fn(async (endpoint, value): Promise<Set<number>> => {
      if (endpoint === 'egg-group' && value === 'no-eggs') return new Set<number>([386])
      if (endpoint === 'egg-group' && value === 'water1') return new Set<number>([80, 748])
      if (endpoint === 'pokemon-color' && value === 'pink') return new Set<number>([80])
      if (endpoint === 'pokemon-habitat' && value === 'waters-edge') return new Set<number>([80, 130])
      if (endpoint === 'pokemon-shape' && value === 'upright') return new Set<number>([80, 386, 445])
      if (endpoint === 'growth-rate' && value === 'medium') return new Set<number>([80, 591, 748])
      return new Set<number>()
    }),
    fetchSortDetails: vi.fn(async () => SAMPLE_SORT_DETAILS),
    filterByMoveScope: vi.fn(
      async (candidates: readonly PokemonListItem[]): Promise<Set<number>> =>
        new Set<number>(candidates.map((item) => item.id)),
    ),
    ...overrides,
  }
}

describe('advanced-search URL parsing and validation', () => {
  it('parses valid multi-criteria parameters and round-trips cleanly', () => {
    const raw = new URLSearchParams(
      'moves=scald,ice-beam&moveScope=gen:generation-viii&ability=regenerator&abilityMode=hidden&types=water,psychic&eggGroup=water1&habitat=waters-edge&color=pink&shape=upright&growthRate=medium&minSpe=30&maxSpe=100&minBst=480&minHeight=1.2&maxWeight=90.5&sort=speed&order=desc&shiny=1',
    )
    const { query, hadInvalidParams } = parseAdvancedSearchParams(raw)

    expect(hadInvalidParams).toBe(false)
    expect(query.moves).toEqual(['scald', 'ice-beam'])
    expect(query.moveScope).toBe('gen:generation-viii')
    expect(query.ability).toBe('regenerator')
    expect(query.abilityMode).toBe('hidden')
    expect(query.types).toEqual(['water', 'psychic'])
    expect(query.eggGroup).toBe('water1')
    expect(query.habitat).toBe('waters-edge')
    expect(query.color).toBe('pink')
    expect(query.shape).toBe('upright')
    expect(query.growthRate).toBe('medium')
    expect(query.stats.speed).toEqual({ min: 30, max: 100 })
    expect(query.stats.bst).toEqual({ min: 480 })
    expect(query.height).toEqual({ min: 1.2 })
    expect(query.weight).toEqual({ max: 90.5 })
    expect(query.sort).toBe('speed')
    expect(query.order).toBe('desc')
    expect(query.shiny).toBe(true)

    const serialized = serializeAdvancedSearchParams(query)
    const reparsed = parseAdvancedSearchParams(serialized)
    expect(reparsed.hadInvalidParams).toBe(false)
    expect(reparsed.query).toEqual(query)
  })

  it('rejects invalid, malicious, or excessive parameters before any request is fired', () => {
    const raw = new URLSearchParams(
      'moves=scald,ice-beam,surf,toxic,earthquake,../etc&types=water,fire,dragon,unknown&ability=bad/slug&eggGroup=invalid&minSpe=999&maxBst=-5&minHeight=500&unknownParam=1',
    )
    const { query, hadInvalidParams } = parseAdvancedSearchParams(raw)

    expect(hadInvalidParams).toBe(true)
    expect(query.moves).toEqual(['scald', 'ice-beam', 'surf', 'toxic'])
    expect(query.types).toEqual(['water', 'fire'])
    expect(query.ability).toBe('')
    expect(query.eggGroup).toBe('')
    expect(query.stats.speed).toBeUndefined()
    expect(query.stats.bst).toBeUndefined()
    expect(query.height).toEqual({})
  })

  it('removes individual criteria cleanly and resets dependent options', () => {
    const base: AdvancedSearchQuery = {
      ...DEFAULT_ADVANCED_SEARCH_QUERY,
      moves: ['scald'],
      moveScope: 'gen:generation-ix',
      ability: 'regenerator',
      abilityMode: 'hidden',
      types: ['water', 'psychic'],
      stats: { speed: { min: 100 } },
      height: { min: 1 },
      weight: { max: 50 },
    }

    const withoutMove = removeCriterionFromQuery(base, 'move:scald')
    expect(withoutMove.moves).toEqual([])
    expect(withoutMove.moveScope).toBe('any')

    const withoutAbility = removeCriterionFromQuery(base, 'ability:regenerator')
    expect(withoutAbility.ability).toBe('')
    expect(withoutAbility.abilityMode).toBe('any')

    const withoutStat = removeCriterionFromQuery(base, 'stat:speed')
    expect(withoutStat.stats.speed).toBeUndefined()

    const withoutType = removeCriterionFromQuery(base, 'type:psychic')
    expect(withoutType.types).toEqual(['water'])
  })

  it('resolves version groups for generation and version-group scopes', () => {
    expect(resolveVersionGroupsForScope('any')).toBeNull()
    expect(resolveVersionGroupsForScope('gen:generation-ix')).toEqual(['scarlet-violet'])
    expect(resolveVersionGroupsForScope('vg:sword-shield')).toEqual(['sword-shield'])
  })
})

describe('intersectIdSets', () => {
  it('intersects multiple sets starting from the smallest set', () => {
    const a = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    const b = new Set([2, 4, 6, 8])
    const c = new Set([4, 8, 12])
    expect([...intersectIdSets([a, b, c])]).toEqual([4, 8])
  })

  it('returns an empty set when given no sets or disjoint sets', () => {
    expect([...intersectIdSets([])]).toEqual([])
    expect([...intersectIdSets([new Set([1, 2]), new Set([3, 4])])]).toEqual([])
  })
})

describe('executeAdvancedSearch engine', () => {
  it('answers "Water Pokémon that learn Scald and Ice Beam with Regenerator" in restrictive-first order', async () => {
    const callOrder: string[] = []
    const deps = createMockDeps({
      fetchAbilityPokemon: vi.fn(async (ability, mode) => {
        callOrder.push(`ability:${ability}:${mode}`)
        return new Set([80, 591, 748])
      }),
      fetchMoveLearners: vi.fn(async (move) => {
        callOrder.push(`move:${move}`)
        return move === 'scald' ? new Set([80, 130, 748]) : new Set([80, 130, 386])
      }),
      fetchTypePokemon: vi.fn(async (type) => {
        callOrder.push(`type:${type}`)
        return new Set([80, 130, 748])
      }),
    })

    const query: AdvancedSearchQuery = {
      ...DEFAULT_ADVANCED_SEARCH_QUERY,
      types: ['water'],
      moves: ['scald', 'ice-beam'],
      ability: 'regenerator',
      abilityMode: 'any',
    }

    const result = await executeAdvancedSearch(query, deps)
    expect(result.items.map((item) => item.name)).toEqual(['slowbro'])
    expect(callOrder).toEqual(['ability:regenerator:any', 'move:scald', 'move:ice-beam', 'type:water'])
    expect(deps.fetchSortDetails).not.toHaveBeenCalled()
  })

  it('short-circuits immediately when an early criterion collapses the intersection to 0 and suggests removing it', async () => {
    const deps = createMockDeps()
    const query: AdvancedSearchQuery = {
      ...DEFAULT_ADVANCED_SEARCH_QUERY,
      ability: 'regenerator',
      abilityMode: 'normal', // 0 Pokémon have normal Regenerator in fixture
      moves: ['scald'],
      types: ['water'],
    }

    const result = await executeAdvancedSearch(query, deps)
    expect(result.items).toEqual([])
    expect(deps.fetchAbilityPokemon).toHaveBeenCalledTimes(1)
    expect(deps.fetchMoveLearners).not.toHaveBeenCalled()
    expect(deps.fetchTypePokemon).not.toHaveBeenCalled()
    expect(result.suggestions[0]?.criterion.id).toBe('ability:regenerator')
    expect(result.suggestions[0]?.causedEmpty).toBe(true)
  })

  it('matches species-based criteria by numeric ID to canonical default varieties (e.g. deoxys -> deoxys-normal)', async () => {
    const deps = createMockDeps()
    const query: AdvancedSearchQuery = {
      ...DEFAULT_ADVANCED_SEARCH_QUERY,
      eggGroup: 'no-eggs',
      types: ['psychic'],
    }

    const result = await executeAdvancedSearch(query, deps)
    expect(result.items.map((item) => item.name)).toEqual(['deoxys-normal'])
  })

  it('filters by base stat, BST, height, and weight ranges', async () => {
    const deps = createMockDeps()
    const query: AdvancedSearchQuery = {
      ...DEFAULT_ADVANCED_SEARCH_QUERY,
      stats: { speed: { min: 100 }, bst: { min: 500 } },
      height: { min: 1.5, max: 2.0 },
      weight: { min: 80 },
    }

    const result = await executeAdvancedSearch(query, deps)
    expect(result.items.map((item) => item.name)).toEqual(['garchomp'])
    expect(deps.fetchSortDetails).toHaveBeenCalledTimes(1)
  })

  it('applies generation move scope only to already-narrowed candidates', async () => {
    const filterByMoveScope = vi.fn(async (candidates: readonly PokemonListItem[]) => {
      // Only Slowbro learns both in the requested generation
      return new Set(candidates.filter((c) => c.id === 80).map((c) => c.id))
    })
    const deps = createMockDeps({ filterByMoveScope })
    const query: AdvancedSearchQuery = {
      ...DEFAULT_ADVANCED_SEARCH_QUERY,
      moves: ['scald', 'ice-beam'],
      moveScope: 'gen:generation-viii',
      types: ['water'],
    }

    const result = await executeAdvancedSearch(query, deps)
    expect(filterByMoveScope).toHaveBeenCalledTimes(1)
    // Only Slowbro and Gyarados remained after scald + ice-beam + water intersection
    expect(filterByMoveScope.mock.calls[0][0].map((c: PokemonListItem) => c.name)).toEqual(['slowbro', 'gyarados'])
    expect(result.items.map((item) => item.name)).toEqual(['slowbro'])
  })

  it('respects AbortSignal cancellation without publishing stale results', async () => {
    const controller = new AbortController()
    controller.abort()
    const deps = createMockDeps()
    const query: AdvancedSearchQuery = { ...DEFAULT_ADVANCED_SEARCH_QUERY, types: ['water'] }

    await expect(executeAdvancedSearch(query, deps, controller.signal)).rejects.toThrow()
    expect(deps.fetchTypePokemon).not.toHaveBeenCalled()
  })

  it('lists all active criteria descriptors accurately', () => {
    const query: AdvancedSearchQuery = {
      ...DEFAULT_ADVANCED_SEARCH_QUERY,
      moves: ['scald'],
      moveScope: 'vg:scarlet-violet',
      ability: 'regenerator',
      types: ['water'],
      stats: { bst: { min: 500 } },
      weight: { max: 100 },
    }
    expect(listActiveCriteria(query).map((c) => c.id)).toEqual([
      'move:scald',
      'move-scope:vg:scarlet-violet',
      'ability:regenerator',
      'type:water',
      'stat:bst',
      'weight',
    ])
  })
})

describe('parseScopedMoveResponse', () => {
  it('returns only Pokémon IDs that learn all required moves in the scoped payload', () => {
    const payload = {
      data: {
        pokemonmove: [
          { pokemon_id: 80, move: { name: 'scald' } },
          { pokemon_id: 80, move: { name: 'ice-beam' } },
          { pokemon_id: 130, move: { name: 'ice-beam' } },
        ],
      },
    }
    expect([...parseScopedMoveResponse(payload, ['scald', 'ice-beam'])]).toEqual([80])
  })

  it('rejects GraphQL errors and malformed rows', () => {
    expect(() => parseScopedMoveResponse({ errors: [{ message: 'fail' }] }, ['scald'])).toThrow()
    expect(() => parseScopedMoveResponse({ data: { pokemonmove: [{ pokemon_id: 'bad' }] } }, ['scald'])).toThrow()
  })
})
