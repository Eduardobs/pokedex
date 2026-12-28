import { GRAPHQL_API_URL, NETWORK, POKEMON_CATALOG_LIMIT } from '../config/app'
import { ApiError, readBoundedJsonResponse } from './api-client'
import { withNetworkSlot } from './network-limits'
import type { PokemonSortDetails } from './pokemon-sort'

const SORT_DETAILS_QUERY = `query PokemonSortDetails {
  pokemon(limit: ${POKEMON_CATALOG_LIMIT}, order_by: { id: asc }) {
    name
    height
    weight
    base_experience
    pokemonstats {
      base_stat
      effort
      stat { name }
    }
  }
  pokemonspecies(limit: ${POKEMON_CATALOG_LIMIT}, order_by: { id: asc }) {
    name
    capture_rate
    base_happiness
    gender_rate
    pokemons { name }
  }
}`

const RARITY_DETAILS_QUERY = `query PokemonRarityDetails {
  pokemonspecies(
    limit: ${POKEMON_CATALOG_LIMIT}
    order_by: { id: asc }
    where: { _or: [{ is_legendary: { _eq: true } }, { is_mythical: { _eq: true } }, { is_baby: { _eq: true } }] }
  ) {
    name
    is_legendary
    is_mythical
    is_baby
    pokemons { name }
  }
}`

const REGION_DETAILS_QUERY = `query PokemonRegionDetails {
  pokemonspecies(limit: ${POKEMON_CATALOG_LIMIT}, order_by: { id: asc }) {
    id
    name
    pokemons { name }
  }
}`

export const POKEMON_REGIONS = [
  { name: 'kanto', firstSpecies: 1, lastSpecies: 151 },
  { name: 'johto', firstSpecies: 152, lastSpecies: 251 },
  { name: 'hoenn', firstSpecies: 252, lastSpecies: 386 },
  { name: 'sinnoh', firstSpecies: 387, lastSpecies: 493 },
  { name: 'unova', firstSpecies: 494, lastSpecies: 649 },
  { name: 'kalos', firstSpecies: 650, lastSpecies: 721 },
  { name: 'alola', firstSpecies: 722, lastSpecies: 809 },
  { name: 'galar', firstSpecies: 810, lastSpecies: 898 },
  { name: 'hisui', firstSpecies: 899, lastSpecies: 905 },
  { name: 'paldea', firstSpecies: 906, lastSpecies: 1025 },
] as const

export type PokemonRegion = (typeof POKEMON_REGIONS)[number]['name']

const STAT_NAMES = new Set(['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed'])
let cachedDetails: Record<string, PokemonSortDetails> | undefined
let cachedRarityDetails: Record<string, PokemonRarityDetails> | undefined
let cachedRegionDetails: Record<string, PokemonRegion> | undefined

export type PokemonRarityDetails = {
  isLegendary: boolean
  isMythical: boolean
  isBaby: boolean
}

type UnknownRecord = Record<string, unknown>

const isRecord = (value: unknown): value is UnknownRecord =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

function parseOptionalInt(value: unknown, min: number, max: number, errorMessage: string): number | null {
  if (value === undefined || value === null) return null
  if (!Number.isInteger(value) || Number(value) < min || Number(value) > max) {
    throw new ApiError(errorMessage, undefined, 'invalid-response')
  }
  return Number(value)
}

/** Converts the untrusted GraphQL payload into the small shape used by sorting. */
export function parsePokemonSortDetails(payload: unknown): Record<string, PokemonSortDetails> {
  if (
    !isRecord(payload) ||
    (Array.isArray(payload.errors) && payload.errors.length > 0) ||
    !isRecord(payload.data) ||
    !Array.isArray(payload.data.pokemon) ||
    payload.data.pokemon.length === 0
  ) {
    throw new ApiError('PokéAPI returned invalid sorting data.', undefined, 'invalid-response')
  }
  if (payload.data.pokemon.length > POKEMON_CATALOG_LIMIT) {
    throw new ApiError('PokéAPI returned too much data.', undefined, 'invalid-response')
  }

  const details: Record<string, PokemonSortDetails> = Object.create(null) as Record<string, PokemonSortDetails>
  for (const entry of payload.data.pokemon) {
    if (
      !isRecord(entry) ||
      typeof entry.name !== 'string' ||
      !/^[a-z0-9-]{1,100}$/.test(entry.name) ||
      !Array.isArray(entry.pokemonstats) ||
      entry.pokemonstats.length !== STAT_NAMES.size ||
      details[entry.name]
    ) {
      throw new ApiError('PokéAPI returned invalid sorting data.', undefined, 'invalid-response')
    }

    const height = parseOptionalInt(entry.height, 0, 100_000, 'PokéAPI returned invalid sorting data.')
    const weight = parseOptionalInt(entry.weight, 0, 100_000, 'PokéAPI returned invalid sorting data.')
    const baseExperience = parseOptionalInt(entry.base_experience, 0, 10_000, 'PokéAPI returned invalid sorting data.')

    const foundStats = new Set<string>()
    const stats = entry.pokemonstats.map((rawStat) => {
      if (
        !isRecord(rawStat) ||
        !Number.isInteger(rawStat.base_stat) ||
        Number(rawStat.base_stat) < 0 ||
        Number(rawStat.base_stat) > 10_000 ||
        (rawStat.effort !== undefined &&
          (!Number.isInteger(rawStat.effort) || Number(rawStat.effort) < 0 || Number(rawStat.effort) > 10)) ||
        !isRecord(rawStat.stat) ||
        typeof rawStat.stat.name !== 'string' ||
        !STAT_NAMES.has(rawStat.stat.name) ||
        foundStats.has(rawStat.stat.name)
      ) {
        throw new ApiError('PokéAPI returned invalid stats.', undefined, 'invalid-response')
      }
      foundStats.add(rawStat.stat.name)
      return {
        base_stat: Number(rawStat.base_stat),
        effort: rawStat.effort === undefined ? 0 : Number(rawStat.effort),
        stat: { name: rawStat.stat.name, url: '' },
      }
    })
    details[entry.name] = {
      stats,
      height,
      weight,
      baseExperience,
      captureRate: null,
      baseHappiness: null,
      genderRate: null,
    }
  }

  if (payload.data.pokemonspecies !== undefined) {
    if (!Array.isArray(payload.data.pokemonspecies)) {
      throw new ApiError('PokéAPI returned invalid sorting data.', undefined, 'invalid-response')
    }
    if (payload.data.pokemonspecies.length > POKEMON_CATALOG_LIMIT) {
      throw new ApiError('PokéAPI returned too much data.', undefined, 'invalid-response')
    }

    const seenSpecies = new Set<string>()
    for (const species of payload.data.pokemonspecies) {
      if (
        !isRecord(species) ||
        typeof species.name !== 'string' ||
        !/^[a-z0-9-]{1,100}$/.test(species.name) ||
        seenSpecies.has(species.name) ||
        !Array.isArray(species.pokemons)
      ) {
        throw new ApiError('PokéAPI returned invalid sorting data.', undefined, 'invalid-response')
      }
      seenSpecies.add(species.name)

      const captureRate = parseOptionalInt(species.capture_rate, 0, 255, 'PokéAPI returned invalid sorting data.')
      const baseHappiness = parseOptionalInt(species.base_happiness, 0, 255, 'PokéAPI returned invalid sorting data.')
      const genderRate = parseOptionalInt(species.gender_rate, -1, 8, 'PokéAPI returned invalid sorting data.')

      for (const pokemon of species.pokemons) {
        if (!isRecord(pokemon) || typeof pokemon.name !== 'string' || !/^[a-z0-9-]{1,100}$/.test(pokemon.name)) {
          throw new ApiError('PokéAPI returned invalid varieties.', undefined, 'invalid-response')
        }
        const target = details[pokemon.name]
        if (target) {
          target.captureRate = captureRate
          target.baseHappiness = baseHappiness
          target.genderRate = genderRate
        }
      }
    }
  }

  return details
}

/** Maps each Pokémon variety to the legendary, mythical, and baby flags of its species. */
export function parsePokemonRarityDetails(payload: unknown): Record<string, PokemonRarityDetails> {
  if (
    !isRecord(payload) ||
    (Array.isArray(payload.errors) && payload.errors.length > 0) ||
    !isRecord(payload.data) ||
    !Array.isArray(payload.data.pokemonspecies) ||
    payload.data.pokemonspecies.length === 0
  ) {
    throw new ApiError('PokéAPI returned invalid rarity data.', undefined, 'invalid-response')
  }
  if (payload.data.pokemonspecies.length > POKEMON_CATALOG_LIMIT) {
    throw new ApiError('PokéAPI returned too much data.', undefined, 'invalid-response')
  }

  const details: Record<string, PokemonRarityDetails> = Object.create(null) as Record<string, PokemonRarityDetails>
  for (const species of payload.data.pokemonspecies) {
    if (
      !isRecord(species) ||
      typeof species.name !== 'string' ||
      !/^[a-z0-9-]{1,100}$/.test(species.name) ||
      typeof species.is_legendary !== 'boolean' ||
      typeof species.is_mythical !== 'boolean' ||
      typeof species.is_baby !== 'boolean' ||
      (!species.is_legendary && !species.is_mythical && !species.is_baby) ||
      !Array.isArray(species.pokemons) ||
      species.pokemons.length === 0
    ) {
      throw new ApiError('PokéAPI returned invalid rarity data.', undefined, 'invalid-response')
    }

    for (const pokemon of species.pokemons) {
      if (
        !isRecord(pokemon) ||
        typeof pokemon.name !== 'string' ||
        !/^[a-z0-9-]{1,100}$/.test(pokemon.name) ||
        details[pokemon.name]
      ) {
        throw new ApiError('PokéAPI returned invalid varieties.', undefined, 'invalid-response')
      }
      details[pokemon.name] = {
        isLegendary: species.is_legendary,
        isMythical: species.is_mythical,
        isBaby: species.is_baby,
      }
    }
  }
  return details
}

/** Maps each Pokémon variety to the region where its species was introduced. */
export function parsePokemonRegionDetails(payload: unknown): Record<string, PokemonRegion> {
  if (
    !isRecord(payload) ||
    (Array.isArray(payload.errors) && payload.errors.length > 0) ||
    !isRecord(payload.data) ||
    !Array.isArray(payload.data.pokemonspecies) ||
    payload.data.pokemonspecies.length === 0
  ) {
    throw new ApiError('PokéAPI returned invalid region data.', undefined, 'invalid-response')
  }
  if (payload.data.pokemonspecies.length > POKEMON_CATALOG_LIMIT) {
    throw new ApiError('PokéAPI returned too much data.', undefined, 'invalid-response')
  }

  const details: Record<string, PokemonRegion> = Object.create(null) as Record<string, PokemonRegion>
  const speciesIds = new Set<number>()
  for (const species of payload.data.pokemonspecies) {
    if (
      !isRecord(species) ||
      !Number.isInteger(species.id) ||
      Number(species.id) < 1 ||
      Number(species.id) > POKEMON_CATALOG_LIMIT ||
      speciesIds.has(Number(species.id)) ||
      typeof species.name !== 'string' ||
      !/^[a-z0-9-]{1,100}$/.test(species.name) ||
      !Array.isArray(species.pokemons) ||
      species.pokemons.length === 0
    ) {
      throw new ApiError('PokéAPI returned invalid region data.', undefined, 'invalid-response')
    }
    speciesIds.add(Number(species.id))
    const region = POKEMON_REGIONS.find(
      ({ firstSpecies, lastSpecies }) => Number(species.id) >= firstSpecies && Number(species.id) <= lastSpecies,
    )?.name
    if (!region) throw new ApiError('PokéAPI returned a species without a known region.', undefined, 'invalid-response')

    for (const pokemon of species.pokemons) {
      if (
        !isRecord(pokemon) ||
        typeof pokemon.name !== 'string' ||
        !/^[a-z0-9-]{1,100}$/.test(pokemon.name) ||
        details[pokemon.name]
      ) {
        throw new ApiError('PokéAPI returned invalid varieties.', undefined, 'invalid-response')
      }
      details[pokemon.name] = region
    }
  }
  return details
}

type InFlightCatalogRequest<T> = {
  controller: AbortController
  consumers: number
  promise: Promise<T>
  settled: boolean
}

const inFlight = new Map<string, InFlightCatalogRequest<unknown>>()

function observeCatalogRequest<T>(entry: InFlightCatalogRequest<T>, operationName: string, signal?: AbortSignal) {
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
        if (!entry.settled && entry.consumers === 0 && inFlight.get(operationName) === entry) {
          entry.controller.abort()
        }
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

async function fetchPokemonCatalogDetails<T>(
  query: string,
  operationName: string,
  parse: (payload: unknown) => T,
  signal?: AbortSignal,
): Promise<T> {
  if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError')

  let entry = inFlight.get(operationName) as InFlightCatalogRequest<T> | undefined
  if (!entry || entry.controller.signal.aborted) {
    const controller = new AbortController()
    let timedOut = false
    const timeout = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, NETWORK.requestTimeoutMs)

    const current: InFlightCatalogRequest<T> = {
      controller,
      consumers: 0,
      promise: Promise.resolve(undefined as T),
      settled: false,
    }
    current.promise = withNetworkSlot(async () => {
      const response = await fetch(GRAPHQL_API_URL, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, operationName }),
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      })
      if (!response.ok) {
        await response.body?.cancel()
        throw new ApiError('PokéAPI did not respond as expected.', response.status)
      }
      return parse(await readBoundedJsonResponse(response))
    }, controller.signal)
      .catch((error: unknown) => {
        if (timedOut) {
          throw new ApiError('PokéAPI took too long to respond.', undefined, 'timeout')
        }
        throw error
      })
      .finally(() => {
        window.clearTimeout(timeout)
        current.settled = true
        if (inFlight.get(operationName) === current) inFlight.delete(operationName)
      })
    inFlight.set(operationName, current)
    entry = current
  }

  return observeCatalogRequest(entry, operationName, signal)
}

/** Loads every sortable stat in one fixed, field-limited request. */
export async function fetchPokemonSortDetails(signal?: AbortSignal): Promise<Record<string, PokemonSortDetails>> {
  if (cachedDetails) return cachedDetails
  cachedDetails = await fetchPokemonCatalogDetails(
    SORT_DETAILS_QUERY,
    'PokemonSortDetails',
    parsePokemonSortDetails,
    signal,
  )
  return cachedDetails
}

/** Loads and caches the rare-species catalog in one field-limited request. */
export async function fetchPokemonRarityDetails(signal?: AbortSignal): Promise<Record<string, PokemonRarityDetails>> {
  if (cachedRarityDetails) return cachedRarityDetails
  cachedRarityDetails = await fetchPokemonCatalogDetails(
    RARITY_DETAILS_QUERY,
    'PokemonRarityDetails',
    parsePokemonRarityDetails,
    signal,
  )
  return cachedRarityDetails
}

/** Loads and caches the region where every catalog species was introduced. */
export async function fetchPokemonRegionDetails(signal?: AbortSignal): Promise<Record<string, PokemonRegion>> {
  if (cachedRegionDetails) return cachedRegionDetails
  cachedRegionDetails = await fetchPokemonCatalogDetails(
    REGION_DETAILS_QUERY,
    'PokemonRegionDetails',
    parsePokemonRegionDetails,
    signal,
  )
  return cachedRegionDetails
}
