import { z } from 'zod'
import { ApiError, resolveApiUrl } from './api-client'
import { normalizeSearchText } from './api'
import { BATTLE_TYPES, type BattleType } from './type-chart'
import {
  POKEBALL_CONDITION_GROUPS,
  type PokeballConditionGroup,
  type PokeballMechanic,
} from '../data/pokeball-mechanics'
import {
  DEFAULT_MACHINE_VERSION_GROUP,
  MACHINE_KINDS,
  MACHINE_VERSION_GROUPS,
  type MachineKind,
} from '../data/machine-versions'
import {
  EVOLUTION_ITEM_GROUPS,
  type EvolutionItemGroup,
  type EvolutionPairLink,
  type MegaStoneLink,
  type ZCrystalLink,
} from '../data/evolution-form-items'
import type { Language } from '../i18n/types'
import type { NamedResource } from '../types'

export type ItemCatalogView = 'pokeballs' | 'berries' | 'machines' | 'evolution'

export const ITEM_CATALOG_VIEWS: readonly ItemCatalogView[] = ['pokeballs', 'berries', 'machines', 'evolution'] as const

export type SortDirection = 'ascending' | 'descending'

export const BERRY_FLAVORS = ['spicy', 'dry', 'sweet', 'bitter', 'sour'] as const
export type BerryFlavor = (typeof BERRY_FLAVORS)[number]

export const BERRY_FIRMNESSES = ['very-soft', 'soft', 'hard', 'very-hard', 'super-hard'] as const
export type BerryFirmness = (typeof BERRY_FIRMNESSES)[number]

export const ITEM_CATALOG_CONCURRENCY = 4
export const ITEM_CATALOG_MAX_QUERY = 64
export const BERRY_PAGE_SIZE = 16
export const MACHINE_PAGE_SIZE = 20
export const EVOLUTION_PAGE_SIZE = 24

const slugSchema = z.string().regex(/^[a-z0-9-]{1,100}$/)
const textSchema = z.string().max(10_000)
const nonNegativeInt = (max = 10_000_000) => z.number().int().min(0).max(max)
const apiUrlSchema = z
  .string()
  .max(2048)
  .refine((value) => {
    try {
      resolveApiUrl(value)
      return true
    } catch {
      return false
    }
  })

const namedRefSchema = z.object({ name: slugSchema, url: apiUrlSchema })
const localizedNameSchema = z.object({ name: textSchema, language: namedRefSchema })

const itemCategorySchema = z.object({
  id: nonNegativeInt(100_000),
  name: slugSchema,
  items: z.array(namedRefSchema).max(2_000),
})

const itemDetailSchema = z.object({
  id: nonNegativeInt(100_000),
  name: slugSchema,
  cost: nonNegativeInt(10_000_000).default(0),
  category: namedRefSchema.optional(),
  names: z.array(localizedNameSchema).max(100).default([]),
  effect_entries: z
    .array(
      z.object({
        effect: textSchema.optional(),
        short_effect: textSchema.optional(),
        language: namedRefSchema,
      }),
    )
    .max(100)
    .default([]),
  flavor_text_entries: z
    .array(
      z.object({
        text: textSchema.optional(),
        flavor_text: textSchema.optional(),
        language: namedRefSchema,
      }),
    )
    .max(500)
    .default([]),
  sprites: z
    .object({
      default: z.string().max(2048).nullable().optional(),
    })
    .optional(),
  machines: z
    .array(
      z.object({
        machine: z.object({ url: apiUrlSchema }),
        version_group: namedRefSchema,
      }),
    )
    .max(100)
    .default([]),
})

const berryDetailSchema = z.object({
  id: nonNegativeInt(10_000),
  name: slugSchema,
  growth_time: nonNegativeInt(1_000),
  max_harvest: nonNegativeInt(100).default(0),
  natural_gift_power: nonNegativeInt(500),
  natural_gift_type: namedRefSchema,
  firmness: namedRefSchema,
  flavors: z
    .array(
      z.object({
        potency: nonNegativeInt(500),
        flavor: namedRefSchema,
      }),
    )
    .max(10),
  item: namedRefSchema,
})

const machineDetailSchema = z.object({
  id: nonNegativeInt(100_000),
  item: namedRefSchema,
  move: namedRefSchema,
  version_group: namedRefSchema,
})

const machineMoveSchema = z.object({
  id: nonNegativeInt(100_000).optional(),
  name: slugSchema,
  names: z.array(localizedNameSchema).max(100).default([]),
  type: namedRefSchema,
  damage_class: namedRefSchema,
  power: nonNegativeInt(10_000).nullable(),
  accuracy: nonNegativeInt(100).nullable(),
  pp: nonNegativeInt(1_000).nullable().optional(),
})

export type ParsedItemCategory = z.infer<typeof itemCategorySchema>
export type ParsedItemDetail = z.infer<typeof itemDetailSchema>
export type ParsedBerryDetail = z.infer<typeof berryDetailSchema>
export type ParsedMachineDetail = z.infer<typeof machineDetailSchema>
export type ParsedMachineMove = z.infer<typeof machineMoveSchema>

function parseSchema<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw new ApiError('Invalid item catalog data.', undefined, 'invalid-response')
  return parsed.data
}

export const parseItemCategory = (value: unknown): ParsedItemCategory => parseSchema(itemCategorySchema, value)
export const parseItemDetail = (value: unknown): ParsedItemDetail => parseSchema(itemDetailSchema, value)
export const parseBerryDetail = (value: unknown): ParsedBerryDetail => parseSchema(berryDetailSchema, value)
export const parseMachineDetail = (value: unknown): ParsedMachineDetail => parseSchema(machineDetailSchema, value)
export const parseMachineMove = (value: unknown): ParsedMachineMove => parseSchema(machineMoveSchema, value)

/**
 * Executes an async mapper over `items` with a strict concurrency cap.
 * Keeps in-flight requests well below the 8-request api-client ceiling and
 * stops immediately when `signal` aborts.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  mapper: (item: T, index: number, signal: AbortSignal) => Promise<R>,
  signal: AbortSignal,
): Promise<R[]> {
  if (signal.aborted) throw new DOMException('The operation was aborted.', 'AbortError')
  if (items.length === 0) return []
  const limit = Math.max(1, Math.min(concurrency, items.length))
  const results = new Array<R>(items.length)
  let nextIndex = 0
  const controller = new AbortController()
  const onAbort = () => controller.abort()
  signal.addEventListener('abort', onAbort, { once: true })

  const worker = async () => {
    while (!controller.signal.aborted) {
      const current = nextIndex
      nextIndex += 1
      if (current >= items.length) return
      results[current] = await mapper(items[current], current, controller.signal)
    }
  }

  try {
    await Promise.all(Array.from({ length: limit }, () => worker()))
    if (signal.aborted) throw new DOMException('The operation was aborted.', 'AbortError')
    return results
  } catch (error) {
    controller.abort()
    throw error
  } finally {
    signal.removeEventListener('abort', onAbort)
  }
}

export function parseItemCatalogView(raw: string | null): ItemCatalogView | '' {
  if (!raw) return ''
  return (ITEM_CATALOG_VIEWS as readonly string[]).includes(raw) ? (raw as ItemCatalogView) : ''
}

export function parseSortDirection(raw: string | null): SortDirection {
  return raw === 'descending' ? 'descending' : 'ascending'
}

export function parsePositivePage(raw: string | null): number {
  const parsed = Number(raw ?? '1')
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= 1000 ? parsed : 1
}

export function parsePokeballConditionFilter(raw: string | null): PokeballConditionGroup | 'all' {
  if (!raw) return 'all'
  return (POKEBALL_CONDITION_GROUPS as readonly string[]).includes(raw) ? (raw as PokeballConditionGroup) : 'all'
}

export function parseBerryFlavorFilter(raw: string | null): BerryFlavor | 'all' {
  if (!raw) return 'all'
  return (BERRY_FLAVORS as readonly string[]).includes(raw) ? (raw as BerryFlavor) : 'all'
}

export function parseBerryFirmnessFilter(raw: string | null): BerryFirmness | 'all' {
  if (!raw) return 'all'
  return (BERRY_FIRMNESSES as readonly string[]).includes(raw) ? (raw as BerryFirmness) : 'all'
}

export function parseMachineKindFilter(raw: string | null): MachineKind | 'all' {
  if (!raw) return 'all'
  return (MACHINE_KINDS as readonly string[]).includes(raw) ? (raw as MachineKind) : 'all'
}

export function parseMachineVersionFilter(raw: string | null): string {
  if (!raw) return DEFAULT_MACHINE_VERSION_GROUP
  return MACHINE_VERSION_GROUPS.some((group) => group.slug === raw) ? raw : DEFAULT_MACHINE_VERSION_GROUP
}

export function parseMachineTypeFilter(raw: string | null): BattleType | 'all' {
  if (!raw) return 'all'
  return (BATTLE_TYPES as readonly string[]).includes(raw) ? (raw as BattleType) : 'all'
}

export function parseEvolutionGroupFilter(raw: string | null): EvolutionItemGroup | 'all' {
  if (!raw) return 'all'
  return (EVOLUTION_ITEM_GROUPS as readonly string[]).includes(raw) ? (raw as EvolutionItemGroup) : 'all'
}

export type PokeballSortKey = 'name' | 'multiplier' | 'price'
export type BerrySortKey = 'name' | 'growth' | 'naturalGiftPower' | 'firmness'
export type MachineSortKey = 'number' | 'move' | 'power' | 'accuracy'
export type EvolutionSortKey = 'name' | 'group' | 'pokemonCount'

export function parseSortKey<T extends string>(raw: string | null, allowed: readonly T[], fallback: T): T {
  if (!raw) return fallback
  return (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback
}

export interface PokeballRow {
  slug: string
  resource: NamedResource
  displayName: string
  sprite: string | null
  cost: number
  mechanic: PokeballMechanic | null
  conditionGroup: PokeballConditionGroup
  conditionText: string
  multiplierDisplay: string
  sortMultiplier: number
}

export function filterAndSortPokeballs(
  rows: readonly PokeballRow[],
  options: {
    query: string
    condition: PokeballConditionGroup | 'all'
    sortKey: PokeballSortKey
    direction: SortDirection
    language: Language
  },
): PokeballRow[] {
  const normalizedQuery = normalizeSearchText(options.query)
  const filtered = rows.filter((row) => {
    if (options.condition !== 'all' && row.conditionGroup !== options.condition) return false
    if (!normalizedQuery) return true
    const haystack = normalizeSearchText(`${row.displayName} ${row.slug} ${row.conditionText} ${row.multiplierDisplay}`)
    return haystack.includes(normalizedQuery)
  })
  const factor = options.direction === 'descending' ? -1 : 1
  return [...filtered].sort((left, right) => {
    let comparison = 0
    if (options.sortKey === 'multiplier') {
      comparison = left.sortMultiplier - right.sortMultiplier
    } else if (options.sortKey === 'price') {
      const leftCost = left.cost > 0 ? left.cost : Number.POSITIVE_INFINITY
      const rightCost = right.cost > 0 ? right.cost : Number.POSITIVE_INFINITY
      comparison = leftCost - rightCost
    }
    if (comparison === 0) {
      comparison = left.displayName.localeCompare(right.displayName, options.language, { sensitivity: 'base' })
    }
    return comparison * factor
  })
}

export interface BerryRow {
  id: number
  slug: string
  itemResource: NamedResource
  displayName: string
  growthTime: number
  totalGrowthHours: number
  firmness: string
  flavors: Record<BerryFlavor, number>
  naturalGiftPower: number
  naturalGiftType: string
  battleEffect: string
}

const FIRMNESS_ORDER: Readonly<Record<string, number>> = {
  'very-soft': 1,
  soft: 2,
  hard: 3,
  'very-hard': 4,
  'super-hard': 5,
}

export function filterAndSortBerries(
  rows: readonly BerryRow[],
  options: {
    query: string
    flavor: BerryFlavor | 'all'
    firmness: BerryFirmness | 'all'
    sortKey: BerrySortKey
    direction: SortDirection
    language: Language
  },
): BerryRow[] {
  const normalizedQuery = normalizeSearchText(options.query)
  const filtered = rows.filter((row) => {
    if (options.flavor !== 'all' && (row.flavors[options.flavor] ?? 0) <= 0) return false
    if (options.firmness !== 'all' && row.firmness !== options.firmness) return false
    if (!normalizedQuery) return true
    const haystack = normalizeSearchText(
      `${row.displayName} ${row.slug} ${row.naturalGiftType} ${row.firmness} ${row.battleEffect}`,
    )
    return haystack.includes(normalizedQuery)
  })
  const factor = options.direction === 'descending' ? -1 : 1
  return [...filtered].sort((left, right) => {
    let comparison = 0
    if (options.sortKey === 'growth') {
      comparison = left.growthTime - right.growthTime
    } else if (options.sortKey === 'naturalGiftPower') {
      comparison = left.naturalGiftPower - right.naturalGiftPower
    } else if (options.sortKey === 'firmness') {
      comparison = (FIRMNESS_ORDER[left.firmness] ?? 99) - (FIRMNESS_ORDER[right.firmness] ?? 99)
    }
    if (comparison === 0) {
      comparison = left.displayName.localeCompare(right.displayName, options.language, { sensitivity: 'base' })
    }
    return comparison * factor
  })
}

export interface MachineRow {
  itemSlug: string
  itemResource: NamedResource
  kind: MachineKind
  number: number
  code: string
  moveSlug: string | null
  moveName: string | null
  moveType: string | null
  damageClass: 'physical' | 'special' | 'status' | null
  power: number | null
  accuracy: number | null
}

const MACHINE_KIND_ORDER: Readonly<Record<MachineKind, number>> = {
  tm: 0,
  hm: 1,
  tr: 2,
}

export function sortMachineRows(
  rows: readonly MachineRow[],
  sortKey: MachineSortKey,
  direction: SortDirection,
  language: Language,
): MachineRow[] {
  const factor = direction === 'descending' ? -1 : 1
  return [...rows].sort((left, right) => {
    let comparison = 0
    if (sortKey === 'number') {
      comparison = MACHINE_KIND_ORDER[left.kind] - MACHINE_KIND_ORDER[right.kind] || left.number - right.number
    } else if (sortKey === 'move') {
      comparison = (left.moveName ?? left.code).localeCompare(right.moveName ?? right.code, language, {
        sensitivity: 'base',
      })
    } else if (sortKey === 'power') {
      const l = left.power ?? -1
      const r = right.power ?? -1
      comparison = l - r
    } else if (sortKey === 'accuracy') {
      const l = left.accuracy ?? -1
      const r = right.accuracy ?? -1
      comparison = l - r
    }
    if (comparison === 0) {
      comparison = MACHINE_KIND_ORDER[left.kind] - MACHINE_KIND_ORDER[right.kind] || left.number - right.number
    }
    return comparison * factor
  })
}

export interface EvolutionFormItemRow {
  slug: string
  resource: NamedResource
  group: EvolutionItemGroup
  displayName: string
  evolutionPairs: readonly EvolutionPairLink[]
  megaLink: MegaStoneLink | null
  zCrystalLink: ZCrystalLink | null
  linkedPokemonCount: number
}

const GROUP_ORDER: Readonly<Record<EvolutionItemGroup, number>> = {
  evolution: 0,
  mega: 1,
  'z-crystal': 2,
}

export function filterAndSortEvolutionItems(
  rows: readonly EvolutionFormItemRow[],
  options: {
    query: string
    group: EvolutionItemGroup | 'all'
    sortKey: EvolutionSortKey
    direction: SortDirection
    language: Language
  },
): EvolutionFormItemRow[] {
  const normalizedQuery = normalizeSearchText(options.query)
  const filtered = rows.filter((row) => {
    if (options.group !== 'all' && row.group !== options.group) return false
    if (!normalizedQuery) return true
    const linkedNames = [
      ...row.evolutionPairs.flatMap((pair) => [pair.from, pair.to]),
      row.megaLink?.basePokemon ?? '',
      row.megaLink?.megaPokemon ?? '',
      row.zCrystalLink?.pokemon ?? '',
      row.zCrystalLink?.formPokemon ?? '',
      row.zCrystalLink?.type ?? '',
    ].join(' ')
    const haystack = normalizeSearchText(`${row.displayName} ${row.slug} ${linkedNames}`)
    return haystack.includes(normalizedQuery)
  })
  const factor = options.direction === 'descending' ? -1 : 1
  return [...filtered].sort((left, right) => {
    let comparison = 0
    if (options.sortKey === 'group') {
      comparison = GROUP_ORDER[left.group] - GROUP_ORDER[right.group]
    } else if (options.sortKey === 'pokemonCount') {
      comparison = left.linkedPokemonCount - right.linkedPokemonCount
    }
    if (comparison === 0) {
      comparison = left.displayName.localeCompare(right.displayName, options.language, { sensitivity: 'base' })
    }
    return comparison * factor
  })
}
