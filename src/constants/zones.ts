// Canonical zone strings shared by customers and drivers.
// These exact values are stored on `rides.zone` and matched in
// getOpenRidesForDriver, so customer and driver MUST use the same strings.
export const ZONES: string[] = [
  'Zone 1 – Douala',
  'Zone 2 – Akwa',
  'Zone 3 – Bonamoussadi',
  'Zone 4 – Deido',
];

// Normalize any stored/legacy zone (e.g. hyphen vs en-dash variants) to the
// canonical entry by its zone number, falling back to the first zone.
export function canonicalZone(zone?: string | null): string {
  if (!zone) return ZONES[0];
  const num = zone.match(/Zone\s*(\d)/)?.[1];
  return ZONES.find(z => z.startsWith(`Zone ${num} `)) ?? ZONES[0];
}
