import { ArrowLeft } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { useLanguage } from '../../contexts/LanguageContext'
import { parseVersionPairId } from '../../data/version-exclusives'
import { parseAdvancedSearchParams, serializeAdvancedSearchParams } from '../../lib/advanced-search'

type DetailLocationState = {
  fromCatalog?: unknown
  pair?: unknown
  search?: unknown
}

const GENDER_DIFF_ALLOWED_PARAMS = [
  'q',
  'type',
  'region',
  'sort',
  'order',
  'shiny',
  'legendary',
  'mythical',
  'baby',
  'group',
] as const

function buildGenderDifferencesBackPath(rawSearch: unknown) {
  if (typeof rawSearch !== 'string' || !rawSearch) return '/gender-differences'
  const incoming = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch)
  const safe = new URLSearchParams()
  for (const key of GENDER_DIFF_ALLOWED_PARAMS) {
    const value = incoming.get(key)
    if (value) safe.set(key, value.slice(0, 100))
  }
  const query = safe.toString()
  return query ? `/gender-differences?${query}` : '/gender-differences'
}

function buildAdvancedSearchBackPath(rawSearch: unknown) {
  if (typeof rawSearch !== 'string' || !rawSearch) return '/advanced-search'
  const incoming = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch)
  const { query } = parseAdvancedSearchParams(incoming)
  const safeQuery = serializeAdvancedSearchParams(query).toString()
  return safeQuery ? `/advanced-search?${safeQuery}` : '/advanced-search'
}

export function PokemonDetailBackLink() {
  const { t } = useLanguage()
  const { state } = useLocation()
  const locationState = typeof state === 'object' && state !== null ? (state as DetailLocationState) : null
  const fromForms = locationState?.fromCatalog === 'forms'
  const fromVersionExclusives = locationState?.fromCatalog === 'version-exclusives'
  const fromGenderDifferences = locationState?.fromCatalog === 'gender-differences'
  const fromAdvancedSearch = locationState?.fromCatalog === 'advanced-search'

  if (fromAdvancedSearch) {
    return (
      <Link to={buildAdvancedSearchBackPath(locationState?.search)} className="back-link">
        <ArrowLeft aria-hidden="true" /> {t('nav.advancedSearch')}
      </Link>
    )
  }

  if (fromGenderDifferences) {
    return (
      <Link to={buildGenderDifferencesBackPath(locationState?.search)} className="back-link">
        <ArrowLeft aria-hidden="true" /> {t('nav.genderDifferences')}
      </Link>
    )
  }

  if (fromVersionExclusives) {
    const pair = typeof locationState?.pair === 'string' ? parseVersionPairId(locationState.pair) : null
    return (
      <Link to={pair ? `/version-exclusives?pair=${pair}` : '/version-exclusives'} className="back-link">
        <ArrowLeft aria-hidden="true" /> {t('nav.versionExclusives')}
      </Link>
    )
  }

  return (
    <Link to={fromForms ? '/forms' : '/pokemon'} className="back-link">
      <ArrowLeft aria-hidden="true" /> {t(fromForms ? 'nav.forms' : 'nav.pokedex')}
    </Link>
  )
}
