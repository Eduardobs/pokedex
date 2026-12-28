import { describe, expect, it } from 'vitest'
import {
  CONVERGENT_ENTRIES,
  FOSSIL_ENTRIES,
  getConvergentEntry,
  getFossilEntry,
  getParadoxEntry,
  getSpecialGroupCount,
  groupStartersByGeneration,
  isParadoxGroup,
  matchesPokemonSpecialGroup,
  PARADOX_ENTRIES,
  parsePokemonSpecialGroup,
  PSEUDO_LEGENDARY_ENTRIES,
  SPECIAL_GROUPS_DATASET_VERSION,
  STARTER_ENTRIES,
  ULTRA_BEAST_ENTRIES,
} from './pokemon-special-groups'

const CANONICAL_SLUG = /^[a-z0-9-]{1,100}$/

describe('pokemon-special-groups dataset', () => {
  it('uses canonical PokéAPI slugs without duplicates in every group', () => {
    expect(SPECIAL_GROUPS_DATASET_VERSION).toBeGreaterThanOrEqual(1)

    const groups = [
      STARTER_ENTRIES,
      PSEUDO_LEGENDARY_ENTRIES,
      ULTRA_BEAST_ENTRIES,
      PARADOX_ENTRIES,
      FOSSIL_ENTRIES,
      CONVERGENT_ENTRIES,
    ]

    for (const entries of groups) {
      const seen = new Set<string>()
      for (const entry of entries) {
        expect(entry.slug).toMatch(CANONICAL_SLUG)
        expect(seen.has(entry.slug)).toBe(false)
        seen.add(entry.slug)
      }
    }

    for (const entry of FOSSIL_ENTRIES) {
      expect(entry.fossils.length).toBeGreaterThan(0)
      for (const item of entry.fossils) {
        expect(item).toMatch(CANONICAL_SLUG)
      }
    }
  })

  it('tracks complete Bulbapedia-inspired group counts and Paradox timeline split', () => {
    expect(getSpecialGroupCount('starter')).toBe(27)
    expect(getSpecialGroupCount('pseudo-legendary')).toBe(11)
    expect(getSpecialGroupCount('ultra-beast')).toBe(11)
    expect(getSpecialGroupCount('paradox')).toBe(22)
    expect(getSpecialGroupCount('paradox-past')).toBe(11)
    expect(getSpecialGroupCount('paradox-future')).toBe(11)
    expect(getSpecialGroupCount('fossil')).toBe(25)
    expect(getSpecialGroupCount('convergent')).toBe(12)

    expect(getParadoxEntry('great-tusk')).toEqual({ slug: 'great-tusk', era: 'past', version: 'scarlet' })
    expect(getParadoxEntry('iron-valiant')).toEqual({ slug: 'iron-valiant', era: 'future', version: 'violet' })
    expect(isParadoxGroup('paradox')).toBe(true)
    expect(isParadoxGroup('paradox-past')).toBe(true)
    expect(isParadoxGroup('paradox-future')).toBe(true)
    expect(isParadoxGroup('fossil')).toBe(false)
  })

  it('keeps convergent pairs symmetric and fossil items mapped', () => {
    for (const entry of CONVERGENT_ENTRIES) {
      const counterpart = getConvergentEntry(entry.counterpart)
      expect(counterpart).toBeDefined()
      expect(counterpart?.counterpart).toBe(entry.slug)
      expect(counterpart?.pairId).toBe(entry.pairId)
    }

    expect(getFossilEntry('omanyte')?.fossils).toEqual(['helix-fossil'])
    expect(getFossilEntry('dracovish')?.fossils).toEqual(['fossilized-fish', 'fossilized-drake'])
  })

  it('sanitizes untrusted query values and matches group membership', () => {
    expect(parsePokemonSpecialGroup('paradox')).toBe('paradox')
    expect(parsePokemonSpecialGroup('paradox-past')).toBe('paradox-past')
    expect(parsePokemonSpecialGroup('unknown-group')).toBe('all')
    expect(parsePokemonSpecialGroup(null)).toBe('all')

    expect(matchesPokemonSpecialGroup('pikachu', 'all')).toBe(true)
    expect(matchesPokemonSpecialGroup('bulbasaur', 'starter')).toBe(true)
    expect(matchesPokemonSpecialGroup('pikachu', 'starter')).toBe(false)
    expect(matchesPokemonSpecialGroup('great-tusk', 'paradox-past')).toBe(true)
    expect(matchesPokemonSpecialGroup('great-tusk', 'paradox-future')).toBe(false)
    expect(matchesPokemonSpecialGroup('iron-treads', 'paradox-future')).toBe(true)
  })

  it('groups starter Pokémon by generation and region in ascending generation order', () => {
    const grouped = groupStartersByGeneration([
      { id: 906, name: 'sprigatito' },
      { id: 1, name: 'bulbasaur' },
      { id: 4, name: 'charmander' },
      { id: 25, name: 'pikachu' },
    ])

    expect(grouped).toEqual([
      {
        generation: 1,
        region: 'kanto',
        items: [
          { id: 1, name: 'bulbasaur' },
          { id: 4, name: 'charmander' },
        ],
      },
      {
        generation: 9,
        region: 'paldea',
        items: [{ id: 906, name: 'sprigatito' }],
      },
    ])
  })
})
