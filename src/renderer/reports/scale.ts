/** The top of the chart: the first round number (1, 2, 2.5 or 5 and zeros) that gives at most four steps. */
export function chartSteps(best: number): number[] {
  const size = 10 ** Math.floor(Math.log10(Math.max(best, 10)))
  const step = [0.25, 0.5, 1, 2, 2.5, 5].map((n) => n * size).find((s) => Number.isInteger(s) && s * 4 >= best) ?? size * 10
  return Array.from({ length: Math.max(1, Math.ceil(best / step)) }, (_, i) => (i + 1) * step)
}
