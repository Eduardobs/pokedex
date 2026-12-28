import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { API_BASE_URL } from '../config/app'
import { FavoritesProvider } from '../contexts/FavoritesContext'
import { LanguageProvider } from '../contexts/LanguageContext'
import { clearApiCache } from '../lib/api-client'
import { AdvancedSearchPage } from './AdvancedSearchPage'

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function makeMinimalPokemon(id: number, name: string, types: string[]) {
  return {
    id,
    name,
    height: 16,
    weight: 785,
    base_experience: 172,
    order: id,
    is_default: true,
    location_area_encounters: `${API_BASE_URL}/pokemon/${id}/encounters`,
    sprites: {
      front_default: null,
      front_shiny: null,
    },
    types: types.map((type, index) => ({
      slot: index + 1,
      type: { name: type, url: `${API_BASE_URL}/type/${index + 1}/` },
    })),
    stats: [
      { base_stat: 95, effort: 0, stat: { name: 'hp', url: `${API_BASE_URL}/stat/1/` } },
      { base_stat: 75, effort: 0, stat: { name: 'attack', url: `${API_BASE_URL}/stat/2/` } },
      { base_stat: 110, effort: 2, stat: { name: 'defense', url: `${API_BASE_URL}/stat/3/` } },
      { base_stat: 100, effort: 0, stat: { name: 'special-attack', url: `${API_BASE_URL}/stat/4/` } },
      { base_stat: 80, effort: 0, stat: { name: 'special-defense', url: `${API_BASE_URL}/stat/5/` } },
      { base_stat: 30, effort: 0, stat: { name: 'speed', url: `${API_BASE_URL}/stat/6/` } },
    ],
    abilities: [],
    moves: [],
    species: { name, url: `${API_BASE_URL}/pokemon-species/${id}/` },
    forms: [{ name, url: `${API_BASE_URL}/pokemon-form/${id}/` }],
    game_indices: [],
  }
}

function renderPage(initialEntry = '/advanced-search') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LanguageProvider>
        <FavoritesProvider>
          <Routes>
            <Route path="/advanced-search" element={<AdvancedSearchPage />} />
          </Routes>
        </FavoritesProvider>
      </LanguageProvider>
    </MemoryRouter>,
  )
}

describe('AdvancedSearchPage', () => {
  beforeEach(() => {
    clearApiCache()
    localStorage.setItem('atlas-language', 'en')
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('shows idle state when no criteria are active', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    renderPage()

    expect(screen.getByRole('heading', { name: 'Advanced Pokémon Search' })).toBeInTheDocument()
    expect(screen.getByText('Build your reverse query')).toBeInTheDocument()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('executes URL-persisted multi-criteria AND query and displays standard Pokédex cards and removable chips', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url.includes('/ability/regenerator')) {
        return jsonResponse({
          id: 144,
          name: 'regenerator',
          pokemon: [
            { is_hidden: true, slot: 3, pokemon: { name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` } },
            { is_hidden: true, slot: 3, pokemon: { name: 'toxapex', url: `${API_BASE_URL}/pokemon/748/` } },
          ],
        })
      }
      if (url.includes('/move/scald')) {
        return jsonResponse({
          id: 503,
          name: 'scald',
          learned_by_pokemon: [
            { name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` },
            { name: 'toxapex', url: `${API_BASE_URL}/pokemon/748/` },
          ],
        })
      }
      if (url.includes('/move/ice-beam')) {
        return jsonResponse({
          id: 58,
          name: 'ice-beam',
          learned_by_pokemon: [{ name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` }],
        })
      }
      if (url.includes('/type/water')) {
        return jsonResponse({
          pokemon: [
            { pokemon: { name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` } },
            { pokemon: { name: 'toxapex', url: `${API_BASE_URL}/pokemon/748/` } },
          ],
        })
      }
      if (url.includes('/pokemon?limit=')) {
        return jsonResponse({
          count: 2,
          next: null,
          previous: null,
          results: [
            { name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` },
            { name: 'toxapex', url: `${API_BASE_URL}/pokemon/748/` },
          ],
        })
      }
      if (url.includes('/pokemon/slowbro')) {
        return jsonResponse(makeMinimalPokemon(80, 'slowbro', ['water', 'psychic']))
      }
      if (url.includes('/pokemon/toxapex')) {
        return jsonResponse(makeMinimalPokemon(748, 'toxapex', ['poison', 'water']))
      }
      return jsonResponse({ error: 'not mocked' }, 404)
    })

    renderPage('/advanced-search?types=water&moves=scald,ice-beam&ability=regenerator')

    expect(await screen.findByRole('heading', { name: 'Slowbro' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Toxapex' })).not.toBeInTheDocument()

    // Removing the Ice Beam chip expands the intersection to include Toxapex too.
    const removeIceBeam = screen.getByRole('button', { name: 'Remove filter: Move: Ice Beam' })
    fireEvent.click(removeIceBeam)

    expect(await screen.findByRole('heading', { name: 'Toxapex' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Slowbro' })).toBeInTheDocument()
  })

  it('shows 0-results empty state with restrictive-criterion removal suggestions and recovers when clicked', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      if (url.includes('/ability/regenerator')) {
        return jsonResponse({
          id: 144,
          name: 'regenerator',
          pokemon: [{ is_hidden: true, slot: 3, pokemon: { name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` } }],
        })
      }
      if (url.includes('/type/fire')) {
        return jsonResponse({
          pokemon: [{ pokemon: { name: 'charizard', url: `${API_BASE_URL}/pokemon/6/` } }],
        })
      }
      if (url.includes('/pokemon?limit=')) {
        return jsonResponse({
          count: 2,
          next: null,
          previous: null,
          results: [
            { name: 'charizard', url: `${API_BASE_URL}/pokemon/6/` },
            { name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` },
          ],
        })
      }
      if (url.includes('/pokemon/slowbro')) {
        return jsonResponse(makeMinimalPokemon(80, 'slowbro', ['water', 'psychic']))
      }
      if (url.includes('/pokemon/charizard')) {
        return jsonResponse(makeMinimalPokemon(6, 'charizard', ['fire', 'flying']))
      }
      return jsonResponse({ error: 'not mocked' }, 404)
    })

    renderPage('/advanced-search?types=fire&ability=regenerator')

    expect(await screen.findByText('No Pokémon match every criterion')).toBeInTheDocument()
    const suggestionButton = screen.getByRole('button', { name: /Remove Fire/i })
    fireEvent.click(suggestionButton)

    expect(await screen.findByRole('heading', { name: 'Slowbro' })).toBeInTheDocument()
  })

  it('shows a notice when invalid URL parameters are ignored before making requests', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    renderPage('/advanced-search?ability=bad/../../slug&minSpe=9999&unknown=1')

    expect(screen.getByText('Some invalid or excessive URL parameters were automatically ignored.')).toBeInTheDocument()
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})
