export const BASE_PRICES: Record<string, number> = {
  House: 140,
  Apartment: 110,
  Airbnb: 120,
  Office: 160,
}

export const EXTRA_BED_RATE = 20
export const EXTRA_BATH_RATE = 25

export function calculateQuote(type: string, beds: number, baths: number) {
  const base = BASE_PRICES[type] ?? 130
  const extraBeds = Math.max(0, beds - 1) * EXTRA_BED_RATE
  const extraBaths = Math.max(0, baths - 1) * EXTRA_BATH_RATE
  const total = base + extraBeds + extraBaths

  return {
    base,
    extraBeds,
    extraBaths,
    total,
  }
}