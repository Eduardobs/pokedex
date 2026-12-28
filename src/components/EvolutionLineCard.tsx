import { ArrowRight, GitBranch } from 'lucide-react'
import { memo, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../contexts/LanguageContext'
import type { Translate } from '../i18n/types'
import { formatNumber, idFromUrl, pokemonArtwork, prettyName } from '../lib/api'
import {
  buildCompactEvolutionRoots,
  evolutionNodeRoute,
  isEvolutionNodeMatch,
  pruneEvolutionRootsToMatches,
  type EvolutionFamilyIndexEntry,
} from '../lib/evolution-line-catalog'
import { evolutionFamilyStats } from '../lib/evolution-tree'
import { formCategory, formLabels } from '../lib/pokemon-forms'
import { defaultPokemonNameForSpecies, pokemonVariantForSpeciesGender } from '../lib/pokemon-species'
import type { EvolutionChain, EvolutionNode } from '../types'

type SortMetric = { label: string; value: number | string }

type Props = {
  family: EvolutionFamilyIndexEntry
  chain: EvolutionChain | null
  chainLoading: boolean
  chainError: boolean
  onRetryChain: () => void
  matchedNames: ReadonlySet<string>
  hasFilter: boolean
  showMatchesOnly: boolean
  shiny: boolean
  sortMetric?: SortMetric
}

function variationLabel(node: EvolutionNode, route: string, t: Translate): string | undefined {
  const isAlternate = route !== defaultPokemonNameForSpecies(node.species.name)
  const category = formCategory(route)
  const cloak = route.match(/^wormadam-(plant|sandy|trash)$/)?.[1]
  if (cloak === 'plant') return t('evolution.cloak.plant')
  if (cloak === 'sandy') return t('evolution.cloak.sandy')
  if (cloak === 'trash') return t('evolution.cloak.trash')
  if (route === 'basculin-red-striped') return t('evolution.stripe.red')
  if (route === 'basculin-blue-striped') return t('evolution.stripe.blue')
  if (route === 'basculin-white-striped') return t('evolution.stripe.white')
  if (category) return formLabels(route, category, t).variation
  if (node.evolution_gender) return t(node.evolution_gender === 1 ? 'evolution.female' : 'evolution.male')
  if (isAlternate) return prettyName(route)
  return undefined
}

function CompactEvolutionBranch({
  node,
  family,
  matchedNames,
  hasFilter,
  shiny,
  t,
}: {
  node: EvolutionNode
  family: EvolutionFamilyIndexEntry
  matchedNames: ReadonlySet<string>
  hasFilter: boolean
  shiny: boolean
  t: Translate
}) {
  const route = evolutionNodeRoute(node)
  const speciesId = idFromUrl(node.species.url) || family.minSpeciesId
  const matched = hasFilter && isEvolutionNodeMatch(node, matchedNames)
  const dimmed = hasFilter && !matched
  const artworkId =
    family.pokemonIds[route] ??
    pokemonVariantForSpeciesGender(node.species.name, speciesId, node.evolution_gender === 1 ? 'female' : 'male')
      .artworkId
  const variation = variationLabel(node, route, t)
  const displayName = prettyName(node.species.name)
  const hasChildren = node.evolves_to.length > 0
  const isBranching = node.evolves_to.length > 1
  const isWideBranch = node.evolves_to.length > 3

  return (
    <div className="evolution-line-stage-group">
      <Link
        to={`/pokemon/${encodeURIComponent(route)}`}
        className={`evolution-line-node${matched ? ' is-match' : ''}${dimmed ? ' is-dimmed' : ''}`}
        data-matched={matched ? 'true' : undefined}
        data-dimmed={dimmed ? 'true' : undefined}
      >
        <img
          src={pokemonArtwork(artworkId, shiny)}
          alt={`${displayName}${variation ? ` (${variation})` : ''} — ${t(shiny ? 'detail.shiny' : 'detail.normal')}`}
          width="64"
          height="64"
          loading="lazy"
          decoding="async"
        />
        <span className="evolution-line-node-meta">
          <small>#{String(speciesId).padStart(4, '0')}</small>
          <strong>{displayName}</strong>
          {variation && <span className="evolution-line-node-variation">{variation}</span>}
        </span>
      </Link>
      {hasChildren && (
        <>
          <span className="evolution-line-connector" aria-hidden="true">
            {isBranching ? <GitBranch size={15} /> : <ArrowRight size={16} />}
          </span>
          {isBranching ? (
            <ul
              className={`evolution-line-branches${isWideBranch ? ' is-wide' : ''}`}
              aria-label={t('pokedex.evolutionLine.branchesFor', { name: displayName })}
            >
              {node.evolves_to.map((child, index) => (
                <li
                  key={`${evolutionNodeRoute(child)}-${child.evolution_gender ?? 'any'}-${index}`}
                  className="evolution-line-branch-item"
                >
                  <CompactEvolutionBranch
                    node={child}
                    family={family}
                    matchedNames={matchedNames}
                    hasFilter={hasFilter}
                    shiny={shiny}
                    t={t}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <CompactEvolutionBranch
              node={node.evolves_to[0]}
              family={family}
              matchedNames={matchedNames}
              hasFilter={hasFilter}
              shiny={shiny}
              t={t}
            />
          )}
        </>
      )}
    </div>
  )
}

export const EvolutionLineCard = memo(function EvolutionLineCard({
  family,
  chain,
  chainLoading,
  chainError,
  onRetryChain,
  matchedNames,
  hasFilter,
  showMatchesOnly,
  shiny,
  sortMetric,
}: Props) {
  const { language, t } = useLanguage()

  const { roots, stats, treeError } = useMemo(() => {
    if (family.chainId !== null && !chain) {
      return { roots: [] as EvolutionNode[], stats: null, treeError: false }
    }
    try {
      const expanded = buildCompactEvolutionRoots(chain, family)
      const visibleRoots =
        hasFilter && showMatchesOnly ? pruneEvolutionRootsToMatches(expanded, matchedNames) : expanded
      const familyStats = chain
        ? evolutionFamilyStats(chain.chain)
        : { pokemon: family.species.length, stages: 1, outcomes: 0, branching: false }
      return { roots: visibleRoots, stats: familyStats, treeError: false }
    } catch {
      return { roots: [] as EvolutionNode[], stats: null, treeError: true }
    }
  }, [chain, family, hasFilter, matchedNames, showMatchesOnly])

  const familyTitle = prettyName(chain?.chain.species.name ?? family.leadSpeciesName)
  const guideTarget =
    (hasFilter ? family.pokemonNames.find((name) => matchedNames.has(name)) : undefined) ?? family.leadPokemonName
  const isWaitingForChain = family.chainId !== null && !chain && !chainError && chainLoading

  return (
    <article className="evolution-line-card" aria-label={t('pokedex.evolutionLine.familyLabel', { name: familyTitle })}>
      <header className="evolution-line-card-header">
        <div className="evolution-line-card-identity">
          <span className="evolution-line-dex-number">#{String(family.minSpeciesId).padStart(4, '0')}</span>
          <div className="evolution-line-card-heading">
            <h3>{familyTitle}</h3>
            <div className="evolution-line-card-pills">
              {stats ? (
                <>
                  <span>
                    {stats.stages === 1
                      ? t('pokedex.evolutionLine.singleStage')
                      : t('pokedex.evolutionLine.stageCount', { count: formatNumber(stats.stages, language) })}
                  </span>
                  {stats.branching && <span className="pill-branching">{t('pokedex.evolutionLine.branching')}</span>}
                </>
              ) : (
                <span>
                  {family.species.length === 1
                    ? t('pokedex.evolutionLine.speciesOne')
                    : t('pokedex.evolutionLine.speciesMany', { count: formatNumber(family.species.length, language) })}
                </span>
              )}
              {hasFilter && matchedNames.size > 0 && (
                <span className="pill-match">
                  {matchedNames.size === 1
                    ? t('pokedex.evolutionLine.matchOne')
                    : t('pokedex.evolutionLine.matchMany', { count: formatNumber(matchedNames.size, language) })}
                </span>
              )}
              {sortMetric && (
                <span className="pill-metric">
                  {sortMetric.label}:{' '}
                  {typeof sortMetric.value === 'number' ? formatNumber(sortMetric.value, language) : sortMetric.value}
                </span>
              )}
            </div>
          </div>
        </div>
        <Link to={`/pokemon/${encodeURIComponent(guideTarget)}?tab=evolution`} className="evolution-line-guide-link">
          <GitBranch size={15} aria-hidden="true" />
          <span>{t('pokedex.evolutionLine.openGuide')}</span>
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </header>

      <div className="evolution-line-card-body">
        {isWaitingForChain ? (
          <div
            className="evolution-line-skeleton"
            aria-busy="true"
            aria-label={t('pokedex.evolutionLine.loadingFamily')}
          >
            {Array.from({ length: Math.min(3, Math.max(1, family.species.length)) }, (_, index) => (
              <span key={index} className="evolution-line-node-skeleton skeleton" />
            ))}
          </div>
        ) : chainError || treeError ? (
          <div className="evolution-line-error" role="alert">
            <span>{t('pokedex.evolutionLine.chainError')}</span>
            <button type="button" className="button secondary" onClick={onRetryChain}>
              {t('common.retry')}
            </button>
          </div>
        ) : (
          <div
            className="evolution-line-scroll"
            tabIndex={0}
            role="region"
            aria-label={t('pokedex.evolutionLine.chainRegion', { name: familyTitle })}
          >
            <div className="evolution-line-roots">
              {roots.map((root, index) => (
                <div
                  key={`${evolutionNodeRoute(root)}-${root.evolution_gender ?? 'any'}-${index}`}
                  className="evolution-line-root-row"
                >
                  <CompactEvolutionBranch
                    node={root}
                    family={family}
                    matchedNames={matchedNames}
                    hasFilter={hasFilter}
                    shiny={shiny}
                    t={t}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  )
})
