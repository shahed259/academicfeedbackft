/** Chart tokens — categorical order is fixed (validated for CVD separation). */
export const SERIES = ['#0a7ce8', '#f26b21', '#14a3b8', '#7a5af8'] as const
export const GRID = '#e8edf3'
export const AXIS_TEXT = '#5b677a'
export const INK = '#0f1b2d'

export const axisProps = {
  tick: { fill: AXIS_TEXT, fontSize: 12 },
  tickLine: false,
  axisLine: { stroke: GRID },
} as const
