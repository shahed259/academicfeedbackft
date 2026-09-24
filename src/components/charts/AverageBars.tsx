import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTooltip } from './ChartTooltip'
import { GRID, INK, SERIES, axisProps } from './theme'

export interface AverageBarDatum {
  name: string
  value: number | null
  responses?: number
}

/**
 * Horizontal bars of averages on a fixed 0–5 scale. Kept in the configured order
 * (never sorted into a ranking). Value labels at the bar tip.
 */
export function AverageBars({ data, color = SERIES[0], label = 'Average' }: { data: AverageBarDatum[]; color?: string; label?: string }) {
  const height = Math.max(120, data.length * 36 + 40)
  return (
    <div role="img" aria-label={`${label} by item`} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 40, bottom: 4, left: 4 }} barCategoryGap={8}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} {...axisProps} />
          <YAxis type="category" dataKey="name" {...axisProps} width={110} interval={0} />
          <Tooltip
            cursor={{ fill: 'rgba(10,124,232,0.05)' }}
            content={(p) => <ChartTooltip {...p} valueFormatter={(v) => (typeof v === 'number' ? v.toFixed(2) : String(v))} />}
          />
          <Bar dataKey="value" name={label} fill={color} maxBarSize={22} radius={[0, 4, 4, 0]} isAnimationActive={false}>
            <LabelList
              dataKey="value"
              position="right"
              formatter={(v: unknown) => (typeof v === 'number' ? v.toFixed(2) : '—')}
              style={{ fill: INK, fontSize: 12, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
