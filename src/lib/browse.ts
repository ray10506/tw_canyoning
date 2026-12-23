export const NZ_ENABLED = true

export function searchTypesFor(country: 'tw' | 'nz') {
  return country === 'nz'
    ? ['route', 'water', 'rainfall'] as const
    : ['route', 'hotSpring', 'water', 'rainfall'] as const
}

export function matchesBrowseType(type: unknown, mode: string, searchTypes: readonly string[] = ['route', 'hotSpring']): boolean {
  if (mode === 'hotSpring') return type === '野溪溫泉'
  if (mode === 'search') return (type === '溪降' && searchTypes.includes('route')) || (type === '野溪溫泉' && searchTypes.includes('hotSpring'))
  return type === '溪降'
}
