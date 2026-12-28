import { expect, test } from '@playwright/test'
import { API_BASE_PATH, API_BASE_URL, GRAPHQL_API_URL } from './fixtures/api-config'

const SPRITE_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon'
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=',
  'base64',
)

const pikachuPokemon = {
  id: 25,
  name: 'pikachu',
  height: 4,
  weight: 60,
  base_experience: 112,
  order: 35,
  is_default: true,
  location_area_encounters: `${API_BASE_URL}/pokemon/25/encounters`,
  sprites: {
    front_default: `${SPRITE_BASE}/25.png`,
    front_female: `${SPRITE_BASE}/female/25.png`,
    front_shiny: `${SPRITE_BASE}/shiny/25.png`,
    front_shiny_female: `${SPRITE_BASE}/shiny/female/25.png`,
    other: {
      'official-artwork': {
        front_default: `${SPRITE_BASE}/other/official-artwork/25.png`,
        front_shiny: `${SPRITE_BASE}/other/official-artwork/shiny/25.png`,
      },
      home: {
        front_default: `${SPRITE_BASE}/other/home/25.png`,
        front_female: `${SPRITE_BASE}/other/home/female/25.png`,
        front_shiny: `${SPRITE_BASE}/other/home/shiny/25.png`,
        front_shiny_female: `${SPRITE_BASE}/other/home/shiny/female/25.png`,
      },
    },
  },
  types: [{ slot: 1, type: { name: 'electric', url: `${API_BASE_URL}/type/13/` } }],
  stats: [
    { base_stat: 35, effort: 0, stat: { name: 'hp', url: `${API_BASE_URL}/stat/1/` } },
    { base_stat: 55, effort: 0, stat: { name: 'attack', url: `${API_BASE_URL}/stat/2/` } },
    { base_stat: 40, effort: 0, stat: { name: 'defense', url: `${API_BASE_URL}/stat/3/` } },
    { base_stat: 50, effort: 0, stat: { name: 'special-attack', url: `${API_BASE_URL}/stat/4/` } },
    { base_stat: 50, effort: 0, stat: { name: 'special-defense', url: `${API_BASE_URL}/stat/5/` } },
    { base_stat: 90, effort: 2, stat: { name: 'speed', url: `${API_BASE_URL}/stat/6/` } },
  ],
  abilities: [{ is_hidden: false, slot: 1, ability: { name: 'static', url: `${API_BASE_URL}/ability/9/` } }],
  moves: [],
  species: { name: 'pikachu', url: `${API_BASE_URL}/pokemon-species/25/` },
  forms: [{ name: 'pikachu', url: `${API_BASE_URL}/pokemon-form/25/` }],
  game_indices: [],
}

const garchompPokemon = {
  ...pikachuPokemon,
  id: 445,
  name: 'garchomp',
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
  types: [
    { slot: 1, type: { name: 'dragon', url: `${API_BASE_URL}/type/16/` } },
    { slot: 2, type: { name: 'ground', url: `${API_BASE_URL}/type/5/` } },
  ],
  species: { name: 'garchomp', url: `${API_BASE_URL}/pokemon-species/445/` },
  forms: [{ name: 'garchomp', url: `${API_BASE_URL}/pokemon-form/445/` }],
}

const pikachuSpecies = {
  id: 25,
  name: 'pikachu',
  flavor_text_entries: [
    {
      flavor_text: 'When it is angered, it immediately discharges the energy stored in the pouches in its cheeks.',
      language: { name: 'en', url: `${API_BASE_URL}/language/9/` },
      version: { name: 'scarlet', url: `${API_BASE_URL}/version/40/` },
    },
  ],
  genera: [{ genus: 'Mouse Pokémon', language: { name: 'en', url: `${API_BASE_URL}/language/9/` } }],
  color: { name: 'yellow', url: `${API_BASE_URL}/pokemon-color/10/` },
  shape: { name: 'quadruped', url: `${API_BASE_URL}/pokemon-shape/8/` },
  habitat: { name: 'forest', url: `${API_BASE_URL}/pokemon-habitat/2/` },
  generation: { name: 'generation-i', url: `${API_BASE_URL}/generation/1/` },
  growth_rate: { name: 'medium', url: `${API_BASE_URL}/growth-rate/2/` },
  egg_groups: [{ name: 'field', url: `${API_BASE_URL}/egg-group/5/` }],
  evolution_chain: null,
  gender_rate: 4,
  capture_rate: 190,
  base_happiness: 50,
  hatch_counter: 10,
  has_gender_differences: true,
  forms_switchable: false,
  is_baby: false,
  is_legendary: false,
  is_mythical: false,
  varieties: [{ is_default: true, pokemon: { name: 'pikachu', url: `${API_BASE_URL}/pokemon/25/` } }],
}

test('navigates from Explore to Gender Differences gallery, filters with URL sync, and opens detail comparison', async ({
  page,
}) => {
  await page.route('https://raw.githubusercontent.com/PokeAPI/sprites/**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'image/png', body: TINY_PNG })
  })

  await page.route(GRAPHQL_API_URL, async (route) => {
    await route.fulfill({
      json: {
        data: {
          pokemonspecies: [
            {
              id: 25,
              name: 'pikachu',
              generation: { name: 'generation-i' },
              pokemons: [{ id: 25, name: 'pikachu', pokemontypes: [{ slot: 1, type: { name: 'electric' } }] }],
            },
            {
              id: 445,
              name: 'garchomp',
              generation: { name: 'generation-iv' },
              pokemons: [
                {
                  id: 445,
                  name: 'garchomp',
                  pokemontypes: [
                    { slot: 1, type: { name: 'dragon' } },
                    { slot: 2, type: { name: 'ground' } },
                  ],
                },
              ],
            },
          ],
        },
      },
    })
  })

  await page.route(`${API_BASE_URL}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname
    if (
      path === `${API_BASE_PATH}/pokemon/pikachu` ||
      path === `${API_BASE_PATH}/pokemon/25` ||
      path === `${API_BASE_PATH}/pokemon/25/`
    ) {
      await route.fulfill({ json: pikachuPokemon })
      return
    }
    if (path === `${API_BASE_PATH}/pokemon/garchomp`) {
      await route.fulfill({ json: garchompPokemon })
      return
    }
    if (path === `${API_BASE_PATH}/pokemon-species/25/` || path === `${API_BASE_PATH}/pokemon-species/25`) {
      await route.fulfill({ json: pikachuSpecies })
      return
    }
    if (path === `${API_BASE_PATH}/pokemon-form/25/` || path === `${API_BASE_PATH}/pokemon-form/25`) {
      await route.fulfill({
        json: {
          id: 25,
          name: 'pikachu',
          form_name: '',
          is_default: true,
          is_battle_only: false,
          is_mega: false,
          sprites: pikachuPokemon.sprites,
          pokemon: { name: 'pikachu', url: `${API_BASE_URL}/pokemon/25/` },
          types: pikachuPokemon.types,
          names: [],
          form_names: [],
        },
      })
      return
    }
    if (path === `${API_BASE_PATH}/pokemon`) {
      await route.fulfill({ json: { count: 0, next: null, previous: null, results: [] } })
      return
    }
    if (path === `${API_BASE_PATH}/type/electric`) {
      await route.fulfill({
        json: {
          id: 13,
          name: 'electric',
          damage_relations: {
            double_damage_from: [{ name: 'ground', url: `${API_BASE_URL}/type/5/` }],
            half_damage_from: [],
            no_damage_from: [],
          },
          pokemon: [],
          moves: [],
        },
      })
      return
    }
    if (path === `${API_BASE_PATH}/ability/9/` || path === `${API_BASE_PATH}/ability/static`) {
      await route.fulfill({ json: { id: 9, name: 'static', names: [] } })
      return
    }
    throw new Error(`Unexpected API endpoint: ${path}`)
  })

  await page.goto('/#/explore')
  await page.getByRole('link', { name: 'Diferenças de gênero', exact: true }).click()
  await expect(page).toHaveURL(/#\/gender-differences$/)

  await expect(page.getByRole('heading', { name: 'Pokémon com diferenças de gênero' })).toBeVisible()
  await expect(page.getByAltText('Pikachu — Macho (Normal)')).toBeVisible()
  await expect(page.getByAltText('Pikachu — Fêmea (Normal)')).toBeVisible()
  await expect(page.getByText(/Sprite de jogo/i)).toBeVisible()

  await page.getByRole('button', { name: 'Exibir versões shiny' }).click()
  await expect(page).toHaveURL(/#\/gender-differences\?shiny=1$/)
  await expect(page.getByAltText('Pikachu — Fêmea (Shiny)')).toBeVisible()

  await page.getByRole('link', { name: 'Pikachu' }).click()
  await expect(page).toHaveURL(/#\/pokemon\/pikachu$/)
  await expect(page.getByRole('heading', { name: 'Diferenças visuais de gênero' })).toBeVisible()
  await expect(page.getByAltText('Pikachu — Macho (Normal)')).toBeVisible()
  await expect(page.getByAltText('Pikachu — Fêmea (Normal)')).toBeVisible()

  await page.getByRole('link', { name: 'Diferenças de gênero', exact: true }).click()
  await expect(page).toHaveURL(/#\/gender-differences\?shiny=1$/)
})
