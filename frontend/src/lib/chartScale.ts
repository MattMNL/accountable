/** A chart's value axis in round steps, as Mockup C draws it. The step is 1, 2, 2.5, 5 or 10
 * times a power of ten, the first such number at or above `max / count`, and the axis ends at
 * the first step at or above `max`. With `integer`, the step is a whole number, for counts. */
export function niceScale(max: number, count: number, { integer = false } = {}): { top: number; ticks: number[] } {
  const raw = max / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const n = raw / power
  let step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * power
  if (integer) step = Math.max(1, Math.round(step))
  // Counted in steps, so that floating point never adds or drops a tick.
  const steps = Math.ceil(max / step - 1e-9)
  const tick = (i: number) => Number((i * step).toPrecision(12))
  return { top: tick(steps), ticks: Array.from({ length: steps + 1 }, (_, i) => tick(i)) }
}
