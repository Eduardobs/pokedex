import { Crown, Globe2, Heart, Leaf, Maximize2, Palette, Shield, Swords } from 'lucide-react'
import { memo, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useFavoritesData } from '../contexts/FavoritesContext'
import { useLanguage } from '../contexts/LanguageContext'
import { pokemonArtwork, prettyName } from '../lib/api'
import type { PokemonCardDetails } from '../lib/pokemon-card-catalog'
import { classifyPokemonForm, formLabels, type FormCategory, type FormGameplayImpact } from '../lib/pokemon-forms'
import type { NamedResource, Pokemon } from '../types'
import { FallbackImage } from './FallbackImage'
import { MegaEvolutionIcon } from './MegaEvolutionIcon'
import { TypeBadge } from './TypeBadge'

type SortMetric = { label: string; value: number | string }

export type PokemonCardGroupBadge = {
  label: string
  title?: string
  tone: 'starter' | 'pseudo' | 'ultra-beast' | 'paradox-past' | 'paradox-future' | 'fossil' | 'convergent'
}

type PokemonProps = {
  id: number
  name: string
  pokemon?: Pokemon
  sortMetric?: SortMetric
  groupBadge?: PokemonCardGroupBadge
  shiny?: boolean
  details?: PokemonCardDetails
  loadError?: boolean
  onRetry?: () => void
  linkState?: { fromCatalog: 'forms' | 'advanced-search'; search?: string }
  resource?: never
  category?: never
}

type PokemonFormProps = {
  resource: NamedResource
  category: FormCategory
  sortMetric?: SortMetric
  shiny?: boolean
  details?: PokemonCardDetails
  loadError?: boolean
  onRetry?: () => void
  id?: never
  name?: never
  pokemon?: never
  groupBadge?: never
}

type Props = PokemonProps | PokemonFormProps

type PokemonCardViewProps = {
  id: number
  name: string
  displayName: string
  artwork: ReactNode
  types: Pokemon['types']
  sortMetric?: SortMetric
  action?: ReactNode
  category?: FormCategory
  categoryLabel?: ReactNode
  groupBadge?: PokemonCardGroupBadge
  variation?: string
  impact?: FormGameplayImpact
  impactLabel?: string
  linkState?: { fromCatalog: 'forms' | 'advanced-search'; search?: string }
  typeFallback?: ReactNode
  footer?: ReactNode
}

const categoryConfig = {
  regional: { labelKey: 'form.regional', icon: Globe2 },
  mega: { labelKey: 'form.mega', icon: MegaEvolutionIcon },
  gmax: { labelKey: 'forms.gmax', icon: Maximize2 },
  battle: { labelKey: 'form.battleCategory', icon: Swords },
  seasonal: { labelKey: 'form.seasonal', icon: Leaf },
  cosmetic: { labelKey: 'form.cosmetic', icon: Palette },
  ancient: { labelKey: 'form.ancient', icon: Crown },
} as const

function PokemonCardView({
  id,
  name,
  displayName,
  artwork,
  types,
  sortMetric,
  action,
  category,
  categoryLabel,
  groupBadge,
  variation,
  impact,
  impactLabel,
  linkState,
  typeFallback,
  footer,
}: PokemonCardViewProps) {
  const orderedTypes = [...types].sort((a, b) => a.slot - b.slot)
  const primaryType = orderedTypes[0]?.type.name
  const secondaryType = orderedTypes[1]?.type.name
  const orbStyle = {
    '--orb-primary': `var(--pokemon-type-${primaryType}, var(--surface-soft))`,
    '--orb-secondary': `var(--pokemon-type-${secondaryType ?? primaryType}, var(--surface-soft))`,
  } as CSSProperties

  return (
    <article
      data-type={types[0]?.type.name}
      className={`pokemon-card${category ? ` pokemon-card-form-${category}` : ''}`}
    >
      <header className="card-top">
        <span className="pokemon-number">#{String(id).padStart(4, '0')}</span>
        {action}
      </header>
      <div className="specimen-artwork pokemon-image-wrap">
        <Link to={`/pokemon/${name}`} state={linkState} className="pokemon-image-link">
          <span
            className="card-orb"
            style={orbStyle}
            data-dual-type={secondaryType ? 'true' : undefined}
            aria-hidden="true"
          />
          {artwork}
        </Link>
      </div>
      <div className="specimen-register">
        <Link to={`/pokemon/${name}`} state={linkState} className="pokemon-card-link">
          {category && <span className="pokemon-card-category">{categoryLabel}</span>}
          {groupBadge && (
            <span className={`pokemon-card-group-badge tone-${groupBadge.tone}`} title={groupBadge.title}>
              {groupBadge.label}
            </span>
          )}
          <h3>{displayName}</h3>
          {variation && <p className="pokemon-card-variation">{variation}</p>}
        </Link>
        {impact && impactLabel && <span className={`pokemon-card-impact impact-${impact}`}>{impactLabel}</span>}
        <div className="type-row specimen-types">
          {types.length ? types.map(({ type }) => <TypeBadge key={type.name} type={type.name} />) : typeFallback}
        </div>
        {sortMetric && (
          <dl className="specimen-metric">
            <div>
              <dt>{sortMetric.label}</dt>
              <dd>{sortMetric.value}</dd>
            </div>
          </dl>
        )}
      </div>
      {footer}
    </article>
  )
}

function PokemonSummaryCard({
  id,
  name,
  pokemon,
  details,
  loadError,
  onRetry,
  sortMetric,
  groupBadge,
  shiny = false,
  linkState,
}: PokemonProps) {
  const { isFavorite, toggle } = useFavoritesData()
  const { t } = useLanguage()
  const detail = pokemon ?? details
  const favorite = isFavorite(name)
  const displayName = prettyName(name)
  const normalArtwork =
    pokemon?.sprites.other?.['official-artwork']?.front_default ?? pokemon?.sprites.front_default ?? pokemonArtwork(id)
  const shinyArtwork =
    pokemon?.sprites.other?.['official-artwork']?.front_shiny ??
    pokemon?.sprites.front_shiny ??
    pokemonArtwork(id, true)
  const showingShiny = shiny
  const artwork = showingShiny ? shinyArtwork : normalArtwork

  return (
    <PokemonCardView
      id={id}
      name={name}
      displayName={displayName}
      sortMetric={sortMetric}
      groupBadge={groupBadge}
      linkState={linkState}
      types={detail?.types ?? []}
      artwork={
        <img
          src={artwork}
          alt={`${displayName} — ${t(showingShiny ? 'detail.shiny' : 'detail.normal')}`}
          width="165"
          height="165"
          loading="lazy"
          decoding="async"
        />
      }
      action={
        <button
          className={`favorite-button ${favorite ? 'selected' : ''}`}
          onClick={() => toggle(name)}
          aria-label={t(favorite ? 'favorite.remove' : 'favorite.add', { name })}
        >
          <Heart size={19} fill={favorite ? 'currentColor' : 'none'} />
        </button>
      }
      typeFallback={
        loadError ? (
          <span className="inline-card-error">{t('error.message')}</span>
        ) : (
          <span className="card-type-skeleton skeleton" aria-label={t('common.loadingShort')} />
        )
      }
      footer={
        loadError && !pokemon ? (
          <button type="button" className="card-retry" onClick={onRetry}>
            {t('common.retry')}
          </button>
        ) : undefined
      }
    />
  )
}

function DirectoryFormArtwork({
  pokemonId,
  formSuffix,
  shiny,
  normalAlt,
  shinyAlt,
}: {
  pokemonId: number
  formSuffix?: string
  shiny: boolean
  normalAlt: string
  shinyAlt: string
}) {
  const safeSuffix = formSuffix && /^[a-z0-9-]+$/.test(formSuffix) ? formSuffix : undefined
  const formSources = safeSuffix
    ? [
        ...(shiny
          ? [
              {
                src: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${pokemonId}-${safeSuffix}.png`,
                alt: shinyAlt,
              },
              {
                src: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${pokemonId}-${safeSuffix}.png`,
                className: 'sprite-art',
                alt: shinyAlt,
              },
            ]
          : []),
        {
          src: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${pokemonId}-${safeSuffix}.png`,
          alt: normalAlt,
        },
        {
          src: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemonId}-${safeSuffix}.png`,
          className: 'sprite-art',
          alt: normalAlt,
        },
      ]
    : []
  const sources = [
    ...formSources,
    ...(shiny
      ? [
          { src: pokemonArtwork(pokemonId, true), alt: shinyAlt },
          {
            src: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/shiny/${pokemonId}.png`,
            className: 'sprite-art',
            alt: shinyAlt,
          },
        ]
      : []),
    { src: pokemonArtwork(pokemonId), alt: normalAlt },
    {
      src: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemonId}.png`,
      className: 'sprite-art',
      alt: normalAlt,
    },
  ]

  return <FallbackImage sources={sources} alt={normalAlt} width="165" height="165" loading="lazy" decoding="async" />
}

function PokemonFormCard({
  resource,
  category,
  details,
  loadError,
  onRetry,
  shiny = false,
  sortMetric,
}: PokemonFormProps) {
  const { language, t } = useLanguage()

  if (loadError)
    return (
      <article className="pokemon-card pokemon-card-error" role="alert">
        <Shield aria-hidden="true" />
        <h2>{prettyName(resource.name)}</h2>
        <p>{t('forms.cardUnavailable')}</p>
        <button type="button" onClick={onRetry}>
          {t('common.retry')}
        </button>
      </article>
    )
  if (!details)
    return (
      <article
        className="pokemon-card pokemon-card-skeleton skeleton"
        aria-label={`${t('common.loadingShort')} ${resource.name}`}
      />
    )

  const pokemonId = details.id
  const classified = classifyPokemonForm(resource.name)
  const labels = formLabels(resource.name, category, t, language)
  const config = categoryConfig[category]
  const Icon = config.icon
  const baseAlt = `${labels.pokemon} — ${labels.variation}`
  const formSuffix = resource.name.startsWith(`${details.name}-`)
    ? resource.name.slice(details.name.length + 1)
    : undefined
  const impact = classified?.impact ?? 'stats-types-abilities'
  const types = classified?.overrideTypes
    ? classified.overrideTypes.map((type, index) => ({ slot: index + 1, type: { name: type, url: '' } }))
    : details.types

  return (
    <PokemonCardView
      id={pokemonId}
      name={details.name}
      displayName={labels.pokemon}
      types={types}
      sortMetric={sortMetric}
      category={category}
      categoryLabel={
        <>
          <Icon size={13} />
          {t(config.labelKey)}
        </>
      }
      variation={labels.variation}
      impact={impact}
      impactLabel={t(impact === 'cosmetic' ? 'form.impactCosmetic' : 'form.impactGameplay')}
      linkState={{ fromCatalog: 'forms' }}
      artwork={
        <DirectoryFormArtwork
          key={`${resource.name}:${shiny}`}
          pokemonId={pokemonId}
          formSuffix={formSuffix}
          shiny={shiny}
          normalAlt={`${baseAlt} — ${t('detail.normal')}`}
          shinyAlt={`${baseAlt} — ${t('detail.shiny')}`}
        />
      }
      action={
        details.isBattleOnly ? (
          <small className="pokemon-card-battle" title={t('form.battleOnly')}>
            <Shield size={11} />
            {t('form.battle')}
          </small>
        ) : undefined
      }
    />
  )
}

function arePokemonCardPropsEqual(previous: Props, next: Props) {
  return (
    previous.id === next.id &&
    previous.name === next.name &&
    previous.pokemon === next.pokemon &&
    previous.resource === next.resource &&
    previous.category === next.category &&
    previous.details === next.details &&
    previous.loadError === next.loadError &&
    previous.onRetry === next.onRetry &&
    previous.shiny === next.shiny &&
    previous.sortMetric?.label === next.sortMetric?.label &&
    previous.sortMetric?.value === next.sortMetric?.value &&
    previous.groupBadge?.label === next.groupBadge?.label &&
    previous.groupBadge?.title === next.groupBadge?.title &&
    previous.groupBadge?.tone === next.groupBadge?.tone &&
    (!previous.resource && !next.resource
      ? previous.linkState?.fromCatalog === next.linkState?.fromCatalog &&
        previous.linkState?.search === next.linkState?.search
      : true)
  )
}

export const PokemonCard = memo(function PokemonCard(props: Props) {
  return props.resource ? <PokemonFormCard {...props} /> : <PokemonSummaryCard {...props} />
}, arePokemonCardPropsEqual)
