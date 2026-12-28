export type MachineKind = 'tm' | 'hm' | 'tr'

export const MACHINE_KINDS: readonly MachineKind[] = ['tm', 'hm', 'tr'] as const

export interface MachineRange {
  min: number
  max: number
}

export interface MachineVersionGroupMeta {
  slug: string
  generation: number
  tm: MachineRange | null
  hm: MachineRange | null
  tr: MachineRange | null
}

/**
 * Auditable historical availability of TMs, HMs, and TRs per PokéAPI version group.
 * Prevents issuing fruitless requests when a machine class does not exist in a generation
 * (e.g., TRs only exist in Sword & Shield; HMs were discontinued in Gen VII; Legends: Arceus has no machines).
 */
export const MACHINE_VERSION_GROUPS: readonly MachineVersionGroupMeta[] = [
  { slug: 'scarlet-violet', generation: 9, tm: { min: 1, max: 229 }, hm: null, tr: null },
  { slug: 'legends-arceus', generation: 8, tm: null, hm: null, tr: null },
  { slug: 'brilliant-diamond-shining-pearl', generation: 8, tm: { min: 1, max: 100 }, hm: null, tr: null },
  { slug: 'sword-shield', generation: 8, tm: { min: 0, max: 99 }, hm: null, tr: { min: 0, max: 99 } },
  { slug: 'lets-go-pikachu-lets-go-eevee', generation: 7, tm: { min: 1, max: 60 }, hm: null, tr: null },
  { slug: 'ultra-sun-ultra-moon', generation: 7, tm: { min: 1, max: 100 }, hm: null, tr: null },
  { slug: 'sun-moon', generation: 7, tm: { min: 1, max: 100 }, hm: null, tr: null },
  { slug: 'omega-ruby-alpha-sapphire', generation: 6, tm: { min: 1, max: 100 }, hm: { min: 1, max: 7 }, tr: null },
  { slug: 'x-y', generation: 6, tm: { min: 1, max: 100 }, hm: { min: 1, max: 5 }, tr: null },
  { slug: 'black-2-white-2', generation: 5, tm: { min: 1, max: 95 }, hm: { min: 1, max: 6 }, tr: null },
  { slug: 'black-white', generation: 5, tm: { min: 1, max: 95 }, hm: { min: 1, max: 6 }, tr: null },
  { slug: 'heartgold-soulsilver', generation: 4, tm: { min: 1, max: 92 }, hm: { min: 1, max: 8 }, tr: null },
  { slug: 'platinum', generation: 4, tm: { min: 1, max: 92 }, hm: { min: 1, max: 8 }, tr: null },
  { slug: 'diamond-pearl', generation: 4, tm: { min: 1, max: 92 }, hm: { min: 1, max: 8 }, tr: null },
  { slug: 'firered-leafgreen', generation: 3, tm: { min: 1, max: 50 }, hm: { min: 1, max: 7 }, tr: null },
  { slug: 'emerald', generation: 3, tm: { min: 1, max: 50 }, hm: { min: 1, max: 8 }, tr: null },
  { slug: 'ruby-sapphire', generation: 3, tm: { min: 1, max: 50 }, hm: { min: 1, max: 8 }, tr: null },
  { slug: 'crystal', generation: 2, tm: { min: 1, max: 50 }, hm: { min: 1, max: 7 }, tr: null },
  { slug: 'gold-silver', generation: 2, tm: { min: 1, max: 50 }, hm: { min: 1, max: 7 }, tr: null },
  { slug: 'yellow', generation: 1, tm: { min: 1, max: 50 }, hm: { min: 1, max: 5 }, tr: null },
  { slug: 'red-blue', generation: 1, tm: { min: 1, max: 50 }, hm: { min: 1, max: 5 }, tr: null },
] as const

export const DEFAULT_MACHINE_VERSION_GROUP = 'scarlet-violet'

const META_BY_SLUG = new Map<string, MachineVersionGroupMeta>(
  MACHINE_VERSION_GROUPS.map((entry) => [entry.slug, entry]),
)

export function getMachineVersionGroupMeta(slug: string): MachineVersionGroupMeta | null {
  return META_BY_SLUG.get(slug) ?? null
}

export function parseMachineItemSlug(slug: string): { kind: MachineKind; number: number; label: string } | null {
  const match = /^(tm|hm|tr)(\d{1,3})$/.exec(slug)
  if (!match) return null
  const kind = match[1] as MachineKind
  const number = Number(match[2])
  if (!Number.isSafeInteger(number) || number < 0 || number > 999) return null
  return {
    kind,
    number,
    label: `${kind.toUpperCase()}${match[2]}`,
  }
}

export type MachineHistoricalNotice = 'no-machines-in-version' | 'tr-only-sword-shield' | 'hm-discontinued' | null

export function getMachineHistoricalNotice(versionGroup: string, kind: MachineKind | 'all'): MachineHistoricalNotice {
  const meta = getMachineVersionGroupMeta(versionGroup)
  if (!meta) return null
  if (!meta.tm && !meta.hm && !meta.tr) return 'no-machines-in-version'
  if (kind === 'tr' && !meta.tr) return 'tr-only-sword-shield'
  if (kind === 'hm' && !meta.hm) return 'hm-discontinued'
  return null
}

export function machineMatchesVersionGroup(slug: string, versionGroup: string, kind: MachineKind | 'all'): boolean {
  const parsed = parseMachineItemSlug(slug)
  if (!parsed) return false
  if (kind !== 'all' && parsed.kind !== kind) return false
  const meta = getMachineVersionGroupMeta(versionGroup)
  if (!meta) return true
  const range = meta[parsed.kind]
  if (!range) return false
  return parsed.number >= range.min && parsed.number <= range.max
}
