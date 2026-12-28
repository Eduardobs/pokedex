import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import { LanguageProvider } from '../../contexts/LanguageContext'
import { PokemonDetailBackLink } from './PokemonDetailBackLink'

function renderBackLink(state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/pokemon/bulbasaur', state }]}>
      <LanguageProvider>
        <PokemonDetailBackLink />
      </LanguageProvider>
    </MemoryRouter>,
  )
}

describe('PokemonDetailBackLink', () => {
  afterEach(() => {
    cleanup()
  })
  it('returns to the forms catalog when it is the recognized origin', () => {
    renderBackLink({ fromCatalog: 'forms' })

    expect(screen.getByRole('link', { name: 'Formas' })).toHaveAttribute('href', '/forms')
  })

  it('returns to the gender differences gallery preserving safe filter params', () => {
    renderBackLink({ fromCatalog: 'gender-differences', search: '?region=kanto&shiny=1&evil=drop' })

    expect(screen.getByRole('link', { name: 'Diferenças de gênero' })).toHaveAttribute(
      'href',
      '/gender-differences?region=kanto&shiny=1',
    )
  })

  it('returns to the Pokédex without a recognized origin', () => {
    renderBackLink({ fromCatalog: '/external-page' })

    expect(screen.getByRole('link', { name: 'Pokédex' })).toHaveAttribute('href', '/pokemon')
  })
})
