// NZ data and APIs are retained for a future return; public browsing is Taiwan-only.
export const NZ_ENABLED = false

export function matchesBrowseType(type: unknown, mode: string, searchTypes: readonly string[] = ['route', 'hotSpring']): boolean {
  if (mode === 'hotSpring') return type === '野溪溫泉'
  if (mode === 'search') return (type === '溪降' && searchTypes.includes('route')) || (type === '野溪溫泉' && searchTypes.includes('hotSpring'))
  return type === '溪降'
}
