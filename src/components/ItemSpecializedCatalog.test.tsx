import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '../config/app'
import { LanguageProvider } from '../contexts/LanguageContext'
import { clearApiCache } from '../lib/api-client'
import { ResourceListPage } from '../pages/ResourceListPage'

const apiRef = (path: string, name: string) => ({ name, url: `${API_BASE_URL}/${path}` })

function LocationDisplay() {
  const location = useLocation()
  return <output data-testid="location-search">{location.search}</output>
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function renderItemRoute(initialEntry = '/explore/item') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LanguageProvider>
        <Routes>
          <Route
            path="/explore/:resource"
            element={
              <>
                <ResourceListPage />
                <LocationDisplay />
              </>
            }
          />
        </Routes>
      </LanguageProvider>
    </MemoryRouter>,
  )
}

function stubItemCatalogApi() {
  const fixtures: Record<string, unknown> = {
    '/item': {
      count: 2,
      next: null,
      previous: null,
      results: [apiRef('item/1/', 'master-ball'), apiRef('item/4/', 'poke-ball')],
    },
    '/item-category/standard-balls': {
      id: 34,
      name: 'standard-balls',
      items: [apiRef('item/4/', 'poke-ball'), apiRef('item/1/', 'master-ball')],
    },
    '/item-category/special-balls': {
      id: 33,
      name: 'special-balls',
      items: [apiRef('item/15/', 'quick-ball')],
    },
    '/item-category/apricorn-balls': {
      id: 39,
      name: 'apricorn-balls',
      items: [],
    },
    '/item/4/': {
      id: 4,
      name: 'poke-ball',
      cost: 200,
      names: [{ name: 'Poké Ball', language: apiRef('language/9/', 'en') }],
      effect_entries: [{ short_effect: 'Tries to catch a wild Pokémon.', language: apiRef('language/9/', 'en') }],
      sprites: { default: null },
      machines: [],
    },
    '/item/1/': {
      id: 1,
      name: 'master-ball',
      cost: 0,
      names: [{ name: 'Master Ball', language: apiRef('language/9/', 'en') }],
      effect_entries: [
        { short_effect: 'Catches any wild Pokémon without fail.', language: apiRef('language/9/', 'en') },
      ],
      sprites: { default: null },
      machines: [],
    },
    '/item/15/': {
      id: 15,
      name: 'quick-ball',
      cost: 1000,
      names: [{ name: 'Quick Ball', language: apiRef('language/9/', 'en') }],
      effect_entries: [{ short_effect: '5x catch rate on turn 1.', language: apiRef('language/9/', 'en') }],
      sprites: { default: null },
      machines: [],
    },
    '/berry': {
      count: 2,
      next: null,
      previous: null,
      results: [apiRef('berry/1/', 'cheri'), apiRef('berry/10/', 'sitrus')],
    },
    '/berry/1/': {
      id: 1,
      name: 'cheri',
      growth_time: 3,
      max_harvest: 5,
      natural_gift_power: 60,
      natural_gift_type: apiRef('type/10/', 'fire'),
      firmness: apiRef('berry-firmness/2/', 'soft'),
      flavors: [{ potency: 10, flavor: apiRef('berry-flavor/1/', 'spicy') }],
      item: apiRef('item/126/', 'cheri-berry'),
    },
    '/berry/10/': {
      id: 10,
      name: 'sitrus',
      growth_time: 8,
      max_harvest: 5,
      natural_gift_power: 80,
      natural_gift_type: apiRef('type/14/', 'psychic'),
      firmness: apiRef('berry-firmness/4/', 'very-hard'),
      flavors: [{ potency: 10, flavor: apiRef('berry-flavor/3/', 'sweet') }],
      item: apiRef('item/135/', 'sitrus-berry'),
    },
    '/item/126/': {
      id: 126,
      name: 'cheri-berry',
      cost: 20,
      names: [{ name: 'Cheri Berry', language: apiRef('language/9/', 'en') }],
      effect_entries: [{ short_effect: 'Cures paralysis when held.', language: apiRef('language/9/', 'en') }],
      sprites: { default: null },
      machines: [],
    },
    '/item/135/': {
      id: 135,
      name: 'sitrus-berry',
      cost: 20,
      names: [{ name: 'Sitrus Berry', language: apiRef('language/9/', 'en') }],
      effect_entries: [{ short_effect: 'Restores 25% of max HP.', language: apiRef('language/9/', 'en') }],
      sprites: { default: null },
      machines: [],
    },
    '/item-category/all-machines': {
      id: 37,
      name: 'all-machines',
      items: [apiRef('item/328/', 'tm24'), apiRef('item/305/', 'tm01')],
    },
    '/item/305/': {
      id: 305,
      name: 'tm01',
      cost: 3000,
      names: [{ name: 'TM01', language: apiRef('language/9/', 'en') }],
      effect_entries: [],
      sprites: { default: null },
      machines: [
        {
          machine: { url: `${API_BASE_URL}/machine/1/` },
          version_group: apiRef('version-group/25/', 'scarlet-violet'),
        },
      ],
    },
    '/item/328/': {
      id: 328,
      name: 'tm24',
      cost: 3000,
      names: [{ name: 'TM24', language: apiRef('language/9/', 'en') }],
      effect_entries: [],
      sprites: { default: null },
      machines: [
        {
          machine: { url: `${API_BASE_URL}/machine/24/` },
          version_group: apiRef('version-group/25/', 'scarlet-violet'),
        },
      ],
    },
    '/machine/1/': {
      id: 1,
      item: apiRef('item/305/', 'tm01'),
      move: apiRef('move/36/', 'take-down'),
      version_group: apiRef('version-group/25/', 'scarlet-violet'),
    },
    '/machine/24/': {
      id: 24,
      item: apiRef('item/328/', 'tm24'),
      move: apiRef('move/85/', 'thunderbolt'),
      version_group: apiRef('version-group/25/', 'scarlet-violet'),
    },
    '/move/36/': {
      id: 36,
      name: 'take-down',
      names: [{ name: 'Take Down', language: apiRef('language/9/', 'en') }],
      type: apiRef('type/1/', 'normal'),
      damage_class: apiRef('move-damage-class/2/', 'physical'),
      power: 90,
      accuracy: 85,
      pp: 20,
    },
    '/move/85/': {
      id: 85,
      name: 'thunderbolt',
      names: [{ name: 'Thunderbolt', language: apiRef('language/9/', 'en') }],
      type: apiRef('type/13/', 'electric'),
      damage_class: apiRef('move-damage-class/3/', 'special'),
      power: 90,
      accuracy: 100,
      pp: 15,
    },
    '/item-category/evolution': {
      id: 10,
      name: 'evolution',
      items: [apiRef('item/82/', 'fire-stone')],
    },
    '/item-category/mega-stones': {
      id: 44,
      name: 'mega-stones',
      items: [apiRef('item/660/', 'charizardite-x')],
    },
    '/item-category/z-crystals': {
      id: 46,
      name: 'z-crystals',
      items: [apiRef('item/923/', 'ultranecrozium-z--held'), apiRef('item/924/', 'ultranecrozium-z--bag')],
    },
    '/item/82/': {
      id: 82,
      name: 'fire-stone',
      cost: 2100,
      names: [{ name: 'Fire Stone', language: apiRef('language/9/', 'en') }],
    },
    '/item/660/': {
      id: 660,
      name: 'charizardite-x',
      cost: 0,
      names: [{ name: 'Charizardite X', language: apiRef('language/9/', 'en') }],
    },
    '/item/923/': {
      id: 923,
      name: 'ultranecrozium-z--held',
      cost: 0,
      names: [{ name: 'Ultranecrozium Z', language: apiRef('language/9/', 'en') }],
    },
  }

  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url)
    const relative = url.pathname.replace(/^\/api\/v2/, '')
    const payload = fixtures[relative] ?? fixtures[relative.replace(/\/$/, '')]
    if (payload) return jsonResponse(payload)
    return jsonResponse({ detail: `Not mocked: ${relative}` }, 404)
  })
}

describe('Specialized item catalogs in ResourceListPage', () => {
  beforeEach(() => {
    clearApiCache()
    localStorage.setItem('atlas-language', 'en')
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('switches from All items to Poké Balls, filters by condition, and persists URL params', async () => {
    stubItemCatalogApi()
    renderItemRoute('/explore/item')

    fireEvent.click(await screen.findByRole('button', { name: 'Poké Balls' }))
    expect(await screen.findByText('Quick Ball')).toBeInTheDocument()
    expect(screen.getByText('1× / 5×')).toBeInTheDocument()
    expect(screen.getByTestId('location-search')).toHaveTextContent('view=pokeballs')

    fireEvent.click(screen.getByRole('button', { name: 'Turn' }))
    expect(screen.getByText('Quick Ball')).toBeInTheDocument()
    expect(screen.queryByText('Poké Ball')).not.toBeInTheDocument()
    expect(screen.getByTestId('location-search')).toHaveTextContent('condition=turn')
  })

  it('renders Berries with flavors, Natural Gift, growth time, and battle effects', async () => {
    stubItemCatalogApi()
    renderItemRoute('/explore/item?view=berries')

    expect(await screen.findByText('Cheri Berry')).toBeInTheDocument()
    expect(await screen.findByText('Cures paralysis when held.')).toBeInTheDocument()
    expect(screen.getByText('12h total')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Sweet' }))
    await waitFor(() => expect(screen.queryByText('Cheri Berry')).not.toBeInTheDocument())
    expect(screen.getByText('Sitrus Berry')).toBeInTheDocument()
    expect(screen.getByTestId('location-search')).toHaveTextContent('flavor=sweet')
  })

  it('orders Machines numerically, links to moves, and shows explicit historical notices for TRs', async () => {
    stubItemCatalogApi()
    renderItemRoute('/explore/item?view=machines')

    const thunderboltLink = await screen.findByRole('link', { name: 'Thunderbolt' })
    expect(thunderboltLink).toHaveAttribute('href', '/explore/move/thunderbolt')
    expect(screen.getByRole('link', { name: 'Take Down' })).toHaveAttribute('href', '/explore/move/take-down')

    // Scarlet/Violet does not have TRs -> explicit historical notice must appear
    fireEvent.click(screen.getByRole('button', { name: 'TR' }))
    expect(
      await screen.findByText(/TRs \(Technical Records\) exist only in Pokémon Sword & Shield/i),
    ).toBeInTheDocument()
    expect(screen.getByTestId('location-search')).toHaveTextContent('kind=tr')
  })

  it('groups Evolution Items, Mega Stones, and Z-Crystals with direct Pokémon links and historical notes', async () => {
    stubItemCatalogApi()
    renderItemRoute('/explore/item?view=evolution')

    expect(await screen.findByText('Fire Stone')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Flareon' })).toHaveAttribute('href', '/pokemon/flareon')
    expect(screen.getByRole('link', { name: 'Charizard Mega X' })).toHaveAttribute('href', '/pokemon/charizard-mega-x')
    expect(screen.getByRole('link', { name: 'Necrozma Ultra' })).toHaveAttribute('href', '/pokemon/necrozma-ultra')

    fireEvent.click(screen.getByRole('button', { name: 'Z-Crystal' }))
    expect(await screen.findByText(/Z-Crystals are exclusive to Generation VII/i)).toBeInTheDocument()
    expect(screen.queryByText('Fire Stone')).not.toBeInTheDocument()
  })

  it('recovers from API errors when retrying a specialized catalog', async () => {
    let attempts = 0
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      attempts += 1
      if (attempts <= 3) return jsonResponse({ detail: 'Server error' }, 500)
      const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url)
      const relative = url.pathname.replace(/^\/api\/v2/, '')
      if (relative === '/item-category/standard-balls') {
        return jsonResponse({ id: 34, name: 'standard-balls', items: [apiRef('item/4/', 'poke-ball')] })
      }
      if (relative === '/item-category/special-balls' || relative === '/item-category/apricorn-balls') {
        return jsonResponse({ id: 33, name: 'special-balls', items: [] })
      }
      if (relative === '/item/4/' || relative === '/item/4') {
        return jsonResponse({
          id: 4,
          name: 'poke-ball',
          cost: 200,
          names: [{ name: 'Poké Ball', language: apiRef('language/9/', 'en') }],
          effect_entries: [],
          sprites: { default: null },
          machines: [],
        })
      }
      return jsonResponse({ detail: 'Not found' }, 404)
    })

    renderItemRoute('/explore/item?view=pokeballs')
    const retryButton = await screen.findByRole('button', { name: 'Try again' })
    fireEvent.click(retryButton)
    expect(await screen.findByText('Poké Ball')).toBeInTheDocument()
  })
})
