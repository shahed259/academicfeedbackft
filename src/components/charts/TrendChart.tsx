import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TrendPoint } from '@/types'
import { formatDay } from '@/lib/core/dates'
import { ChartTooltip } from './ChartTooltip'
import { GRID, SERIES, axisProps } from './theme'

/** Responses over time (single series, no legend — the card title names it). */
export function TrendChart({ data, height = 240, metric = 'responses' }: { data: TrendPoint[]; height?: number; metric?: 'responses' | 'average' }) {
  const rows = data.map((d) => ({ ...d, label: formatDay(d.date) }))
  const name = metric === 'responses' ? 'Responses' : 'Average rating'
  return (
    <div role="img" aria-label={`${name} over time`} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
          <defs>
            <linearGradient id={`trend-${metric}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={SERIES[0]} stopOpacity={0.18} />
              <stop offset="100%" stopColor={SERIES[0]} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" {...axisProps} minTickGap={24} />
          <YAxis {...axisProps} allowDecimals={metric === 'average'} domain={metric === 'average' ? [0, 5] : [0, 'auto']} width={40} />
          <Tooltip content={(p) => <ChartTooltip {...p} />} cursor={{ stroke: GRID, strokeWidth: 1 }} />
          <Area
            type="linear"
            dataKey={metric}
            name={name}
            stroke={SERIES[0]}
            strokeWidth={2}
            fill={`url(#trend-${metric})`}
            connectNulls
            dot={false}
            activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
