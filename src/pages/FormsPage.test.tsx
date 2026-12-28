import { API_BASE_URL } from '../config/app'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../contexts/LanguageContext'
import type { ApiList, NamedResource } from '../types'
import { FormsPage } from './FormsPage'

const { fetchPokemonRarityDetailsMock, fetchPokemonRegionDetailsMock, fetchPokemonSortDetailsMock, useApiMock } =
  vi.hoisted(() => ({
    fetchPokemonRarityDetailsMock: vi.fn(),
    fetchPokemonRegionDetailsMock: vi.fn(),
    fetchPokemonSortDetailsMock: vi.fn(),
    useApiMock: vi.fn(),
  }))

vi.mock('../hooks/useApi', () => ({ useApi: useApiMock }))
vi.mock('../hooks/usePokemonCardDetails', () => ({
  usePokemonCardDetails: () => ({ data: {}, error: null, loading: false, retry: vi.fn() }),
}))
vi.mock('../lib/pokemon-catalog', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/pokemon-catalog')>()),
  fetchPokemonRarityDetails: fetchPokemonRarityDetailsMock,
  fetchPokemonRegionDetails: fetchPokemonRegionDetailsMock,
  fetchPokemonSortDetails: fetchPokemonSortDetailsMock,
}))
vi.mock('../components/PokemonCard', () => ({
  PokemonCard: ({
    resource,
    category,
    shiny,
    sortMetric,
  }: {
    resource?: NamedResource
    category?: string
    shiny?: boolean
    sortMetric?: { label: string; value: number | string }
  }) => (
    <div
      data-testid="form-card"
      data-category={category}
      data-shiny={shiny ? 'true' : 'false'}
      data-sort-metric={sortMetric ? `${sortMetric.label}: ${sortMetric.value}` : ''}
    >
      {resource?.name}
    </div>
  ),
}))

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location-search">{location.search}</output>
}

const sampleForms: NamedResource[] = [
  { name: 'raichu-alola', url: `${API_BASE_URL}/pokemon-form/10100/` },
  { name: 'charizard-mega-x', url: `${API_BASE_URL}/pokemon-form/10034/` },
  { name: 'butterfree-gmax', url: `${API_BASE_URL}/pokemon-form/10198/` },
  { name: 'rotom-heat', url: `${API_BASE_URL}/pokemon-form/10008/` },
  { name: 'arceus-fire', url: `${API_BASE_URL}/pokemon-form/10049/` },
  { name: 'deerling-summer', url: `${API_BASE_URL}/pokemon-form/10068/` },
  { name: 'vivillon-savanna', url: `${API_BASE_URL}/pokemon-form/10099/` },
  { name: 'kyogre-primal', url: `${API_BASE_URL}/pokemon-form/10077/` },
  // Base and duplicate entries must be ignored
  { name: 'pikachu', url: `${API_BASE_URL}/pokemon-form/25/` },
  { name: 'vivillon-meadow', url: `${API_BASE_URL}/pokemon-form/666/` },
  { name: 'scatterbug-savanna', url: `${API_BASE_URL}/pokemon-form/10098/` },
]

const sampleSpecies: NamedResource[] = [
  { name: 'charizard', url: `${API_BASE_URL}/pokemon-species/6/` },
  { name: 'butterfree', url: `${API_BASE_URL}/pokemon-species/12/` },
  { name: 'pikachu', url: `${API_BASE_URL}/pokemon-species/25/` },
  { name: 'raichu', url: `${API_BASE_URL}/pokemon-species/26/` },
  { name: 'kyogre', url: `${API_BASE_URL}/pokemon-species/382/` },
  { name: 'rotom', url: `${API_BASE_URL}/pokemon-species/479/` },
  { name: 'arceus', url: `${API_BASE_URL}/pokemon-species/493/` },
  { name: 'deerling', url: `${API_BASE_URL}/pokemon-species/585/` },
  { name: 'vivillon', url: `${API_BASE_URL}/pokemon-species/666/` },
]

function apiList(results: NamedResource[]): ApiList {
  return { count: results.length, next: null, previous: null, results }
}

function renderForms(initialEntry = '/forms') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LanguageProvider>
        <Routes>
          <Route
            path="/forms"
            element={
              <>
                <FormsPage />
                <LocationProbe />
              </>
            }
          />
        </Routes>
      </LanguageProvider>
    </MemoryRouter>,
  )
}

describe('FormsPage expanded categories', () => {
  beforeEach(() => {
    useApiMock.mockReset()
    fetchPokemonRarityDetailsMock.mockReset()
    fetchPokemonRegionDetailsMock.mockReset()
    fetchPokemonSortDetailsMock.mockReset()

    useApiMock.mockImplementation((pathOrUrl: string | null) => {
      if (!pathOrUrl) return { data: null, loading: false, error: null }
      if (pathOrUrl.startsWith('pokemon-form')) return { data: apiList(sampleForms), loading: false, error: null }
      if (pathOrUrl.startsWith('pokemon-species')) return { data: apiList(sampleSpecies), loading: false, error: null }
      if (pathOrUrl === 'type/fire') {
        return {
          data: {
            pokemon: [
              { pokemon: { name: 'charizard-mega-x', url: 'pokemon/charizard-mega-x' } },
              { pokemon: { name: 'rotom-heat', url: 'pokemon/rotom-heat' } },
            ],
          },
          loading: false,
          error: null,
        }
      }
      if (pathOrUrl === 'type/bug') {
        return {
          data: {
            pokemon: [
              { pokemon: { name: 'butterfree-gmax', url: 'pokemon/butterfree-gmax' } },
              { pokemon: { name: 'vivillon', url: 'pokemon/vivillon' } },
            ],
          },
          loading: false,
          error: null,
        }
      }
      throw new Error(`Unexpected endpoint: ${pathOrUrl}`)
    })
  })

  afterEach(cleanup)

  it('renders all 7 categories plus All with exact counts and persists ?category in the URL', () => {
    renderForms('/forms?category=cosmetic')

    expect(screen.getByRole('button', { name: /^Todas/ })).toHaveTextContent('8')
    expect(screen.getByRole('button', { name: /Batalha e Mudança/ })).toHaveTextContent('2')
    expect(screen.getByRole('button', { name: /Sazonais e Ambientais/ })).toHaveTextContent('1')
    expect(screen.getByRole('button', { name: /Cosméticas e Colecionáveis/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Ancestrais e Primais/ })).toHaveTextContent('1')

    expect(screen.getAllByTestId('form-card').map((card) => card.textContent)).toEqual(['vivillon-savanna'])

    fireEvent.click(screen.getByRole('button', { name: /Ancestrais e Primais/ }))
    expect(screen.getByTestId('location-search')).toHaveTextContent('?category=ancient')
    expect(screen.getAllByTestId('form-card').map((card) => card.textContent)).toEqual(['kyogre-primal'])

    fireEvent.click(screen.getByRole('button', { name: /Sazonais e Ambientais/ }))
    expect(screen.getByTestId('location-search')).toHaveTextContent('?category=seasonal')
    expect(screen.getAllByTestId('form-card').map((card) => card.textContent)).toEqual(['deerling-summer'])
  })

  it('filters species-shared cosmetic and elemental forms by type, region, and rarity', async () => {
    fetchPokemonRegionDetailsMock.mockResolvedValue({
      vivillon: 'kalos',
      arceus: 'sinnoh',
      'rotom-heat': 'sinnoh',
    })
    fetchPokemonRarityDetailsMock.mockResolvedValue({
      arceus: { isLegendary: false, isMythical: true, isBaby: false },
    })

    renderForms()

    fireEvent.click(screen.getByRole('button', { name: 'Exibir filtros' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Fogo' }))

    expect(screen.getAllByTestId('form-card').map((card) => card.textContent)).toEqual([
      'charizard-mega-x',
      'rotom-heat',
      'arceus-fire',
    ])

    fireEvent.click(screen.getByRole('checkbox', { name: 'Mítico' }))
    await waitFor(() =>
      expect(screen.getAllByTestId('form-card').map((card) => card.textContent)).toEqual(['arceus-fire']),
    )

    fireEvent.click(screen.getByRole('checkbox', { name: 'Mítico' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Fogo' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Inseto' }))

    expect(screen.getAllByTestId('form-card').map((card) => card.textContent)).toEqual([
      'butterfree-gmax',
      'vivillon-savanna',
    ])

    fireEvent.click(screen.getByRole('combobox', { name: 'Região' }))
    fireEvent.click(screen.getByRole('option', { name: 'Kalos' }))
    await waitFor(() =>
      expect(screen.getAllByTestId('form-card').map((card) => card.textContent)).toEqual(['vivillon-savanna']),
    )
  })

  it('filters by EV yield, persists URL params, and exposes formatted sortMetric badges including missing values', async () => {
    const makeStats = (efforts: Partial<Record<string, number>>) =>
      ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed'].map((name) => ({
        base_stat: 60,
        effort: efforts[name] ?? 0,
        stat: { name, url: '' },
      }))

    fetchPokemonSortDetailsMock.mockResolvedValue({
      'raichu-alola': { stats: makeStats({ speed: 3 }), weight: 210, genderRate: 4 },
      'rotom-heat': { stats: makeStats({ speed: 1, 'special-attack': 1 }), weight: 3, genderRate: -1 },
      'charizard-mega-x': { stats: makeStats({ 'special-attack': 3 }), weight: null, genderRate: 1 },
    })

    renderForms('/forms?ev=speed&sort=ev-speed&order=desc')

    await waitFor(() =>
      expect(screen.getAllByTestId('form-card').map((card) => card.textContent)).toEqual([
        'raichu-alola',
        'rotom-heat',
      ]),
    )
    expect(screen.getAllByTestId('form-card').map((card) => card.getAttribute('data-sort-metric'))).toEqual([
      'EV: +3 Vel',
      'EV: +1 Vel',
    ])

    // Switch to weight descending without EV filter to confirm missing values move to the end with "—"
    fireEvent.click(screen.getByRole('button', { name: 'Remover filtro: EV: Velocidade' }))
    fireEvent.click(screen.getByRole('combobox', { name: 'Ordenar por' }))
    fireEvent.click(screen.getByRole('option', { name: 'Peso (kg)' }))

    await waitFor(() => {
      const cards = screen.getAllByTestId('form-card')
      expect(cards[0]).toHaveTextContent('raichu-alola')
      expect(cards[0]).toHaveAttribute('data-sort-metric', 'Peso: 21 kg')
      expect(cards[1]).toHaveTextContent('rotom-heat')
      expect(cards[1]).toHaveAttribute('data-sort-metric', 'Peso: 0,3 kg')
      const charizardCard = cards.find((card) => card.textContent === 'charizard-mega-x')
      expect(charizardCard).toHaveAttribute('data-sort-metric', 'Peso: —')
    })
    expect(screen.getByTestId('location-search')).toHaveTextContent('?sort=weight&order=desc')
  })
})
