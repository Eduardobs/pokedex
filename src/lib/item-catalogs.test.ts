import { describe, expect, it } from 'vitest'
import { API_BASE_URL } from '../config/app'
import {
  extractItemEvolutionsFromChain,
  getEvolutionItemLinks,
  getMegaStoneLink,
  getZCrystalLink,
  normalizeZCrystalSlug,
} from '../data/evolution-form-items'
import { getMachineHistoricalNotice, machineMatchesVersionGroup, parseMachineItemSlug } from '../data/machine-versions'
import { getPokeballMechanic } from '../data/pokeball-mechanics'
import type { EvolutionChain } from '../types'
import {
  filterAndSortBerries,
  filterAndSortEvolutionItems,
  filterAndSortPokeballs,
  mapWithConcurrency,
  parseBerryDetail,
  parseItemCatalogView,
  parseItemCategory,
  parseItemDetail,
  parseMachineDetail,
  parseMachineMove,
  parseMachineVersionFilter,
  parsePokeballConditionFilter,
  sortMachineRows,
  type BerryRow,
  type EvolutionFormItemRow,
  type MachineRow,
  type PokeballRow,
} from './item-catalogs'

const apiRef = (path: string, name: string) => ({ name, url: `${API_BASE_URL}/${path}` })

describe('item-catalogs parsers and validators', () => {
  it('validates item-category, item, berry, machine, and move payloads', () => {
    const category = parseItemCategory({
      id: 34,
      name: 'standard-balls',
      items: [apiRef('item/4/', 'poke-ball')],
    })
    expect(category.items).toHaveLength(1)

    const item = parseItemDetail({
      id: 4,
      name: 'poke-ball',
      cost: 200,
      names: [{ name: 'Poké Ball', language: apiRef('language/9/', 'en') }],
      effect_entries: [{ short_effect: 'Tries to catch a wild Pokémon.', language: apiRef('language/9/', 'en') }],
      sprites: { default: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png' },
      machines: [
        { machine: { url: `${API_BASE_URL}/machine/1/` }, version_group: apiRef('version-group/1/', 'red-blue') },
      ],
    })
    expect(item.cost).toBe(200)

    const berry = parseBerryDetail({
      id: 1,
      name: 'cheri',
      growth_time: 3,
      max_harvest: 5,
      natural_gift_power: 60,
      natural_gift_type: apiRef('type/10/', 'fire'),
      firmness: apiRef('berry-firmness/2/', 'soft'),
      flavors: [{ potency: 10, flavor: apiRef('berry-flavor/1/', 'spicy') }],
      item: apiRef('item/126/', 'cheri-berry'),
    })
    expect(berry.natural_gift_power).toBe(60)

    const machine = parseMachineDetail({
      id: 1,
      item: apiRef('item/305/', 'tm01'),
      move: apiRef('move/5/', 'mega-punch'),
      version_group: apiRef('version-group/1/', 'red-blue'),
    })
    expect(machine.move.name).toBe('mega-punch')

    const move = parseMachineMove({
      id: 5,
      name: 'mega-punch',
      names: [{ name: 'Mega Punch', language: apiRef('language/9/', 'en') }],
      type: apiRef('type/1/', 'normal'),
      damage_class: apiRef('move-damage-class/2/', 'physical'),
      power: 80,
      accuracy: 85,
      pp: 20,
    })
    expect(move.power).toBe(80)
  })

  it('rejects malformed payloads and untrusted URLs', () => {
    expect(() =>
      parseItemCategory({
        id: 1,
        name: 'standard-balls',
        items: [{ name: 'poke-ball', url: 'https://evil.example/api/v2/item/4/' }],
      }),
    ).toThrow()

    expect(() => parseBerryDetail({ id: -1, name: 'invalid' })).toThrow()
    expect(() => parseMachineMove({ name: 'bad', type: null })).toThrow()
  })

  it('validates URL search parameters with safe fallbacks', () => {
    expect(parseItemCatalogView('pokeballs')).toBe('pokeballs')
    expect(parseItemCatalogView('unknown')).toBe('')
    expect(parsePokeballConditionFilter('night-cave')).toBe('night-cave')
    expect(parsePokeballConditionFilter('invalid')).toBe('all')
    expect(parseMachineVersionFilter('sword-shield')).toBe('sword-shield')
    expect(parseMachineVersionFilter('not-a-game')).toBe('scarlet-violet')
  })
})

describe('mapWithConcurrency', () => {
  it('caps in-flight tasks and preserves result order', async () => {
    let active = 0
    let maxActive = 0
    const controller = new AbortController()
    const input = [1, 2, 3, 4, 5, 6, 7, 8, 9]

    const results = await mapWithConcurrency(
      input,
      3,
      async (value) => {
        active += 1
        maxActive = Math.max(maxActive, active)
        await new Promise((resolve) => setTimeout(resolve, 5))
        active -= 1
        return value * 10
      },
      controller.signal,
    )

    expect(maxActive).toBeLessThanOrEqual(3)
    expect(results).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90])
  })

  it('rejects with AbortError when aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(mapWithConcurrency([1, 2], 2, async (x) => x, controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    })
  })
})

describe('machine historical availability and slug parsing', () => {
  it('reports explicit historical notices for TRs, HMs, and Legends: Arceus', () => {
    expect(getMachineHistoricalNotice('scarlet-violet', 'tr')).toBe('tr-only-sword-shield')
    expect(getMachineHistoricalNotice('sword-shield', 'tr')).toBeNull()
    expect(getMachineHistoricalNotice('sword-shield', 'hm')).toBe('hm-discontinued')
    expect(getMachineHistoricalNotice('red-blue', 'hm')).toBeNull()
    expect(getMachineHistoricalNotice('legends-arceus', 'all')).toBe('no-machines-in-version')
  })

  it('parses machine item slugs and checks version-group ranges', () => {
    expect(parseMachineItemSlug('tm24')).toEqual({ kind: 'tm', number: 24, label: 'TM24' })
    expect(parseMachineItemSlug('tr00')).toEqual({ kind: 'tr', number: 0, label: 'TR00' })
    expect(parseMachineItemSlug('potion')).toBeNull()

    expect(machineMatchesVersionGroup('tm50', 'red-blue', 'tm')).toBe(true)
    expect(machineMatchesVersionGroup('tm51', 'red-blue', 'tm')).toBe(false)
    expect(machineMatchesVersionGroup('tr15', 'sword-shield', 'tr')).toBe(true)
    expect(machineMatchesVersionGroup('tr15', 'scarlet-violet', 'tr')).toBe(false)
  })
})

describe('filtering and sorting helpers', () => {
  it('filters and sorts Poké Balls by condition, query, multiplier, and price', () => {
    const rows: PokeballRow[] = [
      {
        slug: 'poke-ball',
        resource: apiRef('item/4/', 'poke-ball'),
        displayName: 'Poké Ball',
        sprite: null,
        cost: 200,
        mechanic: getPokeballMechanic('poke-ball'),
        conditionGroup: 'standard',
        conditionText: 'Standard',
        multiplierDisplay: '1×',
        sortMultiplier: 1,
      },
      {
        slug: 'quick-ball',
        resource: apiRef('item/15/', 'quick-ball'),
        displayName: 'Quick Ball',
        sprite: null,
        cost: 1000,
        mechanic: getPokeballMechanic('quick-ball'),
        conditionGroup: 'turn',
        conditionText: '5× on turn 1',
        multiplierDisplay: '1× / 5×',
        sortMultiplier: 5,
      },
      {
        slug: 'master-ball',
        resource: apiRef('item/1/', 'master-ball'),
        displayName: 'Master Ball',
        sprite: null,
        cost: 0,
        mechanic: getPokeballMechanic('master-ball'),
        conditionGroup: 'standard',
        conditionText: 'Guaranteed',
        multiplierDisplay: '100%',
        sortMultiplier: 255,
      },
    ]

    expect(
      filterAndSortPokeballs(rows, {
        query: '',
        condition: 'turn',
        sortKey: 'multiplier',
        direction: 'descending',
        language: 'en',
      }).map((row) => row.slug),
    ).toEqual(['quick-ball'])

    expect(
      filterAndSortPokeballs(rows, {
        query: '',
        condition: 'all',
        sortKey: 'price',
        direction: 'ascending',
        language: 'en',
      }).map((row) => row.slug),
    ).toEqual(['poke-ball', 'quick-ball', 'master-ball'])
  })

  it('filters and sorts Berries by flavor, firmness, and Natural Gift power', () => {
    const rows: BerryRow[] = [
      {
        id: 1,
        slug: 'cheri',
        itemResource: apiRef('item/126/', 'cheri-berry'),
        displayName: 'Cheri Berry',
        growthTime: 3,
        totalGrowthHours: 12,
        firmness: 'soft',
        flavors: { spicy: 10, dry: 0, sweet: 0, bitter: 0, sour: 0 },
        naturalGiftPower: 60,
        naturalGiftType: 'fire',
        battleEffect: 'Cures paralysis.',
      },
      {
        id: 10,
        slug: 'sitrus',
        itemResource: apiRef('item/135/', 'sitrus-berry'),
        displayName: 'Sitrus Berry',
        growthTime: 8,
        totalGrowthHours: 32,
        firmness: 'very-hard',
        flavors: { spicy: 0, dry: 10, sweet: 10, bitter: 10, sour: 10 },
        naturalGiftPower: 80,
        naturalGiftType: 'psychic',
        battleEffect: 'Restores 25% HP.',
      },
    ]

    expect(
      filterAndSortBerries(rows, {
        query: '',
        flavor: 'spicy',
        firmness: 'all',
        sortKey: 'name',
        direction: 'ascending',
        language: 'en',
      }).map((row) => row.slug),
    ).toEqual(['cheri'])

    expect(
      filterAndSortBerries(rows, {
        query: '',
        flavor: 'all',
        firmness: 'all',
        sortKey: 'naturalGiftPower',
        direction: 'descending',
        language: 'en',
      }).map((row) => row.slug),
    ).toEqual(['sitrus', 'cheri'])
  })

  it('sorts Machines numerically (TM01, TM02, ..., HM01, TR00) and by move power', () => {
    const rows: MachineRow[] = [
      {
        itemSlug: 'hm01',
        itemResource: apiRef('item/397/', 'hm01'),
        kind: 'hm',
        number: 1,
        code: 'HM01',
        moveSlug: 'cut',
        moveName: 'Cut',
        moveType: 'normal',
        damageClass: 'physical',
        power: 50,
        accuracy: 95,
      },
      {
        itemSlug: 'tm24',
        itemResource: apiRef('item/328/', 'tm24'),
        kind: 'tm',
        number: 24,
        code: 'TM24',
        moveSlug: 'thunderbolt',
        moveName: 'Thunderbolt',
        moveType: 'electric',
        damageClass: 'special',
        power: 90,
        accuracy: 100,
      },
      {
        itemSlug: 'tm01',
        itemResource: apiRef('item/305/', 'tm01'),
        kind: 'tm',
        number: 1,
        code: 'TM01',
        moveSlug: 'mega-punch',
        moveName: 'Mega Punch',
        moveType: 'normal',
        damageClass: 'physical',
        power: 80,
        accuracy: 85,
      },
    ]

    expect(sortMachineRows(rows, 'number', 'ascending', 'en').map((r) => r.code)).toEqual(['TM01', 'TM24', 'HM01'])
    expect(sortMachineRows(rows, 'power', 'descending', 'en').map((r) => r.code)).toEqual(['TM24', 'TM01', 'HM01'])
  })

  it('filters evolution, mega, and z-crystal items by linked Pokémon names and extracts evolution chains', () => {
    const rows: EvolutionFormItemRow[] = [
      {
        slug: 'fire-stone',
        resource: apiRef('item/82/', 'fire-stone'),
        group: 'evolution',
        displayName: 'Fire Stone',
        evolutionPairs: getEvolutionItemLinks('fire-stone'),
        megaLink: null,
        zCrystalLink: null,
        linkedPokemonCount: 5,
      },
      {
        slug: 'charizardite-x',
        resource: apiRef('item/660/', 'charizardite-x'),
        group: 'mega',
        displayName: 'Charizardite X',
        evolutionPairs: [],
        megaLink: getMegaStoneLink('charizardite-x'),
        zCrystalLink: null,
        linkedPokemonCount: 1,
      },
      {
        slug: 'ultranecrozium-z--held',
        resource: apiRef('item/923/', 'ultranecrozium-z--held'),
        group: 'z-crystal',
        displayName: 'Ultranecrozium Z',
        evolutionPairs: [],
        megaLink: null,
        zCrystalLink: getZCrystalLink('ultranecrozium-z--held'),
        linkedPokemonCount: 1,
      },
    ]

    expect(normalizeZCrystalSlug('ultranecrozium-z--held')).toBe('ultranecrozium-z')
    expect(
      filterAndSortEvolutionItems(rows, {
        query: 'flareon',
        group: 'all',
        sortKey: 'name',
        direction: 'ascending',
        language: 'en',
      }).map((row) => row.slug),
    ).toEqual(['fire-stone'])

    expect(
      filterAndSortEvolutionItems(rows, {
        query: 'necrozma',
        group: 'z-crystal',
        sortKey: 'name',
        direction: 'ascending',
        language: 'en',
      }).map((row) => row.slug),
    ).toEqual(['ultranecrozium-z--held'])

    const chain: EvolutionChain = {
      id: 10,
      baby_trigger_item: null,
      chain: {
        is_baby: false,
        species: apiRef('pokemon-species/133/', 'eevee'),
        evolution_details: [],
        evolves_to: [
          {
            is_baby: false,
            species: apiRef('pokemon-species/136/', 'flareon'),
            evolution_details: [
              {
                item: apiRef('item/82/', 'fire-stone'),
                trigger: apiRef('evolution-trigger/3/', 'use-item'),
                gender: null,
                held_item: null,
                known_move: null,
                known_move_type: null,
                location: null,
                min_level: null,
                min_happiness: null,
                min_beauty: null,
                min_affection: null,
                near_special_rock: false,
                needs_overworld_rain: false,
                party_species: null,
                party_type: null,
                relative_physical_stats: null,
                time_of_day: '',
                trade_species: null,
                turn_upside_down: false,
              },
            ],
            evolves_to: [],
          },
        ],
      },
    }
    expect(extractItemEvolutionsFromChain(chain)['fire-stone']).toEqual([
      { from: 'eevee', to: 'flareon', method: 'use-item' },
    ])
  })
})
