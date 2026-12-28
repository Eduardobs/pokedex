import { API_BASE_URL } from '../config/app'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LanguageProvider } from '../contexts/LanguageContext'
import { ResourceDetailPage } from './ResourceDetailPage'

const { useApiMock } = vi.hoisted(() => ({ useApiMock: vi.fn() }))
vi.mock('../hooks/useApi', () => ({ useApi: useApiMock }))

afterEach(cleanup)

describe('ResourceDetailPage berry presentation', () => {
  it('renders location-area fields and encounter methods in Portuguese', () => {
    useApiMock.mockReturnValue({
      data: {
        id: 283,
        name: 'celadon-city-area',
        game_index: 100,
        encounter_method_rates: [
          {
            encounter_method: {
              name: 'old-rod',
              url: `${API_BASE_URL}/encounter-method/2/`,
            },
            version_details: [
              {
                rate: 10,
                version: { name: 'firered', url: `${API_BASE_URL}/version/10/` },
              },
            ],
          },
        ],
        location: { name: 'celadon-city', url: `${API_BASE_URL}/location/67/` },
        pokemon_encounters: [],
      },
      loading: false,
      error: null,
      retry: vi.fn(),
    })

    render(
      <MemoryRouter initialEntries={['/explore/location-area/283']}>
        <LanguageProvider>
          <Routes>
            <Route path="explore/:resource/:name" element={<ResourceDetailPage />} />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Índice no jogo' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Taxas por método de encontro' })).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Local' })).toBeVisible()
    expect(screen.getByText('Vara velha')).toBeVisible()
    expect(screen.queryByText('Game Index')).not.toBeInTheDocument()
    expect(screen.queryByText('Encounter Method Rates')).not.toBeInTheDocument()
    expect(screen.queryByText('Location')).not.toBeInTheDocument()
  })

  it('uses the referenced damage-class treatment on its catalog detail page', () => {
    useApiMock.mockReturnValue({
      data: { id: 2, name: 'special', names: [] },
      loading: false,
      error: null,
      retry: vi.fn(),
    })

    const { container } = render(
      <MemoryRouter initialEntries={['/explore/move-damage-class/special']}>
        <LanguageProvider>
          <Routes>
            <Route path="explore/:resource/:name" element={<ResourceDetailPage />} />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByText('Especial')).toBeVisible()
    expect(container.querySelector('.damage-class-detail-icon img')).toHaveAttribute(
      'src',
      `${import.meta.env.BASE_URL}icons/damage-special.png`,
    )
    expect(container.querySelector('.damage-badge img')).toHaveAttribute(
      'src',
      `${import.meta.env.BASE_URL}icons/damage-special.png`,
    )
  })

  it('uses the standardized Pokemon type treatment in the move type card', () => {
    useApiMock.mockReturnValue({
      data: {
        id: 44,
        name: 'bite',
        names: [],
        type: { name: 'dark', url: `${API_BASE_URL}/type/17/` },
        damage_class: { name: 'physical', url: `${API_BASE_URL}/move-damage-class/2/` },
        power: 60,
        accuracy: 100,
        pp: 25,
        priority: 0,
        target: { name: 'selected-pokemon', url: `${API_BASE_URL}/move-target/10/` },
      },
      loading: false,
      error: null,
      retry: vi.fn(),
    })

    const { container } = render(
      <MemoryRouter initialEntries={['/explore/move/bite']}>
        <LanguageProvider>
          <Routes>
            <Route path="explore/:resource/:name" element={<ResourceDetailPage />} />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>,
    )

    const typeCard = screen.getByRole('heading', { name: 'Tipo' }).closest('article')
    const typeLink = typeCard?.querySelector('a')

    expect(typeLink).toHaveAttribute('href', '/explore/type/17')
    expect(typeLink?.querySelector('.type-badge')).toHaveClass('type-dark')
    expect(typeLink?.querySelector('use')).toHaveAttribute(
      'href',
      `${import.meta.env.BASE_URL}type-icons.svg#type-dark`,
    )
    expect(container.querySelectorAll('.type-dark')).toHaveLength(2)
    expect(screen.queryByRole('heading', { name: 'Comportamento suplementar' })).not.toBeInTheDocument()
  })

  it('shows supplemental Encore behavior on the move detail page', () => {
    useApiMock.mockReturnValue({
      data: {
        id: 227,
        name: 'encore',
        names: [],
        type: { name: 'normal', url: `${API_BASE_URL}/type/1/` },
        damage_class: { name: 'status', url: `${API_BASE_URL}/move-damage-class/1/` },
        power: null,
        accuracy: 100,
        pp: 5,
        priority: 0,
        target: { name: 'selected-pokemon', url: `${API_BASE_URL}/move-target/10/` },
      },
      loading: false,
      error: null,
      retry: vi.fn(),
    })

    render(
      <MemoryRouter initialEntries={['/explore/move/encore']}>
        <LanguageProvider>
          <Routes>
            <Route path="explore/:resource/:name" element={<ResourceDetailPage />} />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>,
    )

    const section = screen.getByRole('heading', { name: 'Comportamento suplementar' }).closest('section')
    expect(section).toHaveTextContent('Obriga o alvo a repetir o último golpe usado')
    expect(section).toHaveTextContent('3 turnos')
    expect(section).toHaveTextContent('PokéAPI')
  })

  it('shows field effect, duration, and requirement from supplemental move data', () => {
    useApiMock.mockReturnValue({
      data: {
        id: 694,
        name: 'aurora-veil',
        names: [],
        type: { name: 'ice', url: `${API_BASE_URL}/type/15/` },
        damage_class: { name: 'status', url: `${API_BASE_URL}/move-damage-class/1/` },
        power: null,
        accuracy: null,
        pp: 20,
        priority: 0,
        target: { name: 'users-field', url: `${API_BASE_URL}/move-target/4/` },
      },
      loading: false,
      error: null,
      retry: vi.fn(),
    })

    render(
      <MemoryRouter initialEntries={['/explore/move/aurora-veil']}>
        <LanguageProvider>
          <Routes>
            <Route path="explore/:resource/:name" element={<ResourceDetailPage />} />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>,
    )

    const section = screen.getByRole('heading', { name: 'Comportamento suplementar' }).closest('section')
    expect(section).toHaveTextContent('Aurora Veil')
    expect(section).toHaveTextContent('5 turnos')
    expect(section).toHaveTextContent('Requer Neve ativo')
  })

  it('shows the berry sprite instead of the generic resource icon', () => {
    useApiMock.mockReturnValue({
      data: { id: 1, name: 'cheri' },
      loading: false,
      error: null,
      retry: vi.fn(),
    })

    const { container } = render(
      <MemoryRouter initialEntries={['/explore/berry/cheri']}>
        <LanguageProvider>
          <Routes>
            <Route path="explore/:resource/:name" element={<ResourceDetailPage />} />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>,
    )

    const berryImage = container.querySelector('.resource-detail-header img')

    expect(berryImage).toHaveAttribute(
      'src',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/cheri-berry.png',
    )
    expect(berryImage).toHaveAttribute('width', '72')
    expect(berryImage).toHaveAttribute('height', '72')
    expect(container.querySelector('.resource-detail-mark')).not.toBeInTheDocument()
  })

  it('gives related Pokémon lists the full-width standardized presentation', () => {
    useApiMock.mockReturnValue({
      data: {
        id: 1,
        name: 'black',
        pokemon_species: [{ name: 'murkrow', url: `${API_BASE_URL}/pokemon-species/198/` }],
      },
      loading: false,
      error: null,
      retry: vi.fn(),
    })

    render(
      <MemoryRouter initialEntries={['/explore/pokemon-color/black']}>
        <LanguageProvider>
          <Routes>
            <Route path="explore/:resource/:name" element={<ResourceDetailPage />} />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>,
    )

    const heading = screen.getByRole('heading', { name: 'Espécies de Pokémon' })
    expect(heading.closest('article')).toHaveClass('related-pokemon-field')
    expect(screen.getByRole('img', { name: 'Murkrow' })).toBeInTheDocument()
    expect(screen.getByText('#0198')).toBeInTheDocument()
  })

  it('uses female varieties in the required-for-evolution cards on the female gender page', () => {
    useApiMock.mockReturnValue({
      data: {
        id: 1,
        name: 'female',
        required_for_evolution: [{ name: 'meowstic', url: `${API_BASE_URL}/pokemon-species/678/` }],
      },
      loading: false,
      error: null,
      retry: vi.fn(),
    })

    render(
      <MemoryRouter initialEntries={['/explore/gender/female']}>
        <LanguageProvider>
          <Routes>
            <Route path="explore/:resource/:name" element={<ResourceDetailPage />} />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>,
    )

    const link = screen.getByRole('link', { name: 'Abrir Meowstic, Pokémon número 678' })
    expect(link).toHaveAttribute('href', '/pokemon/meowstic-female')
    expect(screen.getByRole('img', { name: 'Meowstic' })).toHaveAttribute(
      'src',
      'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/10025.png',
    )
  })

  it('displays mechanical flag badges linking back to the move filter on move detail pages', () => {
    useApiMock.mockReturnValue({
      data: {
        id: 183,
        name: 'mach-punch',
        names: [],
        type: { name: 'fighting', url: `${API_BASE_URL}/type/2/` },
        damage_class: { name: 'physical', url: `${API_BASE_URL}/move-damage-class/2/` },
        power: 40,
        accuracy: 100,
        pp: 30,
        priority: 1,
        target: { name: 'selected-pokemon', url: `${API_BASE_URL}/move-target/10/` },
      },
      loading: false,
      error: null,
      retry: vi.fn(),
    })

    render(
      <MemoryRouter initialEntries={['/explore/move/mach-punch']}>
        <LanguageProvider>
          <Routes>
            <Route path="explore/:resource/:name" element={<ResourceDetailPage />} />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Propriedades mecânicas' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Soco' })).toHaveAttribute('href', '/explore/move?mechanic=punch')
    expect(screen.getByRole('link', { name: 'Contato direto' })).toHaveAttribute(
      'href',
      '/explore/move?mechanic=contact',
    )
    expect(screen.getByRole('link', { name: 'Prioridade positiva (+1)' })).toHaveAttribute(
      'href',
      '/explore/move?mechanic=priority-positive',
    )
  })

  it('displays signature move scope and holder species links on signature move detail pages', () => {
    useApiMock.mockReturnValue({
      data: {
        id: 344,
        name: 'volt-tackle',
        names: [],
        type: { name: 'electric', url: `${API_BASE_URL}/type/13/` },
        damage_class: { name: 'physical', url: `${API_BASE_URL}/move-damage-class/2/` },
        power: 120,
        accuracy: 100,
        pp: 15,
        priority: 0,
        target: { name: 'selected-pokemon', url: `${API_BASE_URL}/move-target/10/` },
      },
      loading: false,
      error: null,
      retry: vi.fn(),
    })

    render(
      <MemoryRouter initialEntries={['/explore/move/volt-tackle']}>
        <LanguageProvider>
          <Routes>
            <Route path="explore/:resource/:name" element={<ResourceDetailPage />} />
          </Routes>
        </LanguageProvider>
      </MemoryRouter>,
    )

    expect(screen.getByText('Golpe Exclusivo (Signature Move)')).toBeVisible()
    expect(screen.getByText('Exclusivo de 1 linha evolutiva')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Pichu' })).toHaveAttribute('href', '/pokemon/pichu')
    expect(screen.getByRole('link', { name: 'Pikachu' })).toHaveAttribute('href', '/pokemon/pikachu')
    expect(screen.getByRole('link', { name: 'Raichu' })).toHaveAttribute('href', '/pokemon/raichu')
    expect(screen.getByRole('link', { name: 'Recuo' })).toHaveAttribute('href', '/explore/move?mechanic=recoil')
  })
})
