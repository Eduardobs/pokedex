import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { BaseStatsRadar } from './BaseStatsRadar'

const stats = [
  { base_stat: 45, stat: { name: 'hp' } },
  { base_stat: 49, stat: { name: 'attack' } },
  { base_stat: 49, stat: { name: 'defense' } },
  { base_stat: 65, stat: { name: 'special-attack' } },
  { base_stat: 65, stat: { name: 'special-defense' } },
  { base_stat: 45, stat: { name: 'speed' } },
]

it('shows only base stats in the radar', () => {
  const { container } = render(
    <BaseStatsRadar stats={stats} statNames={{ hp: 'HP', attack: 'Ataque' }} label="Atributos base" baseLabel="Base" />,
  )

  expect(screen.getByRole('img', { name: /Atributos base/ })).toBeInTheDocument()
  expect(container.querySelector('desc')).toHaveTextContent(/HP: Base 45/)
  expect(container.querySelector('.radar-area')).toBeInTheDocument()
  expect(container.querySelector('.radar-level-100-band')).not.toBeInTheDocument()
  expect(screen.queryByText('Nível 100')).not.toBeInTheDocument()
  expect(screen.queryByText('200–294')).not.toBeInTheDocument()
})

it('organizes stats in the order defined for the radar', () => {
  const { container } = render(
    <BaseStatsRadar
      stats={stats}
      statNames={{
        hp: 'HP',
        attack: 'Ataque',
        defense: 'Defesa',
        speed: 'Velocidade',
        'special-attack': 'Atq. Especial',
        'special-defense': 'Def. Especial',
      }}
      label="Atributos base"
      baseLabel="Base"
    />,
  )

  const labels = [...container.querySelectorAll('.radar-labels text')].map(
    (element) => element.firstElementChild?.textContent,
  )

  expect(labels).toEqual(['HP', 'Ataque', 'Defesa', 'Velocidade', 'Def. Especial', 'Atq. Especial'])
})

it('supports a calculated-stat scale and a contextual class', () => {
  const calculatedStats = stats.map((stat) => ({ ...stat, base_stat: 357 }))
  const { container } = render(
    <BaseStatsRadar
      className="team-calculated-radar"
      stats={calculatedStats}
      statNames={{ hp: 'HP' }}
      label="Atributos calculados"
      baseLabel="Calculado"
      maxStat={714}
    />,
  )

  expect(container.querySelector('.team-calculated-radar')).toBeInTheDocument()
  expect(container.querySelector('.radar-area')).toHaveAttribute('points', expect.stringContaining('190.0,108.0'))
})

it('renders overlaid multi-series polygons and legend for Pokémon comparison', () => {
  const otherStats = stats.map((stat) => ({ ...stat, base_stat: stat.base_stat + 30 }))
  const { container } = render(
    <BaseStatsRadar
      series={[
        { id: 'bulbasaur', label: 'Bulbasaur', color: '#0f766e', stats },
        { id: 'ivysaur', label: 'Ivysaur', color: '#dc2626', stats: otherStats },
      ]}
      statNames={{ hp: 'HP', attack: 'Ataque' }}
      label="Comparação de atributos"
    />,
  )

  expect(container.querySelectorAll('.radar-series-area')).toHaveLength(2)
  expect(container.querySelector('desc')).toHaveTextContent(/Bulbasaur: HP 45/)
  expect(container.querySelector('desc')).toHaveTextContent(/Ivysaur: HP 75/)
  expect(screen.getByText('Bulbasaur')).toBeVisible()
  expect(screen.getByText('Ivysaur')).toBeVisible()
})
