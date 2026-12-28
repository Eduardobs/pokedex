import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { API_BASE_URL, GRAPHQL_API_URL } from '../config/app'
import { pokemonFixture, speciesFixture } from '../test/pokemon-fixtures'

const apiBase = API_BASE_URL

const catalogEntries = [
  { id: 25, name: 'pikachu', type: 'electric' },
  { id: 26, name: 'raichu', type: 'electric' },
  { id: 133, name: 'eevee', type: 'normal' },
  { id: 134, name: 'vaporeon', type: 'water' },
  { id: 135, name: 'jolteon', type: 'electric' },
  { id: 136, name: 'flareon', type: 'fire' },
  { id: 172, name: 'pichu', type: 'electric' },
  { id: 10100, name: 'raichu-alola', type: 'electric' },
] as const

const evolutionIndexPayload = {
  data: {
    pokemonspecies: [
      { id: 25, name: 'pikachu', evolution_chain_id: 10, pokemons: [{ id: 25, name: 'pikachu' }] },
      {
        id: 26,
        name: 'raichu',
        evolution_chain_id: 10,
        pokemons: [
          { id: 26, name: 'raichu' },
          { id: 10100, name: 'raichu-alola' },
        ],
      },
      { id: 133, name: 'eevee', evolution_chain_id: 67, pokemons: [{ id: 133, name: 'eevee' }] },
      { id: 134, name: 'vaporeon', evolution_chain_id: 67, pokemons: [{ id: 134, name: 'vaporeon' }] },
      { id: 135, name: 'jolteon', evolution_chain_id: 67, pokemons: [{ id: 135, name: 'jolteon' }] },
      { id: 136, name: 'flareon', evolution_chain_id: 67, pokemons: [{ id: 136, name: 'flareon' }] },
      { id: 172, name: 'pichu', evolution_chain_id: 10, pokemons: [{ id: 172, name: 'pichu' }] },
    ],
  },
}

const pikachuChain = {
  id: 10,
  baby_trigger_item: null,
  chain: {
    is_baby: true,
    species: { name: 'pichu', url: `${apiBase}/pokemon-species/172/` },
    evolution_details: [],
    evolves_to: [
      {
        is_baby: false,
        species: { name: 'pikachu', url: `${apiBase}/pokemon-species/25/` },
        evolution_details: [],
        evolves_to: [
          {
            is_baby: false,
            species: { name: 'raichu', url: `${apiBase}/pokemon-species/26/` },
            evolution_details: [],
            evolves_to: [],
          },
        ],
      },
    ],
  },
}

const eeveeChain = {
  id: 67,
  baby_trigger_item: null,
  chain: {
    is_baby: false,
    species: { name: 'eevee', url: `${apiBase}/pokemon-species/133/` },
    evolution_details: [],
    evolves_to: [
      {
        is_baby: false,
        species: { name: 'vaporeon', url: `${apiBase}/pokemon-species/134/` },
        evolution_details: [],
        evolves_to: [],
      },
      {
        is_baby: false,
        species: { name: 'jolteon', url: `${apiBase}/pokemon-species/135/` },
        evolution_details: [],
        evolves_to: [],
      },
      {
        is_baby: false,
        species: { name: 'flareon', url: `${apiBase}/pokemon-species/136/` },
        evolution_details: [],
        evolves_to: [],
      },
    ],
  },
}

function buildPokemonPayload(id: number, name: string, type: string) {
  return {
    ...pokemonFixture,
    id,
    name,
    species: { name: name.replace('-alola', ''), url: `${apiBase}/pokemon-species/${id === 10100 ? 26 : id}/` },
    types: [{ slot: 1, type: { name: type, url: `${apiBase}/type/1/` } }],
  }
}

function stubEvolutionLineFetch(options: { failChainOnce?: number } = {}) {
  let failedOnce = false
  const byName = new Map<string, ReturnType<typeof buildPokemonPayload>>(
    catalogEntries.map((entry) => [entry.name, buildPokemonPayload(entry.id, entry.name, entry.type)]),
  )

  return vi.fn(async (input: RequestInfo | URL) => {
    const rawUrl = String(input)
    if (rawUrl === GRAPHQL_API_URL) {
      return Response.json(evolutionIndexPayload)
    }
    const url = new URL(rawUrl)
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
    if (url.pathname === '/api/v2/evolution-chain/10') {
      if (options.failChainOnce === 10 && !failedOnce) {
        failedOnce = true
        return new Response('Server error', { status: 500 })
      }
      return Response.json(pikachuChain)
    }
    if (url.pathname === '/api/v2/evolution-chain/67') {
      return Response.json(eeveeChain)
    }
    const speciesMatch = /^\/api\/v2\/pokemon-species\/(\d+)$/.exec(url.pathname)
    if (speciesMatch) {
      return Response.json({
        ...speciesFixture,
        id: Number(speciesMatch[1]),
        name: 'pikachu',
        evolution_chain: { url: `${apiBase}/evolution-chain/10/` },
      })
    }
    const pokemonMatch = /^\/api\/v2\/pokemon\/([a-z0-9-]+)$/.exec(url.pathname)
    if (pokemonMatch) {
      const payload = byName.get(pokemonMatch[1])
      if (payload) return Response.json(payload)
    }
    return new Response('{}', { status: 404 })
  })
}

describe('PokedexPage evolutionary line view integration', () => {
  beforeEach(() => {
    window.location.hash = '#/pokemon'
    localStorage.clear()
    vi.stubGlobal('scrollTo', vi.fn())
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      callback(0)
      return 1
    })
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('switches to evolutionary line view, persists ?view=evolution-line, and displays full branching families', async () => {
    vi.stubGlobal('fetch', stubEvolutionLineFetch())
    render(<App />)

    expect(await screen.findByRole('heading', { level: 3, name: 'Pikachu' }, { timeout: 5000 })).toBeVisible()

    const evolutionButton = screen.getByRole('button', { name: 'Por linha evolutiva' })
    fireEvent.click(evolutionButton)

    await waitFor(() => expect(window.location.hash).toBe('#/pokemon?view=evolution-line'))

    const pichuFamily = await screen.findByRole('article', { name: 'Linha evolutiva de Pichu' })
    const eeveeFamily = await screen.findByRole('article', { name: 'Linha evolutiva de Eevee' })
    expect(pichuFamily).toBeVisible()
    expect(eeveeFamily).toBeVisible()

    // Pichu family includes Pichu -> Pikachu -> Raichu / Alolan Raichu
    expect(within(pichuFamily).getByRole('link', { name: /Pichu/i })).toBeVisible()
    expect(within(pichuFamily).getByRole('link', { name: /Pikachu/i })).toBeVisible()
    expect(within(pichuFamily).getAllByRole('link', { name: /Raichu/i })).toHaveLength(2)
    expect(within(pichuFamily).getByText('Forma de Alola')).toBeVisible()

    // Eevee family shows branching evolutions
    expect(within(eeveeFamily).getByText('Vaporeon')).toBeVisible()
    expect(within(eeveeFamily).getByText('Jolteon')).toBeVisible()
    expect(within(eeveeFamily).getByText('Flareon')).toBeVisible()

    // Keyboard ArrowLeft switches back to grid view
    fireEvent.keyDown(evolutionButton, { key: 'ArrowLeft' })
    await waitFor(() => expect(window.location.hash).toBe('#/pokemon'))
  })

  it('highlights matching members when filtered and supports toggling matches-only mode', async () => {
    window.location.hash = '#/pokemon?view=evolution-line&q=raichu'
    vi.stubGlobal('fetch', stubEvolutionLineFetch())
    render(<App />)

    const pichuFamily = await screen.findByRole('article', { name: 'Linha evolutiva de Pichu' })
    expect(screen.queryByRole('article', { name: 'Linha evolutiva de Eevee' })).not.toBeInTheDocument()

    // Full family is shown with Pichu/Pikachu dimmed and Raichu/Alolan Raichu highlighted
    const pichuLink = within(pichuFamily).getByRole('link', { name: /Pichu/i })
    expect(pichuLink).toHaveAttribute('data-dimmed', 'true')
    const raichuLinks = within(pichuFamily).getAllByRole('link', { name: /Raichu/i })
    expect(raichuLinks).toHaveLength(2)
    for (const link of raichuLinks) {
      expect(link).toHaveAttribute('data-matched', 'true')
    }

    // Toggle "Apenas correspondentes"
    const matchesOnlyButton = screen.getByRole('button', { name: 'Apenas correspondentes' })
    fireEvent.click(matchesOnlyButton)
    expect(matchesOnlyButton).toHaveAttribute('aria-pressed', 'true')
    expect(within(pichuFamily).queryByRole('link', { name: /Pichu/i })).not.toBeInTheDocument()
    expect(within(pichuFamily).getAllByRole('link', { name: /Raichu/i })).toHaveLength(2)
  })

  it('opens the species detail page directly on the Evolution tab from the family guide button', async () => {
    window.location.hash = '#/pokemon?view=evolution-line'
    vi.stubGlobal('fetch', stubEvolutionLineFetch())
    render(<App />)

    const pichuFamily = await screen.findByRole('article', { name: 'Linha evolutiva de Pichu' })
    const guideLink = within(pichuFamily).getByRole('link', { name: 'Guia de evolução' })
    expect(guideLink).toHaveAttribute('href', '#/pokemon/pikachu?tab=evolution')

    fireEvent.click(guideLink)
    const evolutionTab = await screen.findByRole('tab', { name: 'Evoluções' })
    await waitFor(() => expect(evolutionTab).toHaveAttribute('aria-selected', 'true'))
  })

  it('shows an inline error with retry when an evolution chain fails to load', async () => {
    window.location.hash = '#/pokemon?view=evolution-line'
    vi.resetModules()
    vi.stubGlobal('fetch', stubEvolutionLineFetch({ failChainOnce: 10 }))
    const { default: FreshApp } = await import('../App')
    render(<FreshApp />)

    const pichuFamily = await screen.findByRole('article', { name: 'Linha evolutiva de Pikachu' })
    expect(await within(pichuFamily).findByText('Não foi possível carregar esta linha evolutiva.')).toBeVisible()

    fireEvent.click(within(pichuFamily).getByRole('button', { name: 'Tentar novamente' }))
    const loadedFamily = await screen.findByRole('article', { name: 'Linha evolutiva de Pichu' })
    expect(within(loadedFamily).getByRole('link', { name: /Pichu/i })).toBeVisible()
  })
})
