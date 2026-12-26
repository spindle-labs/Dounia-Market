import type { CurrencyCode } from './types'

export const DEFAULT_CURRENCY: CurrencyCode = 'XAF'

export interface CurrencyMeta {
  code: CurrencyCode
  label: string
  scale: 0 | 2
  locale: string
  suffix?: string
  prefix?: string
}

export const CURRENCY_META: Record<CurrencyCode, CurrencyMeta> = {
  XAF: { code: 'XAF', label: 'FCFA', scale: 0, locale: 'fr-FR', suffix: ' FCFA' },
  XOF: { code: 'XOF', label: 'FCFA', scale: 0, locale: 'fr-FR', suffix: ' FCFA' },
  EUR: { code: 'EUR', label: 'EUR', scale: 2, locale: 'fr-FR', suffix: ' EUR' },
  USD: { code: 'USD', label: 'USD', scale: 2, locale: 'en-US', prefix: '$' },
  CAD: { code: 'CAD', label: 'CAD', scale: 2, locale: 'fr-CA', suffix: ' $CA' },
}

export const SUPPORTED_CURRENCIES: readonly CurrencyCode[] = ['XAF', 'XOF', 'EUR', 'USD', 'CAD']

export function isSupportedCurrency(value: string): value is CurrencyCode {
  return value in CURRENCY_META
}

export function getCurrencyScale(currency: CurrencyCode): 0 | 2 {
  const meta = CURRENCY_META[currency]
  if (!meta) {
    throw new RangeError(`Unsupported currency: ${currency}`)
  }
  return meta.scale
}

export function isZeroDecimalCurrency(currency: CurrencyCode): boolean {
  return getCurrencyScale(currency) === 0
}

const ZERO = BigInt(0)
const ONE = BigInt(1)
const NEG_ONE = BigInt(-1)
const HUNDRED = BigInt(100)

function assertSafeIntegerAmount(amountMinor: number): bigint {
  if (!Number.isFinite(amountMinor) || !Number.isInteger(amountMinor)) {
    throw new RangeError(`Minor amount must be an integer, received: ${amountMinor}`)
  }
  return BigInt(amountMinor)
}

function formatGroupedInteger(value: bigint, locale: string): string {
  const raw = value.toString()
  if (locale.startsWith('en')) {
    return raw.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  }
  return raw.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f')
}

/**
 * Formats integer minor units without floating-point division.
 * XAF and XOF have scale 0 (never divided by 100).
 * EUR, USD, and CAD have scale 2.
 */
export function formatMinor(amountMinor: number, currency: CurrencyCode = DEFAULT_CURRENCY): string {
  const meta = CURRENCY_META[currency]
  if (!meta) {
    throw new RangeError(`Unsupported currency: ${currency}`)
  }

  const total = assertSafeIntegerAmount(amountMinor)
  const negative = total < ZERO
  const abs = negative ? -total : total
  const sign = negative ? '-' : ''

  if (meta.scale === 0) {
    const intPart = formatGroupedInteger(abs, meta.locale)
    return `${sign}${intPart}${meta.suffix ?? ''}`
  }

  const major = abs / HUNDRED
  const frac = (abs % HUNDRED).toString().padStart(2, '0')
  const decimalSep = meta.locale.startsWith('en') ? '.' : ','
  const formattedNumber = `${formatGroupedInteger(major, meta.locale)}${decimalSep}${frac}`

  if (currency === 'EUR') {
    return `${sign}${formattedNumber}\u202f€`
  }
  if (meta.prefix) {
    return `${sign}${meta.prefix}${formattedNumber}`
  }
  return `${sign}${formattedNumber}${meta.suffix ?? ''}`
}

export function formatMinorOrDash(
  amountMinor: number | null | undefined,
  currency: CurrencyCode = DEFAULT_CURRENCY,
): string {
  if (amountMinor === null || amountMinor === undefined || !Number.isFinite(amountMinor)) {
    return '-'
  }
  return formatMinor(amountMinor, currency)
}

/**
 * Converts integer minor units into an editable decimal string for form inputs.
 */
export function minorToMajorInput(amountMinor: number, currency: CurrencyCode = DEFAULT_CURRENCY): string {
  const scale = getCurrencyScale(currency)
  const total = assertSafeIntegerAmount(amountMinor)
  const negative = total < ZERO
  const abs = negative ? -total : total
  const sign = negative ? '-' : ''

  if (scale === 0) {
    return `${sign}${abs.toString()}`
  }

  const major = abs / HUNDRED
  const frac = (abs % HUNDRED).toString().padStart(2, '0')
  return `${sign}${major.toString()}.${frac}`
}

/**
 * Parses a human-entered major-unit price into safe integer minor units using string parsing only.
 * Rejects decimal places on zero-decimal currencies (XAF, XOF) and >2 decimal places on EUR/USD/CAD.
 */
export function parseMajorToMinor(
  input: string | number,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  options?: { allowNegative?: boolean },
): number {
  const scale = getCurrencyScale(currency)
  const allowNegative = options?.allowNegative === true

  let raw = typeof input === 'number' ? String(input) : input
  raw = raw.trim().replace(/[\s\u00a0\u202f']/g, '')
  if (!raw) {
    throw new RangeError('Montant requis')
  }

  let negative = false
  if (raw.startsWith('-')) {
    if (!allowNegative) {
      throw new RangeError('Le montant ne peut pas être négatif')
    }
    negative = true
    raw = raw.slice(1)
  } else if (raw.startsWith('+')) {
    raw = raw.slice(1)
  }

  // Normalize comma decimal separator when unambiguous.
  const hasComma = raw.includes(',')
  const hasDot = raw.includes('.')
  if (hasComma && hasDot) {
    const lastComma = raw.lastIndexOf(',')
    const lastDot = raw.lastIndexOf('.')
    if (lastComma > lastDot) {
      raw = raw.replace(/\./g, '').replace(',', '.')
    } else {
      raw = raw.replace(/,/g, '')
    }
  } else if (hasComma) {
    const parts = raw.split(',')
    if (parts.length > 2) {
      throw new RangeError('Format de montant invalide')
    }
    raw = parts.join('.')
  }

  if (!/^\d+(?:\.\d+)?$/.test(raw)) {
    throw new RangeError('Format de montant invalide')
  }

  const [wholeStr, fracStr = ''] = raw.split('.')
  if (scale === 0) {
    if (fracStr && !/^0+$/.test(fracStr)) {
      throw new RangeError(`La devise ${currency} n'accepte pas de décimales`)
    }
    const result = BigInt(wholeStr) * (negative ? NEG_ONE : ONE)
    return toSafeNumber(result)
  }

  if (fracStr.length > scale) {
    throw new RangeError(`La devise ${currency} accepte au maximum ${scale} décimales`)
  }

  const paddedFrac = fracStr.padEnd(scale, '0')
  const result = (BigInt(wholeStr) * HUNDRED + BigInt(paddedFrac)) * (negative ? NEG_ONE : ONE)
  return toSafeNumber(result)
}

function toSafeNumber(value: bigint): number {
  const max = BigInt(Number.MAX_SAFE_INTEGER)
  const min = BigInt(Number.MIN_SAFE_INTEGER)
  if (value > max || value < min) {
    throw new RangeError('Ce montant est trop élevé')
  }
  return Number(value)
}

export function multiplyMinor(unitMinor: number, qty: number): number {
  const unit = assertSafeIntegerAmount(unitMinor)
  if (!Number.isInteger(qty) || qty < 0) {
    throw new RangeError(`Invalid quantity: ${qty}`)
  }
  return toSafeNumber(unit * BigInt(qty))
}

export function sumMinor(amounts: readonly number[]): number {
  let total = ZERO
  for (const amount of amounts) {
    total += assertSafeIntegerAmount(amount)
  }
  return toSafeNumber(total)
}

/** The server keeps an average of 4.5 stars as 45000. */
export function formatRatingFromBp(ratingAvgBp: number): string {
  if (!Number.isFinite(ratingAvgBp) || ratingAvgBp <= 0) return '0,0'
  const tenths = Math.round(ratingAvgBp / 1000)
  return `${Math.floor(tenths / 10)},${tenths % 10}`
}
