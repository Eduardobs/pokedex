import { Trash2 } from 'lucide-react'
import { useEffect, useId, useMemo, useState } from 'react'
import { POKEAPI_ALTERNATE_POKEMON_ID_START } from '../config/app'
import { useLanguage } from '../contexts/LanguageContext'
import { pokemonArtwork, prettyName } from '../lib/api'
import { filterPokemonPickerSuggestions, pokemonIdentifier } from '../lib/pokemon-comparison'
import type { NamedResource } from '../types'
import { SearchField } from './SearchField'

type PokemonPickerProps = {
  name: string
  label: string
  directory: readonly NamedResource[]
  directoryLoading: boolean
  directoryError: Error | null
  onRetryDirectory: () => void
  excludedNames?: ReadonlySet<string>
  canRemove?: boolean
  removeLabel?: string
  onRemove?: () => void
  onSelect: (value: string) => void
}

export function PokemonPicker({
  name,
  label,
  directory,
  directoryLoading,
  directoryError,
  onRetryDirectory,
  excludedNames,
  canRemove = false,
  removeLabel,
  onRemove,
  onSelect,
}: PokemonPickerProps) {
  const { t } = useLanguage()
  const [query, setQuery] = useState(name ? prettyName(name) : '')
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(-1)
  const [invalid, setInvalid] = useState(false)
  const id = useId()

  useEffect(() => {
    setQuery(name ? prettyName(name) : '')
    setInvalid(false)
    setActive(-1)
  }, [name])

  const suggestions = useMemo(
    () =>
      focused && query.trim().length >= 1 ? filterPokemonPickerSuggestions(directory, query, excludedNames, 8) : [],
    [directory, excludedNames, focused, query],
  )

  const choose = (value: string) => {
    const trimmed = value.trim()
    if (!trimmed) {
      onSelect('')
      setQuery('')
      setInvalid(false)
      setFocused(false)
      setActive(-1)
      return
    }
    const directId = pokemonIdentifier(trimmed)
    const exactMatch =
      directory.find((entry) => entry.name === directId) ?? (suggestions.length > 0 ? suggestions[0] : null)
    const resolved = exactMatch?.name ?? directId
    if (!resolved) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    onSelect(resolved)
    setQuery(prettyName(resolved))
    setFocused(false)
    setActive(-1)
  }

  const open = focused && suggestions.length > 0

  return (
    <section
      className="info-card pokemon-picker"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocused(false)
          setActive(-1)
        }
      }}
    >
      <div className="pokemon-picker-header">
        <h2>{label}</h2>
        {canRemove && onRemove && (
          <button
            type="button"
            className="pokemon-picker-remove"
            onClick={onRemove}
            aria-label={removeLabel ?? t('pokemonComparison.removeSlot')}
            title={removeLabel ?? t('pokemonComparison.removeSlot')}
          >
            <Trash2 size={16} aria-hidden="true" />
            <span>{t('pokemonComparison.removeSlot')}</span>
          </button>
        )}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          choose(active >= 0 && open ? suggestions[active].name : query)
        }}
      >
        <div className="move-picker-field">
          <SearchField
            value={query}
            onChange={(value) => {
              setQuery(value)
              setFocused(true)
              setActive(-1)
              setInvalid(false)
              if (!value.trim() && name) {
                onSelect('')
              }
            }}
            clearLabel={t('common.clear')}
            placeholder={t('pokemonComparison.searchPlaceholder')}
            aria-label={label}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={`${id}-options`}
            aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
            aria-invalid={invalid}
            aria-describedby={invalid ? `${id}-error` : `${id}-hint`}
            onFocus={() => setFocused(true)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                setFocused(false)
                setActive(-1)
              }
              if (!open) return
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                setActive((value) =>
                  event.key === 'ArrowDown'
                    ? (value + 1) % suggestions.length
                    : value <= 0
                      ? suggestions.length - 1
                      : value - 1,
                )
              }
            }}
          />
          {open && (
            <ul
              id={`${id}-options`}
              role="listbox"
              aria-label={label}
              className="pokemon-suggestions pokemon-picker-suggestions"
            >
              {suggestions.map((entry, index) => (
                <li
                  id={`${id}-${index}`}
                  key={entry.name}
                  role="option"
                  aria-selected={active === index}
                  className={active === index ? 'active' : ''}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(entry.name)}
                >
                  <span className="pokemon-picker-option-main">
                    <img src={pokemonArtwork(entry.id)} alt="" width={32} height={32} loading="lazy" decoding="async" />
                    <span>{prettyName(entry.name)}</span>
                  </span>
                  <small>
                    {entry.id >= POKEAPI_ALTERNATE_POKEMON_ID_START
                      ? t('pokemonComparison.specialForm')
                      : `#${String(entry.id).padStart(4, '0')}`}
                  </small>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button type="submit" className="button secondary">
          {t('pokemonComparison.selectPokemon')}
        </button>
      </form>
      <p id={`${id}-hint`} className="muted">
        {t('pokemonComparison.searchHint')}
      </p>
      {focused && directoryLoading && <p role="status">{t('common.loadingShort')}</p>}
      {focused && directoryError && (
        <p className="muted">
          {t('ui.suggestionsUnavailable')}{' '}
          <button type="button" className="text-action" onClick={onRetryDirectory}>
            {t('common.retry')}
          </button>
        </p>
      )}
      {invalid && (
        <p id={`${id}-error`} role="alert">
          {t('pokemonComparison.invalidPokemon')}
        </p>
      )}
    </section>
  )
}
