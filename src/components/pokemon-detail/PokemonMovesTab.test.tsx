import { API_BASE_URL, GRAPHQL_API_URL } from '../../config/app'
import { MemoryRouter } from 'react-router-dom'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../../contexts/LanguageContext'
import { clearApiCache } from '../../lib/api-client'
import { clearEggMoveParentsCache } from '../../lib/egg-move-parents'
import type { Pokemon, Species } from '../../types'
import { PokemonMovesTab } from './PokemonMovesTab'

vi.mock('../MoveCard', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../MoveCard')>()),
  MoveCard: ({ move }: { move: { name: string } }) => <div data-testid={`move-${move.name}`}>{move.name}</div>,
}))

const resource = (endpoint: string, id: number, name: string) => ({
  name,
  url: `${API_BASE_URL}/${endpoint}/${id}/`,
})

const move = (id: number, name: string, method: string, level: number) => ({
  move: resource('move', id, name),
  version_group_details: [
    {
      level_learned_at: level,
      move_learn_method: resource('move-learn-method', 1, method),
      version_group: resource('version-group', 20, 'scarlet-violet'),
    },
  ],
})

const pokemon = {
  name: 'pikachu',
  moves: [
    move(84, 'thunder-shock', 'level-up', 1),
    move(98, 'quick-attack', 'level-up', 5),
    move(231, 'iron-tail', 'machine', 0),
  ],
} as Pokemon

beforeEach(() => {
  clearApiCache()
  clearEggMoveParentsCache()
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    queueMicrotask(() => callback(0))
    return 1
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  clearApiCache()
  clearEggMoveParentsCache()
})

function renderTab(active = true, overrides?: { pokemon?: Pokemon; species?: Species | null }) {
  return render(
    <MemoryRouter>
      <LanguageProvider>
        <PokemonMovesTab active={active} pokemon={overrides?.pokemon ?? pokemon} species={overrides?.species} />
      </LanguageProvider>
    </MemoryRouter>,
  )
}

describe('PokemonMovesTab', () => {
  it('does not render or request data while its tab is inactive', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    renderTab(false)

    expect(screen.queryByRole('tabpanel')).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('combines text, learning-method and remotely loaded type filters with retry', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({
          id: 13,
          name: 'electric',
          damage_relations: { double_damage_from: [], half_damage_from: [], no_damage_from: [] },
          moves: [resource('move', 84, 'thunder-shock')],
        }),
      )
    vi.stubGlobal('fetch', fetchMock)
    renderTab()

    expect(screen.getByTestId('move-thunder-shock')).toBeVisible()
    expect(screen.getByTestId('move-quick-attack')).toBeVisible()
    expect(screen.getByTestId('move-iron-tail')).toBeVisible()

    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar golpe...' }), { target: { value: 'quick' } })
    expect(await screen.findByTestId('move-quick-attack')).toBeVisible()
    expect(screen.queryByTestId('move-thunder-shock')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }))

    fireEvent.click(screen.getByRole('combobox', { name: 'Aprendizado' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Máquina (TM/TR)' }))
    expect(screen.getByTestId('move-iron-tail')).toBeVisible()
    expect(screen.queryByTestId('move-quick-attack')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('combobox', { name: 'Aprendizado' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Todos os métodos' }))
    fireEvent.click(screen.getByRole('combobox', { name: 'Tipo do golpe' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Elétrico' }))

    expect(await screen.findByText('Não foi possível buscar estes dados agora.')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    await waitFor(() => expect(screen.getByTestId('move-thunder-shock')).toBeVisible())
    expect(screen.queryByTestId('move-quick-attack')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('loads compatible direct and chain egg-move parents on demand with retry support', async () => {
    let failFirstMove = true
    const fetchMock = vi.fn((input: string | URL | Request) => {
      const url = String(input)
      if (url === `${API_BASE_URL}/move/273/`) {
        if (failFirstMove) {
          failFirstMove = false
          return Promise.resolve(new Response('{}', { status: 503 }))
        }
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

    const pikachuWithEggMove = {
      name: 'pikachu',
      moves: [move(84, 'thunder-shock', 'level-up', 1), move(273, 'wish', 'egg', 0)],
    } as Pokemon
    const pikachuSpecies = {
      name: 'pikachu',
      egg_groups: [resource('egg-group', 5, 'ground'), resource('egg-group', 6, 'fairy')],
      is_baby: false,
    } as Species

    renderTab(true, { pokemon: pikachuWithEggMove, species: pikachuSpecies })

    // No egg-group or move parent requests before expanding.
    expect(fetchMock).not.toHaveBeenCalled()

    const toggle = screen.getByRole('button', { name: 'Ver pais compatíveis' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(toggle)
    expect(await screen.findByText('Não foi possível carregar os pais compatíveis agora.')).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByRole('heading', { name: 'Pais diretos' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Herança em cadeia / Mirror Herb' })).toBeVisible()
    expect(screen.getByRole('link', { name: /Clefairy/i })).toHaveAttribute('href', '/pokemon/clefairy')
    expect(screen.getByRole('link', { name: /Eevee/i })).toHaveAttribute('href', '/pokemon/eevee')
    expect(screen.getByText(/sem precisar compartilhar grupo de ovos/i)).toBeVisible()
  })

  it('explains Undiscovered and Ditto breeding behavior explicitly without fetching egg groups', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    renderTab(true, {
      pokemon: { name: 'mewtwo', moves: [move(94, 'psychic', 'level-up', 1)] } as Pokemon,
      species: { name: 'mewtwo', egg_groups: [resource('egg-group', 15, 'no-eggs')], is_baby: false } as Species,
    })
    expect(screen.getByText('Grupo de ovos: Não descoberto')).toBeVisible()
    expect(screen.getByText(/não procriam/i)).toBeVisible()

    cleanup()

    renderTab(true, {
      pokemon: { name: 'ditto', moves: [move(144, 'transform', 'level-up', 1)] } as Pokemon,
      species: { name: 'ditto', egg_groups: [resource('egg-group', 13, 'ditto')], is_baby: false } as Species,
    })
    expect(screen.getByText('Comportamento de criação do Ditto')).toBeVisible()
    expect(screen.getByText(/não nasce de ovos/i)).toBeVisible()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
