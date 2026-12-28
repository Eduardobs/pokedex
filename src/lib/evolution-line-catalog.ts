import { API_BASE_URL, GRAPHQL_API_URL, NETWORK, POKEMON_CATALOG_LIMIT } from '../config/app'
import type { EvolutionChain, EvolutionNode } from '../types'
import { apiFetch } from './api'
import { ApiError, readBoundedJsonResponse } from './api-client'
import { EVOLUTION_TREE_LIMITS } from './evolution-tree'
import { evolutionVarietyRoots } from './evolution-varieties'
import { withNetworkSlot } from './network-limits'
import {
  getPokemonSortValue,
  pokemonSortNeedsDetails,
  type PokemonSortDetails,
  type PokemonSortDirection,
  type PokemonSortKey,
} from './pokemon-sort'
import { defaultPokemonNameForSpecies } from './pokemon-species'
import { parseEvolutionChain } from './rest-validation'

export const EVOLUTION_LINE_PAGE_SIZE = 12
export const MAX_EVOLUTION_CHAIN_BATCH_SIZE = 24
const EVOLUTION_CHAIN_CACHE_MAX = 1_000
const NAME_PATTERN = /^[a-z0-9-]{1,100}$/

const EVOLUTION_INDEX_QUERY = `query PokemonEvolutionIndex {
  pokemonspecies(limit: ${POKEMON_CATALOG_LIMIT}, order_by: { id: asc }) {
    id
    name
    evolution_chain_id
    pokemons {
      id
      name
    }
  }
}`

export type EvolutionIndexPokemon = {
  id: number
  name: string
}

export type EvolutionIndexSpecies = {
  id: number
  name: string
  chainId: number | null
  pokemon: EvolutionIndexPokemon[]
}

export type EvolutionFamilyIndexEntry = {
  key: string
  chainId: number | null
  minSpeciesId: number
  leadSpeciesName: string
  leadPokemonName: string
  species: EvolutionIndexSpecies[]
  pokemonNames: string[]
  pokemonIds: Record<string, number>
}

export type PokemonEvolutionIndex = {
  families: EvolutionFamilyIndexEntry[]
  pokemonIdByName: Record<string, number>
  familyKeyByPokemon: Record<string, string>
}

export type ResolvedEvolutionFamily = {
  family: EvolutionFamilyIndexEntry
  matchedNames: Set<string>
  sortMetricValue?: number
}

type UnknownRecord = Record<string, unknown>

const isRecord = (value: unknown): value is UnknownRecord =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

let cachedIndex: PokemonEvolutionIndex | undefined

type InFlightRequest<T> = {
  controller: AbortController
  consumers: number
  promise: Promise<T>
  settled: boolean
}

let inFlightIndex: InFlightRequest<PokemonEvolutionIndex> | undefined
const chainCache = new Map<number, EvolutionChain>()
const inFlightChains = new Map<number, InFlightRequest<EvolutionChain>>()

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

/** Validates and groups the GraphQL species index into evolutionary families. */
export function parsePokemonEvolutionIndex(payload: unknown): PokemonEvolutionIndex {
  if (
    !isRecord(payload) ||
    (Array.isArray(payload.errors) && payload.errors.length > 0) ||
    !isRecord(payload.data) ||
    !Array.isArray(payload.data.pokemonspecies) ||
    payload.data.pokemonspecies.length === 0
  ) {
    throw new ApiError('PokéAPI returned invalid evolution index data.', undefined, 'invalid-response')
  }
  if (payload.data.pokemonspecies.length > POKEMON_CATALOG_LIMIT) {
    throw new ApiError('PokéAPI returned too much evolution index data.', undefined, 'invalid-response')
  }

  const speciesIds = new Set<number>()
  const pokemonIdByName: Record<string, number> = Object.create(null) as Record<string, number>
  const familyKeyByPokemon: Record<string, string> = Object.create(null) as Record<string, string>
  const grouped = new Map<string, EvolutionIndexSpecies[]>()

  for (const rawSpecies of payload.data.pokemonspecies) {
    if (
      !isRecord(rawSpecies) ||
      !Number.isInteger(rawSpecies.id) ||
      Number(rawSpecies.id) < 1 ||
      Number(rawSpecies.id) > POKEMON_CATALOG_LIMIT ||
      speciesIds.has(Number(rawSpecies.id)) ||
      typeof rawSpecies.name !== 'string' ||
      !NAME_PATTERN.test(rawSpecies.name) ||
      (rawSpecies.evolution_chain_id !== null &&
        (!Number.isInteger(rawSpecies.evolution_chain_id) ||
          Number(rawSpecies.evolution_chain_id) < 1 ||
          Number(rawSpecies.evolution_chain_id) > 100_000)) ||
      !Array.isArray(rawSpecies.pokemons) ||
      rawSpecies.pokemons.length === 0
    ) {
      throw new ApiError('PokéAPI returned invalid evolution species data.', undefined, 'invalid-response')
    }

    const id = Number(rawSpecies.id)
    const chainId = rawSpecies.evolution_chain_id === null ? null : Number(rawSpecies.evolution_chain_id)
    speciesIds.add(id)

    const pokemon: EvolutionIndexPokemon[] = []
    for (const rawPokemon of rawSpecies.pokemons) {
      if (
        !isRecord(rawPokemon) ||
        !Number.isSafeInteger(rawPokemon.id) ||
        Number(rawPokemon.id) < 1 ||
        Number(rawPokemon.id) > 100_000 ||
        typeof rawPokemon.name !== 'string' ||
        !NAME_PATTERN.test(rawPokemon.name) ||
        Object.hasOwn(pokemonIdByName, rawPokemon.name)
      ) {
        throw new ApiError('PokéAPI returned invalid evolution variety data.', undefined, 'invalid-response')
      }
      const pokemonId = Number(rawPokemon.id)
      pokemon.push({ id: pokemonId, name: rawPokemon.name })
      pokemonIdByName[rawPokemon.name] = pokemonId
    }

    const familyKey = chainId !== null ? `chain-${chainId}` : `species-${id}`
    const speciesEntry: EvolutionIndexSpecies = { id, name: rawSpecies.name, chainId, pokemon }
    const bucket = grouped.get(familyKey)
    if (bucket) bucket.push(speciesEntry)
    else grouped.set(familyKey, [speciesEntry])
  }

  const families: EvolutionFamilyIndexEntry[] = []
  for (const [key, speciesList] of grouped.entries()) {
    speciesList.sort((left, right) => left.id - right.id)
    const lead = speciesList[0]
    const pokemonNames: string[] = []
    const pokemonIds: Record<string, number> = Object.create(null) as Record<string, number>
    for (const species of speciesList) {
      for (const entry of species.pokemon) {
        pokemonNames.push(entry.name)
        pokemonIds[entry.name] = entry.id
        familyKeyByPokemon[entry.name] = key
      }
    }
    families.push({
      key,
      chainId: lead.chainId,
      minSpeciesId: lead.id,
      leadSpeciesName: lead.name,
      leadPokemonName: defaultPokemonNameForSpecies(lead.name),
      species: speciesList,
      pokemonNames,
      pokemonIds,
    })
  }

  families.sort((left, right) => left.minSpeciesId - right.minSpeciesId)
  return { families, pokemonIdByName, familyKeyByPokemon }
}

/** Loads and caches the full species-to-evolution-chain index in one GraphQL request. */
export async function fetchPokemonEvolutionIndex(signal?: AbortSignal): Promise<PokemonEvolutionIndex> {
  if (cachedIndex) return cachedIndex
  if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError')

  let entry = inFlightIndex
  if (!entry || entry.controller.signal.aborted) {
    const controller = new AbortController()
    let timedOut = false
    const timeout = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, NETWORK.requestTimeoutMs)

    const current: InFlightRequest<PokemonEvolutionIndex> = {
      controller,
      consumers: 0,
      promise: Promise.resolve(undefined as unknown as PokemonEvolutionIndex),
      settled: false,
    }
    current.promise = withNetworkSlot(async () => {
      const response = await fetch(GRAPHQL_API_URL, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: EVOLUTION_INDEX_QUERY, operationName: 'PokemonEvolutionIndex' }),
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      })
      if (!response.ok) {
        await response.body?.cancel()
        throw new ApiError('PokéAPI did not respond as expected.', response.status)
      }
      const parsed = parsePokemonEvolutionIndex(await readBoundedJsonResponse(response))
      cachedIndex = parsed
      return parsed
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
        if (inFlightIndex === current) inFlightIndex = undefined
      })

    inFlightIndex = current
    entry = current
  }

  return observeRequest(
    entry,
    () => {
      if (inFlightIndex === entry) entry.controller.abort()
    },
    signal,
  )
}

function fetchSingleEvolutionChain(chainId: number, signal?: AbortSignal): Promise<EvolutionChain> {
  const cached = chainCache.get(chainId)
  if (cached) return Promise.resolve(cached)
  if (signal?.aborted) return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'))

  let entry = inFlightChains.get(chainId)
  if (!entry || entry.controller.signal.aborted) {
    const controller = new AbortController()
    const current: InFlightRequest<EvolutionChain> = {
      controller,
      consumers: 0,
      promise: Promise.resolve(undefined as unknown as EvolutionChain),
      settled: false,
    }
    current.promise = apiFetch<unknown>(`evolution-chain/${chainId}`, controller.signal)
      .then((payload) => {
        const parsed = parseEvolutionChain(payload)
        if (chainCache.size >= EVOLUTION_CHAIN_CACHE_MAX) {
          chainCache.delete(chainCache.keys().next().value as number)
        }
        chainCache.set(chainId, parsed)
        return parsed
      })
      .finally(() => {
        current.settled = true
        if (inFlightChains.get(chainId) === current) inFlightChains.delete(chainId)
      })
    inFlightChains.set(chainId, current)
    entry = current
  }

  return observeRequest(
    entry,
    () => {
      if (inFlightChains.get(chainId) === entry) entry.controller.abort()
    },
    signal,
  )
}

/** Fetches a bounded batch of full evolution chains via REST with caching and deduplication. */
export async function fetchEvolutionChainsBatch(
  rawChainIds: number[],
  signal?: AbortSignal,
): Promise<Record<number, EvolutionChain>> {
  const uniqueIds = [...new Set(rawChainIds)]
  if (
    uniqueIds.length > MAX_EVOLUTION_CHAIN_BATCH_SIZE ||
    uniqueIds.some((id) => !Number.isInteger(id) || id < 1 || id > 100_000)
  ) {
    throw new ApiError('The requested evolution chain batch is invalid.', undefined, 'invalid-response')
  }

  const result: Record<number, EvolutionChain> = {}
  const missing: number[] = []
  for (const id of uniqueIds) {
    const cached = chainCache.get(id)
    if (cached) result[id] = cached
    else missing.push(id)
  }
  if (missing.length === 0) return result

  let cursor = 0
  const workerCount = Math.min(6, missing.length)
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (cursor < missing.length) {
        if (signal?.aborted) throw new DOMException('The operation was aborted.', 'AbortError')
        const id = missing[cursor++]
        const chain = await fetchSingleEvolutionChain(id, signal)
        result[id] = chain
      }
    }),
  )

  return result
}

const collators = new Map<string, Intl.Collator>()

function familyNameCollator(locale: string) {
  let collator = collators.get(locale)
  if (!collator) {
    if (collators.size >= 16) collators.delete(collators.keys().next().value as string)
    collator = new Intl.Collator(locale, { sensitivity: 'base' })
    collators.set(locale, collator)
  }
  return collator
}

type FilterSortOptions = {
  families: EvolutionFamilyIndexEntry[]
  catalogNames: ReadonlySet<string>
  matchedNames: ReadonlySet<string>
  hasFilter: boolean
  sort: PokemonSortKey
  direction: PokemonSortDirection
  details: Record<string, PokemonSortDetails>
  locale: string
}

/** Filters evolutionary families by active catalog matches and sorts them consistently. */
export function filterAndSortEvolutionFamilies({
  families,
  catalogNames,
  matchedNames,
  hasFilter,
  sort,
  direction,
  details,
  locale,
}: FilterSortOptions): ResolvedEvolutionFamily[] {
  const needsStatDetails = pokemonSortNeedsDetails(sort)
  const resolved: ResolvedEvolutionFamily[] = []

  for (const family of families) {
    const familyMatches = new Set<string>()
    let hasCatalogMember = false
    for (const name of family.pokemonNames) {
      if (catalogNames.has(name)) hasCatalogMember = true
      if (matchedNames.has(name)) familyMatches.add(name)
    }
    if (hasFilter ? familyMatches.size === 0 : !hasCatalogMember) continue

    let sortMetricValue: number | undefined
    if (needsStatDetails) {
      const statPool = hasFilter ? [...familyMatches] : family.pokemonNames
      for (const name of statPool) {
        const value = getPokemonSortValue(details[name], sort)
        if (value !== undefined && (sortMetricValue === undefined || value > sortMetricValue)) {
          sortMetricValue = value
        }
      }
    }

    resolved.push({ family, matchedNames: familyMatches, sortMetricValue })
  }

  const multiplier = direction === 'asc' ? 1 : -1
  if (sort === 'number') {
    return resolved.sort((left, right) => (left.family.minSpeciesId - right.family.minSpeciesId) * multiplier)
  }
  if (sort === 'name') {
    const collator = familyNameCollator(locale)
    return resolved.sort(
      (left, right) =>
        collator.compare(left.family.leadSpeciesName, right.family.leadSpeciesName) * multiplier ||
        left.family.minSpeciesId - right.family.minSpeciesId,
    )
  }

  return resolved.sort((left, right) => {
    if (left.sortMetricValue === undefined && right.sortMetricValue === undefined) {
      return left.family.minSpeciesId - right.family.minSpeciesId
    }
    if (left.sortMetricValue === undefined) return 1
    if (right.sortMetricValue === undefined) return -1
    return (
      (left.sortMetricValue - right.sortMetricValue) * multiplier ||
      left.family.minSpeciesId - right.family.minSpeciesId
    )
  })
}

export function evolutionNodeRoute(node: EvolutionNode): string {
  return node.variety ?? defaultPokemonNameForSpecies(node.species.name)
}

export function isEvolutionNodeMatch(node: EvolutionNode, matchedNames: ReadonlySet<string>): boolean {
  const route = evolutionNodeRoute(node)
  return matchedNames.has(route) || matchedNames.has(defaultPokemonNameForSpecies(node.species.name))
}

/** Builds variety-expanded roots from a chain, or a standalone fallback when chainId is null. */
export function buildCompactEvolutionRoots(
  chain: EvolutionChain | null,
  family: EvolutionFamilyIndexEntry,
): EvolutionNode[] {
  if (chain) return evolutionVarietyRoots(chain.chain)
  const lead = family.species[0]
  if (!lead) return []
  const fallbackRoot: EvolutionNode = {
    is_baby: false,
    species: { name: lead.name, url: `${API_BASE_URL}/pokemon-species/${lead.id}/` },
    evolution_details: [],
    evolves_to: [],
  }
  return evolutionVarietyRoots(fallbackRoot)
}

/** Prunes expanded variety roots to keep only nodes matching active filters, within explicit bounds. */
export function pruneEvolutionRootsToMatches(
  roots: EvolutionNode[],
  matchedNames: ReadonlySet<string>,
): EvolutionNode[] {
  let visited = 0

  function visit(node: EvolutionNode, depth: number): EvolutionNode[] {
    if (depth > EVOLUTION_TREE_LIMITS.maxDepth || ++visited > EVOLUTION_TREE_LIMITS.maxNodes) {
      throw new ApiError('Evolution tree is too large.', undefined, 'invalid-response')
    }
    const children = node.evolves_to.flatMap((child) => visit(child, depth + 1))
    if (isEvolutionNodeMatch(node, matchedNames)) {
      return [{ ...node, evolves_to: children }]
    }
    return children
  }

  return roots.flatMap((root) => visit(root, 0))
}
