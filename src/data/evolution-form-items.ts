import type { BattleType } from '../lib/type-chart'
import type { EvolutionChain, EvolutionNode } from '../types'

export type EvolutionItemGroup = 'evolution' | 'mega' | 'z-crystal'

export const EVOLUTION_ITEM_GROUPS: readonly EvolutionItemGroup[] = ['evolution', 'mega', 'z-crystal'] as const

export interface EvolutionPairLink {
  from: string
  to: string
  method: 'use-item' | 'trade-held' | 'level-up-held'
}

export interface MegaStoneLink {
  basePokemon: string
  megaPokemon: string
}

export interface ZCrystalLink {
  /** Present for species-specific Z-Crystals (e.g., Pikachu, Necrozma). */
  pokemon?: string
  /** Resulting form change when applicable (e.g., Ultra Necrozma). */
  formPokemon?: string
  /** Move type required for generic type Z-Crystals. */
  type?: BattleType
}

/**
 * Auditable static links for Evolution Items -> evolved Pokémon pairs.
 * Supplements PokéAPI `item-category/evolution` so every evolution item directly
 * links to its compatible Pokémon without issuing 500+ individual evolution-chain fetches.
 */
export const EVOLUTION_ITEM_LINKS: Readonly<Record<string, readonly EvolutionPairLink[]>> = {
  'fire-stone': [
    { from: 'vulpix', to: 'ninetales', method: 'use-item' },
    { from: 'growlithe', to: 'arcanine', method: 'use-item' },
    { from: 'eevee', to: 'flareon', method: 'use-item' },
    { from: 'pansear', to: 'simisear', method: 'use-item' },
    { from: 'capsakid', to: 'scovillain', method: 'use-item' },
  ],
  'water-stone': [
    { from: 'poliwhirl', to: 'poliwrath', method: 'use-item' },
    { from: 'shellder', to: 'cloyster', method: 'use-item' },
    { from: 'staryu', to: 'starmie', method: 'use-item' },
    { from: 'eevee', to: 'vaporeon', method: 'use-item' },
    { from: 'lombre', to: 'ludicolo', method: 'use-item' },
    { from: 'panpour', to: 'simipour', method: 'use-item' },
  ],
  'thunder-stone': [
    { from: 'pikachu', to: 'raichu', method: 'use-item' },
    { from: 'eevee', to: 'jolteon', method: 'use-item' },
    { from: 'eelektrik', to: 'eelektross', method: 'use-item' },
    { from: 'magneton', to: 'magnezone', method: 'use-item' },
    { from: 'nosepass', to: 'probopass', method: 'use-item' },
    { from: 'charjabug', to: 'vikavolt', method: 'use-item' },
    { from: 'tadbulb', to: 'bellibolt', method: 'use-item' },
  ],
  'leaf-stone': [
    { from: 'gloom', to: 'vileplume', method: 'use-item' },
    { from: 'weepinbell', to: 'victreebel', method: 'use-item' },
    { from: 'exeggcute', to: 'exeggutor', method: 'use-item' },
    { from: 'nuzleaf', to: 'shiftry', method: 'use-item' },
    { from: 'pansage', to: 'simisage', method: 'use-item' },
    { from: 'eevee', to: 'leafeon', method: 'use-item' },
    { from: 'voltorb-hisui', to: 'electrode-hisui', method: 'use-item' },
  ],
  'moon-stone': [
    { from: 'nidorina', to: 'nidoqueen', method: 'use-item' },
    { from: 'nidorino', to: 'nidoking', method: 'use-item' },
    { from: 'clefairy', to: 'clefable', method: 'use-item' },
    { from: 'jigglypuff', to: 'wigglytuff', method: 'use-item' },
    { from: 'skitty', to: 'delcatty', method: 'use-item' },
    { from: 'munna', to: 'musharna', method: 'use-item' },
  ],
  'sun-stone': [
    { from: 'gloom', to: 'bellossom', method: 'use-item' },
    { from: 'sunkern', to: 'sunflora', method: 'use-item' },
    { from: 'cottonee', to: 'whimsicott', method: 'use-item' },
    { from: 'petilil', to: 'lilligant', method: 'use-item' },
    { from: 'helioptile', to: 'heliolisk', method: 'use-item' },
  ],
  'shiny-stone': [
    { from: 'togetic', to: 'togekiss', method: 'use-item' },
    { from: 'roselia', to: 'roserade', method: 'use-item' },
    { from: 'minccino', to: 'cinccino', method: 'use-item' },
    { from: 'floette', to: 'florges', method: 'use-item' },
  ],
  'dusk-stone': [
    { from: 'murkrow', to: 'honchkrow', method: 'use-item' },
    { from: 'misdreavus', to: 'mismagius', method: 'use-item' },
    { from: 'lampent', to: 'chandelure', method: 'use-item' },
    { from: 'doublade', to: 'aegislash', method: 'use-item' },
  ],
  'dawn-stone': [
    { from: 'kirlia', to: 'gallade', method: 'use-item' },
    { from: 'snorunt', to: 'froslass', method: 'use-item' },
  ],
  'ice-stone': [
    { from: 'sandshrew-alola', to: 'sandslash-alola', method: 'use-item' },
    { from: 'vulpix-alola', to: 'ninetales-alola', method: 'use-item' },
    { from: 'eevee', to: 'glaceon', method: 'use-item' },
    { from: 'darumaka-galar', to: 'darmanitan-galar-standard', method: 'use-item' },
    { from: 'crabrawler', to: 'crabominable', method: 'use-item' },
    { from: 'cetoddle', to: 'cetitan', method: 'use-item' },
  ],
  'kings-rock': [
    { from: 'poliwhirl', to: 'politoed', method: 'trade-held' },
    { from: 'slowpoke', to: 'slowking', method: 'trade-held' },
  ],
  'metal-coat': [
    { from: 'onix', to: 'steelix', method: 'trade-held' },
    { from: 'scyther', to: 'scizor', method: 'trade-held' },
  ],
  'dragon-scale': [{ from: 'seadra', to: 'kingdra', method: 'trade-held' }],
  'up-grade': [{ from: 'porygon', to: 'porygon2', method: 'trade-held' }],
  'dubious-disc': [{ from: 'porygon2', to: 'porygon-z', method: 'trade-held' }],
  'deep-sea-tooth': [{ from: 'clamperl', to: 'huntail', method: 'trade-held' }],
  'deep-sea-scale': [{ from: 'clamperl', to: 'gorebyss', method: 'trade-held' }],
  protector: [{ from: 'rhydon', to: 'rhyperior', method: 'trade-held' }],
  electirizer: [{ from: 'electabuzz', to: 'electivire', method: 'trade-held' }],
  magmarizer: [{ from: 'magmar', to: 'magmortar', method: 'trade-held' }],
  'reaper-cloth': [{ from: 'dusclops', to: 'dusknoir', method: 'trade-held' }],
  'prism-scale': [{ from: 'feebas', to: 'milotic', method: 'trade-held' }],
  'whipped-dream': [{ from: 'swirlix', to: 'slurpuff', method: 'trade-held' }],
  sachet: [{ from: 'spritzee', to: 'aromatisse', method: 'trade-held' }],
  'razor-claw': [{ from: 'sneasel', to: 'weavile', method: 'level-up-held' }],
  'razor-fang': [{ from: 'gligar', to: 'gliscor', method: 'level-up-held' }],
  'oval-stone': [{ from: 'happiny', to: 'chansey', method: 'level-up-held' }],
  'tart-apple': [{ from: 'applin', to: 'flapple', method: 'use-item' }],
  'sweet-apple': [{ from: 'applin', to: 'appletun', method: 'use-item' }],
  'syrupy-apple': [{ from: 'applin', to: 'dipplin', method: 'use-item' }],
  'cracked-pot': [{ from: 'sinistea', to: 'polteageist', method: 'use-item' }],
  'chipped-pot': [{ from: 'sinistea', to: 'polteageist', method: 'use-item' }],
  'galarica-cuff': [{ from: 'slowpoke-galar', to: 'slowbro-galar', method: 'use-item' }],
  'galarica-wreath': [{ from: 'slowpoke-galar', to: 'slowking-galar', method: 'use-item' }],
  'black-augurite': [{ from: 'scyther', to: 'kleavor', method: 'use-item' }],
  'peat-block': [{ from: 'ursaring', to: 'ursaluna', method: 'use-item' }],
  'auspicious-armor': [{ from: 'charcadet', to: 'armarouge', method: 'use-item' }],
  'malicious-armor': [{ from: 'charcadet', to: 'ceruledge', method: 'use-item' }],
  'metal-alloy': [{ from: 'duraludon', to: 'archaludon', method: 'use-item' }],
  'unremarkable-teacup': [{ from: 'poltchageist', to: 'sinistcha', method: 'use-item' }],
  'masterpiece-teacup': [{ from: 'poltchageist', to: 'sinistcha', method: 'use-item' }],
  'linking-cord': [
    { from: 'kadabra', to: 'alakazam', method: 'use-item' },
    { from: 'machoke', to: 'machamp', method: 'use-item' },
    { from: 'graveler', to: 'golem', method: 'use-item' },
    { from: 'haunter', to: 'gengar', method: 'use-item' },
  ],
}

export const MEGA_STONE_LINKS: Readonly<Record<string, MegaStoneLink>> = {
  venusaurite: { basePokemon: 'venusaur', megaPokemon: 'venusaur-mega' },
  'charizardite-x': { basePokemon: 'charizard', megaPokemon: 'charizard-mega-x' },
  'charizardite-y': { basePokemon: 'charizard', megaPokemon: 'charizard-mega-y' },
  blastoisinite: { basePokemon: 'blastoise', megaPokemon: 'blastoise-mega' },
  beedrillite: { basePokemon: 'beedrill', megaPokemon: 'beedrill-mega' },
  pidgeotite: { basePokemon: 'pidgeot', megaPokemon: 'pidgeot-mega' },
  alakazite: { basePokemon: 'alakazam', megaPokemon: 'alakazam-mega' },
  slowbronite: { basePokemon: 'slowbro', megaPokemon: 'slowbro-mega' },
  gengarite: { basePokemon: 'gengar', megaPokemon: 'gengar-mega' },
  kangaskhanite: { basePokemon: 'kangaskhan', megaPokemon: 'kangaskhan-mega' },
  pinsirite: { basePokemon: 'pinsir', megaPokemon: 'pinsir-mega' },
  gyaradosite: { basePokemon: 'gyarados', megaPokemon: 'gyarados-mega' },
  aerodactylite: { basePokemon: 'aerodactyl', megaPokemon: 'aerodactyl-mega' },
  'mewtwonite-x': { basePokemon: 'mewtwo', megaPokemon: 'mewtwo-mega-x' },
  'mewtwonite-y': { basePokemon: 'mewtwo', megaPokemon: 'mewtwo-mega-y' },
  ampharosite: { basePokemon: 'ampharos', megaPokemon: 'ampharos-mega' },
  steelixite: { basePokemon: 'steelix', megaPokemon: 'steelix-mega' },
  scizorite: { basePokemon: 'scizor', megaPokemon: 'scizor-mega' },
  heracronite: { basePokemon: 'heracross', megaPokemon: 'heracross-mega' },
  houndoominite: { basePokemon: 'houndoom', megaPokemon: 'houndoom-mega' },
  tyranitarite: { basePokemon: 'tyranitar', megaPokemon: 'tyranitar-mega' },
  sceptilite: { basePokemon: 'sceptile', megaPokemon: 'sceptile-mega' },
  blazikenite: { basePokemon: 'blaziken', megaPokemon: 'blaziken-mega' },
  swampertite: { basePokemon: 'swampert', megaPokemon: 'swampert-mega' },
  gardevoirite: { basePokemon: 'gardevoir', megaPokemon: 'gardevoir-mega' },
  sablenite: { basePokemon: 'sableye', megaPokemon: 'sableye-mega' },
  mawilite: { basePokemon: 'mawile', megaPokemon: 'mawile-mega' },
  aggronite: { basePokemon: 'aggron', megaPokemon: 'aggron-mega' },
  medichamite: { basePokemon: 'medicham', megaPokemon: 'medicham-mega' },
  manectite: { basePokemon: 'manectric', megaPokemon: 'manectric-mega' },
  sharpedonite: { basePokemon: 'sharpedo', megaPokemon: 'sharpedo-mega' },
  cameruptite: { basePokemon: 'camerupt', megaPokemon: 'camerupt-mega' },
  altarianite: { basePokemon: 'altaria', megaPokemon: 'altaria-mega' },
  banettite: { basePokemon: 'banette', megaPokemon: 'banette-mega' },
  absolite: { basePokemon: 'absol', megaPokemon: 'absol-mega' },
  glalitite: { basePokemon: 'glalie', megaPokemon: 'glalie-mega' },
  salamencite: { basePokemon: 'salamence', megaPokemon: 'salamence-mega' },
  metagrossite: { basePokemon: 'metagross', megaPokemon: 'metagross-mega' },
  latiasite: { basePokemon: 'latias', megaPokemon: 'latias-mega' },
  latiosite: { basePokemon: 'latios', megaPokemon: 'latios-mega' },
  lopunnite: { basePokemon: 'lopunny', megaPokemon: 'lopunny-mega' },
  garchompite: { basePokemon: 'garchomp', megaPokemon: 'garchomp-mega' },
  lucarionite: { basePokemon: 'lucario', megaPokemon: 'lucario-mega' },
  abomasite: { basePokemon: 'abomasnow', megaPokemon: 'abomasnow-mega' },
  galladite: { basePokemon: 'gallade', megaPokemon: 'gallade-mega' },
  audinite: { basePokemon: 'audino', megaPokemon: 'audino-mega' },
  diancite: { basePokemon: 'diancie', megaPokemon: 'diancie-mega' },
}

export const Z_CRYSTAL_LINKS: Readonly<Record<string, ZCrystalLink>> = {
  'normalium-z': { type: 'normal' },
  'firium-z': { type: 'fire' },
  'waterium-z': { type: 'water' },
  'electrium-z': { type: 'electric' },
  'grassium-z': { type: 'grass' },
  'icium-z': { type: 'ice' },
  'fightinium-z': { type: 'fighting' },
  'poisonium-z': { type: 'poison' },
  'groundium-z': { type: 'ground' },
  'flyinium-z': { type: 'flying' },
  'psychium-z': { type: 'psychic' },
  'buginium-z': { type: 'bug' },
  'rockium-z': { type: 'rock' },
  'ghostium-z': { type: 'ghost' },
  'dragonium-z': { type: 'dragon' },
  'darkinium-z': { type: 'dark' },
  'steelium-z': { type: 'steel' },
  'fairium-z': { type: 'fairy' },
  'pikanium-z': { pokemon: 'pikachu' },
  'pikashunium-z': { pokemon: 'pikachu' },
  'aloraichium-z': { pokemon: 'raichu-alola' },
  'eevium-z': { pokemon: 'eevee' },
  'snorlium-z': { pokemon: 'snorlax' },
  'mewnium-z': { pokemon: 'mew' },
  'decidium-z': { pokemon: 'decidueye' },
  'incinium-z': { pokemon: 'incineroar' },
  'primarium-z': { pokemon: 'primarina' },
  'tapunium-z': { pokemon: 'tapu-koko' },
  'marshadium-z': { pokemon: 'marshadow' },
  'lycanium-z': { pokemon: 'lycanroc-midday' },
  'mimikium-z': { pokemon: 'mimikyu-disguised' },
  'kommonium-z': { pokemon: 'kommo-o' },
  'solganium-z': { pokemon: 'solgaleo' },
  'lunalium-z': { pokemon: 'lunala' },
  'ultranecrozium-z': { pokemon: 'necrozma', formPokemon: 'necrozma-ultra' },
}

/**
 * Extracts item-based evolution pairs directly from a PokéAPI `EvolutionChain`.
 */
export function extractItemEvolutionsFromChain(chain: EvolutionChain): Record<string, EvolutionPairLink[]> {
  const result: Record<string, EvolutionPairLink[]> = Object.create(null)
  const addLink = (itemSlug: string, link: EvolutionPairLink) => {
    const list = result[itemSlug] ?? (result[itemSlug] = [])
    if (
      !list.some(
        (existing) => existing.from === link.from && existing.to === link.to && existing.method === link.method,
      )
    ) {
      list.push(link)
    }
  }

  const visit = (node: EvolutionNode) => {
    for (const child of node.evolves_to) {
      for (const detail of child.evolution_details) {
        if (detail.item) {
          addLink(detail.item.name, { from: node.species.name, to: child.species.name, method: 'use-item' })
        }
        if (detail.held_item) {
          const method = detail.trigger?.name === 'trade' ? 'trade-held' : 'level-up-held'
          addLink(detail.held_item.name, { from: node.species.name, to: child.species.name, method })
        }
      }
      visit(child)
    }
  }

  visit(chain.chain)
  return result
}

export function normalizeZCrystalSlug(slug: string): string {
  return slug.replace(/--(?:held|bag)$/, '')
}

export function getEvolutionItemLinks(slug: string): readonly EvolutionPairLink[] {
  return Object.hasOwn(EVOLUTION_ITEM_LINKS, slug) ? EVOLUTION_ITEM_LINKS[slug] : []
}

export function getMegaStoneLink(slug: string): MegaStoneLink | null {
  return Object.hasOwn(MEGA_STONE_LINKS, slug) ? MEGA_STONE_LINKS[slug] : null
}

export function getZCrystalLink(slug: string): ZCrystalLink | null {
  const normalized = normalizeZCrystalSlug(slug)
  return Object.hasOwn(Z_CRYSTAL_LINKS, normalized) ? Z_CRYSTAL_LINKS[normalized] : null
}
