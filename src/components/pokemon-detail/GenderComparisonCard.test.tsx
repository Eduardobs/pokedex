import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../../contexts/LanguageContext'
import type { Pokemon, Species } from '../../types'
import { GenderComparisonCard } from './GenderComparisonCard'

const SPRITE_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon'

function makeSpecies(hasGenderDifferences: boolean): Species {
  return {
    id: 25,
    name: 'pikachu',
    flavor_text_entries: [],
    genera: [],
    color: { name: 'yellow', url: 'https://pokeapi.co/api/v2/pokemon-color/10/' },
    shape: null,
    habitat: null,
    generation: { name: 'generation-i', url: 'https://pokeapi.co/api/v2/generation/1/' },
    growth_rate: { name: 'medium', url: 'https://pokeapi.co/api/v2/growth-rate/2/' },
    egg_groups: [],
    evolution_chain: null,
    gender_rate: 4,
    capture_rate: 190,
    base_happiness: 50,
    hatch_counter: 10,
    has_gender_differences: hasGenderDifferences,
    forms_switchable: false,
    is_baby: false,
    is_legendary: false,
    is_mythical: false,
    varieties: [],
  }
}

function makePokemon(overrides?: Partial<Pokemon>): Pokemon {
  return {
    id: 25,
    name: 'pikachu',
    height: 4,
    weight: 60,
    base_experience: 112,
    order: 35,
    is_default: true,
    location_area_encounters: 'https://pokeapi.co/api/v2/pokemon/25/encounters',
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
    types: [{ slot: 1, type: { name: 'electric', url: 'https://pokeapi.co/api/v2/type/13/' } }],
    stats: [],
    abilities: [],
    moves: [],
    species: { name: 'pikachu', url: 'https://pokeapi.co/api/v2/pokemon-species/25/' },
    forms: [],
    game_indices: [],
    ...overrides,
  }
}

describe('GenderComparisonCard', () => {
  afterEach(() => {
    cleanup()
  })
  it('renders nothing when species has no gender differences', () => {
    const { container } = render(
      <MemoryRouter>
        <LanguageProvider>
          <GenderComparisonCard
            pokemon={makePokemon()}
            species={makeSpecies(false)}
            shiny={false}
            onShinyChange={vi.fn()}
          />
        </LanguageProvider>
      </MemoryRouter>,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('renders side-by-side Male and Female artwork with accessible alt texts and shiny toggle', () => {
    const onShinyChange = vi.fn()
    render(
      <MemoryRouter>
        <LanguageProvider>
          <GenderComparisonCard
            pokemon={makePokemon()}
            species={makeSpecies(true)}
            shiny={false}
            onShinyChange={onShinyChange}
          />
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Diferenças visuais de gênero' })).toBeInTheDocument()
    expect(screen.getByText('A fêmea tem um recorte em formato de coração na ponta da cauda.')).toBeInTheDocument()
    expect(screen.getByText('A fêmea tem um recorte em formato de coração na ponta da cauda.')).toBeInTheDocument()
    const maleImage = screen.getByAltText('Pikachu — Macho (Normal)')
    const femaleImage = screen.getByAltText('Pikachu — Fêmea (Normal)')
    expect(maleImage).toHaveAttribute('src', `${SPRITE_BASE}/other/home/25.png`)
    expect(femaleImage).toHaveAttribute('src', `${SPRITE_BASE}/other/home/female/25.png`)

    fireEvent.click(screen.getByRole('button', { name: 'Exibir versões shiny' }))
    expect(onShinyChange).toHaveBeenCalledWith(true)
  })

  it('shows an explicit fallback notice when high-resolution female artwork is unavailable', () => {
    const pokemon = makePokemon({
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
    })

    render(
      <MemoryRouter>
        <LanguageProvider>
          <GenderComparisonCard pokemon={pokemon} species={makeSpecies(true)} shiny={false} onShinyChange={vi.fn()} />
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByText(/Sprite de jogo/i)).toBeInTheDocument()
    expect(screen.getByAltText('Pikachu — Fêmea (Normal)')).toHaveAttribute('src', `${SPRITE_BASE}/female/445.png`)
  })

  it('explicitly warns when the female sprite is unavailable and never substitutes the male sprite', () => {
    const pokemon = makePokemon({
      name: 'pikachu-gmax',
      sprites: {
        front_default: `${SPRITE_BASE}/10199.png`,
        front_female: null,
        front_shiny: `${SPRITE_BASE}/shiny/10199.png`,
        front_shiny_female: null,
      },
    })

    render(
      <MemoryRouter>
        <LanguageProvider>
          <GenderComparisonCard pokemon={pokemon} species={makeSpecies(true)} shiny={false} onShinyChange={vi.fn()} />
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Esta forma ou variação não possui sprite feminino oficial disponível na PokéAPI.',
    )
    expect(screen.queryByAltText(/Fêmea/)).not.toBeInTheDocument()
    expect(screen.getByAltText('Pikachu Gmax — Macho (Normal)')).toBeInTheDocument()
  })
})
