import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { API_BASE_URL } from '../config/app'
import { pokemonFixture } from '../test/pokemon-fixtures'

const apiBase = API_BASE_URL

const catalogEntries = [
  { id: 1, name: 'bulbasaur', type: 'grass' },
  { id: 50, name: 'diglett', type: 'ground' },
  { id: 138, name: 'omanyte', type: 'rock' },
  { id: 149, name: 'dragonite', type: 'dragon' },
  { id: 793, name: 'nihilego', type: 'rock' },
  { id: 882, name: 'dracovish', type: 'water' },
  { id: 906, name: 'sprigatito', type: 'grass' },
  { id: 960, name: 'wiglett', type: 'water' },
  { id: 984, name: 'great-tusk', type: 'ground' },
  { id: 990, name: 'iron-treads', type: 'ground' },
] as const

function buildPokemonPayload(id: number, name: string, type: string) {
  return {
    ...pokemonFixture,
    id,
    name,
    sprites: {
      front_default: `${name}.png`,
      front_shiny: `${name}-shiny.png`,
      other: {
        'official-artwork': {
          front_default: `${name}-artwork.png`,
          front_shiny: `${name}-shiny-artwork.png`,
        },
      },
    },
    types: [{ slot: 1, type: { name: type, url: `${apiBase}/type/1/` } }],
  }
}

function stubCatalogFetch() {
  const byName = new Map<string, ReturnType<typeof buildPokemonPayload>>(
    catalogEntries.map((entry) => [entry.name, buildPokemonPayload(entry.id, entry.name, entry.type)]),
  )

  return vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input))
    if (url.pathname === '/api/v2/pokemon' && url.searchParams.get('limit') === '2000') {
      return Response.json({
        count: catalogEntries.length,
        next: null,
        previous: null,
        results: catalogEntries.map((entry) => ({
          name: entry.name,
          url: `${apiBase}/pokemon/${entry.id}/`,
        })),
      })
    }
    const match = /^\/api\/v2\/pokemon\/([a-z0-9-]+)$/.exec(url.pathname)
    if (match) {
      const payload = byName.get(match[1])
      if (payload) return Response.json(payload)
    }
    return new Response('{}', { status: 404 })
  })
}

describe('PokedexPage special groups integration', () => {
  beforeEach(() => {
    window.location.hash = '#/pokemon'
    localStorage.clear()
    vi.stubGlobal('scrollTo', vi.fn())
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      callback(0)
      return 1
    })
    vi.stubGlobal('fetch', stubCatalogFetch())
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('persists Paradox group selection in the URL and supports Past/Future sub-filtering', async () => {
    render(<App />)

    expect(await screen.findByRole('heading', { level: 3, name: 'Bulbasaur' })).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Exibir filtros' }))
    fireEvent.click(screen.getByRole('button', { name: /Paradox Pokémon/i }))

    await waitFor(() => expect(window.location.hash).toBe('#/pokemon?group=paradox'))
    expect(screen.getByRole('heading', { level: 2, name: 'Paradox Pokémon' })).toBeVisible()
    expect(screen.getByRole('heading', { level: 3, name: 'Great Tusk' })).toBeVisible()
    expect(screen.getByRole('heading', { level: 3, name: 'Iron Treads' })).toBeVisible()
    expect(screen.queryByRole('heading', { level: 3, name: 'Bulbasaur' })).not.toBeInTheDocument()

    const banner = screen.getByRole('region', { name: 'Paradox Pokémon' })
    fireEvent.click(banner.querySelector('button.era-paradox-past') as HTMLButtonElement)

    await waitFor(() => expect(window.location.hash).toBe('#/pokemon?group=paradox-past'))
    expect(screen.getByRole('heading', { level: 3, name: 'Great Tusk' })).toBeVisible()
    expect(screen.queryByRole('heading', { level: 3, name: 'Iron Treads' })).not.toBeInTheDocument()

    window.history.back()
    await waitFor(() => expect(window.location.hash).toBe('#/pokemon?group=paradox'))
    expect(await screen.findByRole('heading', { level: 3, name: 'Iron Treads' })).toBeVisible()
  })

  it('restores Fossil and Convergent groups from shared URLs with contextual badges', async () => {
    window.location.hash = '#/pokemon?group=fossil'
    render(<App />)

    expect(await screen.findByRole('heading', { level: 2, name: 'Pokémon Fósseis' })).toBeVisible()
    expect(screen.getByRole('heading', { level: 3, name: 'Omanyte' })).toBeVisible()
    expect(screen.getByRole('heading', { level: 3, name: 'Dracovish' })).toBeVisible()
    expect(screen.getByText('Fóssil Hélice')).toHaveAttribute('title', 'Restaurado de: Fóssil Hélice')
    expect(screen.getByText('Fóssil Peixe + Fóssil Dragão')).toHaveAttribute(
      'title',
      'Restaurado de: Fóssil Peixe + Fóssil Dragão',
    )

    cleanup()
    window.location.hash = '#/pokemon?group=convergent'
    render(<App />)

    expect(await screen.findByRole('heading', { level: 2, name: 'Espécies Convergentes' })).toBeVisible()
    expect(screen.getByRole('heading', { level: 3, name: 'Diglett' })).toBeVisible()
    expect(screen.getByRole('heading', { level: 3, name: 'Wiglett' })).toBeVisible()
    expect(screen.getByText('↔ Wiglett')).toHaveAttribute('title', 'Espécie convergente equivalente a Wiglett')
    expect(screen.getByText('↔ Diglett')).toHaveAttribute('title', 'Espécie convergente equivalente a Diglett')
  })

  it('groups First Partner Pokémon by generation and combines with search and Shiny mode', async () => {
    window.location.hash = '#/pokemon?group=starter'
    render(<App />)

    expect(await screen.findByRole('heading', { level: 2, name: 'Iniciais' })).toBeVisible()
    expect(screen.getByRole('heading', { level: 3, name: 'Geração I · Kanto' })).toBeVisible()
    expect(screen.getByRole('heading', { level: 3, name: 'Geração IX · Paldea' })).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Exibir versões shiny' }))
    expect(screen.getByAltText('Bulbasaur — Shiny')).toBeVisible()

    const search = screen.getByRole('combobox', { name: 'Filtrar todos os Pokémon por nome ou número' })
    fireEvent.change(search, { target: { value: 'sprig' } })

    await waitFor(() => expect(window.location.hash).toBe('#/pokemon?group=starter&q=sprig'))
    expect(screen.getByRole('heading', { level: 3, name: 'Sprigatito' })).toBeVisible()
    expect(screen.queryByRole('heading', { level: 3, name: 'Bulbasaur' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Agrupar por geração' }))
    expect(screen.queryByRole('heading', { level: 3, name: 'Geração IX · Paldea' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Sprigatito' })).toBeVisible()
  })
})
