import { ArrowLeftRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../contexts/LanguageContext'
import type {
  ExclusivePokemonEntry,
  VersionExclusiveExpansion,
  VersionExclusiveScope,
  VersionPairId,
} from '../data/version-exclusives'
import type { TranslationKey } from '../i18n/types'
import { pokemonArtwork, prettyName } from '../lib/api'
import type { PokemonCardDetails } from '../lib/pokemon-card-catalog'
import { FallbackImage } from './FallbackImage'
import { TypeBadge } from './TypeBadge'

type VersionExclusiveCardProps = {
  entry: ExclusivePokemonEntry
  pairId: VersionPairId
  versionName: string
  versionAccent: string
  details?: PokemonCardDetails
  loading: boolean
  loadError: boolean
  scope: VersionExclusiveScope
  expansion?: VersionExclusiveExpansion
  highlightExpansion: boolean
  muted?: boolean
  counterpartEntry?: ExclusivePokemonEntry | null
  showCounterpartHint?: boolean
}

const EXPANSION_LABEL_KEY: Record<VersionExclusiveExpansion, TranslationKey> = {
  'black2-white2': 'versionExclusives.expansion.black2White2',
  'ultra-sun-ultra-moon': 'versionExclusives.expansion.ultraSunUltraMoon',
  'isle-of-armor': 'versionExclusives.expansion.isleOfArmor',
  'crown-tundra': 'versionExclusives.expansion.crownTundra',
  'teal-mask': 'versionExclusives.expansion.tealMask',
  'indigo-disk': 'versionExclusives.expansion.indigoDisk',
}

export function VersionExclusiveCard({
  entry,
  pairId,
  versionName,
  versionAccent,
  details,
  loading,
  loadError,
  scope,
  expansion,
  highlightExpansion,
  muted = false,
  counterpartEntry,
  showCounterpartHint = false,
}: VersionExclusiveCardProps) {
  const { t } = useLanguage()
  const displayName = prettyName(entry.slug)
  const artId = entry.spriteId ?? entry.id
  const formattedNumber = `#${String(entry.id).padStart(4, '0')}`
  const types = details ? [...details.types].sort((a, b) => a.slot - b.slot) : []
  const expansionLabel = expansion ? t(EXPANSION_LABEL_KEY[expansion]) : null

  const sources = [
    { src: pokemonArtwork(artId), alt: displayName },
    {
      src: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${artId}.png`,
      className: 'sprite-art',
      alt: displayName,
    },
  ]

  return (
    <article
      className={`version-exclusive-card${muted ? ' is-muted' : ''}${
        highlightExpansion && scope !== 'base' ? ' is-expansion-highlighted' : ''
      }`}
      style={{ '--version-accent': versionAccent } as React.CSSProperties}
    >
      <Link
        to={`/pokemon/${entry.slug}`}
        state={{ fromCatalog: 'version-exclusives', pair: pairId }}
        className="version-exclusive-card-link"
      >
        <span className="version-exclusive-sprite">
          <FallbackImage sources={sources} alt={displayName} width="64" height="64" loading="lazy" decoding="async" />
        </span>
        <div className="version-exclusive-body">
          <div className="version-exclusive-meta">
            <span className="version-exclusive-number">{formattedNumber}</span>
            <span className="version-exclusive-version-pill">{versionName}</span>
            {expansionLabel && <span className={`version-exclusive-scope-badge scope-${scope}`}>{expansionLabel}</span>}
          </div>
          <h3 className="version-exclusive-name">{displayName}</h3>
          <div className="type-row version-exclusive-types">
            {types.length > 0 ? (
              types.map(({ type }) => <TypeBadge key={type.name} type={type.name} />)
            ) : loading ? (
              <span className="card-type-skeleton skeleton" aria-label={t('common.loadingShort')} />
            ) : loadError ? (
              <span className="version-exclusive-type-fallback">{t('versionExclusives.typesUnavailable')}</span>
            ) : null}
          </div>
        </div>
      </Link>
      {showCounterpartHint && counterpartEntry && (
        <div className="version-exclusive-counterpart-hint">
          <ArrowLeftRight size={13} aria-hidden="true" />
          <span>{t('versionExclusives.counterpartOf', { name: prettyName(counterpartEntry.slug) })}</span>
        </div>
      )}
    </article>
  )
}
