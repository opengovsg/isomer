const HOLD_AT = 95
const SLOWDOWN_MS = 17_000

export const getSimulatedProgress = (elapsedMs: number): number => {
  const uneven = elapsedMs + 2_200 * Math.sin(elapsedMs / 2_600)
  return HOLD_AT * (1 - Math.exp(-uneven / SLOWDOWN_MS))
}
