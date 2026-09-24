import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTooltip } from './ChartTooltip'
import { GRID, SERIES, axisProps } from './theme'

/** Two or more measures on the SAME 0–5 scale per group (e.g. batch comparison). Legend always shown. */
export function GroupedBars({
  data,
  series,
  height = 240,
  domain = [0, 5],
}: {
  data: Array<Record<string, string | number | null>>
  series: Array<{ key: string; label: string }>
  height?: number
  domain?: [number, number | 'auto']
}) {
  return (
    <div role="img" aria-label={`Comparison of ${series.map((s) => s.label).join(' and ')}`} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barGap={2}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="name" {...axisProps} interval={0} />
          <YAxis domain={domain} ticks={domain[1] === 5 ? [0, 1, 2, 3, 4, 5] : undefined} allowDecimals={false} {...axisProps} width={40} />
          <Tooltip
            cursor={{ fill: 'rgba(10,124,232,0.05)' }}
            content={(p) => <ChartTooltip {...p} valueFormatter={(v) => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(2)) : String(v))} />}
          />
          {series.length > 1 && <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: '#5b677a' }} />}
          {series.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} fill={SERIES[i % SERIES.length]} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
