import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '../config/app'
import { LanguageProvider } from '../contexts/LanguageContext'
import { evictApiCache } from '../lib/api-client'
import { PokemonComparisonPage } from './PokemonComparisonPage'

const ref = (name: string, endpoint: string, id = 1) => ({
  name,
  url: `${API_BASE_URL}/${endpoint}/${id}/`,
})

function buildPokemon(
  id: number,
  name: string,
  types: string[],
  stats: [number, number, number, number, number, number],
  effort: [number, number, number, number, number, number],
  abilities: { name: string; hidden?: boolean }[],
  moves: string[],
  speciesName = name,
) {
  const statNames = ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed']
  return {
    id,
    name,
    height: 17,
    weight: 905,
    base_experience: 240,
    order: id,
    is_default: id < 10000,
    location_area_encounters: `${API_BASE_URL}/pokemon/${id}/encounters`,
    sprites: {
      front_default: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`,
      front_shiny: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${id}.png`,
      other: {
        'official-artwork': {
          front_default: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`,
          front_shiny: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${id}.png`,
        },
      },
    },
    types: types.map((type, idx) => ({ slot: idx + 1, type: ref(type, 'type', idx + 1) })),
    stats: statNames.map((statName, idx) => ({
      base_stat: stats[idx],
      effort: effort[idx],
      stat: ref(statName, 'stat', idx + 1),
    })),
    abilities: abilities.map((ability, idx) => ({
      is_hidden: Boolean(ability.hidden),
      slot: idx + 1,
      ability: ref(ability.name, 'ability', idx + 1),
    })),
    moves: moves.map((moveName, idx) => ({
      move: ref(moveName, 'move', idx + 1),
      version_group_details: [],
    })),
    species: ref(speciesName, 'pokemon-species', id),
    forms: [ref(name, 'pokemon-form', id)],
    game_indices: [],
  }
}

function buildSpecies(id: number, name: string, generation: string, captureRate: number, growthRate: string) {
  return {
    id,
    name,
    flavor_text_entries: [],
    genera: [],
    color: ref('red', 'pokemon-color', 1),
    shape: null,
    habitat: null,
    generation: ref(generation, 'generation', 1),
    growth_rate: ref(growthRate, 'growth-rate', 1),
    egg_groups: [ref('monster', 'egg-group', 1), ref('dragon', 'egg-group', 14)],
    evolution_chain: null,
    gender_rate: 1,
    capture_rate: captureRate,
    base_happiness: 70,
    hatch_counter: 20,
    has_gender_differences: false,
    forms_switchable: false,
    is_baby: false,
    is_legendary: false,
    is_mythical: false,
    varieties: [{ is_default: true, pokemon: ref(name, 'pokemon', id) }],
  }
}

const CHARIZARD = buildPokemon(
  6,
  'charizard',
  ['fire', 'flying'],
  [78, 84, 78, 109, 85, 100],
  [0, 0, 0, 3, 0, 0],
  [{ name: 'blaze' }, { name: 'solar-power', hidden: true }],
  ['protect', 'flamethrower', 'air-slash'],
)

const BLASTOISE = buildPokemon(
  9,
  'blastoise',
  ['water'],
  [79, 83, 100, 85, 105, 78],
  [0, 0, 0, 0, 3, 0],
  [{ name: 'torrent' }, { name: 'rain-dish', hidden: true }],
  ['protect', 'surf', 'ice-beam'],
)

const RAICHU_ALOLA = buildPokemon(
  10100,
  'raichu-alola',
  ['electric', 'psychic'],
  [60, 85, 50, 95, 85, 110],
  [0, 0, 0, 0, 0, 3],
  [{ name: 'surge-surfer' }],
  ['protect', 'thunderbolt', 'psychic'],
  'raichu',
)

const DIRECTORY_LIST = {
  count: 3,
  next: null,
  previous: null,
  results: [ref('charizard', 'pokemon', 6), ref('blastoise', 'pokemon', 9), ref('raichu-alola', 'pokemon', 10100)],
}

function UrlProbe() {
  return <output data-testid="url">{useLocation().search}</output>
}

function renderPage(initialEntry = '/compare-pokemon') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LanguageProvider>
        <PokemonComparisonPage />
        <UrlProbe />
      </LanguageProvider>
    </MemoryRouter>,
  )
}

function stubApiFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((input: string) => {
      if (input.includes('pokemon?limit=')) return Promise.resolve(Response.json(DIRECTORY_LIST))
      if (input.includes('pokemon/charizard')) return Promise.resolve(Response.json(CHARIZARD))
      if (input.includes('pokemon/blastoise')) return Promise.resolve(Response.json(BLASTOISE))
      if (input.includes('pokemon/raichu-alola')) return Promise.resolve(Response.json(RAICHU_ALOLA))
      if (input.includes('pokemon-species/6') || input.includes('pokemon-species/charizard'))
        return Promise.resolve(Response.json(buildSpecies(6, 'charizard', 'generation-i', 45, 'medium-slow')))
      if (input.includes('pokemon-species/9') || input.includes('pokemon-species/blastoise'))
        return Promise.resolve(Response.json(buildSpecies(9, 'blastoise', 'generation-i', 45, 'medium-slow')))
      if (input.includes('pokemon-species/10100') || input.includes('pokemon-species/raichu'))
        return Promise.resolve(Response.json(buildSpecies(26, 'raichu', 'generation-i', 75, 'medium')))
      if (input.includes('/ability/')) return Promise.resolve(Response.json({ name: 'blaze', names: [] }))
      return Promise.resolve(new Response('{}', { status: 404 }))
    }),
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
  evictApiCache('pokemon?limit=2000&offset=0')
  evictApiCache('pokemon/charizard')
  evictApiCache('pokemon/blastoise')
  evictApiCache('pokemon/raichu-alola')
})

describe('PokemonComparisonPage', () => {
  it('loads Pokémon from URL, highlights base stats, toggles shiny/radar, and loads moves on demand', async () => {
    stubApiFetch()
    renderPage('/compare-pokemon?pokemon=charizard,blastoise')

    expect(await screen.findByRole('heading', { level: 3, name: 'Charizard' })).toBeVisible()
    expect(await screen.findByRole('heading', { level: 3, name: 'Blastoise' })).toBeVisible()

    // Identity shiny toggle
    const shinyToggle = screen.getByRole('button', { name: 'Ver shiny' })
    fireEvent.click(shinyToggle)
    expect(shinyToggle).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByAltText('Charizard — Shiny')).toHaveAttribute(
      'src',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/6.png',
    )

    // Base stats highlights & BST
    const statsTable = screen.getByRole('table', { name: 'Comparação de atributos base e total (BST)' })
    const spAtkRow = within(statsTable).getByRole('row', { name: /Atq\. especial/ })
    const spAtkCells = within(spAtkRow).getAllByRole('cell')
    expect(spAtkCells[0]).toHaveAttribute('data-highlight', 'highest')
    expect(spAtkCells[1]).toHaveAttribute('data-highlight', 'lowest')

    const bstRow = within(statsTable).getByRole('row', { name: /Total \(BST\)/ })
    expect(bstRow).toHaveTextContent('534')
    expect(bstRow).toHaveTextContent('530')

    // Overlaid radar toggle
    expect(screen.queryByRole('img', { name: /Gráfico radar comparativo/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Exibir gráfico radar' }))
    expect(screen.getByRole('img', { name: /Gráfico radar comparativo/ })).toBeInTheDocument()

    // Defensive effectiveness
    const defensiveTable = screen.getByRole('table', { name: 'Fraquezas, resistências e imunidades lado a lado' })
    expect(within(defensiveTable).getByRole('row', { name: /Fraquezas/ })).toHaveTextContent('4×')
    expect(within(defensiveTable).getByRole('row', { name: /Imunidades/ })).toHaveTextContent('0×')

    // Traits
    const traitsTable = screen.getByRole('table', {
      name: 'Habilidades, grupos de ovo, EV yield, taxa de captura e crescimento',
    })
    expect(within(traitsTable).getByRole('row', { name: /Taxa de captura/ })).toHaveTextContent('45')

    // On-demand moves comparison
    expect(screen.queryByRole('heading', { name: 'Movimentos em comum' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Comparar movimentos' }))
    expect(screen.getByRole('heading', { name: 'Movimentos em comum' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Protect' })).toHaveAttribute('href', '/explore/move/protect')
    expect(screen.getByRole('link', { name: 'Flamethrower' })).toHaveAttribute('href', '/explore/move/flamethrower')
    expect(screen.getByRole('link', { name: 'Surf' })).toHaveAttribute('href', '/explore/move/surf')
  })

  it('supports adding up to 4 slots, selecting special forms via autocomplete, and syncing the URL', async () => {
    stubApiFetch()
    renderPage('/compare-pokemon?pokemon=charizard,blastoise')
    expect(await screen.findByRole('heading', { level: 3, name: 'Charizard' })).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar Pokémon (2/4)' }))
    const thirdInput = screen.getByRole('combobox', { name: 'Pokémon 3' })
    fireEvent.focus(thirdInput)
    fireEvent.change(thirdInput, { target: { value: 'alolan raichu' } })

    const option = await screen.findByRole('option', { name: /Raichu Alola/ })
    fireEvent.click(option)

    expect(await screen.findByRole('heading', { level: 3, name: 'Raichu Alola' })).toBeVisible()
    expect(screen.getByTestId('url')).toHaveTextContent('pokemon=charizard%2Cblastoise%2Craichu-alola')

    // Remove the 3rd slot
    fireEvent.click(screen.getByRole('button', { name: 'Remover Pokémon 3' }))
    expect(screen.queryByRole('heading', { level: 3, name: 'Raichu Alola' })).not.toBeInTheDocument()
    expect(screen.getByTestId('url')).toHaveTextContent('pokemon=charizard%2Cblastoise')
  })

  it('rejects invalid Pokémon identifiers and allows retrying failed requests', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementationOnce((input: string) =>
          input.includes('pokemon?limit=')
            ? Promise.resolve(Response.json(DIRECTORY_LIST))
            : Promise.resolve(new Response('{}', { status: 503 })),
        )
        .mockResolvedValueOnce(new Response('{}', { status: 503 }))
        .mockResolvedValueOnce(Response.json(CHARIZARD))
        .mockResolvedValueOnce(Response.json(buildSpecies(6, 'charizard', 'generation-i', 45, 'medium-slow'))),
    )

    renderPage('/compare-pokemon?pokemon=charizard')
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('heading', { level: 3, name: 'Charizard' })).toBeVisible()

    const secondInput = screen.getByRole('combobox', { name: 'Pokémon 2' })
    fireEvent.change(secondInput, { target: { value: '../bad' } })
    const secondSection = screen.getByRole('heading', { name: 'Pokémon 2' }).closest('section')!
    fireEvent.click(within(secondSection).getByRole('button', { name: 'Selecionar Pokémon' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Use um nome de Pokémon ou número válido.')
  })
})
