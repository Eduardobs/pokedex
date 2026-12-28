import { parsePokemon, parseSpecies, parseEvolutionChain, parsePokemonType, parseApiList } from '../lib/rest-validation'
import { ArrowLeft, ChevronRight, Gamepad2, Heart, Ruler, ShieldAlert, Sparkles, Weight } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { FEATURE_FLAGS } from '../config/feature-flags'
import { ErrorState } from '../components/ErrorState'
import { InlineRetryError } from '../components/FeedbackState'
import { Loading } from '../components/Loading'
import { LocalizedResourceName } from '../components/LocalizedResourceName'
import { BaseStatsRadar } from '../components/pokemon-detail/BaseStatsRadar'
import { EvolutionPreview, PokemonEvolution } from '../components/pokemon-detail/PokemonEvolution'
import { GenderComparisonCard } from '../components/pokemon-detail/GenderComparisonCard'
import { PokemonBiologyCard } from '../components/pokemon-detail/PokemonBiologyCard'
import { PokemonDetailBackLink } from '../components/pokemon-detail/PokemonDetailBackLink'
import { PokemonForms } from '../components/pokemon-detail/PokemonForms'
import { SelectMenu } from '../components/SelectMenu'
import { ShinyToggle } from '../components/ShinyToggle'
import { TrainingBreedingCard } from '../components/pokemon-detail/TrainingBreedingCard'
import { AbilityBadge } from '../components/SemanticBadges'
import { TypeBadge } from '../components/TypeBadge'
import { useFavoritesData } from '../contexts/FavoritesContext'
import { useLanguage } from '../contexts/LanguageContext'
import { useApi } from '../hooks/useApi'
import { formatDecimal, formatNumber, idFromUrl, localizedTextResult, pokemonArtwork, prettyName } from '../lib/api'
import { parsePokemonEncounters } from '../lib/pokemon-encounters'
import { level100StatRange } from '../lib/pokemon-stats'
import { calculateImmunities, calculateResistances, calculateWeaknesses } from '../lib/type-effectiveness'
import type { ApiList, Encounter, EvolutionChain, Pokemon, PokemonType, Species } from '../types'

const Pokemon3DTab = lazy(() => import('../components/pokemon-detail/Pokemon3DTab'))
const PokemonMovesTab = lazy(() =>
  import('../components/pokemon-detail/PokemonMovesTab').then((module) => ({ default: module.PokemonMovesTab })),
)
const PokemonEncounters = lazy(() =>
  import('../components/pokemon-detail/PokemonEncounters').then((module) => ({ default: module.PokemonEncounters })),
)
const PokemonDataTab = lazy(() =>
  import('../components/pokemon-detail/PokemonDataTab').then((module) => ({ default: module.PokemonDataTab })),
)

const DETAIL_TABS = ['about', 'evolution', 'moves', 'encounters', 'data', '3d'] as const
type DetailTab = (typeof DETAIL_TABS)[number]

function parseDetailTab(value: string | null): DetailTab {
  if (value === '3d' && !FEATURE_FLAGS.pokemon3D) return 'about'
  return DETAIL_TABS.includes(value as DetailTab) ? (value as DetailTab) : 'about'
}

export function PokemonDetailPage() {
  const { apiLanguage, language, t } = useLanguage()
  const { name = '' } = useParams()
  const [searchParams] = useSearchParams()
  const requestedTab = parseDetailTab(searchParams.get('tab'))
  const [tab, setTab] = useState<DetailTab>(requestedTab)
  const [shiny, setShiny] = useState(false)
  const [movesPokemon, setMovesPokemon] = useState('')

  useEffect(() => {
    if (tab === 'moves') setMovesPokemon(name)
  }, [tab, name])
  const [descriptionSelection, setDescriptionSelection] = useState({ speciesId: 0, version: '' })
  const [secondaryDataReady, setSecondaryDataReady] = useState(false)
  const {
    data: pokemon,
    loading,
    error,
    retry,
  } = useApi<Pokemon>(/^[a-z0-9-]{1,100}$/.test(name) ? `pokemon/${encodeURIComponent(name)}` : null, parsePokemon)
  const {
    data: species,
    loading: speciesLoading,
    error: speciesError,
    retry: retrySpecies,
  } = useApi<Species>(pokemon?.species.url ?? null, parseSpecies)
  const {
    data: evolution,
    loading: evolutionLoading,
    error: evolutionError,
    retry: retryEvolution,
  } = useApi<EvolutionChain>(
    secondaryDataReady || tab === 'evolution' ? (species?.evolution_chain?.url ?? null) : null,
    parseEvolutionChain,
  )
  const {
    data: encounters,
    loading: encountersLoading,
    error: encountersError,
    retry: retryEncounters,
  } = useApi<Encounter[]>(
    tab === 'encounters' ? (pokemon?.location_area_encounters ?? null) : null,
    parsePokemonEncounters,
  )
  const previousId = pokemon && pokemon.id > 1 ? pokemon.id - 1 : null
  const nextId = pokemon ? pokemon.id + 1 : null
  const neighborOffset = Math.max(0, (pokemon?.id ?? 1) - 2)
  const { data: neighbors } = useApi<ApiList>(
    secondaryDataReady && pokemon ? `pokemon?limit=3&offset=${neighborOffset}` : null,
    parseApiList,
  )
  const previousResource = previousId ? neighbors?.results.find((entry) => idFromUrl(entry.url) === previousId) : null
  const nextResource = nextId ? neighbors?.results.find((entry) => idFromUrl(entry.url) === nextId) : null
  const previousPokemon = previousResource && previousId ? { ...previousResource, id: previousId } : null
  const nextPokemon = nextResource && nextId ? { ...nextResource, id: nextId } : null
  const { data: primaryType, error: primaryTypeError } = useApi<PokemonType>(
    secondaryDataReady && pokemon?.types[0] ? `type/${encodeURIComponent(pokemon.types[0].type.name)}` : null,
    parsePokemonType,
  )
  const { data: secondaryType, error: secondaryTypeError } = useApi<PokemonType>(
    secondaryDataReady && pokemon?.types[1] ? `type/${encodeURIComponent(pokemon.types[1].type.name)}` : null,
    parsePokemonType,
  )
  const { isFavorite, toggle } = useFavoritesData()

  useEffect(() => {
    setSecondaryDataReady(false)
    setTab(requestedTab)
    setShiny(false)
  }, [name, requestedTab])

  useEffect(() => {
    setSecondaryDataReady(false)
    if (!pokemon) return

    const enableSecondaryData = () => setSecondaryDataReady(true)
    const scheduleIdle = window.requestIdleCallback?.bind(window)
    if (typeof scheduleIdle === 'function') {
      const idleId = scheduleIdle(enableSecondaryData, { timeout: 1_200 })
      return () => window.cancelIdleCallback(idleId)
    }
    const timeoutId = window.setTimeout(enableSecondaryData, 200)
    return () => window.clearTimeout(timeoutId)
  }, [pokemon])

  const currentTypeRelations = useMemo(() => {
    const loadedTypes = [primaryType, secondaryType]
    return (pokemon?.types ?? [])
      .map(({ type }) => loadedTypes.find((loadedType) => loadedType?.name === type.name)?.damage_relations)
      .filter((relations): relations is PokemonType['damage_relations'] => Boolean(relations))
  }, [pokemon, primaryType, secondaryType])
  const typeRelationsReady = Boolean(pokemon && currentTypeRelations.length === pokemon.types.length)
  const typeRelationsError = primaryTypeError || (pokemon?.types[1] ? secondaryTypeError : null)
  const weaknesses = useMemo(() => calculateWeaknesses(currentTypeRelations), [currentTypeRelations])
  const resistances = useMemo(() => calculateResistances(currentTypeRelations), [currentTypeRelations])
  const immunities = useMemo(() => calculateImmunities(currentTypeRelations), [currentTypeRelations])
  if (loading) return <Loading label={t('detail.loading')} />
  if (error || !pokemon)
    return <ErrorState title={t('detail.notFound')} message={t('detail.notFoundDesc', { name })} retry={retry} />
  if (name !== pokemon.name) return <Navigate to={`/pokemon/${encodeURIComponent(pokemon.name)}`} replace />

  const normalArtwork =
    pokemon.sprites.other?.['official-artwork']?.front_default ??
    pokemon.sprites.front_default ??
    pokemonArtwork(pokemon.id)
  const shinyArtwork = pokemon.sprites.other?.['official-artwork']?.front_shiny ?? pokemon.sprites.front_shiny
  const artwork = shiny && shinyArtwork ? shinyArtwork : normalArtwork
  const descriptionEntries = species?.flavor_text_entries ?? []
  const descriptionVersions = [
    ...new Set(descriptionEntries.flatMap((entry) => (entry.version?.name ? [entry.version.name] : []))),
  ]
  const defaultDescription = localizedTextResult(descriptionEntries, undefined, apiLanguage)
  const defaultVersion = descriptionEntries.find((entry) => entry.language.name === defaultDescription.language)
    ?.version?.name
  const descriptionVersion =
    descriptionSelection.speciesId === species?.id && descriptionVersions.includes(descriptionSelection.version)
      ? descriptionSelection.version
      : (defaultVersion ?? descriptionVersions[0] ?? '')
  const descriptionResult = species
    ? localizedTextResult(
        descriptionVersion
          ? descriptionEntries.filter((entry) => entry.version?.name === descriptionVersion)
          : descriptionEntries,
        undefined,
        apiLanguage,
      )
    : { text: '', language: apiLanguage, fallback: false }
  const description = descriptionResult.text
  const localizedGenus = species?.genera.find((entry) => entry.language.name === apiLanguage)
  const fallbackGenus = species?.genera.find((entry) => entry.language.name === 'en')
  const genus = localizedGenus?.genus ?? fallbackGenus?.genus
  const statNames: Record<string, string> = {
    hp: t('pokedex.sort.hp'),
    attack: t('stats.attack'),
    defense: t('stats.defense'),
    'special-attack': t('stats.specialAttack'),
    'special-defense': t('stats.specialDefense'),
    speed: t('stats.speed'),
  }
  const tabOrder = (['about', 'evolution', 'moves', 'encounters', 'data', '3d'] as const).filter(
    (value) => value !== '3d' || FEATURE_FLAGS.pokemon3D,
  )
  const handleTabKey = (event: React.KeyboardEvent<HTMLButtonElement>, current: (typeof tabOrder)[number]) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const currentIndex = tabOrder.indexOf(current)
    const nextIndex =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? tabOrder.length - 1
          : (currentIndex + (event.key === 'ArrowRight' ? 1 : -1) + tabOrder.length) % tabOrder.length
    setTab(tabOrder[nextIndex])
    const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    buttons?.[nextIndex]?.focus()
  }
  return (
    <section className={`pokemon-detail type-theme-${pokemon.types[0]?.type.name ?? 'normal'}`}>
      <div className="detail-hero content-width">
        <div className="detail-nav">
          <PokemonDetailBackLink />
          <div>
            {previousPokemon && (
              <Link
                className="detail-nav-pokemon previous"
                to={`/pokemon/${previousPokemon.name}`}
                aria-label={`${prettyName(previousPokemon.name)} #${previousPokemon.id}`}
              >
                <ArrowLeft />
                <span>
                  <strong>{prettyName(previousPokemon.name)}</strong>
                  <small>#{String(previousPokemon.id).padStart(4, '0')}</small>
                </span>
              </Link>
            )}
            {nextPokemon && (
              <Link
                className="detail-nav-pokemon next"
                to={`/pokemon/${nextPokemon.name}`}
                aria-label={`${prettyName(nextPokemon.name)} #${nextPokemon.id}`}
              >
                <span>
                  <strong>{prettyName(nextPokemon.name)}</strong>
                  <small>#{String(nextPokemon.id).padStart(4, '0')}</small>
                </span>
                <ChevronRight />
              </Link>
            )}
          </div>
        </div>
        <div className="detail-showcase specimen-dossier">
          <div className="detail-copy">
            <span className="pokemon-number">#{String(pokemon.id).padStart(4, '0')}</span>
            <h1>{prettyName(pokemon.name)}</h1>
            <p className="genus">{genus ?? t('detail.pokemonFallback')}</p>
            <div className="type-row">
              {pokemon.types.map(({ type }) => (
                <TypeBadge key={type.name} type={type.name} />
              ))}
            </div>
            <div className="physical-stats">
              <span>
                <Ruler />
                <small>{t('detail.height')}</small>
                <b>{formatDecimal(pokemon.height / 10, language)} m</b>
              </span>
              <span>
                <Weight />
                <small>{t('detail.weight')}</small>
                <b>{formatDecimal(pokemon.weight / 10, language)} kg</b>
              </span>
              <span>
                <Sparkles />
                <small>{t('detail.baseExp')}</small>
                <b>{pokemon.base_experience == null ? '—' : formatNumber(pokemon.base_experience, language)}</b>
              </span>
            </div>
          </div>
          <div className="detail-visual">
            <div className="detail-art">
              <span className="giant-number" aria-hidden="true">
                {String(pokemon.id).padStart(3, '0')}
              </span>
              <span className="detail-orb" aria-hidden="true" />
              <img
                src={artwork}
                alt={`${prettyName(pokemon.name)}${shiny ? ` — ${t('detail.shiny')}` : ''}`}
                width="420"
                height="420"
                decoding="async"
                fetchPriority="high"
              />
            </div>
            <ShinyToggle
              className="shiny-toggle"
              pressed={shiny}
              label={shiny ? t('detail.shinyVersion') : t('detail.showShiny')}
              disabled={!shinyArtwork && tab !== '3d'}
              title={!shinyArtwork && tab !== '3d' ? t('detail.shinyUnavailable') : undefined}
              onChange={setShiny}
            />
          </div>
          <button
            type="button"
            className={`detail-favorite ${isFavorite(pokemon.name) ? 'selected' : ''}`}
            aria-pressed={isFavorite(pokemon.name)}
            onClick={() => toggle(pokemon.name)}
            aria-label={t(isFavorite(pokemon.name) ? 'favorite.remove' : 'favorite.add', {
              name: prettyName(pokemon.name),
            })}
          >
            <Heart fill={isFavorite(pokemon.name) ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      <div className="detail-body content-width">
        <nav
          className="tabs"
          style={{ '--detail-tabs': tabOrder.length } as React.CSSProperties}
          role="tablist"
          aria-label={prettyName(pokemon.name)}
        >
          {(
            [
              ['about', t('detail.overview'), null],
              ['evolution', t('evolution.tab'), null],
              ['moves', t('detail.moves'), pokemon.moves.length],
              ['encounters', t('detail.encounters'), encounters?.length],
              ['data', t('detail.data'), null],
              ['3d', t('detail.modelTab'), null],
            ] as const
          )
            .filter(([value]) => value !== '3d' || FEATURE_FLAGS.pokemon3D)
            .map(([value, label, count]) => (
              <button
                type="button"
                role="tab"
                id={`tab-${value}`}
                aria-selected={tab === value}
                aria-controls={`panel-${value}`}
                tabIndex={tab === value ? 0 : -1}
                className={tab === value ? 'active' : ''}
                onKeyDown={(event) => handleTabKey(event, value)}
                onClick={() => setTab(value)}
                key={value}
              >
                {label} {count !== null && count !== undefined && <span>{count}</span>}
              </button>
            ))}
        </nav>
        {tab === 'about' && (
          <div className="about-grid dossier-register" role="tabpanel" id="panel-about" aria-labelledby="tab-about">
            <article className="info-card detail-summary">
              <div className="detail-summary-intro">
                <h2>{t('detail.overview')}</h2>
                {descriptionVersions.length > 0 && (
                  <SelectMenu
                    className="description-version-select"
                    icon={<Gamepad2 size={18} />}
                    label={t('detail.gameVersion')}
                    options={descriptionVersions.map((version) => ({ value: version, label: prettyName(version) }))}
                    value={descriptionVersion}
                    onChange={(version) => setDescriptionSelection({ speciesId: species?.id ?? 0, version })}
                  />
                )}
                <p className="description" lang={descriptionResult.language} aria-live="polite">
                  {description ||
                    (speciesError
                      ? t('detail.speciesUnavailable')
                      : species
                        ? t('detail.descriptionUnavailable')
                        : t('detail.loadingSpecies'))}
                </p>
                {descriptionResult.fallback && language !== 'en' && (
                  <small className="language-fallback">{t('detail.fallbackLanguage')}</small>
                )}
              </div>
            </article>

            <div className="overview-column overview-stats">
              <article className="info-card stats-card">
                <header>
                  <h2>{t('detail.baseStats')}</h2>
                  <span>
                    {t('detail.total')} <b>{pokemon.stats.reduce((sum, stat) => sum + stat.base_stat, 0)}</b>
                  </span>
                </header>
                <div className="stats-visualization">
                  <BaseStatsRadar
                    stats={pokemon.stats}
                    statNames={statNames}
                    label={t('detail.baseStats')}
                    baseLabel={t('detail.base')}
                  />
                  <div className="stats-list">
                    <div className="stat-list-heading" aria-hidden="true">
                      <span />
                      <b>{t('detail.base')}</b>
                      <span />
                      <b>{t('detail.level100')}</b>
                    </div>
                    {pokemon.stats.map(({ base_stat, stat }) => {
                      const range = level100StatRange(base_stat, stat.name, pokemon.name)
                      const rangeLabel =
                        range.minimum === range.maximum ? String(range.minimum) : `${range.minimum}–${range.maximum}`
                      return (
                        <div className="stat-row" key={stat.name}>
                          <span>{statNames[stat.name] ?? prettyName(stat.name)}</span>
                          <b>{base_stat}</b>
                          <div>
                            <i style={{ width: `${Math.min(100, base_stat / 1.8)}%` }} />
                          </div>
                          <strong
                            aria-label={t('detail.level100Range', {
                              minimum: range.minimum,
                              maximum: range.maximum,
                            })}
                          >
                            {rangeLabel}
                          </strong>
                        </div>
                      )
                    })}
                    <p className="level-100-note">{t('detail.level100Note')}</p>
                  </div>
                </div>
              </article>
              <article className="info-card weaknesses-card">
                <h2>
                  <ShieldAlert />
                  {t('detail.typeEffectiveness')}
                </h2>
                {!typeRelationsReady && !typeRelationsError && <p className="muted">{t('common.loading')}</p>}
                {typeRelationsError && <p className="muted">{t('detail.weaknessesUnavailable')}</p>}
                {typeRelationsReady && !typeRelationsError && (
                  <>
                    <p>{t('detail.weaknessesDesc')}</p>
                    <div className="effectiveness-groups">
                      <section>
                        <h3>{t('detail.weaknesses')}</h3>
                        {weaknesses.length ? (
                          <div className="effectiveness-list">
                            {weaknesses.map(({ type, multiplier }) => (
                              <span className="effectiveness-item" key={type}>
                                <TypeBadge type={type} />
                                <b>{formatNumber(multiplier, language)}×</b>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="muted">{t('detail.noWeaknesses')}</p>
                        )}
                      </section>
                      <section>
                        <h3>{t('detail.resistances')}</h3>
                        {resistances.length ? (
                          <div className="effectiveness-list">
                            {resistances.map(({ type, multiplier }) => (
                              <span className="effectiveness-item resistance" key={type}>
                                <TypeBadge type={type} />
                                <b>{formatNumber(multiplier, language)}×</b>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="muted">{t('detail.noResistances')}</p>
                        )}
                      </section>
                      <section>
                        <h3>{t('detail.immunities')}</h3>
                        {immunities.length ? (
                          <div className="effectiveness-list">
                            {immunities.map(({ type, multiplier }) => (
                              <span className="effectiveness-item immunity" key={type}>
                                <TypeBadge type={type} />
                                <b>{formatNumber(multiplier, language)}×</b>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="muted">{t('detail.noImmunities')}</p>
                        )}
                      </section>
                    </div>
                  </>
                )}
              </article>
            </div>
            <div className="overview-column overview-reference">
              <EvolutionPreview
                chain={evolution}
                onOpen={() => {
                  setTab('evolution')
                  window.requestAnimationFrame(() => document.getElementById('tab-evolution')?.focus())
                }}
              />
              {speciesLoading ? (
                <article className="info-card">
                  <h2>{t('detail.biology')}</h2>
                  <p className="muted">{t('detail.loadingSpecies')}</p>
                </article>
              ) : speciesError || !species ? (
                <article className="info-card">
                  <h2>{t('detail.biology')}</h2>
                  <p className="muted">{t('detail.speciesUnavailable')}</p>
                </article>
              ) : (
                <PokemonBiologyCard species={species} />
              )}
              {species && <TrainingBreedingCard pokemon={pokemon} species={species} />}
              {species && (
                <GenderComparisonCard pokemon={pokemon} species={species} shiny={shiny} onShinyChange={setShiny} />
              )}
              <article className="info-card abilities-card">
                <h2>{t('detail.abilities')}</h2>
                {pokemon.abilities.map(({ ability, is_hidden }) => (
                  <Link key={ability.name} to={`/explore/ability/${encodeURIComponent(ability.name)}`}>
                    <div>
                      <b>
                        <LocalizedResourceName resource={ability} />
                      </b>
                      <AbilityBadge hidden={is_hidden} />
                    </div>
                    <ChevronRight />
                  </Link>
                ))}
              </article>
            </div>
            {species && <PokemonForms species={species} currentPokemon={pokemon} />}
          </div>
        )}
        {tab === 'evolution' && (
          <PokemonEvolution
            chain={evolution}
            loading={!secondaryDataReady || speciesLoading || evolutionLoading}
            error={Boolean(evolutionError || speciesError)}
            currentSpecies={pokemon.name}
            retry={speciesError ? retrySpecies : retryEvolution}
          />
        )}
        {(tab === 'moves' || movesPokemon === name) && (
          <Suspense fallback={<Loading />}>
            <PokemonMovesTab key={pokemon.name} active={tab === 'moves'} pokemon={pokemon} />
          </Suspense>
        )}
        {tab === 'encounters' && (
          <article
            className="info-card wide-card"
            role="tabpanel"
            id="panel-encounters"
            aria-labelledby="tab-encounters"
          >
            {encountersLoading ? (
              <Loading />
            ) : encountersError ? (
              <InlineRetryError message={t('error.message')} retryLabel={t('common.retry')} onRetry={retryEncounters} />
            ) : (
              <Suspense fallback={<Loading />}>
                <PokemonEncounters encounters={encounters ?? []} />
              </Suspense>
            )}
          </article>
        )}
        {FEATURE_FLAGS.pokemon3D && tab === '3d' && (
          <article className="info-card wide-card" role="tabpanel" id="panel-3d" aria-labelledby="tab-3d">
            <Suspense fallback={<Loading />}>
              <Pokemon3DTab pokemon={pokemon} shiny={shiny} />
            </Suspense>
          </article>
        )}
        {tab === 'data' && (
          <div role="tabpanel" id="panel-data" aria-labelledby="tab-data">
            <Suspense fallback={<Loading />}>
              <PokemonDataTab pokemon={pokemon} species={species} speciesLoading={speciesLoading} />
            </Suspense>
          </div>
        )}
      </div>
    </section>
  )
}
