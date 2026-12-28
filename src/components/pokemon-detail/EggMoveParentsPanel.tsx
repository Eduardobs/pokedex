import { ChevronDown, Info, Sparkles, Users } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage, type Translate } from '../../contexts/LanguageContext'
import { localizedApiTerm, pokemonArtwork, prettyName } from '../../lib/api'
import {
  fetchEggMoveParents,
  type EggBreedingStatus,
  type EggMoveParentEntry,
  type EggMoveParentsResult,
} from '../../lib/egg-move-parents'
import type { NamedResource, Species } from '../../types'
import { FallbackImage } from '../FallbackImage'
import { InlineRetryError } from '../FeedbackState'
import { MoveCard } from '../MoveCard'

type EggMoveItemProps = {
  move: NamedResource
  level: number
  version?: string
  pokemonName: string
  species?: Species | null
  speciesLoading?: boolean
  speciesError?: boolean
  retrySpecies?: () => void
}

type LoadState =
  | { status: 'idle'; result: null }
  | { status: 'loading'; result: null }
  | { status: 'success'; result: EggMoveParentsResult }
  | { status: 'error'; result: null }

function parentMiniSprite(id: number) {
  return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${encodeURIComponent(String(id))}.png`
}

function shortMethodLabel(method: string, t: Translate): string {
  switch (method) {
    case 'level-up':
      return t('move.eggParents.method.levelUp')
    case 'machine':
      return t('move.eggParents.method.machine')
    case 'tutor':
      return t('move.eggParents.method.tutor')
    default:
      return prettyName(method)
  }
}

export function EggBreedingNotice({ status }: { status: Exclude<EggBreedingStatus, 'breedable'> }) {
  const { t } = useLanguage()
  const titleKey =
    status === 'ditto'
      ? 'move.eggParents.dittoTitle'
      : status === 'undiscovered-baby'
        ? 'move.eggParents.undiscoveredBabyTitle'
        : 'move.eggParents.undiscoveredTitle'
  const bodyKey =
    status === 'ditto'
      ? 'move.eggParents.dittoDesc'
      : status === 'undiscovered-baby'
        ? 'move.eggParents.undiscoveredBabyDesc'
        : 'move.eggParents.undiscoveredDesc'

  return (
    <aside className="egg-breeding-notice" aria-label={t(titleKey)}>
      <Info aria-hidden="true" size={18} />
      <div>
        <strong>{t(titleKey)}</strong>
        <p>{t(bodyKey)}</p>
      </div>
    </aside>
  )
}

function ParentList({
  parents,
  showMethods,
  t,
}: {
  parents: readonly EggMoveParentEntry[]
  showMethods: boolean
  t: Translate
}) {
  return (
    <ul className="egg-parent-list">
      {parents.map((parent) => (
        <li key={parent.pokemonName}>
          <Link className="egg-parent-chip" to={`/pokemon/${encodeURIComponent(parent.pokemonName)}`}>
            <FallbackImage
              className="egg-parent-sprite"
              width={36}
              height={36}
              loading="lazy"
              decoding="async"
              alt=""
              aria-hidden="true"
              sources={[{ src: parentMiniSprite(parent.id) }, { src: pokemonArtwork(parent.id) }]}
            />
            <span className="egg-parent-info">
              <span className="egg-parent-name">{prettyName(parent.pokemonName)}</span>
              {showMethods && parent.methods.length > 0 && (
                <span className="egg-parent-methods">
                  {parent.methods.map((method) => shortMethodLabel(method, t)).join(' · ')}
                </span>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function EggMoveItem({
  move,
  level,
  version,
  pokemonName,
  species,
  speciesLoading = false,
  speciesError = false,
  retrySpecies,
}: EggMoveItemProps) {
  const { language, t } = useLanguage()
  const [expanded, setExpanded] = useState(false)
  const [retryToken, setRetryToken] = useState(0)
  const [state, setState] = useState<LoadState>({ status: 'idle', result: null })
  const panelId = useId()

  useEffect(() => {
    if (!expanded || !species) return

    const controller = new AbortController()
    setState({ status: 'loading', result: null })

    fetchEggMoveParents({
      moveName: move.name,
      moveUrl: move.url,
      versionGroup: version,
      currentPokemonName: pokemonName,
      species,
      signal: controller.signal,
    })
      .then((result) => {
        if (controller.signal.aborted) return
        setState({ status: 'success', result })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) return
        setState({ status: 'error', result: null })
      })

    return () => controller.abort()
  }, [expanded, move.name, move.url, pokemonName, retryToken, species, version])

  return (
    <div className={`egg-move-item${expanded ? ' expanded' : ''}`}>
      <MoveCard move={move} method="egg" level={level} />
      <button
        type="button"
        className="egg-parents-toggle"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => setExpanded((open) => !open)}
      >
        <Users aria-hidden="true" size={15} />
        <span>{t(expanded ? 'move.eggParents.hide' : 'move.eggParents.show')}</span>
        <ChevronDown aria-hidden="true" size={15} className="egg-parents-chevron" />
      </button>

      {expanded && (
        <div
          id={panelId}
          className="egg-parents-panel"
          role="region"
          aria-label={t('move.eggParents.region', { move: prettyName(move.name) })}
        >
          {speciesLoading ? (
            <p className="egg-parents-status" role="status">
              {t('move.eggParents.loading')}
            </p>
          ) : speciesError || !species ? (
            retrySpecies ? (
              <InlineRetryError
                message={t('move.eggParents.error')}
                retryLabel={t('common.retry')}
                onRetry={retrySpecies}
              />
            ) : (
              <p className="egg-parents-empty">{t('detail.speciesUnavailable')}</p>
            )
          ) : state.status === 'loading' || state.status === 'idle' ? (
            <p className="egg-parents-status" role="status">
              {t('move.eggParents.loading')}
            </p>
          ) : state.status === 'error' ? (
            <InlineRetryError
              message={t('move.eggParents.error')}
              retryLabel={t('common.retry')}
              onRetry={() => setRetryToken((count) => count + 1)}
            />
          ) : state.result.status !== 'breedable' ? (
            <div className="egg-parents-restricted">
              <EggBreedingNotice status={state.result.status} />
              <p className="egg-mirror-herb-note">
                <Sparkles aria-hidden="true" size={15} />
                <span>{t('move.eggParents.mirrorHerbNote')}</span>
              </p>
            </div>
          ) : (
            <div className="egg-parents-sections">
              {state.result.eggGroups.length > 0 && (
                <p className="egg-parents-groups">
                  {t('move.eggParents.sharedGroups', {
                    groups: state.result.eggGroups.map((group) => localizedApiTerm(group, language)).join(', '),
                  })}
                </p>
              )}

              <section className="egg-parent-section egg-parent-section-direct">
                <header>
                  <h4>{t('move.eggParents.directTitle')}</h4>
                  <span className="egg-parent-count">{state.result.directParents.length}</span>
                </header>
                <p className="egg-parent-section-desc">{t('move.eggParents.directDesc')}</p>
                {state.result.directParents.length > 0 ? (
                  <ParentList parents={state.result.directParents} showMethods t={t} />
                ) : (
                  <p className="egg-parents-empty">{t('move.eggParents.directEmpty')}</p>
                )}
              </section>

              <section className="egg-parent-section egg-parent-section-chain">
                <header>
                  <h4>{t('move.eggParents.chainTitle')}</h4>
                  <span className="egg-parent-count">{state.result.chainParents.length}</span>
                </header>
                <p className="egg-parent-section-desc">{t('move.eggParents.chainDesc')}</p>
                {state.result.chainParents.length > 0 ? (
                  <ParentList parents={state.result.chainParents} showMethods={false} t={t} />
                ) : (
                  <p className="egg-parents-empty">{t('move.eggParents.chainEmpty')}</p>
                )}
                <p className="egg-mirror-herb-note">
                  <Sparkles aria-hidden="true" size={15} />
                  <span>{t('move.eggParents.mirrorHerbNote')}</span>
                </p>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
