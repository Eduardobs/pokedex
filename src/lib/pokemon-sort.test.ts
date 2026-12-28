import { describe, expect, it } from 'vitest'
import type { PokemonListItem } from '../types'
import { filterPokemonList, getPokemonSortValue, sortPokemonList, type PokemonSortDetails } from './pokemon-sort'

const list: PokemonListItem[] = [
  { id: 6, name: 'charizard', url: 'pokemon/6' },
  { id: 1, name: 'bulbasaur', url: 'pokemon/1' },
  { id: 9, name: 'blastoise', url: 'pokemon/9' },
]

const pokemon = (
  stats: Record<string, number>,
  extra: Partial<Omit<PokemonSortDetails, 'stats'>> & { efforts?: Partial<Record<string, number>> } = {},
): PokemonSortDetails => ({
  stats: Object.entries(stats).map(([statName, base_stat]) => ({
    base_stat,
    effort: extra.efforts?.[statName] ?? 0,
    stat: { name: statName, url: '' },
  })),
  height: extra.height ?? null,
  weight: extra.weight ?? null,
  baseExperience: extra.baseExperience ?? null,
  captureRate: extra.captureRate ?? null,
  baseHappiness: extra.baseHappiness ?? null,
  genderRate: extra.genderRate ?? null,
})

const details: Record<string, PokemonSortDetails> = {
  charizard: pokemon(
    {
      hp: 78,
      attack: 84,
      defense: 78,
      'special-attack': 109,
      'special-defense': 85,
      speed: 100,
    },
    {
      height: 17,
      weight: 905,
      baseExperience: 267,
      captureRate: 45,
      baseHappiness: 70,
      genderRate: 1,
      efforts: { 'special-attack': 3 },
    },
  ),
  bulbasaur: pokemon(
    {
      hp: 45,
      attack: 49,
      defense: 49,
      'special-attack': 65,
      'special-defense': 65,
      speed: 45,
    },
    {
      height: 7,
      weight: 69,
      baseExperience: 64,
      captureRate: 45,
      baseHappiness: 50,
      genderRate: 1,
      efforts: { 'special-attack': 1 },
    },
  ),
  blastoise: pokemon(
    {
      hp: 79,
      attack: 83,
      defense: 100,
      'special-attack': 85,
      'special-defense': 105,
      speed: 78,
    },
    {
      height: 16,
      weight: 855,
      baseExperience: 265,
      captureRate: 45,
      baseHappiness: 70,
      genderRate: 1,
      efforts: { 'special-defense': 3 },
    },
  ),
}

describe('Pokédex sorting', () => {
  it('filters the received catalog by partial name or number', () => {
    expect(filterPokemonList(list, 'saur').map(({ name }) => name)).toEqual(['bulbasaur'])
    expect(filterPokemonList(list, ' 9 ').map(({ name }) => name)).toEqual(['blastoise'])
  })

  it('sorts by number and name in both directions', () => {
    expect(sortPokemonList(list, 'number', 'asc', details, 'pt-BR').map(({ id }) => id)).toEqual([1, 6, 9])
    expect(sortPokemonList(list, 'number', 'desc', details, 'pt-BR').map(({ id }) => id)).toEqual([9, 6, 1])
    expect(sortPokemonList(list, 'name', 'asc', details, 'pt-BR').map(({ name }) => name)).toEqual([
      'blastoise',
      'bulbasaur',
      'charizard',
    ])
    expect(sortPokemonList(list, 'name', 'desc', details, 'pt-BR').map(({ name }) => name)).toEqual([
      'charizard',
      'bulbasaur',
      'blastoise',
    ])
  })

  it('sorts stats in both directions', () => {
    expect(sortPokemonList(list, 'defense', 'asc', details, 'pt-BR').map(({ name }) => name)).toEqual([
      'bulbasaur',
      'charizard',
      'blastoise',
    ])
    expect(sortPokemonList(list, 'defense', 'desc', details, 'pt-BR').map(({ name }) => name)).toEqual([
      'blastoise',
      'charizard',
      'bulbasaur',
    ])
  })

  it('calculates the total of all six base stats', () => {
    expect(getPokemonSortValue(details.charizard, 'total')).toBe(534)
    expect(sortPokemonList(list, 'total', 'asc', details, 'pt-BR').map(({ name }) => name)).toEqual([
      'bulbasaur',
      'blastoise',
      'charizard',
    ])
  })

  it('keeps unavailable data after sortable Pokémon', () => {
    expect(
      sortPokemonList(list, 'hp', 'asc', { charizard: details.charizard }, 'pt-BR').map(({ name }) => name),
    ).toEqual(['charizard', 'bulbasaur', 'blastoise'])
    expect(
      sortPokemonList(list, 'hp', 'desc', { charizard: details.charizard }, 'pt-BR').map(({ name }) => name),
    ).toEqual(['charizard', 'bulbasaur', 'blastoise'])
  })

  it('sorts by height, weight, base experience, capture rate, and base happiness with deterministic tie-breaks', () => {
    expect(sortPokemonList(list, 'height', 'asc', details, 'pt-BR').map(({ name }) => name)).toEqual([
      'bulbasaur',
      'blastoise',
      'charizard',
    ])
    expect(sortPokemonList(list, 'weight', 'desc', details, 'pt-BR').map(({ name }) => name)).toEqual([
      'charizard',
      'blastoise',
      'bulbasaur',
    ])
    expect(sortPokemonList(list, 'base-experience', 'desc', details, 'pt-BR').map(({ name }) => name)).toEqual([
      'charizard',
      'blastoise',
      'bulbasaur',
    ])
    // All three share captureRate 45 -> deterministic tie-break by national number in both directions
    expect(sortPokemonList(list, 'capture-rate', 'asc', details, 'pt-BR').map(({ id }) => id)).toEqual([1, 6, 9])
    expect(sortPokemonList(list, 'capture-rate', 'desc', details, 'pt-BR').map(({ id }) => id)).toEqual([1, 6, 9])
    // Charizard (6) and Blastoise (9) tie at baseHappiness 70
    expect(sortPokemonList(list, 'base-happiness', 'desc', details, 'pt-BR').map(({ name }) => name)).toEqual([
      'charizard',
      'blastoise',
      'bulbasaur',
    ])
  })

  it('sorts by total EV yield and per-stat EV yield', () => {
    const evList: PokemonListItem[] = [
      { id: 25, name: 'pikachu', url: 'pokemon/25' },
      { id: 130, name: 'gyarados', url: 'pokemon/130' },
      { id: 143, name: 'snorlax', url: 'pokemon/143' },
      { id: 248, name: 'tyranitar', url: 'pokemon/248' },
    ]
    const evDetails: Record<string, PokemonSortDetails> = {
      pikachu: pokemon(
        { hp: 35, attack: 55, defense: 40, 'special-attack': 50, 'special-defense': 50, speed: 90 },
        { efforts: { speed: 2 } },
      ),
      gyarados: pokemon(
        { hp: 95, attack: 125, defense: 79, 'special-attack': 60, 'special-defense': 100, speed: 81 },
        { efforts: { attack: 2 } },
      ),
      snorlax: pokemon(
        { hp: 160, attack: 110, defense: 65, 'special-attack': 65, 'special-defense': 110, speed: 30 },
        { efforts: { hp: 2 } },
      ),
      tyranitar: pokemon(
        { hp: 100, attack: 134, defense: 110, 'special-attack': 95, 'special-defense': 100, speed: 61 },
        { efforts: { attack: 3 } },
      ),
    }

    expect(sortPokemonList(evList, 'ev-total', 'desc', evDetails, 'pt-BR').map(({ name }) => name)).toEqual([
      'tyranitar',
      'pikachu',
      'gyarados',
      'snorlax',
    ])
    expect(sortPokemonList(evList, 'ev-attack', 'desc', evDetails, 'pt-BR').map(({ name }) => name)).toEqual([
      'tyranitar',
      'gyarados',
      'pikachu',
      'snorlax',
    ])
    expect(sortPokemonList(evList, 'ev-speed', 'desc', evDetails, 'pt-BR').map(({ name }) => name)).toEqual([
      'pikachu',
      'gyarados',
      'snorlax',
      'tyranitar',
    ])
    expect(sortPokemonList(evList, 'ev-hp', 'desc', evDetails, 'pt-BR').map(({ name }) => name)).toEqual([
      'snorlax',
      'pikachu',
      'gyarados',
      'tyranitar',
    ])
  })

  it('sorts by gender ratio and places null/undefined values at the end regardless of direction', () => {
    const mixedList: PokemonListItem[] = [
      { id: 132, name: 'ditto', url: 'pokemon/132' },
      { id: 113, name: 'chansey', url: 'pokemon/113' },
      { id: 34, name: 'nidoking', url: 'pokemon/34' },
      { id: 25, name: 'pikachu', url: 'pokemon/25' },
      { id: 999, name: 'unknown-entry', url: 'pokemon/999' },
    ]
    const mixedDetails: Record<string, PokemonSortDetails> = {
      ditto: pokemon(
        { hp: 48, attack: 48, defense: 48, 'special-attack': 48, 'special-defense': 48, speed: 48 },
        { genderRate: -1, baseExperience: 101 },
      ),
      chansey: pokemon(
        { hp: 250, attack: 5, defense: 5, 'special-attack': 35, 'special-defense': 105, speed: 50 },
        { genderRate: 8, baseExperience: 395 },
      ),
      nidoking: pokemon(
        { hp: 81, attack: 102, defense: 77, 'special-attack': 85, 'special-defense': 75, speed: 85 },
        { genderRate: 0, baseExperience: null },
      ),
      pikachu: pokemon(
        { hp: 35, attack: 55, defense: 40, 'special-attack': 50, 'special-defense': 50, speed: 90 },
        { genderRate: 4, baseExperience: 112 },
      ),
      'unknown-entry': pokemon(
        { hp: 50, attack: 50, defense: 50, 'special-attack': 50, 'special-defense': 50, speed: 50 },
        { genderRate: null, baseExperience: null },
      ),
    }

    expect(sortPokemonList(mixedList, 'gender-ratio', 'asc', mixedDetails, 'en').map(({ name }) => name)).toEqual([
      'ditto',
      'nidoking',
      'pikachu',
      'chansey',
      'unknown-entry',
    ])
    expect(sortPokemonList(mixedList, 'gender-ratio', 'desc', mixedDetails, 'en').map(({ name }) => name)).toEqual([
      'chansey',
      'pikachu',
      'nidoking',
      'ditto',
      'unknown-entry',
    ])
    // Missing baseExperience (nidoking #34 and unknown-entry #999) stay at the end in national number order
    expect(sortPokemonList(mixedList, 'base-experience', 'asc', mixedDetails, 'en').map(({ name }) => name)).toEqual([
      'ditto',
      'pikachu',
      'chansey',
      'nidoking',
      'unknown-entry',
    ])
    expect(sortPokemonList(mixedList, 'base-experience', 'desc', mixedDetails, 'en').map(({ name }) => name)).toEqual([
      'chansey',
      'pikachu',
      'ditto',
      'nidoking',
      'unknown-entry',
    ])
  })
})
