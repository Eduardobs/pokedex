import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEYS } from '../../config/app'
import { LanguageProvider } from '../../contexts/LanguageContext'
import type { Pokemon, TypeDamageRelations } from '../../types'
import { PokemonTypeEffectivenessCard } from './PokemonTypeEffectivenessCard'

vi.mock('../../hooks/useApi', () => ({ useApi: () => ({ data: null, loading: false, error: null, retry: vi.fn() }) }))

const typeRef = (name: string) => ({ name, url: `https://pokeapi.co/api/v2/type/${name}/` })

const steelRelations: TypeDamageRelations = {
  double_damage_from: [typeRef('fire'), typeRef('fighting'), typeRef('ground')],
  half_damage_from: [
    typeRef('normal'),
    typeRef('grass'),
    typeRef('ice'),
    typeRef('flying'),
    typeRef('psychic'),
    typeRef('bug'),
    typeRef('rock'),
    typeRef('dragon'),
    typeRef('steel'),
    typeRef('fairy'),
  ],
  no_damage_from: [typeRef('poison')],
}

const psychicRelations: TypeDamageRelations = {
  double_damage_from: [typeRef('bug'), typeRef('ghost'), typeRef('dark')],
  half_damage_from: [typeRef('fighting'), typeRef('psychic')],
  no_damage_from: [],
}

const electricRelations: TypeDamageRelations = {
  double_damage_from: [typeRef('ground')],
  half_damage_from: [typeRef('electric'), typeRef('flying'), typeRef('steel')],
  no_damage_from: [],
}

function renderCard(
  props: React.ComponentProps<typeof PokemonTypeEffectivenessCard>,
  language?: 'pt-BR' | 'en' | 'es',
) {
  if (language) localStorage.setItem(STORAGE_KEYS.language, language)
  return render(
    <LanguageProvider>
      <PokemonTypeEffectivenessCard {...props} />
    </LanguageProvider>,
  )
}

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('PokemonTypeEffectivenessCard', () => {
  it('keeps the card clean without an ability selector when the Pokémon has no defensive type abilities', () => {
    const abilities: Pokemon['abilities'] = [
      { ability: { name: 'static', url: 'https://pokeapi.co/api/v2/ability/9/' }, is_hidden: false, slot: 1 },
    ]

    renderCard({
      pokemonTypes: ['electric'],
      abilities,
      typeRelations: [electricRelations],
      ready: true,
      error: false,
    })

    expect(screen.queryByRole('group')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByText('2×')).toBeInTheDocument()
  })

  it('recalculates matchups, highlights changed types, shows hidden badge and rule note on ability selection', () => {
    const bronzongAbilities: Pokemon['abilities'] = [
      { ability: { name: 'levitate', url: 'https://pokeapi.co/api/v2/ability/26/' }, is_hidden: false, slot: 1 },
      { ability: { name: 'heatproof', url: 'https://pokeapi.co/api/v2/ability/85/' }, is_hidden: false, slot: 2 },
      { ability: { name: 'heavy-metal', url: 'https://pokeapi.co/api/v2/ability/134/' }, is_hidden: true, slot: 3 },
    ]

    renderCard({
      pokemonTypes: ['steel', 'psychic'],
      abilities: bronzongAbilities,
      typeRelations: [steelRelations, psychicRelations],
      ready: true,
      error: false,
    })

    const defaultBtn = screen.getByRole('button', { name: 'Padrão (apenas tipos)' })
    const levitateBtn = screen.getByRole('button', { name: 'Levitate' })
    const heatproofBtn = screen.getByRole('button', { name: 'Heatproof' })

    expect(defaultBtn).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: /Heavy Metal/i })).toBeNull()

    fireEvent.click(levitateBtn)

    expect(levitateBtn).toHaveAttribute('aria-pressed', 'true')
    expect(defaultBtn).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('status')).toHaveTextContent('Levitate concede imunidade a golpes do tipo Terrestre.')
    expect(screen.getByLabelText('alterado de 2× para 0×')).toBeInTheDocument()

    fireEvent.click(heatproofBtn)

    expect(heatproofBtn).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('status')).toHaveTextContent(
      'Heatproof reduz pela metade o dano recebido de golpes de Fogo.',
    )
    expect(screen.getByText('Neutros pela habilidade (1×)')).toBeInTheDocument()
    expect(screen.getByLabelText('alterado de 2× para 1×')).toBeInTheDocument()

    fireEvent.click(defaultBtn)

    expect(defaultBtn).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByText('Neutros pela habilidade (1×)')).toBeNull()
  })

  it('marks hidden defensive abilities and localizes selector and rule note in English', () => {
    const pikachuAbilities: Pokemon['abilities'] = [
      { ability: { name: 'static', url: 'https://pokeapi.co/api/v2/ability/9/' }, is_hidden: false, slot: 1 },
      { ability: { name: 'lightning-rod', url: 'https://pokeapi.co/api/v2/ability/31/' }, is_hidden: true, slot: 3 },
    ]

    renderCard(
      {
        pokemonTypes: ['electric'],
        abilities: pikachuAbilities,
        typeRelations: [electricRelations],
        ready: true,
        error: false,
      },
      'en',
    )

    const lightningRodBtn = screen.getByRole('button', { name: /Lightning Rod.*Hidden/i })
    fireEvent.click(lightningRodBtn)

    expect(screen.getByRole('status')).toHaveTextContent(
      'Lightning Rod nullifies Electric-type moves and raises Special Attack.',
    )
    expect(screen.getByLabelText('changed from 0.5× to 0×')).toBeInTheDocument()
  })
})
