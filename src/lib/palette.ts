const POT_COLOR_COUNT = 8

/** A colour for each pot, fixed by the order pots were created. For marks, never text. */
export function potColorMap(pots: { id: number }[]): Map<number, string> {
  return new Map(
    [...pots]
      .sort((a, b) => a.id - b.id)
      .map((p, i) => [p.id, i < POT_COLOR_COUNT ? `var(--pot-${i + 1})` : 'var(--pot-other)']),
  )
}
