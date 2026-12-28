import { expect, test } from '@playwright/test'
import { API_BASE_PATH, API_BASE_URL } from './fixtures/api-config'

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=',
  'base64',
)

const slowbroPokemon = {
  id: 80,
  name: 'slowbro',
  height: 16,
  weight: 785,
  base_experience: 172,
  order: 120,
  is_default: true,
  location_area_encounters: `${API_BASE_URL}/pokemon/80/encounters`,
  sprites: {
    front_default: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/80.png',
    front_shiny: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/80.png',
    other: {
      'official-artwork': {
        front_default:
          'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/80.png',
        front_shiny:
          'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/80.png',
      },
    },
  },
  types: [
    { slot: 1, type: { name: 'water', url: `${API_BASE_URL}/type/11/` } },
    { slot: 2, type: { name: 'psychic', url: `${API_BASE_URL}/type/14/` } },
  ],
  stats: [
    { base_stat: 95, effort: 0, stat: { name: 'hp', url: `${API_BASE_URL}/stat/1/` } },
    { base_stat: 75, effort: 0, stat: { name: 'attack', url: `${API_BASE_URL}/stat/2/` } },
    { base_stat: 110, effort: 2, stat: { name: 'defense', url: `${API_BASE_URL}/stat/3/` } },
    { base_stat: 100, effort: 0, stat: { name: 'special-attack', url: `${API_BASE_URL}/stat/4/` } },
    { base_stat: 80, effort: 0, stat: { name: 'special-defense', url: `${API_BASE_URL}/stat/5/` } },
    { base_stat: 30, effort: 0, stat: { name: 'speed', url: `${API_BASE_URL}/stat/6/` } },
  ],
  abilities: [{ is_hidden: true, slot: 3, ability: { name: 'regenerator', url: `${API_BASE_URL}/ability/144/` } }],
  moves: [],
  species: { name: 'slowbro', url: `${API_BASE_URL}/pokemon-species/80/` },
  forms: [{ name: 'slowbro', url: `${API_BASE_URL}/pokemon-form/80/` }],
  game_indices: [],
}

const slowbroSpecies = {
  id: 80,
  name: 'slowbro',
  flavor_text_entries: [],
  genera: [{ genus: 'Hermit Crab Pokémon', language: { name: 'en', url: `${API_BASE_URL}/language/9/` } }],
  color: { name: 'pink', url: `${API_BASE_URL}/pokemon-color/6/` },
  shape: { name: 'upright', url: `${API_BASE_URL}/pokemon-shape/6/` },
  habitat: { name: 'waters-edge', url: `${API_BASE_URL}/pokemon-habitat/9/` },
  generation: { name: 'generation-i', url: `${API_BASE_URL}/generation/1/` },
  growth_rate: { name: 'medium', url: `${API_BASE_URL}/growth-rate/2/` },
  egg_groups: [{ name: 'water1', url: `${API_BASE_URL}/egg-group/2/` }],
  evolution_chain: null,
  gender_rate: 4,
  capture_rate: 75,
  base_happiness: 70,
  hatch_counter: 20,
  has_gender_differences: false,
  forms_switchable: false,
  is_baby: false,
  is_legendary: false,
  is_mythical: false,
  varieties: [{ is_default: true, pokemon: { name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` } }],
}

test('advanced search runs multi-criteria AND preset, persists in URL across reload, and preserves back-link', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('atlas-language', 'en')
  })

  await page.route('https://raw.githubusercontent.com/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'image/png', body: TINY_PNG })
  })

  await page.route(`${API_BASE_URL}/**`, async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace(API_BASE_PATH, '').replace(/^\/+/, '').replace(/\/+$/, '')

    if (path === 'ability/regenerator') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 144,
          name: 'regenerator',
          pokemon: [{ is_hidden: true, slot: 3, pokemon: { name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` } }],
        }),
      })
    }
    if (path === 'move/scald' || path === 'move/ice-beam') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: path === 'move/scald' ? 503 : 58,
          name: path.slice(5),
          learned_by_pokemon: [{ name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` }],
        }),
      })
    }
    if (path === 'type/water') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 11,
          name: 'water',
          damage_relations: { double_damage_from: [], half_damage_from: [], no_damage_from: [] },
          pokemon: [{ pokemon: { name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` } }],
          moves: [],
        }),
      })
    }
    if (path === 'type/psychic') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 14,
          name: 'psychic',
          damage_relations: { double_damage_from: [], half_damage_from: [], no_damage_from: [] },
          pokemon: [{ pokemon: { name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` } }],
          moves: [],
        }),
      })
    }
    if (path === 'pokemon') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          count: 1,
          next: null,
          previous: null,
          results: [{ name: 'slowbro', url: `${API_BASE_URL}/pokemon/80/` }],
        }),
      })
    }
    if (path === 'pokemon/slowbro') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(slowbroPokemon) })
    }
    if (path === 'pokemon-species/80') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(slowbroSpecies) })
    }

    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: path }) })
  })

  await page.goto('/#/advanced-search')
  await expect(page.getByRole('heading', { name: 'Advanced Pokémon Search' })).toBeVisible()

  await page.getByRole('button', { name: 'Water + Scald + Ice Beam + Regenerator' }).click()
  await expect(page.getByRole('heading', { name: 'Slowbro' })).toBeVisible()
  await expect(page).toHaveURL(/moves=scald%2Cice-beam/)
  await expect(page).toHaveURL(/ability=regenerator/)
  await expect(page).toHaveURL(/types=water/)

  // Reloading preserves the full reverse query from URL parameters.
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Slowbro' })).toBeVisible()

  // Opening Slowbro detail offers a return link back to Advanced Search with preserved parameters.
  await page.getByRole('link', { name: 'Slowbro' }).first().click()
  await expect(page).toHaveURL(/#\/pokemon\/slowbro/)
  const backLink = page.getByRole('link', { name: 'Advanced Search' })
  await expect(backLink).toBeVisible()
  await backLink.click()
  await expect(page).toHaveURL(/#\/advanced-search\?/)
  await expect(page.getByRole('heading', { name: 'Slowbro' })).toBeVisible()
})
