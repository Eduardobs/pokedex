import { useId } from 'react'

type Stat = {
  base_stat: number
  stat: { name: string }
}

export type BaseStatsRadarSeries = {
  id: string
  label: string
  color: string
  stats: Stat[]
}

type BaseStatsRadarProps = {
  stats?: Stat[]
  series?: BaseStatsRadarSeries[]
  statNames: Record<string, string>
  label: string
  baseLabel?: string
  maxStat?: number
  className?: string
}

const CENTER_X = 190
const CENTER_Y = 160
const CHART_RADIUS = 104
const LABEL_RADIUS = 137
const MAX_STAT = 255
const RADAR_STAT_ORDER = ['hp', 'attack', 'defense', 'speed', 'special-defense', 'special-attack']

function orderRadarStats(stats: Stat[]) {
  return [...stats].sort((first, second) => {
    const firstIndex = RADAR_STAT_ORDER.indexOf(first.stat.name)
    const secondIndex = RADAR_STAT_ORDER.indexOf(second.stat.name)
    return (
      (firstIndex === -1 ? RADAR_STAT_ORDER.length : firstIndex) -
      (secondIndex === -1 ? RADAR_STAT_ORDER.length : secondIndex)
    )
  })
}

function pointAt(index: number, count: number, radius: number) {
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / count
  return {
    x: CENTER_X + Math.cos(angle) * radius,
    y: CENTER_Y + Math.sin(angle) * radius,
  }
}

function pointsFor(count: number, radiusAt: (index: number) => number) {
  return Array.from({ length: count }, (_, index) => {
    const point = pointAt(index, count, radiusAt(index))
    return `${point.x.toFixed(1)},${point.y.toFixed(1)}`
  }).join(' ')
}

export function BaseStatsRadar({
  stats = [],
  series,
  statNames,
  label,
  baseLabel = '',
  maxStat = MAX_STAT,
  className,
}: BaseStatsRadarProps) {
  const titleId = useId()
  const descriptionId = useId()
  const hasSeries = Boolean(series && series.length > 0)
  const orderedSeries = hasSeries
    ? (series ?? []).map((entry) => ({ ...entry, stats: orderRadarStats(entry.stats) }))
    : []
  const orderedStats = hasSeries ? (orderedSeries[0]?.stats ?? []) : orderRadarStats(stats)

  if (orderedStats.length < 3) return null

  const statSummary = hasSeries
    ? orderedSeries
        .map(
          (entry) =>
            `${entry.label}: ${entry.stats
              .map(({ base_stat, stat }) => `${statNames[stat.name] ?? stat.name} ${base_stat}`)
              .join(', ')}`,
        )
        .join('; ')
    : orderedStats
        .map(({ base_stat, stat }) => `${statNames[stat.name] ?? stat.name}: ${baseLabel} ${base_stat}`)
        .join(', ')

  const gridPoints = [0.25, 0.5, 0.75, 1].map((level) => pointsFor(orderedStats.length, () => CHART_RADIUS * level))
  const valuePoints = !hasSeries
    ? pointsFor(orderedStats.length, (index) => CHART_RADIUS * Math.min(orderedStats[index].base_stat / maxStat, 1))
    : ''

  return (
    <figure className={`stats-radar${className ? ` ${className}` : ''}`}>
      <svg viewBox="0 0 380 325" role="img" aria-labelledby={`${titleId} ${descriptionId}`}>
        <title id={titleId}>{label}</title>
        <desc id={descriptionId}>{statSummary}</desc>

        <g className="radar-grid">
          {gridPoints.map((points, index) => (
            <polygon key={index} points={points} />
          ))}
          {orderedStats.map((_, index) => {
            const edge = pointAt(index, orderedStats.length, CHART_RADIUS)
            return <line key={index} x1={CENTER_X} y1={CENTER_Y} x2={edge.x} y2={edge.y} />
          })}
        </g>

        {hasSeries ? (
          orderedSeries.map((entry) => {
            const entryPoints = pointsFor(
              entry.stats.length,
              (index) => CHART_RADIUS * Math.min((entry.stats[index]?.base_stat ?? 0) / maxStat, 1),
            )
            return (
              <g key={entry.id} className="radar-series" data-series-id={entry.id}>
                <polygon
                  className="radar-area radar-series-area"
                  points={entryPoints}
                  style={{ fill: entry.color, fillOpacity: 0.16, stroke: entry.color }}
                />
                <g className="radar-points">
                  {entry.stats.map(({ base_stat, stat }, index) => {
                    const point = pointAt(index, entry.stats.length, CHART_RADIUS * Math.min(base_stat / maxStat, 1))
                    return (
                      <circle
                        key={`${entry.id}-${stat.name}`}
                        cx={point.x}
                        cy={point.y}
                        r="3.5"
                        style={{ fill: entry.color }}
                      />
                    )
                  })}
                </g>
              </g>
            )
          })
        ) : (
          <>
            <polygon className="radar-area" points={valuePoints} />
            <g className="radar-points">
              {orderedStats.map(({ base_stat, stat }, index) => {
                const point = pointAt(index, orderedStats.length, CHART_RADIUS * Math.min(base_stat / maxStat, 1))
                return <circle key={stat.name} cx={point.x} cy={point.y} r="3.5" />
              })}
            </g>
          </>
        )}

        <g className="radar-labels">
          {orderedStats.map(({ base_stat, stat }, index) => {
            const point = pointAt(index, orderedStats.length, LABEL_RADIUS)
            const anchor = point.x < CENTER_X - 10 ? 'end' : point.x > CENTER_X + 10 ? 'start' : 'middle'
            return (
              <text key={stat.name} x={point.x} y={point.y} textAnchor={anchor}>
                <tspan x={point.x}>{statNames[stat.name] ?? stat.name}</tspan>
                {!hasSeries && (
                  <tspan className="radar-value" x={point.x} dy="14">
                    {base_stat}
                  </tspan>
                )}
              </text>
            )
          })}
        </g>
      </svg>
      <figcaption className="radar-legend" aria-hidden={!hasSeries}>
        {hasSeries ? (
          orderedSeries.map((entry) => (
            <span key={entry.id} className="radar-legend-series">
              <i style={{ background: entry.color }} />
              {entry.label}
            </span>
          ))
        ) : (
          <span className="base">
            <i />
            {baseLabel}
          </span>
        )}
      </figcaption>
    </figure>
  )
}
