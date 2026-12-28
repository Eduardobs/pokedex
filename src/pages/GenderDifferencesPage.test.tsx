import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL, GRAPHQL_API_URL } from '../config/app'
import { LanguageProvider } from '../contexts/LanguageContext'
import { clearApiCache } from '../lib/api-client'
import { clearGenderDifferenceCaches } from '../lib/gender-differences'
import { GenderDifferencesPage } from './GenderDifferencesPage'

const SPRITE_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon'

function LocationSearchProbe() {
  const { search } = useLocation()
  return <output data-testid="location-search">{search}</output>
}

function stubGenderDifferenceApi() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url === GRAPHQL_API_URL) {
      return new Response(
        JSON.stringify({
          data: {
            pokemonspecies: [
              {
                id: 3,
                name: 'venusaur',
                generation: { name: 'generation-i' },
                pokemons: [
                  {
                    id: 3,
                    name: 'venusaur',
                    pokemontypes: [
                      { slot: 1, type: { name: 'grass' } },
                      { slot: 2, type: { name: 'poison' } },
                    ],
                  },
                ],
              },
              {
                id: 25,
                name: 'pikachu',
                generation: { name: 'generation-i' },
                pokemons: [{ id: 25, name: 'pikachu', pokemontypes: [{ slot: 1, type: { name: 'electric' } }] }],
              },
              {
                id: 445,
                name: 'garchomp',
                generation: { name: 'generation-iv' },
                pokemons: [
                  {
                    id: 445,
                    name: 'garchomp',
                    pokemontypes: [
                      { slot: 1, type: { name: 'dragon' } },
                      { slot: 2, type: { name: 'ground' } },
                    ],
                  },
                ],
              },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url === `${API_BASE_URL}/pokemon/venusaur`) {
      return new Response(
        JSON.stringify({
          sprites: {
            front_default: `${SPRITE_BASE}/3.png`,
            front_female: `${SPRITE_BASE}/female/3.png`,
            front_shiny: `${SPRITE_BASE}/shiny/3.png`,
            front_shiny_female: `${SPRITE_BASE}/shiny/female/3.png`,
            other: {
              home: {
                front_default: `${SPRITE_BASE}/other/home/3.png`,
                front_female: `${SPRITE_BASE}/other/home/female/3.png`,
                front_shiny: `${SPRITE_BASE}/other/home/shiny/3.png`,
                front_shiny_female: `${SPRITE_BASE}/other/home/shiny/female/3.png`,
              },
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url === `${API_BASE_URL}/pokemon/pikachu`) {
      return new Response(
        JSON.stringify({
          sprites: {
            front_default: `${SPRITE_BASE}/25.png`,
            front_female: `${SPRITE_BASE}/female/25.png`,
            front_shiny: `${SPRITE_BASE}/shiny/25.png`,
            front_shiny_female: `${SPRITE_BASE}/shiny/female/25.png`,
            other: {
              home: {
                front_default: `${SPRITE_BASE}/other/home/25.png`,
                front_female: `${SPRITE_BASE}/other/home/female/25.png`,
                front_shiny: `${SPRITE_BASE}/other/home/shiny/25.png`,
                front_shiny_female: `${SPRITE_BASE}/other/home/shiny/female/25.png`,
              },
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    if (url === `${API_BASE_URL}/pokemon/garchomp`) {
      return new Response(
        JSON.stringify({
          sprites: {
            front_default: `${SPRITE_BASE}/445.png`,
            front_female: `${SPRITE_BASE}/female/445.png`,
            front_shiny: `${SPRITE_BASE}/shiny/445.png`,
            front_shiny_female: `${SPRITE_BASE}/shiny/female/445.png`,
            other: {
              home: {
                front_default: `${SPRITE_BASE}/other/home/445.png`,
                front_female: null,
                front_shiny: `${SPRITE_BASE}/other/home/shiny/445.png`,
                front_shiny_female: null,
              },
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return new Response('{}', { status: 404 })
  })
}

function renderGallery(initialEntry = '/gender-differences') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LanguageProvider>
        <Routes>
          <Route
            path="/gender-differences"
            element={
              <>
                <GenderDifferencesPage />
                <LocationSearchProbe />
              </>
            }
          />
        </Routes>
      </LanguageProvider>
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  clearGenderDifferenceCaches()
  clearApiCache()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('GenderDifferencesPage', () => {
  it('renders side-by-side Male and Female sprites, game-sprite fallback notices, and supports global and per-card shiny toggles', async () => {
    vi.stubGlobal('fetch', stubGenderDifferenceApi())
    renderGallery()

    expect(await screen.findByRole('heading', { name: 'Pikachu' })).toBeInTheDocument()
    expect(screen.getByText('A fêmea tem um recorte em formato de coração na ponta da cauda.')).toBeInTheDocument()
    expect(screen.getByText('A fêmea tem um recorte em formato de coração na ponta da cauda.')).toBeInTheDocument()
    expect(await screen.findByAltText('Pikachu — Macho (Normal)')).toHaveAttribute(
      'src',
      `${SPRITE_BASE}/other/home/25.png`,
    )
    expect(screen.getByAltText('Pikachu — Fêmea (Normal)')).toHaveAttribute(
      'src',
      `${SPRITE_BASE}/other/home/female/25.png`,
    )

    // Garchomp falls back explicitly to game sprites because HOME female is null
    expect(screen.getByAltText('Garchomp — Fêmea (Normal)')).toHaveAttribute('src', `${SPRITE_BASE}/female/445.png`)
    expect(screen.getByText(/Sprite de jogo/i)).toBeInTheDocument()

    // Per-card Shiny toggle affects only Pikachu
    fireEvent.click(screen.getByRole('button', { name: 'Alternar versão Shiny de Pikachu' }))
    expect(screen.getByAltText('Pikachu — Fêmea (Shiny)')).toHaveAttribute(
      'src',
      `${SPRITE_BASE}/other/home/shiny/female/25.png`,
    )
    expect(screen.getByAltText('Venusaur — Fêmea (Normal)')).toBeInTheDocument()

    // Global Shiny toggle updates URL and switches all cards to Shiny
    fireEvent.click(screen.getByRole('button', { name: 'Exibir versões shiny' }))
    expect(screen.getByTestId('location-search')).toHaveTextContent('shiny=1')
    expect(screen.getByAltText('Venusaur — Fêmea (Shiny)')).toHaveAttribute(
      'src',
      `${SPRITE_BASE}/other/home/shiny/female/3.png`,
    )
  })

  it('filters by search query and reflects state in URL search params', async () => {
    vi.stubGlobal('fetch', stubGenderDifferenceApi())
    renderGallery('/gender-differences?region=sinnoh&sort=name&order=asc')

    expect(await screen.findByRole('heading', { name: 'Garchomp' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Pikachu' })).not.toBeInTheDocument()

    const searchInput = screen.getByRole('combobox', {
      name: 'Buscar espécie com diferença de gênero por nome ou número',
    })
    fireEvent.change(searchInput, { target: { value: 'missingno' } })

    await waitFor(() => {
      expect(screen.getByText('Nenhuma espécie encontrada')).toBeInTheDocument()
      expect(screen.getByTestId('location-search')).toHaveTextContent('q=missingno')
    })

    fireEvent.click(screen.getAllByRole('button', { name: 'Limpar filtros' })[0])
    expect(await screen.findByRole('heading', { name: 'Pikachu' })).toBeInTheDocument()
    expect(screen.getByTestId('location-search')).toHaveTextContent('')
  })

  it('supports dual-type filtering via the shared PokemonCatalogFilters panel', async () => {
    vi.stubGlobal('fetch', stubGenderDifferenceApi())
    renderGallery()

    expect(await screen.findByRole('heading', { name: 'Pikachu' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Exibir filtros' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Dragão' }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Garchomp' })).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Pikachu' })).not.toBeInTheDocument()
      expect(screen.getByTestId('location-search')).toHaveTextContent('type=dragon')
    })
  })

  it('renders an error state with retry when catalog loading fails', async () => {
    let fail = true
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (fail) return new Response('{}', { status: 503 })
      return stubGenderDifferenceApi()(input)
    })
    vi.stubGlobal('fetch', fetchMock)

    renderGallery()
    expect(await screen.findByText('Não foi possível carregar as diferenças de gênero')).toBeInTheDocument()

    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('heading', { name: 'Pikachu' })).toBeInTheDocument()
  })
})
