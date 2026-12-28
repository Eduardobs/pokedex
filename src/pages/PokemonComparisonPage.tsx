import { ArrowDown, ArrowLeftRight, ArrowUp, Plus, Radar, ShieldAlert, Sparkles, Swords, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, InlineRetryError } from '../components/FeedbackState'
import { LocalizedResourceName } from '../components/LocalizedResourceName'
import { NotebookSection } from '../components/NotebookSection'
import { PageHeader } from '../components/PageHeader'
import { PokemonPicker } from '../components/PokemonPicker'
import { BaseStatsRadar } from '../components/pokemon-detail/BaseStatsRadar'
import { SearchField } from '../components/SearchField'
import { ShinyToggle } from '../components/ShinyToggle'
import { TypeBadge } from '../components/TypeBadge'
import { POKEAPI_ALTERNATE_POKEMON_ID_START, POKEMON_CATALOG_LIMIT } from '../config/app'
import { useLanguage } from '../contexts/LanguageContext'
import { useApi } from '../hooks/useApi'
import { useSearchParamUpdater } from '../hooks/useSearchParamUpdater'
import { formatDecimal, formatNumber, localizedApiTerm, normalizeSearchText, prettyName } from '../lib/api'
import {
  COMPARISON_RADAR_COLORS,
  COMPARISON_STAT_ORDER,
  computeDefensiveProfile,
  computeMoveComparison,
  computeStatHighlights,
  getPokemonBaseStatTotal,
  getPokemonComparisonArtwork,
  getPokemonEvYieldList,
  getPokemonStatValue,
  MAX_COMPARED_POKEMON,
  MIN_COMPARED_POKEMON,
  parseComparedPokemonParam,
  serializeComparedPokemonParam,
} from '../lib/pokemon-comparison'
import { parseApiList, parsePokemon, parseSpecies } from '../lib/rest-validation'
import type { ApiList, Pokemon, Species } from '../types'

const MAX_BASE_STAT = 255
const MAX_BST = 780
const INITIAL_MOVE_PREVIEW = 36

const QUICK_PRESETS = [
  { id: 'kanto-starters', pokemon: ['charizard', 'blastoise', 'venusaur'] },
  { id: 'forms-showcase', pokemon: ['charizard', 'charizard-mega-x', 'charizard-gmax'] },
  { id: 'regional-forms', pokemon: ['raichu', 'raichu-alola'] },
] as const

function buildSlotsFromParam(param: string | null, currentLength = MIN_COMPARED_POKEMON): string[] {
  const parsed = parseComparedPokemonParam(param)
  const targetLength = Math.min(MAX_COMPARED_POKEMON, Math.max(MIN_COMPARED_POKEMON, currentLength, parsed.length))
  return Array.from({ length: targetLength }, (_, index) => parsed[index] ?? '')
}

export function PokemonComparisonPage() {
  const { language, t } = useLanguage()
  const { searchParams, updateSearchParam } = useSearchParamUpdater()
  const pokemonParam = searchParams.get('pokemon')

  const [slots, setSlots] = useState<string[]>(() => buildSlotsFromParam(pokemonParam))
  const [shiny, setShiny] = useState(false)
  const [showRadar, setShowRadar] = useState(false)
  const [movesLoadedKey, setMovesLoadedKey] = useState('')
  const [moveFilter, setMoveFilter] = useState('')
  const [showAllMoves, setShowAllMoves] = useState(false)

  useEffect(() => {
    const parsed = parseComparedPokemonParam(pokemonParam)
    setSlots((current) => {
      const currentSerialized = serializeComparedPokemonParam(current)
      const incomingSerialized = parsed.join(',')
      if (currentSerialized === incomingSerialized) return current
      return buildSlotsFromParam(pokemonParam, Math.max(MIN_COMPARED_POKEMON, parsed.length))
    })
  }, [pokemonParam])

  const commitSlots = (nextSlots: string[]) => {
    setSlots(nextSlots)
    updateSearchParam('pokemon', serializeComparedPokemonParam(nextSlots))
  }

  const directory = useApi<ApiList>(`pokemon?limit=${POKEMON_CATALOG_LIMIT}&offset=0`, parseApiList)
  const directoryEntries = directory.data?.results ?? []

  const slot0 = useApi<Pokemon>(slots[0] ? `pokemon/${encodeURIComponent(slots[0])}` : null, parsePokemon)
  const slot1 = useApi<Pokemon>(slots[1] ? `pokemon/${encodeURIComponent(slots[1])}` : null, parsePokemon)
  const slot2 = useApi<Pokemon>(slots[2] ? `pokemon/${encodeURIComponent(slots[2])}` : null, parsePokemon)
  const slot3 = useApi<Pokemon>(slots[3] ? `pokemon/${encodeURIComponent(slots[3])}` : null, parsePokemon)

  const species0 = useApi<Species>(slot0.data?.species.url ?? null, parseSpecies)
  const species1 = useApi<Species>(slot1.data?.species.url ?? null, parseSpecies)
  const species2 = useApi<Species>(slot2.data?.species.url ?? null, parseSpecies)
  const species3 = useApi<Species>(slot3.data?.species.url ?? null, parseSpecies)

  const slotStates = useMemo(
    () => [
      { slug: slots[0] ?? '', pokemon: slot0, species: species0 },
      { slug: slots[1] ?? '', pokemon: slot1, species: species1 },
      { slug: slots[2] ?? '', pokemon: slot2, species: species2 },
      { slug: slots[3] ?? '', pokemon: slot3, species: species3 },
    ],
    [slots, slot0, slot1, slot2, slot3, species0, species1, species2, species3],
  )

  const loadedEntries = useMemo(
    () =>
      slotStates
        .slice(0, slots.length)
        .filter((entry): entry is typeof entry & { pokemon: typeof entry.pokemon & { data: Pokemon } } =>
          Boolean(entry.slug && entry.pokemon.data),
        ),
    [slotStates, slots.length],
  )

  const loadedPokemon = useMemo(() => loadedEntries.map((entry) => entry.pokemon.data), [loadedEntries])
  const selectionKey = useMemo(() => loadedPokemon.map((pokemon) => pokemon.name).join(','), [loadedPokemon])
  const movesActive = Boolean(selectionKey && movesLoadedKey === selectionKey)

  const statNames: Record<string, string> = useMemo(
    () => ({
      hp: t('pokedex.sort.hp'),
      attack: t('stats.attack'),
      defense: t('stats.defense'),
      'special-attack': t('stats.specialAttack'),
      'special-defense': t('stats.specialDefense'),
      speed: t('stats.speed'),
    }),
    [t],
  )

  const statHighlights = useMemo(() => computeStatHighlights(loadedPokemon), [loadedPokemon])
  const defensiveProfiles = useMemo(
    () => loadedPokemon.map((pokemon) => computeDefensiveProfile(pokemon.types.map(({ type }) => type.name))),
    [loadedPokemon],
  )

  const anyShinyAvailable = useMemo(
    () => loadedPokemon.some((pokemon) => getPokemonComparisonArtwork(pokemon, true).hasShiny),
    [loadedPokemon],
  )

  const moveComparison = useMemo(
    () => (movesActive ? computeMoveComparison(loadedPokemon) : null),
    [loadedPokemon, movesActive],
  )

  const normalizedMoveFilter = normalizeSearchText(moveFilter)
  const filterMoveList = (moves: readonly string[]) =>
    normalizedMoveFilter
      ? moves.filter((move) => normalizeSearchText(prettyName(move)).includes(normalizedMoveFilter))
      : moves

  const radarSeries = useMemo(
    () =>
      loadedPokemon.map((pokemon, index) => ({
        id: pokemon.name,
        label: prettyName(pokemon.name),
        color: COMPARISON_RADAR_COLORS[index % COMPARISON_RADAR_COLORS.length],
        stats: pokemon.stats,
      })),
    [loadedPokemon],
  )

  const anyLoading = slotStates.slice(0, slots.length).some((entry) => entry.pokemon.loading)
  const pokemonErrors = slotStates.slice(0, slots.length).filter((entry) => Boolean(entry.slug && entry.pokemon.error))

  const handleSlotSelect = (index: number, value: string) => {
    const next = [...slots]
    next[index] = value
    commitSlots(next)
  }

  const handleAddSlot = () => {
    if (slots.length >= MAX_COMPARED_POKEMON) return
    setSlots((current) => [...current, ''])
  }

  const handleRemoveSlot = (index: number) => {
    if (slots.length <= MIN_COMPARED_POKEMON) return
    const next = slots.filter((_, itemIndex) => itemIndex !== index)
    commitSlots(next)
  }

  const handleClearAll = () => {
    commitSlots(['', ''])
    setMovesLoadedKey('')
    setMoveFilter('')
    setShowAllMoves(false)
  }

  const columnsStyle = { '--compare-cols': Math.max(loadedEntries.length, 1) } as CSSProperties

  return (
    <section className="page content-width comparison-page pokemon-comparison-page">
      <PageHeader
        eyebrow={<ArrowLeftRight size={18} aria-hidden="true" />}
        title={t('pokemonComparison.title')}
        description={t('pokemonComparison.description')}
      />

      <NotebookSection
        index={1}
        title={t('pokemonComparison.selectionTitle')}
        description={t('pokemonComparison.selectionDescription')}
        actions={
          <div className="pokemon-comparison-slot-actions">
            {slots.length < MAX_COMPARED_POKEMON && (
              <button type="button" className="button secondary" onClick={handleAddSlot}>
                <Plus size={16} aria-hidden="true" />
                {t('pokemonComparison.addSlot', { count: slots.length, max: MAX_COMPARED_POKEMON })}
              </button>
            )}
            {slots.some(Boolean) && (
              <button type="button" className="button secondary" onClick={handleClearAll}>
                <Trash2 size={16} aria-hidden="true" />
                {t('pokemonComparison.clearAll')}
              </button>
            )}
          </div>
        }
      >
        <div className="pokemon-picker-grid" style={{ '--picker-cols': slots.length } as CSSProperties}>
          {slots.map((slug, index) => {
            const excluded = new Set(slots.filter((other, otherIndex) => otherIndex !== index && Boolean(other)))
            return (
              <PokemonPicker
                key={index}
                name={slug}
                label={t('pokemonComparison.slotLabel', { number: index + 1 })}
                directory={directoryEntries}
                directoryLoading={directory.loading}
                directoryError={directory.error}
                onRetryDirectory={directory.retry}
                excludedNames={excluded}
                canRemove={slots.length > MIN_COMPARED_POKEMON}
                removeLabel={t('pokemonComparison.removeSlotLabel', { number: index + 1 })}
                onRemove={() => handleRemoveSlot(index)}
                onSelect={(value) => handleSlotSelect(index, value)}
              />
            )
          })}
        </div>
      </NotebookSection>

      <div className="comparison-feedback">
        {anyLoading && <p role="status">{t('common.loading')}</p>}
        {pokemonErrors.map((entry) => (
          <InlineRetryError
            key={entry.slug}
            message={`${prettyName(entry.slug)}: ${t('error.message')}`}
            retryLabel={t('common.retry')}
            onRetry={entry.pokemon.retry}
          />
        ))}
      </div>

      {!anyLoading && loadedEntries.length === 0 && (
        <EmptyState
          icon={<ArrowLeftRight />}
          title={t('pokemonComparison.emptyTitle')}
          description={t('pokemonComparison.emptyDescription')}
        >
          <div className="pokemon-comparison-presets">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="button secondary"
                onClick={() => commitSlots([...preset.pokemon])}
              >
                {preset.pokemon.map((name) => prettyName(name)).join(' vs ')}
              </button>
            ))}
          </div>
        </EmptyState>
      )}

      {loadedEntries.length === 1 && !anyLoading && (
        <p className="pokemon-comparison-hint" role="status">
          {t('pokemonComparison.selectMoreHint')}
        </p>
      )}

      {loadedEntries.length > 0 && (
        <>
          <NotebookSection
            index={2}
            title={t('pokemonComparison.section.identity')}
            actions={
              <ShinyToggle
                pressed={shiny}
                label={shiny ? t('detail.shinyVersion') : t('detail.showShiny')}
                disabled={!anyShinyAvailable}
                title={!anyShinyAvailable ? t('detail.shinyUnavailable') : undefined}
                onChange={setShiny}
              />
            }
          >
            <div
              className="pokemon-compare-scroll"
              tabIndex={0}
              role="region"
              aria-label={t('pokemonComparison.section.identity')}
            >
              <div className="pokemon-identity-grid" style={columnsStyle}>
                {loadedEntries.map(({ pokemon: { data: pokemon }, species }, index) => {
                  const artwork = getPokemonComparisonArtwork(pokemon, shiny)
                  const generationName = species.data?.generation.name
                    ? localizedApiTerm(species.data.generation.name, language)
                    : species.loading
                      ? t('common.loadingShort')
                      : '—'
                  return (
                    <article
                      key={pokemon.name}
                      className={`info-card pokemon-identity-card type-theme-${pokemon.types[0]?.type.name ?? 'normal'}`}
                      style={
                        {
                          '--compare-accent': COMPARISON_RADAR_COLORS[index % COMPARISON_RADAR_COLORS.length],
                        } as CSSProperties
                      }
                    >
                      <div className="pokemon-identity-top">
                        <span className="pokemon-number">
                          {pokemon.id >= POKEAPI_ALTERNATE_POKEMON_ID_START
                            ? t('pokemonComparison.specialForm')
                            : `#${String(pokemon.id).padStart(4, '0')}`}
                        </span>
                        <span
                          className="pokemon-compare-swatch"
                          aria-hidden="true"
                          style={{ background: COMPARISON_RADAR_COLORS[index % COMPARISON_RADAR_COLORS.length] }}
                        />
                      </div>
                      <Link
                        className="pokemon-identity-artwork"
                        to={`/pokemon/${encodeURIComponent(pokemon.name)}`}
                        aria-label={prettyName(pokemon.name)}
                      >
                        <img
                          src={artwork.src}
                          alt={`${prettyName(pokemon.name)}${shiny && artwork.hasShiny ? ` — ${t('detail.shiny')}` : ''}`}
                          width={168}
                          height={168}
                          decoding="async"
                        />
                      </Link>
                      {shiny && !artwork.hasShiny && (
                        <p className="pokemon-shiny-fallback muted">{t('detail.shinyUnavailable')}</p>
                      )}
                      <h3>
                        <Link to={`/pokemon/${encodeURIComponent(pokemon.name)}`}>{prettyName(pokemon.name)}</Link>
                      </h3>
                      <div className="type-row">
                        {pokemon.types.map(({ type }) => (
                          <TypeBadge key={type.name} type={type.name} />
                        ))}
                      </div>
                      <dl className="pokemon-identity-meta">
                        <div>
                          <dt>{t('pokemonComparison.generation')}</dt>
                          <dd>{generationName}</dd>
                        </div>
                        <div>
                          <dt>{t('detail.height')}</dt>
                          <dd>{formatDecimal(pokemon.height / 10, language)} m</dd>
                        </div>
                        <div>
                          <dt>{t('detail.weight')}</dt>
                          <dd>{formatDecimal(pokemon.weight / 10, language)} kg</dd>
                        </div>
                      </dl>
                    </article>
                  )
                })}
              </div>
            </div>
          </NotebookSection>

          <NotebookSection
            index={3}
            title={t('pokemonComparison.section.baseStats')}
            actions={
              <button
                type="button"
                className={`button secondary pokemon-radar-toggle${showRadar ? ' active' : ''}`}
                aria-pressed={showRadar}
                onClick={() => setShowRadar((value) => !value)}
              >
                <Radar size={16} aria-hidden="true" />
                {showRadar ? t('pokemonComparison.hideRadar') : t('pokemonComparison.showRadar')}
              </button>
            }
          >
            {showRadar && (
              <div className="info-card pokemon-comparison-radar-card">
                <BaseStatsRadar
                  className="pokemon-comparison-radar"
                  series={radarSeries}
                  statNames={statNames}
                  label={t('pokemonComparison.radarLabel')}
                  maxStat={MAX_BASE_STAT}
                />
              </div>
            )}

            <div
              className="comparison-table-wrap pokemon-compare-scroll"
              tabIndex={0}
              role="region"
              aria-label={t('pokemonComparison.section.baseStats')}
            >
              <table className="comparison-table pokemon-stats-comparison-table">
                <caption>{t('pokemonComparison.baseStatsCaption')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('ui.attribute')}</th>
                    {loadedPokemon.map((pokemon, index) => (
                      <th scope="col" key={pokemon.name}>
                        <span className="pokemon-table-head-label">
                          <span
                            className="pokemon-compare-swatch"
                            aria-hidden="true"
                            style={{ background: COMPARISON_RADAR_COLORS[index % COMPARISON_RADAR_COLORS.length] }}
                          />
                          {prettyName(pokemon.name)}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_STAT_ORDER.map((statName) => {
                    const highlight = statHighlights[statName]
                    return (
                      <tr key={statName}>
                        <th scope="row">{statNames[statName]}</th>
                        {loadedPokemon.map((pokemon, index) => {
                          const value = getPokemonStatValue(pokemon, statName)
                          const isHighest = highlight.highestIndices.includes(index)
                          const isLowest = highlight.lowestIndices.includes(index)
                          const pct = Math.min((value / MAX_BASE_STAT) * 100, 100)
                          return (
                            <td
                              key={pokemon.name}
                              data-highlight={isHighest ? 'highest' : isLowest ? 'lowest' : undefined}
                              className={
                                isHighest
                                  ? 'stat-cell stat-cell-highest'
                                  : isLowest
                                    ? 'stat-cell stat-cell-lowest'
                                    : 'stat-cell'
                              }
                            >
                              <div className="stat-cell-header">
                                <strong>{formatNumber(value, language)}</strong>
                                {isHighest && (
                                  <span className="stat-badge highest" title={t('pokemonComparison.highestStat')}>
                                    <ArrowUp size={12} aria-hidden="true" />
                                    <span className="sr-only">{t('pokemonComparison.highestStat')}</span>
                                  </span>
                                )}
                                {isLowest && (
                                  <span className="stat-badge lowest" title={t('pokemonComparison.lowestStat')}>
                                    <ArrowDown size={12} aria-hidden="true" />
                                    <span className="sr-only">{t('pokemonComparison.lowestStat')}</span>
                                  </span>
                                )}
                              </div>
                              <div className="pokemon-stat-bar-track" aria-hidden="true">
                                <span
                                  className="pokemon-stat-bar-fill"
                                  style={{
                                    width: `${pct.toFixed(1)}%`,
                                    background: COMPARISON_RADAR_COLORS[index % COMPARISON_RADAR_COLORS.length],
                                  }}
                                />
                              </div>
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                  <tr className="pokemon-bst-row">
                    <th scope="row">{t('pokemonComparison.bstTotal')}</th>
                    {loadedPokemon.map((pokemon, index) => {
                      const total = getPokemonBaseStatTotal(pokemon)
                      const isHighest = statHighlights.total.highestIndices.includes(index)
                      const isLowest = statHighlights.total.lowestIndices.includes(index)
                      const pct = Math.min((total / MAX_BST) * 100, 100)
                      return (
                        <td
                          key={pokemon.name}
                          data-highlight={isHighest ? 'highest' : isLowest ? 'lowest' : undefined}
                          className={
                            isHighest
                              ? 'stat-cell stat-cell-highest'
                              : isLowest
                                ? 'stat-cell stat-cell-lowest'
                                : 'stat-cell'
                          }
                        >
                          <div className="stat-cell-header">
                            <strong>{formatNumber(total, language)}</strong>
                            {isHighest && (
                              <span className="stat-badge highest" title={t('pokemonComparison.highestStat')}>
                                <ArrowUp size={12} aria-hidden="true" />
                                <span className="sr-only">{t('pokemonComparison.highestStat')}</span>
                              </span>
                            )}
                            {isLowest && (
                              <span className="stat-badge lowest" title={t('pokemonComparison.lowestStat')}>
                                <ArrowDown size={12} aria-hidden="true" />
                                <span className="sr-only">{t('pokemonComparison.lowestStat')}</span>
                              </span>
                            )}
                          </div>
                          <div className="pokemon-stat-bar-track" aria-hidden="true">
                            <span
                              className="pokemon-stat-bar-fill"
                              style={{
                                width: `${pct.toFixed(1)}%`,
                                background: COMPARISON_RADAR_COLORS[index % COMPARISON_RADAR_COLORS.length],
                              }}
                            />
                          </div>
                        </td>
                      )
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </NotebookSection>

          <NotebookSection
            index={4}
            title={
              <span className="pokemon-comparison-heading-icon">
                <ShieldAlert size={20} aria-hidden="true" />
                {t('pokemonComparison.section.defensive')}
              </span>
            }
            description={t('detail.weaknessesDesc')}
          >
            <div
              className="comparison-table-wrap pokemon-compare-scroll"
              tabIndex={0}
              role="region"
              aria-label={t('pokemonComparison.section.defensive')}
            >
              <table className="comparison-table pokemon-defensive-table">
                <caption>{t('pokemonComparison.defensiveCaption')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('ui.attribute')}</th>
                    {loadedPokemon.map((pokemon) => (
                      <th scope="col" key={pokemon.name}>
                        {prettyName(pokemon.name)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">{t('detail.weaknesses')}</th>
                    {defensiveProfiles.map((profile, index) => (
                      <td key={loadedPokemon[index].name}>
                        {profile.weaknesses.length > 0 ? (
                          <div className="effectiveness-list">
                            {profile.weaknesses.map((entry) => (
                              <span className="effectiveness-item" key={entry.type}>
                                <TypeBadge type={entry.type} />
                                <b>{formatNumber(entry.multiplier, language)}×</b>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="muted">{t('detail.noWeaknesses')}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">{t('detail.resistances')}</th>
                    {defensiveProfiles.map((profile, index) => (
                      <td key={loadedPokemon[index].name}>
                        {profile.resistances.length > 0 ? (
                          <div className="effectiveness-list">
                            {profile.resistances.map((entry) => (
                              <span className="effectiveness-item resistance" key={entry.type}>
                                <TypeBadge type={entry.type} />
                                <b>{formatNumber(entry.multiplier, language)}×</b>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="muted">{t('detail.noResistances')}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">{t('detail.immunities')}</th>
                    {defensiveProfiles.map((profile, index) => (
                      <td key={loadedPokemon[index].name}>
                        {profile.immunities.length > 0 ? (
                          <div className="effectiveness-list">
                            {profile.immunities.map((entry) => (
                              <span className="effectiveness-item immunity" key={entry.type}>
                                <TypeBadge type={entry.type} />
                                <b>0×</b>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="muted">{t('detail.noImmunities')}</span>
                        )}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </NotebookSection>

          <NotebookSection index={5} title={t('pokemonComparison.section.traits')}>
            <div
              className="comparison-table-wrap pokemon-compare-scroll"
              tabIndex={0}
              role="region"
              aria-label={t('pokemonComparison.section.traits')}
            >
              <table className="comparison-table pokemon-traits-table">
                <caption>{t('pokemonComparison.traitsCaption')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('ui.attribute')}</th>
                    {loadedPokemon.map((pokemon) => (
                      <th scope="col" key={pokemon.name}>
                        {prettyName(pokemon.name)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">{t('detail.abilities')}</th>
                    {loadedEntries.map(({ pokemon: { data: pokemon } }) => (
                      <td key={pokemon.name}>
                        <ul className="pokemon-ability-compare-list">
                          {pokemon.abilities.map(({ ability, is_hidden }) => (
                            <li key={`${ability.name}-${is_hidden ? 'hidden' : 'regular'}`}>
                              <Link to={`/explore/ability/${encodeURIComponent(ability.name)}`}>
                                <LocalizedResourceName resource={ability} />
                              </Link>
                              {is_hidden && <small className="effectiveness-hidden-tag">{t('ability.hidden')}</small>}
                            </li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">{t('detail.eggGroups')}</th>
                    {loadedEntries.map(({ pokemon: { data: pokemon }, species }) => (
                      <td key={pokemon.name}>
                        {species.loading
                          ? t('common.loadingShort')
                          : species.data?.egg_groups.length
                            ? species.data.egg_groups.map((group) => localizedApiTerm(group.name, language)).join(', ')
                            : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">{t('detail.effortYield')}</th>
                    {loadedEntries.map(({ pokemon: { data: pokemon } }) => {
                      const evList = getPokemonEvYieldList(pokemon)
                      return (
                        <td key={pokemon.name}>
                          {evList.length > 0
                            ? evList
                                .map(({ effort, stat }) =>
                                  t('detail.effortYieldValue', {
                                    count: formatNumber(effort, language),
                                    stat: statNames[stat] ?? localizedApiTerm(stat, language),
                                  }),
                                )
                                .join(', ')
                            : '—'}
                        </td>
                      )
                    })}
                  </tr>
                  <tr>
                    <th scope="row">{t('detail.captureRate')}</th>
                    {loadedEntries.map(({ pokemon: { data: pokemon }, species }) => (
                      <td key={pokemon.name}>
                        {species.loading
                          ? t('common.loadingShort')
                          : species.data
                            ? formatNumber(species.data.capture_rate, language)
                            : '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">{t('detail.growthRate')}</th>
                    {loadedEntries.map(({ pokemon: { data: pokemon }, species }) => (
                      <td key={pokemon.name}>
                        {species.loading
                          ? t('common.loadingShort')
                          : species.data?.growth_rate
                            ? localizedApiTerm(species.data.growth_rate.name, language)
                            : '—'}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </NotebookSection>

          <NotebookSection
            index={6}
            title={
              <span className="pokemon-comparison-heading-icon">
                <Swords size={20} aria-hidden="true" />
                {t('pokemonComparison.section.moves')}
              </span>
            }
            description={t('pokemonComparison.movesDescription')}
          >
            {!movesActive ? (
              <div className="info-card pokemon-moves-on-demand">
                <p>{t('pokemonComparison.movesOnDemandHint')}</p>
                <button
                  type="button"
                  className="button primary"
                  onClick={() => {
                    setMovesLoadedKey(selectionKey)
                    setMoveFilter('')
                    setShowAllMoves(false)
                  }}
                >
                  <Sparkles size={16} aria-hidden="true" />
                  {t('pokemonComparison.loadMoves')}
                </button>
              </div>
            ) : moveComparison ? (
              <div className="pokemon-moves-comparison">
                <div className="pokemon-moves-toolbar">
                  <SearchField
                    value={moveFilter}
                    onChange={setMoveFilter}
                    clearLabel={t('common.clear')}
                    compact
                    aria-label={t('pokemonComparison.filterMoves')}
                    placeholder={t('pokemonComparison.filterMoves')}
                  />
                </div>

                {loadedPokemon.length >= MIN_COMPARED_POKEMON && (
                  <article className="info-card pokemon-moves-group">
                    <header className="pokemon-moves-group-header">
                      <h3>{t('pokemonComparison.commonMoves')}</h3>
                      <span className="pokemon-moves-count">
                        {formatNumber(filterMoveList(moveComparison.commonMoves).length, language)}
                      </span>
                    </header>
                    {(() => {
                      const filtered = filterMoveList(moveComparison.commonMoves)
                      if (filtered.length === 0) {
                        return <p className="muted">{t('pokemonComparison.noCommonMoves')}</p>
                      }
                      const visible = showAllMoves ? filtered : filtered.slice(0, INITIAL_MOVE_PREVIEW)
                      return (
                        <>
                          <ul className="pokemon-move-chip-list">
                            {visible.map((moveName) => (
                              <li key={moveName}>
                                <Link to={`/explore/move/${encodeURIComponent(moveName)}`}>{prettyName(moveName)}</Link>
                              </li>
                            ))}
                          </ul>
                          {filtered.length > INITIAL_MOVE_PREVIEW && (
                            <button
                              type="button"
                              className="text-action"
                              onClick={() => setShowAllMoves((value) => !value)}
                            >
                              {showAllMoves
                                ? t('pokemonComparison.showFewerMoves')
                                : t('pokemonComparison.showAllMoves', {
                                    count: formatNumber(filtered.length, language),
                                  })}
                            </button>
                          )}
                        </>
                      )
                    })()}
                  </article>
                )}

                <div className="pokemon-exclusive-moves-grid" style={columnsStyle}>
                  {loadedPokemon.map((pokemon) => {
                    const exclusive = filterMoveList(moveComparison.exclusiveMoves[pokemon.name] ?? [])
                    const visible = showAllMoves ? exclusive : exclusive.slice(0, INITIAL_MOVE_PREVIEW)
                    return (
                      <article className="info-card pokemon-moves-group" key={pokemon.name}>
                        <header className="pokemon-moves-group-header">
                          <h3>{t('pokemonComparison.exclusiveMovesFor', { name: prettyName(pokemon.name) })}</h3>
                          <span className="pokemon-moves-count">{formatNumber(exclusive.length, language)}</span>
                        </header>
                        {exclusive.length === 0 ? (
                          <p className="muted">{t('pokemonComparison.noExclusiveMoves')}</p>
                        ) : (
                          <>
                            <ul className="pokemon-move-chip-list">
                              {visible.map((moveName) => (
                                <li key={moveName}>
                                  <Link to={`/explore/move/${encodeURIComponent(moveName)}`}>
                                    {prettyName(moveName)}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                            {exclusive.length > INITIAL_MOVE_PREVIEW && (
                              <button
                                type="button"
                                className="text-action"
                                onClick={() => setShowAllMoves((value) => !value)}
                              >
                                {showAllMoves
                                  ? t('pokemonComparison.showFewerMoves')
                                  : t('pokemonComparison.showAllMoves', {
                                      count: formatNumber(exclusive.length, language),
                                    })}
                              </button>
                            )}
                          </>
                        )}
                      </article>
                    )
                  })}
                </div>
              </div>
            ) : null}
          </NotebookSection>
        </>
      )}
    </section>
  )
}
