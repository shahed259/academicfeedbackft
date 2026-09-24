import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTooltip } from './ChartTooltip'
import { GRID, INK, SERIES, axisProps } from './theme'

/** Count per category (rating stars, pace options, improvement reasons). */
export function DistributionBars({
  data,
  color = SERIES[0],
  label = 'Responses',
  layout = 'horizontal',
}: {
  data: Array<{ name: string; count: number; percent?: number }>
  color?: string
  label?: string
  layout?: 'horizontal' | 'vertical'
}) {
  if (layout === 'vertical') {
    const height = Math.max(110, data.length * 34 + 30)
    return (
      <div role="img" aria-label={`${label} distribution`} style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 56, bottom: 4, left: 4 }} barCategoryGap={8}>
            <CartesianGrid stroke={GRID} horizontal={false} />
            <XAxis type="number" allowDecimals={false} {...axisProps} />
            <YAxis type="category" dataKey="name" {...axisProps} width={140} interval={0} />
            <Tooltip cursor={{ fill: 'rgba(10,124,232,0.05)' }} content={(p) => <ChartTooltip {...p} />} />
            <Bar dataKey="count" name={label} fill={color} maxBarSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              <LabelList
                dataKey="count"
                position="right"
                formatter={(v: unknown) => String(v ?? '')}
                style={{ fill: INK, fontSize: 12, fontWeight: 600 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    )
  }
  return (
    <div role="img" aria-label={`${label} distribution`} style={{ height: 200 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 8, bottom: 0, left: -16 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="name" {...axisProps} interval={0} />
          <YAxis allowDecimals={false} {...axisProps} width={40} />
          <Tooltip cursor={{ fill: 'rgba(10,124,232,0.05)' }} content={(p) => <ChartTooltip {...p} />} />
          <Bar dataKey="count" name={label} fill={color} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            <LabelList dataKey="count" position="top" style={{ fill: INK, fontSize: 12, fontWeight: 600 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
