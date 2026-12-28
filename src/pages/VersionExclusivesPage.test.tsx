import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { LanguageProvider } from '../contexts/LanguageContext'
import { clearApiCache } from '../lib/api-client'
import { VersionExclusivesPage } from './VersionExclusivesPage'

const MOCK_TYPES: Record<string, { id: number; types: string[] }> = {
  growlithe: { id: 58, types: ['fire'] },
  arcanine: { id: 59, types: ['fire'] },
  vulpix: { id: 37, types: ['fire'] },
  ninetales: { id: 38, types: ['fire'] },
  ekans: { id: 23, types: ['poison'] },
  arbok: { id: 24, types: ['poison'] },
  sandshrew: { id: 27, types: ['ground'] },
  sandslash: { id: 28, types: ['ground'] },
  oddish: { id: 43, types: ['grass', 'poison'] },
  gloom: { id: 44, types: ['grass', 'poison'] },
  vileplume: { id: 45, types: ['grass', 'poison'] },
  bellsprout: { id: 69, types: ['grass', 'poison'] },
  weepinbell: { id: 70, types: ['grass', 'poison'] },
  victreebel: { id: 71, types: ['grass', 'poison'] },
  mankey: { id: 56, types: ['fighting'] },
  primeape: { id: 57, types: ['fighting'] },
  meowth: { id: 52, types: ['normal'] },
  persian: { id: 53, types: ['normal'] },
  scyther: { id: 123, types: ['bug', 'flying'] },
  pinsir: { id: 127, types: ['bug'] },
  electabuzz: { id: 125, types: ['electric'] },
  magmar: { id: 126, types: ['fire'] },
  koraidon: { id: 1007, types: ['fighting', 'dragon'] },
  miraidon: { id: 1008, types: ['electric', 'dragon'] },
  larvitar: { id: 246, types: ['rock', 'ground'] },
  bagon: { id: 371, types: ['dragon'] },
}

function stubPokemonFetch(options?: { failOnceFor?: string }) {
  let failed = false
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const match = url.match(/\/pokemon\/([^/?]+)$/)
    const slug = match?.[1] ?? 'unknown'
    if (options?.failOnceFor === slug && !failed) {
      failed = true
      return new Response('error', { status: 500 })
    }
    const preset = MOCK_TYPES[slug] ?? { id: 999, types: ['normal'] }
    return new Response(
      JSON.stringify({
        id: preset.id,
        name: slug,
        types: preset.types.map((name, index) => ({
          slot: index + 1,
          type: { name, url: `https://pokeapi.co/api/v2/type/${name}/` },
        })),
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )
  })
}

function LocationProbe() {
  return <output data-testid="location">{useLocation().search}</output>
}

function renderPage(initialEntry = '/version-exclusives?pair=red-blue') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LanguageProvider>
        <Routes>
          <Route
            path="version-exclusives"
            element={
              <>
                <VersionExclusivesPage />
                <LocationProbe />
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
  clearApiCache()
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('VersionExclusivesPage', () => {
  it('renders synchronized counterpart rows with sprite, number, types, and detail links', async () => {
    stubPokemonFetch()
    renderPage('/version-exclusives?pair=red-blue')

    const table = screen.getByRole('table', {
      name: 'Comparação de exclusivos entre Pokémon Red e Pokémon Blue',
    })
    const growlitheLink = within(table).getByRole('link', { name: /#0058.*Growlithe/ })
    expect(growlitheLink).toHaveAttribute('href', '/pokemon/growlithe')

    const growlitheRow = growlitheLink.closest('[role="row"]')!
    expect(within(growlitheRow as HTMLElement).getByRole('link', { name: /#0037.*Vulpix/ })).toHaveAttribute(
      'href',
      '/pokemon/vulpix',
    )

    await waitFor(() => {
      expect(within(growlitheRow as HTMLElement).getAllByText('Fogo')).toHaveLength(2)
    })
  })

  it('switches version pairs, persists pair in URL, and highlights DLC sections', async () => {
    stubPokemonFetch()
    renderPage('/version-exclusives?pair=red-blue')

    const dlcToggle = screen.getByRole('button', { name: /Destacar DLC \/ expandidas/ })
    expect(dlcToggle).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: /Scarlet.*Violet/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('?pair=scarlet-violet')

    const enabledDlcToggle = screen.getByRole('button', { name: /Destacar DLC \/ expandidas/ })
    expect(enabledDlcToggle).toBeEnabled()
    fireEvent.click(enabledDlcToggle)

    expect(screen.getByTestId('location')).toHaveTextContent('dlc=1')
    expect(screen.getByText('Jogo base')).toBeVisible()
    expect(screen.getByText('DLC e versões expandidas')).toBeVisible()
    expect(screen.getByRole('link', { name: /#1007.*Koraidon/ })).toBeVisible()
    expect(screen.getByRole('link', { name: /#1008.*Miraidon/ })).toBeVisible()
  })

  it('filters by base stage, name, and type, and recovers from empty results', async () => {
    stubPokemonFetch()
    renderPage('/version-exclusives?pair=red-blue')

    fireEvent.click(screen.getByRole('button', { name: 'Apenas estágio base' }))
    expect(screen.getByTestId('location')).toHaveTextContent('stage=base')
    expect(screen.queryByRole('link', { name: /Arcanine/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Growlithe/ })).toBeVisible()

    await waitFor(() => {
      expect(screen.getAllByText('Fogo').length).toBeGreaterThanOrEqual(2)
    })

    fireEvent.click(screen.getByRole('combobox', { name: 'Filtrar por tipo' }))
    fireEvent.click(screen.getByRole('option', { name: 'Fogo' }))
    expect(screen.getByTestId('location')).toHaveTextContent('type=fire')
    expect(screen.getByRole('link', { name: /Growlithe/ })).toBeVisible()
    expect(screen.queryByRole('link', { name: /Ekans/ })).not.toBeInTheDocument()

    const search = screen.getByRole('textbox', { name: 'Filtrar exclusivos por nome ou número' })
    fireEvent.change(search, { target: { value: 'missingno' } })
    expect(screen.getByRole('heading', { name: 'Nenhum Pokémon exclusivo encontrado' })).toBeVisible()

    fireEvent.click(screen.getAllByRole('button', { name: 'Limpar filtros' })[0])
    expect(screen.getByRole('link', { name: /Arcanine/ })).toBeVisible()
  })

  it('preserves counterpart hint when switching mobile version tabs and retries on card detail errors', async () => {
    stubPokemonFetch({ failOnceFor: 'mawile' })
    renderPage('/version-exclusives?pair=ruby-sapphire')

    await waitFor(() => {
      expect(screen.getByText('Não foi possível carregar os tipos de alguns Pokémon.')).toBeVisible()
    })

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    await waitFor(() => {
      expect(screen.queryByText('Não foi possível carregar os tipos de alguns Pokémon.')).not.toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('tab', { name: /Ruby \(8\)/ }))
    expect(screen.getByText('Contraparte: Sableye')).toBeVisible()
    expect(screen.queryByRole('link', { name: /#0302.*Sableye/ })).not.toBeInTheDocument()
  })
})
