import { describe, expect, it } from 'vitest'
import { SIGNATURE_MOVE_ENTRIES } from '../data/move-signature-index'
import {
  getMoveMechanicGroupMeta,
  getMoveMechanicGroups,
  MOVE_MECHANIC_GROUP_IDS,
  moveMatchesMechanicGroup,
  parseMoveMechanicGroup,
  resolveSignatureMoveInfo,
} from './move-mechanics'

describe('move mechanics classification', () => {
  it('matches canonical moves against their expected mechanical flags', () => {
    expect(getMoveMechanicGroups('hyper-voice')).toContain('sound')
    expect(moveMatchesMechanicGroup('hyper-voice', 'sound')).toBe(true)

    const machPunchGroups = getMoveMechanicGroups('mach-punch')
    expect(machPunchGroups).toEqual(expect.arrayContaining(['contact', 'punch', 'priority-positive']))

    const crunchGroups = getMoveMechanicGroups('crunch')
    expect(crunchGroups).toEqual(expect.arrayContaining(['contact', 'bite']))

    expect(moveMatchesMechanicGroup('aqua-cutter', 'slicing')).toBe(true)
    expect(getMoveMechanicGroups('aura-sphere')).toEqual(expect.arrayContaining(['pulse', 'bullet']))
    expect(moveMatchesMechanicGroup('shadow-ball', 'bullet')).toBe(true)
    expect(getMoveMechanicGroups('double-edge')).toEqual(expect.arrayContaining(['contact', 'recoil']))
    expect(moveMatchesMechanicGroup('giga-drain', 'drain')).toBe(true)
    expect(getMoveMechanicGroups('bullet-seed')).toEqual(expect.arrayContaining(['bullet', 'multi-hit']))
    expect(moveMatchesMechanicGroup('trick-room', 'priority-negative')).toBe(true)
    expect(getMoveMechanicGroups('roar')).toEqual(expect.arrayContaining(['sound', 'priority-negative']))
    expect(moveMatchesMechanicGroup('fissure', 'ohko')).toBe(true)
    expect(moveMatchesMechanicGroup('rain-dance', 'weather-terrain')).toBe(true)
    expect(moveMatchesMechanicGroup('electric-terrain', 'weather-terrain')).toBe(true)
    expect(moveMatchesMechanicGroup('ice-spinner', 'weather-terrain')).toBe(true)
  })

  it('distinguishes single-species signature moves from evolution-line signature moves', () => {
    expect(resolveSignatureMoveInfo('aeroblast')).toEqual({
      scope: 'species',
      species: ['lugia'],
    })
    expect(resolveSignatureMoveInfo('volt-tackle')).toEqual({
      scope: 'evolution-line',
      species: ['pichu', 'pikachu', 'raichu'],
    })
    expect(moveMatchesMechanicGroup('aeroblast', 'signature')).toBe(true)
    expect(moveMatchesMechanicGroup('volt-tackle', 'signature')).toBe(true)
    expect(moveMatchesMechanicGroup('tackle', 'signature')).toBe(false)
  })

  it('falls back to learned_by_pokemon when a move is not in the static signature index', () => {
    expect(
      resolveSignatureMoveInfo('custom-unique-move', [
        { name: 'pikachu', url: 'https://pokeapi.co/api/v2/pokemon/25/' },
      ]),
    ).toEqual({
      scope: 'species',
      species: ['pikachu'],
    })
    expect(
      resolveSignatureMoveInfo('custom-shared-move', [
        { name: 'pikachu', url: 'https://pokeapi.co/api/v2/pokemon/25/' },
        { name: 'raichu', url: 'https://pokeapi.co/api/v2/pokemon/26/' },
      ]),
    ).toBeNull()
  })

  it('validates mechanic query parameters safely', () => {
    for (const groupId of MOVE_MECHANIC_GROUP_IDS) {
      expect(parseMoveMechanicGroup(groupId)).toBe(groupId)
      expect(getMoveMechanicGroupMeta(groupId).id).toBe(groupId)
    }
    expect(parseMoveMechanicGroup('SOUND')).toBe('sound')
    expect(parseMoveMechanicGroup('unknown-flag')).toBe('')
    expect(parseMoveMechanicGroup('__proto__')).toBe('')
    expect(parseMoveMechanicGroup(null)).toBe('')
  })

  it('keeps unique move slugs and non-empty species holders in the signature index', () => {
    const seen = new Set<string>()
    for (const entry of SIGNATURE_MOVE_ENTRIES) {
      expect(seen.has(entry.move)).toBe(false)
      seen.add(entry.move)
      expect(entry.species.length).toBeGreaterThan(0)
      if (entry.scope === 'species') {
        expect(entry.species).toHaveLength(1)
      } else {
        expect(entry.species.length).toBeGreaterThanOrEqual(2)
      }
    }
  })
})
