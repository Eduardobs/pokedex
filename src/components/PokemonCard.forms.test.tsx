import { API_BASE_URL } from '../config/app'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../contexts/LanguageContext'
import { PokemonCard } from './PokemonCard'
import { PokemonDetailBackLink } from './pokemon-detail/PokemonDetailBackLink'

const { retryMock, useApiMock } = vi.hoisted(() => ({ retryMock: vi.fn(), useApiMock: vi.fn() }))

vi.mock('../hooks/useApi', () => ({ useApi: useApiMock }))
vi.mock('../hooks/useIntersectionVisibility', () => ({
  useIntersectionVisibility: () => ({ targetRef: { current: null }, visible: true }),
}))

const formDetails = (name: string, id: number) => ({
  id,
  name,
  types: [{ slot: 1, type: { name: 'dragon', url: '' } }],
  isBattleOnly: true,
})

describe('PokemonCard with form resources', () => {
  beforeEach(() => {
    retryMock.mockReset()
    useApiMock.mockReset()
  })

  afterEach(cleanup)

  it('shows a recoverable error instead of an endless skeleton', () => {
    useApiMock.mockReturnValue({
      data: null,
      loading: false,
      error: new Error('offline'),
      retry: retryMock,
    })
    render(
      <MemoryRouter>
        <LanguageProvider>
          <PokemonCard
            resource={{
              name: 'charizard-mega-x',
              url: `${API_BASE_URL}/pokemon-form/10034/`,
            }}
            category="mega"
            loadError
            onRetry={retryMock}
          />
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar esta forma.')
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(retryMock).toHaveBeenCalledOnce()
  })

  it('shows the matching official shiny artwork when requested', () => {
    useApiMock.mockReturnValue({
      data: {
        pokemon: { name: 'charizard-mega-x', url: `${API_BASE_URL}/pokemon/10034/` },
        sprites: {
          front_default: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/10034.png',
          front_shiny: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/10034.png',
        },
        types: [{ type: { name: 'fire', url: 'type/fire' } }],
        is_battle_only: true,
      },
      loading: false,
      error: null,
    })
    render(
      <MemoryRouter>
        <LanguageProvider>
          <PokemonCard
            resource={{
              name: 'charizard-mega-x',
              url: `${API_BASE_URL}/pokemon-form/10034/`,
            }}
            category="mega"
            details={formDetails('charizard-mega-x', 10034)}
            shiny
          />
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByRole('img', { name: /Shiny$/ })).toHaveAttribute(
      'src',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/10034.png',
    )
  })

  it('identifies the forms catalog as the detail origin', () => {
    useApiMock.mockReturnValue({
      data: {
        pokemon: { name: 'charizard-mega-x', url: `${API_BASE_URL}/pokemon/10034/` },
        sprites: { front_default: 'charizard-mega-x.png', front_shiny: null },
        types: [{ type: { name: 'fire', url: 'type/fire' } }],
        is_battle_only: true,
      },
      loading: false,
      error: null,
    })
    render(
      <MemoryRouter initialEntries={['/forms']}>
        <LanguageProvider>
          <Routes>
            <Route
              path="/forms"
              element={
                <PokemonCard
                  resource={{
                    name: 'charizard-mega-x',
                    url: `${API_BASE_URL}/pokemon-form/10034/`,
                  }}
                  category="mega"
                  details={formDetails('charizard-mega-x', 10034)}
                />
              }
            />
            <Route path="/pokemon/:name" element={<PokemonDetailBackLink />} />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('link', { name: 'Charizard — Mega Forma X — Normal' }))

    expect(screen.getByRole('link', { name: 'Formas' })).toHaveAttribute('href', '/forms')
  })

  it('shows shiny artwork for Zygarde Mega even when form sprites are null', () => {
    useApiMock.mockReturnValue({
      data: {
        pokemon: { name: 'zygarde-mega', url: `${API_BASE_URL}/pokemon/10301/` },
        sprites: {
          front_default: null,
          front_shiny: null,
          back_default: null,
          back_shiny: null,
        },
        types: [{ type: { name: 'dragon', url: 'type/dragon' } }],
        is_battle_only: true,
      },
      loading: false,
      error: null,
    })
    render(
      <MemoryRouter>
        <LanguageProvider>
          <PokemonCard
            resource={{
              name: 'zygarde-mega',
              url: `${API_BASE_URL}/pokemon-form/10526/`,
            }}
            category="mega"
            details={formDetails('zygarde-mega', 10301)}
            shiny
          />
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByRole('img', { name: /Shiny$/ })).toHaveAttribute(
      'src',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/10301.png',
    )
  })

  it('resets the source chain when Zygarde Mega switches between normal and shiny', () => {
    useApiMock.mockReturnValue({
      data: {
        pokemon: { name: 'zygarde-mega', url: `${API_BASE_URL}/pokemon/10301/` },
        sprites: {
          front_default: null,
          front_shiny: null,
          back_default: null,
          back_shiny: null,
        },
        types: [{ type: { name: 'dragon', url: 'type/dragon' } }],
        is_battle_only: true,
      },
      loading: false,
      error: null,
    })
    const card = (shiny: boolean) => (
      <MemoryRouter>
        <LanguageProvider>
          <PokemonCard
            resource={{
              name: 'zygarde-mega',
              url: `${API_BASE_URL}/pokemon-form/10526/`,
            }}
            category="mega"
            details={formDetails('zygarde-mega', 10301)}
            shiny={shiny}
          />
        </LanguageProvider>
      </MemoryRouter>
    )
    const view = render(card(false))

    expect(screen.getByRole('img', { name: /Normal$/ })).toHaveAttribute(
      'src',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/10301.png',
    )

    view.rerender(card(true))

    expect(screen.getByRole('img', { name: /Shiny$/ })).toHaveAttribute(
      'src',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/10301.png',
    )
  })

  it.each([
    ['garchomp-mega-z', 10309, true, 'shiny/10309.png', /Shiny$/],
    ['tatsugiri-droopy-mega', 10323, false, 'pokemon/10323.png', /Normal$/],
  ])(
    'falls back to the available sprite when inferred artwork fails for %s',
    (name, pokemonId, shiny, expectedPath, accessibleName) => {
      useApiMock.mockReturnValue({
        data: {
          pokemon: { name, url: `${API_BASE_URL}/pokemon/${pokemonId}/` },
          sprites: {
            front_default: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemonId}.png`,
            front_shiny: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${pokemonId}.png`,
            back_default: null,
            back_shiny: null,
          },
          types: [{ type: { name: 'dragon', url: 'type/dragon' } }],
          is_battle_only: true,
        },
        loading: false,
        error: null,
      })
      render(
        <MemoryRouter>
          <LanguageProvider>
            <PokemonCard
              resource={{ name, url: `${API_BASE_URL}/pokemon-form/${pokemonId}/` }}
              category="mega"
              details={formDetails(name, pokemonId)}
              shiny={shiny}
            />
          </LanguageProvider>
        </MemoryRouter>,
      )

      const image = screen.getByRole('img')
      fireEvent.error(image)

      expect(screen.getByRole('img', { name: accessibleName })).toHaveAttribute(
        'src',
        expect.stringContaining(expectedPath),
      )
      expect(image).toHaveClass('sprite-art')
    },
  )

  it('shows cosmetic variation label, impact badge, form-specific artwork, and species link for shared forms', () => {
    render(
      <MemoryRouter>
        <LanguageProvider>
          <PokemonCard
            resource={{
              name: 'vivillon-savanna',
              url: `${API_BASE_URL}/pokemon-form/10099/`,
            }}
            category="cosmetic"
            details={{
              id: 666,
              name: 'vivillon',
              types: [
                { slot: 1, type: { name: 'bug', url: '' } },
                { slot: 2, type: { name: 'flying', url: '' } },
              ],
              isBattleOnly: false,
            }}
          />
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByText('Vivillon')).toBeInTheDocument()
    expect(screen.getByText('Padrão Savana')).toBeInTheDocument()
    expect(screen.getByText('Apenas cosmética')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Vivillon — Padrão Savana — Normal' })).toHaveAttribute(
      'src',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/666-savanna.png',
    )
    expect(screen.getByRole('link', { name: 'Vivillon — Padrão Savana — Normal' })).toHaveAttribute(
      'href',
      '/pokemon/vivillon',
    )
  })

  it('shows gameplay impact badge and override type for battle forms', () => {
    render(
      <MemoryRouter>
        <LanguageProvider>
          <PokemonCard
            resource={{
              name: 'arceus-fire',
              url: `${API_BASE_URL}/pokemon-form/10049/`,
            }}
            category="battle"
            details={{
              id: 493,
              name: 'arceus',
              types: [{ slot: 1, type: { name: 'normal', url: '' } }],
              isBattleOnly: false,
            }}
          />
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByText('Forma Fogo')).toBeInTheDocument()
    expect(screen.getByText('Altera stats/tipos/habilidades')).toBeInTheDocument()
    expect(screen.getByText('Fogo')).toBeInTheDocument()
    expect(screen.queryByText('Normal')).not.toBeInTheDocument()
  })
})
