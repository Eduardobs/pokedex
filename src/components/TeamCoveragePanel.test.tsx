import { cleanup, fireEvent, render as renderTestingLibrary, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '../config/app'
import { LanguageProvider } from '../contexts/LanguageContext'
import { clearApiCache } from '../lib/api-client'
import type { Team, TeamMember } from '../lib/teams'
import { TeamCoveragePanel } from './TeamCoveragePanel'

const render = (ui: Parameters<typeof renderTestingLibrary>[0]) =>
  renderTestingLibrary(<LanguageProvider>{ui}</LanguageProvider>, { wrapper: MemoryRouter })

const ref = (name: string, resource: string) => ({ name, url: `${API_BASE_URL}/${resource}/1/` })

function makePokemonPayload(name: string, id: number, types: string[], abilities: string[], moves: string[]) {
  return {
    name,
    id,
    species: ref(name, 'pokemon-species'),
    types: types.map((type) => ({ type: ref(type, 'type') })),
    abilities: abilities.map((ability) => ({ ability: ref(ability, 'ability') })),
    moves: moves.map((move) => ({ move: ref(move, 'move') })),
    stats: ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed'].map((stat) => ({
      stat: ref(stat, 'stat'),
      base_stat: 80,
    })),
  }
}

function makeMovePayload(
  name: string,
  type: string,
  damageClass: 'physical' | 'special' | 'status',
  power: number | null,
) {
  return {
    name,
    type: ref(type, 'type'),
    damage_class: ref(damageClass, 'move-damage-class'),
    power,
    accuracy: 100,
    pp: 15,
    priority: 0,
  }
}

function makeMember(overrides: Partial<TeamMember> & { id: string; pokemon: string }): TeamMember {
  return {
    level: 100,
    friendship: 255,
    shiny: false,
    gender: 'male',
    tera: 'normal',
    ability: '',
    nature: 'hardy',
    item: '',
    moves: ['', '', '', ''],
    evs: [0, 0, 0, 0, 0, 0],
    ivs: [31, 31, 31, 31, 31, 31],
    abilityActive: false,
    itemActive: false,
    ...overrides,
  }
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  clearApiCache()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('TeamCoveragePanel', () => {
  it('shows an empty hint when the team has no members', () => {
    const emptyTeam: Team = { id: 'team-1', name: 'Empty', members: [] }
    render(<TeamCoveragePanel team={emptyTeam} />)

    expect(screen.getByText('Adicione ao menos um Pokémon para analisar a cobertura da equipe.')).toBeInTheDocument()
  })

  it('shows defensive critical weaknesses, applies abilities, and simulates Tera Type', async () => {
    const team: Team = {
      id: 'team-1',
      name: 'Ground Weak',
      members: [
        makeMember({
          id: 'm1',
          pokemon: 'pikachu',
          ability: 'static',
          tera: 'flying',
          moves: ['thunderbolt', 'thunder-wave', '', ''],
        }),
        makeMember({
          id: 'm2',
          pokemon: 'arcanine',
          ability: 'intimidate',
          tera: 'grass',
          moves: ['flamethrower', '', '', ''],
        }),
        makeMember({
          id: 'm3',
          pokemon: 'magnezone',
          ability: 'magnet-pull',
          tera: 'stellar',
          moves: ['flash-cannon', '', '', ''],
        }),
      ],
    }

    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL) => {
        const url = String(input)
        if (url.endsWith('/pokemon/pikachu')) {
          return Promise.resolve(
            Response.json(
              makePokemonPayload('pikachu', 25, ['electric'], ['static'], ['thunderbolt', 'thunder-wave', 'surf']),
            ),
          )
        }
        if (url.endsWith('/pokemon/arcanine')) {
          return Promise.resolve(
            Response.json(
              makePokemonPayload('arcanine', 59, ['fire'], ['intimidate'], ['flamethrower', 'close-combat']),
            ),
          )
        }
        if (url.endsWith('/pokemon/magnezone')) {
          return Promise.resolve(
            Response.json(
              makePokemonPayload('magnezone', 462, ['electric', 'steel'], ['magnet-pull'], ['flash-cannon']),
            ),
          )
        }
        if (url.endsWith('/move/thunderbolt')) {
          return Promise.resolve(Response.json(makeMovePayload('thunderbolt', 'electric', 'special', 90)))
        }
        if (url.endsWith('/move/thunder-wave')) {
          return Promise.resolve(Response.json(makeMovePayload('thunder-wave', 'electric', 'status', null)))
        }
        if (url.endsWith('/move/flamethrower')) {
          return Promise.resolve(Response.json(makeMovePayload('flamethrower', 'fire', 'special', 90)))
        }
        if (url.endsWith('/move/flash-cannon')) {
          return Promise.resolve(Response.json(makeMovePayload('flash-cannon', 'steel', 'special', 80)))
        }
        if (url.endsWith('/type/flying')) {
          return Promise.resolve(
            Response.json({
              pokemon: [{ pokemon: ref('corviknight', 'pokemon') }, { pokemon: ref('skarmory', 'pokemon') }],
              moves: [ref('brave-bird', 'move')],
            }),
          )
        }
        if (url.endsWith('/type/water')) {
          return Promise.resolve(
            Response.json({
              pokemon: [{ pokemon: ref('swampert', 'pokemon') }],
              moves: [ref('surf', 'move'), ref('hydro-pump', 'move')],
            }),
          )
        }
        return Promise.reject(new Error(`Unexpected fetch: ${url}`))
      }),
    )

    render(<TeamCoveragePanel team={team} />)

    await waitFor(() => {
      expect(screen.getByText('Fraqueza crítica detectada (1):')).toBeInTheDocument()
    })

    // Simulate Flying Tera on Pikachu -> resolves Ground critical weakness
    const teraButton = screen.getByRole('button', { name: 'Simular Tera Voador para Pikachu' })
    fireEvent.click(teraButton)
    expect(teraButton).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Nenhuma fraqueza crítica (3+ fracos sem resistência ou imunidade).')).toBeInTheDocument()

    // Click Ground row to open defensive suggestions
    const groundRowTrigger = screen.getByRole('button', { name: 'Ver sugestões para cobrir Terrestre' })
    fireEvent.click(groundRowTrigger)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Sugestões defensivas contra Terrestre' })).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Corviknight' })).toBeInTheDocument()
    })

    // Filter suggested Pokémon
    const filterInput = screen.getByLabelText('Filtrar sugestões pelo nome')
    fireEvent.change(filterInput, { target: { value: 'skarm' } })
    expect(screen.getByRole('link', { name: 'Skarmory' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Corviknight' })).not.toBeInTheDocument()

    // Switch to Offensive Coverage tab via keyboard ArrowRight
    const defensiveTab = screen.getByRole('tab', { name: /Cobertura Defensiva/ })
    defensiveTab.focus()
    fireEvent.keyDown(defensiveTab, { key: 'ArrowRight' })

    const offensiveTab = screen.getByRole('tab', { name: /Cobertura Ofensiva/ })
    expect(offensiveTab).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('3 golpes ofensivos analisados (1 de status ignorados).')).toBeInTheDocument()

    // Open offensive suggestions for Ground (none of electric/fire/steel hits ground SE)
    const offensiveTable = screen.getByRole('region', { name: 'Matriz de cobertura ofensiva por tipo defensor' })
    fireEvent.click(within(offensiveTable).getByRole('button', { name: 'Ver sugestões para cobrir Terrestre' }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Sugestões ofensivas contra Terrestre' })).toBeInTheDocument()
      expect(screen.getByText('Golpes que sua equipe já pode aprender')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Surf' })).toBeInTheDocument()
      expect(screen.getByText('Aprende: Pikachu')).toBeInTheDocument()
    })
  })
})
