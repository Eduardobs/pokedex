import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '../config/app'
import { LanguageProvider } from '../contexts/LanguageContext'
import { evictApiCache } from '../lib/api-client'
import { CatchCalculatorPage } from './CatchCalculatorPage'

const ref = (name: string, endpoint: string, id = 1) => ({
  name,
  url: `${API_BASE_URL}/${endpoint}/${id}/`,
})

function buildPokemon(id: number, name: string, types: string[], weight: number, hp: number, speed: number) {
  return {
    id,
    name,
    height: 10,
    weight,
    base_experience: 100,
    order: id,
    is_default: true,
    location_area_encounters: `${API_BASE_URL}/pokemon/${id}/encounters`,
    sprites: {
      front_default: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`,
      front_shiny: null,
      other: {
        'official-artwork': {
          front_default: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
          front_shiny: null,
        },
      },
    },
    types: types.map((type, idx) => ({ slot: idx + 1, type: ref(type, 'type', idx + 1) })),
    stats: [
      { base_stat: hp, effort: 0, stat: ref('hp', 'stat', 1) },
      { base_stat: 55, effort: 0, stat: ref('attack', 'stat', 2) },
      { base_stat: 80, effort: 0, stat: ref('defense', 'stat', 3) },
      { base_stat: 35, effort: 0, stat: ref('special-attack', 'stat', 4) },
      { base_stat: 60, effort: 0, stat: ref('special-defense', 'stat', 5) },
      { base_stat: speed, effort: 0, stat: ref('speed', 'stat', 6) },
    ],
    abilities: [],
    moves: [],
    species: ref(name, 'pokemon-species', id),
    forms: [ref(name, 'pokemon-form', id)],
    game_indices: [],
  }
}

function buildSpecies(id: number, name: string, captureRate: number) {
  return {
    id,
    name,
    flavor_text_entries: [],
    genera: [],
    color: ref('blue', 'pokemon-color', 1),
    shape: null,
    habitat: null,
    generation: ref('generation-iii', 'generation', 3),
    growth_rate: ref('slow', 'growth-rate', 1),
    egg_groups: [],
    evolution_chain: null,
    gender_rate: -1,
    capture_rate: captureRate,
    base_happiness: 35,
    hatch_counter: 40,
    has_gender_differences: false,
    forms_switchable: false,
    is_baby: false,
    is_legendary: false,
    is_mythical: false,
    varieties: [{ is_default: true, pokemon: ref(name, 'pokemon', id) }],
  }
}

const BELDUM = buildPokemon(374, 'beldum', ['steel', 'psychic'], 952, 40, 30)
const BELDUM_SPECIES = buildSpecies(374, 'beldum', 3)
const MEWTWO = buildPokemon(150, 'mewtwo', ['psychic'], 1220, 106, 130)
const MEWTWO_SPECIES = buildSpecies(150, 'mewtwo', 3)

const DIRECTORY = {
  count: 2,
  next: null,
  previous: null,
  results: [ref('beldum', 'pokemon', 374), ref('mewtwo', 'pokemon', 150)],
}

function stubFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/pokemon?')) return Response.json(DIRECTORY)
      if (url.endsWith('/pokemon/beldum')) return Response.json(BELDUM)
      if (url.endsWith('/pokemon-species/374/')) return Response.json(BELDUM_SPECIES)
      if (url.endsWith('/pokemon/mewtwo')) return Response.json(MEWTWO)
      if (url.endsWith('/pokemon-species/150/')) return Response.json(MEWTWO_SPECIES)
      return new Response('{}', { status: 404 })
    }),
  )
}

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location-probe">{`${location.pathname}${location.search}`}</output>
}

function renderPage(initialEntry = '/catch-calculator?pokemon=beldum') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LanguageProvider>
        <CatchCalculatorPage />
        <LocationProbe />
      </LanguageProvider>
    </MemoryRouter>,
  )
}

describe('CatchCalculatorPage', () => {
  afterEach(() => {
    cleanup()
    evictApiCache('pokemon?limit=2000&offset=0')
    evictApiCache('pokemon/beldum')
    evictApiCache('pokemon/mewtwo')
    evictApiCache(`${API_BASE_URL}/pokemon-species/374/`)
    evictApiCache(`${API_BASE_URL}/pokemon-species/150/`)
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('pre-fills Beldum from URL, displays live odds, and guarantees 100% with Master Ball', async () => {
    stubFetch()
    renderPage('/catch-calculator?pokemon=beldum')

    expect(await screen.findByRole('heading', { name: 'Beldum' })).toBeInTheDocument()
    expect(screen.getByText('95,2 kg')).toBeInTheDocument()

    // Select Master Ball -> 100% guaranteed
    const ballGrid = screen.getByRole('group', { name: 'Poké Ball e contexto' })
    fireEvent.click(within(ballGrid).getByRole('button', { name: /Master Ball/i }))
    const resultsRegion = screen.getByLabelText('Resultados da taxa de captura')
    expect(within(resultsRegion).getAllByText('100%').length).toBeGreaterThanOrEqual(1)
    expect(within(resultsRegion).getByText('Garantida')).toBeInTheDocument()
  })

  it('shows dynamic contextual inputs only for balls that require them', async () => {
    stubFetch()
    renderPage('/catch-calculator?pokemon=beldum')
    await screen.findByRole('heading', { name: 'Beldum' })

    // Default Ultra Ball has no contextual inputs
    expect(screen.queryByText(/Condições contextuais:/i)).not.toBeInTheDocument()

    const ballGrid = screen.getByRole('group', { name: 'Poké Ball e contexto' })

    // Quick Ball -> Turn number input
    fireEvent.click(within(ballGrid).getByRole('button', { name: /Quick Ball/i }))
    expect(screen.getByText(/Condições contextuais: Quick Ball/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Número do turno', { selector: 'input[type="range"]' })).toBeInTheDocument()

    // Dusk Ball -> Night/Cave checkbox
    fireEvent.click(within(ballGrid).getByRole('button', { name: /Dusk Ball/i }))
    expect(screen.getByLabelText(/É noite ou dentro de uma caverna/i)).toBeInTheDocument()

    // Repeat Ball -> Already caught checkbox
    fireEvent.click(within(ballGrid).getByRole('button', { name: /Repeat Ball/i }))
    expect(screen.getByLabelText(/Espécie já registrada como capturada/i)).toBeInTheDocument()

    // Level Ball -> Player active Pokémon level
    fireEvent.click(within(ballGrid).getByRole('button', { name: /Level Ball/i }))
    expect(screen.getByLabelText('Nível do seu Pokémon ativo', { selector: 'input[type="range"]' })).toBeInTheDocument()
  })

  it('updates odds when toggling False Swipe, Sleep status, Generation ruleset, and Top 3 recommendations', async () => {
    stubFetch()
    renderPage('/catch-calculator?pokemon=beldum')
    await screen.findByRole('heading', { name: 'Beldum' })

    const resultsRegion = screen.getByLabelText('Resultados da taxa de captura')
    const initialText = resultsRegion.textContent

    fireEvent.click(screen.getByRole('button', { name: /1 HP \/ False Swipe/i }))
    fireEvent.click(screen.getByRole('button', { name: /Dormindo \/ Congelado/i }))
    expect(resultsRegion.textContent).not.toBe(initialText)

    // Switch to Gen 3-4 -> Critical Capture becomes N/D and modifiers note appears
    fireEvent.click(screen.getByRole('button', { name: 'Gen 3–4' }))
    expect(within(resultsRegion).getByText('N/D (Gen 3–4)')).toBeInTheDocument()
    expect(screen.getByText(/não existem nas regras de Gen 3–4/i)).toBeInTheDocument()

    // Top 3 recommendations are clickable
    const topBallsSection = screen.getByLabelText('3 melhores Poké Balls')
    const topButtons = within(topBallsSection).getAllByRole('button')
    expect(topButtons).toHaveLength(3)
    fireEvent.click(topButtons[0])
    expect(topButtons[0]).toHaveAttribute('aria-pressed', 'true')
  })

  it('switches target Pokémon via quick preset and updates URL query parameter', async () => {
    stubFetch()
    renderPage('/catch-calculator?pokemon=beldum')
    await screen.findByRole('heading', { name: 'Beldum' })

    fireEvent.click(screen.getByRole('button', { name: 'Mewtwo' }))
    expect(await screen.findByRole('heading', { name: 'Mewtwo' })).toBeInTheDocument()
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/catch-calculator?pokemon=mewtwo')
  })
})
