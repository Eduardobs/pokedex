import { describe, expect, it } from 'vitest'
import type { PokemonCardDetails } from '../lib/pokemon-card-catalog'
import {
  countFilteredExclusives,
  DEFAULT_VERSION_PAIR_ID,
  filterVersionComparisonRows,
  getPairPokemonSlugs,
  getVersionPair,
  parseVersionPairId,
  VERSION_EXCLUSIVES_DATASET_VERSION,
  VERSION_PAIR_IDS,
  VERSION_PAIRS,
} from './version-exclusives'

const CANONICAL_SLUG = /^[a-z0-9-]{1,100}$/
const HEX_COLOR = /^#[0-9a-f]{6}$/i

describe('version-exclusives dataset', () => {
  it('validates every version pair, row, canonical PokéAPI slug, and National Dex ID', () => {
    expect(VERSION_EXCLUSIVES_DATASET_VERSION).toBeGreaterThanOrEqual(1)
    expect(VERSION_PAIRS.map((pair) => pair.id)).toEqual([...VERSION_PAIR_IDS])

    const seenPairIds = new Set<string>()
    for (const pair of VERSION_PAIRS) {
      expect(seenPairIds.has(pair.id)).toBe(false)
      seenPairIds.add(pair.id)
      expect(pair.leftVersion.accent).toMatch(HEX_COLOR)
      expect(pair.rightVersion.accent).toMatch(HEX_COLOR)
      expect(pair.rows.length).toBeGreaterThan(0)

      const seenRowIds = new Set<string>()
      const seenLeftSlugs = new Set<string>()
      const seenRightSlugs = new Set<string>()
      let hasExpansionRows = false

      for (const row of pair.rows) {
        expect(seenRowIds.has(row.id)).toBe(false)
        seenRowIds.add(row.id)
        expect(row.left !== null || row.right !== null).toBe(true)

        if (row.counterpart) {
          expect(row.left).not.toBeNull()
          expect(row.right).not.toBeNull()
        }

        if (row.scope !== 'base') {
          hasExpansionRows = true
          expect(row.expansion).toBeDefined()
        } else {
          expect(row.expansion).toBeUndefined()
        }

        for (const [side, seen] of [
          [row.left, seenLeftSlugs],
          [row.right, seenRightSlugs],
        ] as const) {
          if (!side) continue
          expect(side.slug).toMatch(CANONICAL_SLUG)
          expect(side.lineId).toMatch(CANONICAL_SLUG)
          expect(Number.isInteger(side.id) && side.id >= 1 && side.id <= 1025).toBe(true)
          if (side.spriteId !== undefined) {
            expect(Number.isInteger(side.spriteId) && side.spriteId >= 10001).toBe(true)
          }
          expect(seen.has(side.slug)).toBe(false)
          seen.add(side.slug)
        }
      }

      expect(pair.hasExpansions).toBe(hasExpansionRows)
    }
  })

  it('sanitizes untrusted pair query parameters and falls back to the default pair', () => {
    expect(parseVersionPairId('red-blue')).toBe('red-blue')
    expect(parseVersionPairId('  SCARLET-VIOLET ')).toBe('scarlet-violet')
    expect(parseVersionPairId('invalid-pair')).toBe(DEFAULT_VERSION_PAIR_ID)
    expect(parseVersionPairId(null)).toBe(DEFAULT_VERSION_PAIR_ID)
    expect(getVersionPair('red-blue').leftVersion.name).toBe('Red')
    expect(getVersionPair('red-blue').rightVersion.name).toBe('Blue')
  })

  it('aligns classic counterparts on the same row and extracts unique slugs per pair', () => {
    const redBlue = getVersionPair('red-blue')
    const growlitheRow = redBlue.rows.find((row) => row.left?.slug === 'growlithe')
    expect(growlitheRow?.right?.slug).toBe('vulpix')
    expect(growlitheRow?.counterpart).toBe(true)

    const scarletViolet = getVersionPair('scarlet-violet')
    const larvitarRow = scarletViolet.rows.find((row) => row.left?.slug === 'larvitar')
    expect(larvitarRow?.right?.slug).toBe('bagon')
    const boxLegendRow = scarletViolet.rows.find((row) => row.left?.slug === 'koraidon')
    expect(boxLegendRow?.right?.slug).toBe('miraidon')

    const slugs = getPairPokemonSlugs(redBlue)
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(slugs).toContain('growlithe')
    expect(slugs).toContain('vulpix')
  })

  it('filters rows by query, base stage mode, and loaded Pokémon types', () => {
    const redBlue = getVersionPair('red-blue')
    const details: Record<string, PokemonCardDetails> = {
      growlithe: {
        id: 58,
        name: 'growlithe',
        types: [{ slot: 1, type: { name: 'fire', url: '' } }],
        isBattleOnly: false,
      },
      arcanine: {
        id: 59,
        name: 'arcanine',
        types: [{ slot: 1, type: { name: 'fire', url: '' } }],
        isBattleOnly: false,
      },
      vulpix: { id: 37, name: 'vulpix', types: [{ slot: 1, type: { name: 'fire', url: '' } }], isBattleOnly: false },
      ninetales: {
        id: 38,
        name: 'ninetales',
        types: [{ slot: 1, type: { name: 'fire', url: '' } }],
        isBattleOnly: false,
      },
      electabuzz: {
        id: 125,
        name: 'electabuzz',
        types: [{ slot: 1, type: { name: 'electric', url: '' } }],
        isBattleOnly: false,
      },
      magmar: { id: 126, name: 'magmar', types: [{ slot: 1, type: { name: 'fire', url: '' } }], isBattleOnly: false },
    }

    const baseOnly = filterVersionComparisonRows(
      redBlue.rows,
      { query: '', type: '', stageMode: 'base', highlightExpansions: false },
      details,
    )
    expect(baseOnly).toHaveLength(6)
    expect(baseOnly.every((item) => item.row.left?.isBaseStage && item.row.right?.isBaseStage)).toBe(true)

    const fireBase = filterVersionComparisonRows(
      redBlue.rows,
      { query: '', type: 'fire', stageMode: 'base', highlightExpansions: false },
      details,
    )
    expect(fireBase.map((item) => item.row.id)).toEqual(['rb-growlithe-vulpix', 'rb-electabuzz-magmar'])
    expect(fireBase[1].leftMatches).toBe(false)
    expect(fireBase[1].rightMatches).toBe(true)
    expect(countFilteredExclusives(fireBase)).toEqual({ left: 1, right: 2, total: 3 })

    const queryResult = filterVersionComparisonRows(
      redBlue.rows,
      { query: 'vulpix', type: '', stageMode: 'all', highlightExpansions: false },
      details,
    )
    expect(queryResult).toHaveLength(1)
    expect(queryResult[0].leftMatches).toBe(false)
    expect(queryResult[0].rightMatches).toBe(true)
  })
})
