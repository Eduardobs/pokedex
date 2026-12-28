import { GRAPHQL_API_URL, NETWORK, POKEMON_CATALOG_LIMIT } from '../config/app'
import type { Pokemon } from '../types'
import { apiFetch, normalizeSearchText } from './api'
import { ApiError, readBoundedJsonResponse } from './api-client'
import { safePokemonMediaUrl } from './media-url'
import { withNetworkSlot } from './network-limits'
import { POKEMON_REGIONS, type PokemonRegion } from './pokemon-catalog'
import { POKEMON_TYPES, type PokemonType } from './pokemon-directory'

const NAME_PATTERN = /^[a-z0-9-]{1,100}$/
const GENERATION_PATTERN = /^generation-[a-z0-9-]{1,20}$/
const MAX_SPRITE_BATCH_SIZE = 32

const GENDER_DIFFERENCE_CATALOG_QUERY = `query GenderDifferenceCatalog {
  pokemonspecies(
    limit: ${POKEMON_CATALOG_LIMIT}
    order_by: { id: asc }
    where: { has_gender_differences: { _eq: true } }
  ) {
    id
    name
    generation { name }
    pokemons(where: { is_default: { _eq: true } }, limit: 1) {
      id
      name
      pokemontypes(order_by: { slot: asc }) {
        slot
        type { name }
      }
    }
  }
}`

export type GenderDifferenceEntry = {
  id: number
  speciesName: string
  pokemonId: number
  pokemonName: string
  generation: string
  region: PokemonRegion
  types: PokemonType[]
}

export type GenderDifferenceSpriteSet = {
  front_default: string | null
  front_female: string | null
  front_shiny: string | null
  front_shiny_female: string | null
  back_default?: string | null
  back_female?: string | null
  back_shiny?: string | null
  back_shiny_female?: string | null
  other?: {
    home?: {
      front_default: string | null
      front_female?: string | null
      front_shiny: string | null
      front_shiny_female?: string | null
    }
    'official-artwork'?: {
      front_default: string | null
      front_shiny: string | null
    }
  }
}

export type GenderComparisonSprites = {
  source: 'home' | 'game-sprite' | 'game-back-sprite' | 'male-only'
  maleUrl: string | null
  femaleUrl: string | null
  isGameSpriteFallback: boolean
  isBackView: boolean
  femaleUnavailable: boolean
  hasShinyVariant: boolean
}

/**
 * Species whose upstream PokeAPI/sprites `other/home/female/{id}.png` file is
 * pixel-identical to the male HOME render, hiding their actual gender difference.
 * Falling back to standard game sprites reveals the real dimorphism.
 */
const IDENTICAL_HOME_FEMALE_SPECIES_IDS = new Set([12, 195, 202, 208, 255, 267])

/**
 * Species whose visual gender difference is only visible on their back sprite
 * (Torchic's rear speck; Buizel & Floatzel's back spots).
 */
const BACK_ONLY_GENDER_DIFFERENCE_SPECIES_IDS = new Set([255, 418, 419])

export type GenderDifferenceSortKey = 'number' | 'name'
export type GenderDifferenceSortDirection = 'asc' | 'desc'

type UnknownRecord = Record<string, unknown>

const isRecord = (value: unknown): value is UnknownRecord =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const GENERATION_ROMANS: Readonly<Record<string, string>> = {
  'generation-i': 'I',
  'generation-ii': 'II',
  'generation-iii': 'III',
  'generation-iv': 'IV',
  'generation-v': 'V',
  'generation-vi': 'VI',
  'generation-vii': 'VII',
  'generation-viii': 'VIII',
  'generation-ix': 'IX',
}

export function generationRoman(generation: string): string {
  return GENERATION_ROMANS[generation] ?? generation.replace(/^generation-/, '').toUpperCase()
}

/**
 * Resolves Male vs. Female sprite URLs while strictly enforcing CSP-allowed media URLs.
 * Prefers high-resolution HOME sprites when both male and female are available;
 * falls back explicitly to standard game sprites when high-res female artwork is unavailable;
 * never silently substitutes the male sprite into the female slot.
 */
export function resolveGenderComparisonSprites(
  sprites: Pokemon['sprites'] | GenderDifferenceSpriteSet | undefined,
  shiny: boolean,
  speciesId?: number,
): GenderComparisonSprites {
  if (!sprites) {
    return {
      source: 'male-only',
      maleUrl: null,
      femaleUrl: null,
      isGameSpriteFallback: false,
      isBackView: false,
      femaleUnavailable: true,
      hasShinyVariant: false,
    }
  }

  const home = sprites.other?.home
  const official = sprites.other?.['official-artwork']

  const homeMaleNormal = safePokemonMediaUrl(home?.front_default)
  const homeFemaleNormal = safePokemonMediaUrl(home?.front_female)
  const homeMaleShiny = safePokemonMediaUrl(home?.front_shiny)
  const homeFemaleShiny = safePokemonMediaUrl(home?.front_shiny_female)

  const gameMaleNormal = safePokemonMediaUrl(sprites.front_default)
  const gameFemaleNormal = safePokemonMediaUrl(sprites.front_female)
  const gameMaleShiny = safePokemonMediaUrl(sprites.front_shiny)
  const gameFemaleShiny = safePokemonMediaUrl(sprites.front_shiny_female)

  const backMaleNormal = safePokemonMediaUrl(sprites.back_default)
  const backFemaleNormal = safePokemonMediaUrl(sprites.back_female)
  const backMaleShiny = safePokemonMediaUrl(sprites.back_shiny)
  const backFemaleShiny = safePokemonMediaUrl(sprites.back_shiny_female)

  const officialMaleNormal = safePokemonMediaUrl(official?.front_default)
  const officialMaleShiny = safePokemonMediaUrl(official?.front_shiny)

  const hasShinyVariant = Boolean(
    homeMaleShiny ||
    homeFemaleShiny ||
    gameMaleShiny ||
    gameFemaleShiny ||
    backMaleShiny ||
    backFemaleShiny ||
    officialMaleShiny,
  )

  const homeMale = shiny ? homeMaleShiny : homeMaleNormal
  const homeFemale = shiny ? homeFemaleShiny : homeFemaleNormal
  const gameMale = shiny ? gameMaleShiny : gameMaleNormal
  const gameFemale = shiny ? gameFemaleShiny : gameFemaleNormal
  const backMale = shiny ? backMaleShiny : backMaleNormal
  const backFemale = shiny ? backFemaleShiny : backFemaleNormal
  const officialMale = shiny ? officialMaleShiny : officialMaleNormal

  if (speciesId !== undefined && BACK_ONLY_GENDER_DIFFERENCE_SPECIES_IDS.has(speciesId) && backFemale) {
    return {
      source: 'game-back-sprite',
      maleUrl: backMale ?? gameMale ?? homeMale ?? officialMale,
      femaleUrl: backFemale,
      isGameSpriteFallback: true,
      isBackView: true,
      femaleUnavailable: false,
      hasShinyVariant,
    }
  }

  const allowHomeFemale = speciesId === undefined || !IDENTICAL_HOME_FEMALE_SPECIES_IDS.has(speciesId)
  if (allowHomeFemale && homeMale && homeFemale) {
    return {
      source: 'home',
      maleUrl: homeMale,
      femaleUrl: homeFemale,
      isGameSpriteFallback: false,
      isBackView: false,
      femaleUnavailable: false,
      hasShinyVariant,
    }
  }

  if (gameFemale) {
    return {
      source: 'game-sprite',
      maleUrl: gameMale ?? homeMale ?? officialMale,
      femaleUrl: gameFemale,
      isGameSpriteFallback: true,
      isBackView: false,
      femaleUnavailable: false,
      hasShinyVariant,
    }
  }

  return {
    source: 'male-only',
    maleUrl: homeMale ?? officialMale ?? gameMale,
    femaleUrl: null,
    isGameSpriteFallback: false,
    isBackView: false,
    femaleUnavailable: true,
    hasShinyVariant,
  }
}

export function parseGenderDifferenceCatalog(payload: unknown): GenderDifferenceEntry[] {
  if (
    !isRecord(payload) ||
    (Array.isArray(payload.errors) && payload.errors.length > 0) ||
    !isRecord(payload.data) ||
    !Array.isArray(payload.data.pokemonspecies)
  ) {
    throw new ApiError('PokéAPI returned invalid gender differences catalog.', undefined, 'invalid-response')
  }
  if (payload.data.pokemonspecies.length > POKEMON_CATALOG_LIMIT) {
    throw new ApiError('PokéAPI returned too much gender differences data.', undefined, 'invalid-response')
  }

  const seenIds = new Set<number>()
  const entries: GenderDifferenceEntry[] = []

  for (const species of payload.data.pokemonspecies) {
    if (
      !isRecord(species) ||
      !Number.isInteger(species.id) ||
      Number(species.id) < 1 ||
      Number(species.id) > POKEMON_CATALOG_LIMIT ||
      seenIds.has(Number(species.id)) ||
      typeof species.name !== 'string' ||
      !NAME_PATTERN.test(species.name) ||
      !isRecord(species.generation) ||
      typeof species.generation.name !== 'string' ||
      !GENERATION_PATTERN.test(species.generation.name) ||
      !Array.isArray(species.pokemons) ||
      species.pokemons.length === 0
    ) {
      throw new ApiError('PokéAPI returned invalid gender differences entry.', undefined, 'invalid-response')
    }

    const id = Number(species.id)
    const region = POKEMON_REGIONS.find(
      ({ firstSpecies, lastSpecies }) => id >= firstSpecies && id <= lastSpecies,
    )?.name
    if (!region) {
      throw new ApiError('PokéAPI returned a species without a known region.', undefined, 'invalid-response')
    }

    const defaultPokemon = species.pokemons[0]
    if (
      !isRecord(defaultPokemon) ||
      !Number.isSafeInteger(defaultPokemon.id) ||
      Number(defaultPokemon.id) < 1 ||
      Number(defaultPokemon.id) > 100_000 ||
      typeof defaultPokemon.name !== 'string' ||
      !NAME_PATTERN.test(defaultPokemon.name) ||
      !Array.isArray(defaultPokemon.pokemontypes) ||
      defaultPokemon.pokemontypes.length === 0 ||
      defaultPokemon.pokemontypes.length > 2
    ) {
      throw new ApiError('PokéAPI returned invalid Pokémon variety data.', undefined, 'invalid-response')
    }

    const slots = new Set<number>()
    const types: PokemonType[] = []
    for (const rawType of defaultPokemon.pokemontypes) {
      if (
        !isRecord(rawType) ||
        !Number.isInteger(rawType.slot) ||
        Number(rawType.slot) < 1 ||
        Number(rawType.slot) > 2 ||
        slots.has(Number(rawType.slot)) ||
        !isRecord(rawType.type) ||
        typeof rawType.type.name !== 'string' ||
        !(POKEMON_TYPES as readonly string[]).includes(rawType.type.name)
      ) {
        throw new ApiError('PokéAPI returned invalid Pokémon type data.', undefined, 'invalid-response')
      }
      slots.add(Number(rawType.slot))
      types.push(rawType.type.name as PokemonType)
    }

    seenIds.add(id)
    entries.push({
      id,
      speciesName: species.name,
      pokemonId: Number(defaultPokemon.id),
      pokemonName: defaultPokemon.name,
      generation: species.generation.name,
      region,
      types,
    })
  }

  return entries
}

export function parsePokemonSpritePayload(payload: unknown): GenderDifferenceSpriteSet {
  if (!isRecord(payload) || !isRecord(payload.sprites)) {
    throw new ApiError('PokéAPI returned invalid sprite payload.', undefined, 'invalid-response')
  }
  const sprites = payload.sprites
  const other = isRecord(sprites.other) ? sprites.other : undefined
  const home = other && isRecord(other.home) ? other.home : undefined
  const official = other && isRecord(other['official-artwork']) ? other['official-artwork'] : undefined

  return {
    front_default: safePokemonMediaUrl(sprites.front_default),
    front_female: safePokemonMediaUrl(sprites.front_female),
    front_shiny: safePokemonMediaUrl(sprites.front_shiny),
    front_shiny_female: safePokemonMediaUrl(sprites.front_shiny_female),
    back_default: safePokemonMediaUrl(sprites.back_default),
    back_female: safePokemonMediaUrl(sprites.back_female),
    back_shiny: safePokemonMediaUrl(sprites.back_shiny),
    back_shiny_female: safePokemonMediaUrl(sprites.back_shiny_female),
    other: {
      ...(home
        ? {
            home: {
              front_default: safePokemonMediaUrl(home.front_default),
              front_female: safePokemonMediaUrl(home.front_female),
              front_shiny: safePokemonMediaUrl(home.front_shiny),
              front_shiny_female: safePokemonMediaUrl(home.front_shiny_female),
            },
          }
        : {}),
      ...(official
        ? {
            'official-artwork': {
              front_default: safePokemonMediaUrl(official.front_default),
              front_shiny: safePokemonMediaUrl(official.front_shiny),
            },
          }
        : {}),
    },
  }
}

export function filterGenderDifferenceEntries(
  entries: readonly GenderDifferenceEntry[],
  filters: {
    query: string
    type: PokemonType | 'all'
    region: PokemonRegion | 'all'
  },
): GenderDifferenceEntry[] {
  const normalizedQuery = normalizeSearchText(filters.query)
  const numericQuery = normalizedQuery.replace(/^#/, '')

  return entries.filter((entry) => {
    if (filters.type !== 'all' && !entry.types.includes(filters.type)) return false
    if (filters.region !== 'all' && entry.region !== filters.region) return false
    if (!normalizedQuery) return true
    return (
      String(entry.id) === numericQuery ||
      String(entry.id).padStart(4, '0') === numericQuery ||
      normalizeSearchText(entry.speciesName).includes(normalizedQuery) ||
      normalizeSearchText(entry.pokemonName).includes(normalizedQuery)
    )
  })
}

const collators = new Map<string, Intl.Collator>()

function getCollator(locale: string) {
  let collator = collators.get(locale)
  if (!collator) {
    if (collators.size >= 16) collators.delete(collators.keys().next().value as string)
    collator = new Intl.Collator(locale, { sensitivity: 'base' })
    collators.set(locale, collator)
  }
  return collator
}

export function sortGenderDifferenceEntries(
  entries: readonly GenderDifferenceEntry[],
  sort: GenderDifferenceSortKey,
  direction: GenderDifferenceSortDirection,
  locale: string,
): GenderDifferenceEntry[] {
  const multiplier = direction === 'asc' ? 1 : -1
  if (sort === 'number') {
    return [...entries].sort((left, right) => (left.id - right.id) * multiplier)
  }
  const collator = getCollator(locale)
  return [...entries].sort(
    (left, right) => collator.compare(left.speciesName, right.speciesName) * multiplier || left.id - right.id,
  )
}

type InFlightRequest<T> = {
  controller: AbortController
  consumers: number
  promise: Promise<T>
  settled: boolean
}

let cachedCatalog: GenderDifferenceEntry[] | undefined
let inFlightCatalog: InFlightRequest<GenderDifferenceEntry[]> | undefined

const spriteCache = new Map<string, GenderDifferenceSpriteSet>()
const inFlightSprites = new Map<string, InFlightRequest<Record<string, GenderDifferenceSpriteSet>>>()

export function clearGenderDifferenceCaches() {
  cachedCatalog = undefined
  inFlightCatalog = undefined
  spriteCache.clear()
  inFlightSprites.clear()
}

function observeRequest<T>(entry: InFlightRequest<T>, onEmpty: () => void, signal?: AbortSignal) {
  if (signal?.aborted) return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'))
  entry.consumers += 1

  return new Promise<T>((resolve, reject) => {
    let settled = false
    const release = () => {
      if (settled) return false
      settled = true
      signal?.removeEventListener('abort', abort)
      entry.consumers -= 1
      queueMicrotask(() => {
        if (!entry.settled && entry.consumers === 0) onEmpty()
      })
      return true
    }
    const abort = () => {
      if (!release()) return
      reject(new DOMException('The operation was aborted.', 'AbortError'))
    }
    signal?.addEventListener('abort', abort, { once: true })
    entry.promise.then(
      (value) => {
        if (release()) resolve(value)
      },
      (error: unknown) => {
        if (release()) reject(error)
      },
    )
  })
}

export async function fetchGenderDifferenceCatalog(signal?: AbortSignal): Promise<GenderDifferenceEntry[]> {
  if (cachedCatalog) return cachedCatalog
  if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError')

  if (!inFlightCatalog || inFlightCatalog.controller.signal.aborted) {
    const controller = new AbortController()
    let timedOut = false
    const timeout = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, NETWORK.requestTimeoutMs)

    const current: InFlightRequest<GenderDifferenceEntry[]> = {
      controller,
      consumers: 0,
      promise: Promise.resolve([]),
      settled: false,
    }
    current.promise = withNetworkSlot(async () => {
      const response = await fetch(GRAPHQL_API_URL, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: GENDER_DIFFERENCE_CATALOG_QUERY,
          operationName: 'GenderDifferenceCatalog',
        }),
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      })
      if (!response.ok) {
        await response.body?.cancel()
        throw new ApiError('PokéAPI did not respond as expected.', response.status)
      }
      const parsed = parseGenderDifferenceCatalog(await readBoundedJsonResponse(response))
      cachedCatalog = parsed
      return parsed
    }, controller.signal)
      .catch((error: unknown) => {
        if (timedOut) throw new ApiError('PokéAPI took too long to respond.', undefined, 'timeout')
        throw error
      })
      .finally(() => {
        window.clearTimeout(timeout)
        current.settled = true
        if (inFlightCatalog === current) inFlightCatalog = undefined
      })

    inFlightCatalog = current
  }

  const active = inFlightCatalog
  return observeRequest(
    active,
    () => {
      if (inFlightCatalog === active) active.controller.abort()
    },
    signal,
  )
}

export function fetchGenderSpriteBatch(
  rawNames: string[],
  signal?: AbortSignal,
): Promise<Record<string, GenderDifferenceSpriteSet>> {
  const uniqueNames = [...new Set(rawNames)].sort()
  const result: Record<string, GenderDifferenceSpriteSet> = Object.create(null) as Record<
    string,
    GenderDifferenceSpriteSet
  >
  const missing = uniqueNames.filter((name) => {
    const cached = spriteCache.get(name)
    if (cached) result[name] = cached
    return !cached
  })

  if (missing.length === 0) return Promise.resolve(result)
  if (missing.length > MAX_SPRITE_BATCH_SIZE || missing.some((name) => !NAME_PATTERN.test(name))) {
    return Promise.reject(new ApiError('The requested gender sprite batch is invalid.', undefined, 'invalid-response'))
  }

  const key = missing.join(',')
  let entry = inFlightSprites.get(key)
  if (!entry || entry.controller.signal.aborted) {
    const controller = new AbortController()
    const current: InFlightRequest<Record<string, GenderDifferenceSpriteSet>> = {
      controller,
      consumers: 0,
      promise: Promise.resolve(Object.create(null) as Record<string, GenderDifferenceSpriteSet>),
      settled: false,
    }
    current.promise = (async () => {
      const batch: Record<string, GenderDifferenceSpriteSet> = Object.create(null) as Record<
        string,
        GenderDifferenceSpriteSet
      >
      let nextIndex = 0
      await Promise.all(
        Array.from({ length: Math.min(6, missing.length) }, async () => {
          while (nextIndex < missing.length) {
            const name = missing[nextIndex++]
            const payload = await apiFetch<unknown>(`pokemon/${encodeURIComponent(name)}`, controller.signal)
            const parsed = parsePokemonSpritePayload(payload)
            if (spriteCache.size >= POKEMON_CATALOG_LIMIT) {
              spriteCache.delete(spriteCache.keys().next().value as string)
            }
            spriteCache.set(name, parsed)
            batch[name] = parsed
          }
        }),
      )
      return batch
    })().finally(() => {
      current.settled = true
      if (inFlightSprites.get(key) === current) inFlightSprites.delete(key)
    })

    inFlightSprites.set(key, current)
    entry = current
  }

  const active = entry
  return observeRequest(
    active,
    () => {
      if (inFlightSprites.get(key) === active) active.controller.abort()
    },
    signal,
  ).then((batch) => Object.assign(result, batch))
}
