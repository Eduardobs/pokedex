import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LanguageProvider } from '../../contexts/LanguageContext'
import type { Pokemon } from '../../types'
import { PokemonSizeWeightCard } from './PokemonSizeWeightCard'

function makePokemon(overrides: Partial<Pokemon> & { name: string; height: number; weight: number }): Pokemon {
  return {
    id: 25,
    base_experience: 112,
    order: 35,
    is_default: true,
    location_area_encounters: '',
    sprites: { front_default: null, front_shiny: null },
    types: [],
    stats: [],
    abilities: [],
    moves: [],
    species: { name: overrides.name, url: '' },
    forms: [],
    game_indices: [],
    held_items: [],
    ...overrides,
  }
}

function renderCard(pokemon: Pokemon) {
  return render(
    <LanguageProvider>
      <PokemonSizeWeightCard pokemon={pokemon} artwork={`/art/${pokemon.name}.png`} />
    </LanguageProvider>,
  )
}

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('PokemonSizeWeightCard', () => {
  it('renders proportional comparison, inline trainer SVG, and weight-based move power in metric by default', () => {
    const pikachu = makePokemon({ id: 25, name: 'pikachu', height: 4, weight: 60 })
    const { container } = renderCard(pikachu)

    expect(screen.getByRole('heading', { name: 'Comparação de tamanho e peso' })).toBeVisible()
    expect(screen.getByRole('img', { name: 'Comparação visual de altura entre Pikachu e um treinador' })).toBeVisible()
    expect(container.querySelector('svg.size-trainer-svg')).toBeInTheDocument()
    expect(screen.getByText('4,3× menor')).toBeVisible()
    expect(screen.getByText('20 de poder')).toBeVisible()
    expect(screen.getByText(/Pikachu mede 0,4 m e pesa 6 kg/)).toBeVisible()
    expect(screen.getByText('Heavy Slam e Heat Crash')).toBeVisible()
    expect(screen.getByText(/razão entre o peso do atacante e o peso do alvo/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'm / kg' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('switches between metric and imperial units', () => {
    const charizard = makePokemon({ id: 6, name: 'charizard', height: 17, weight: 905 })
    renderCard(charizard)

    expect(screen.getByText('Mesma altura')).toBeVisible()
    expect(screen.getByText('80 de poder')).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'ft / lbs' }))
    expect(screen.getByRole('button', { name: 'ft / lbs' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/Charizard mede 5'07" e pesa 199,5 lbs/)).toBeVisible()
    expect(screen.getByRole('slider', { name: 'Altura do treinador' })).toHaveAttribute('aria-valuetext', `5'07"`)
  })

  it('updates scale dynamically when trainer height changes and supports resetting to default', () => {
    const bulbasaur = makePokemon({ id: 1, name: 'bulbasaur', height: 7, weight: 69 })
    renderCard(bulbasaur)

    const slider = screen.getByRole('slider', { name: 'Altura do treinador' })
    expect(slider).toHaveValue('1.7')
    expect(screen.queryByRole('button', { name: 'Restaurar padrão' })).not.toBeInTheDocument()

    fireEvent.change(slider, { target: { value: '2.1' } })
    expect(slider).toHaveValue('2.1')
    expect(screen.getByText('3× menor')).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Restaurar padrão' }))
    expect(slider).toHaveValue('1.7')
    expect(screen.queryByRole('button', { name: 'Restaurar padrão' })).not.toBeInTheDocument()
  })

  it('handles extreme tiny and giant scales legibly with explicit ratio and scale notice', () => {
    const joltik = makePokemon({ id: 595, name: 'joltik', height: 1, weight: 6 })
    renderCard(joltik)

    expect(screen.getByText('17× menor')).toBeVisible()
    expect(screen.getByRole('note')).toHaveTextContent(/Escala extrema/)

    cleanup()

    const eternatus = makePokemon({ id: 890, name: 'eternatus', height: 200, weight: 9500 })
    renderCard(eternatus)

    expect(screen.getByText('11,8× maior')).toBeVisible()
    expect(screen.getByText('120 de poder')).toBeVisible()
    expect(screen.getByRole('note')).toHaveTextContent(/Escala extrema/)
  })
})
