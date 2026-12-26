import type { PaperReason, SellerAnswers, SellerFile, SellerFileKind, SellerFileStatus, SellerPaperKind } from './types'

/** Every answer of a seller file, named as the server names it. */
export type Ask =
  | 'person.first_name'
  | 'person.last_name'
  | 'person.birth_date'
  | 'person.phone'
  | 'person.city'
  | 'person.district'
  | 'identity.type'
  | 'identity.number'
  | 'identity.expires_on'
  | 'business.legal_name'
  | 'business.legal_form'
  | 'business.role'
  | 'business.trade_register'
  | 'business.tax_number'
  | 'business.address'
  | 'shop.name'
  | 'shop.categories'
  | 'shop.description'
  | 'payout.provider'
  | 'payout.phone'
  | 'payout.holder'

export type Draft = Record<Ask, string>

export const ASK_LABELS: Record<Ask, string> = {
  'person.first_name': 'Prénom',
  'person.last_name': 'Nom de famille',
  'person.birth_date': 'Date de naissance',
  'person.phone': 'Téléphone',
  'person.city': 'Ville',
  'person.district': 'Quartier',
  'identity.type': 'Type de pièce',
  'identity.number': 'Numéro de la pièce',
  'identity.expires_on': "Valable jusqu'au",
  'business.legal_name': "Nom de l'entreprise",
  'business.legal_form': 'Forme juridique',
  'business.role': 'Votre rôle',
  'business.trade_register': 'Numéro RCCM',
  'business.tax_number': 'Numéro NIF',
  'business.address': "Adresse de l'entreprise",
  'shop.name': 'Nom de la boutique',
  'shop.categories': 'Ce que vous vendez',
  'shop.description': 'Présentation',
  'payout.provider': 'Service',
  'payout.phone': 'Numéro du compte',
  'payout.holder': 'Nom enregistré sur le compte',
}

export const OPTIONAL = new Set<Ask>(['person.district', 'shop.description'])

export const CHOICES: Partial<Record<Ask, { value: string; label: string }[]>> = {
  'identity.type': [
    { value: 'national_id', label: "Carte nationale d'identité" },
    { value: 'passport', label: 'Passeport' },
    { value: 'driver_licence', label: 'Permis de conduire' },
    { value: 'residence_permit', label: 'Carte de séjour' },
  ],
  'business.legal_form': [
    { value: 'sole_trader', label: 'Établissement individuel' },
    { value: 'sarl', label: 'SARL' },
    { value: 'sarlu', label: 'SARLU' },
    { value: 'sa', label: 'SA' },
    { value: 'sas', label: 'SAS' },
    { value: 'gie', label: 'GIE' },
    { value: 'cooperative', label: 'Coopérative' },
    { value: 'association', label: 'Association' },
    { value: 'other', label: 'Autre forme' },
  ],
  'business.role': [
    { value: 'owner', label: 'Propriétaire' },
    { value: 'manager', label: 'Gérant ou directeur' },
    { value: 'representative', label: 'Représentant désigné' },
  ],
  'payout.provider': [
    { value: 'airtel_money', label: 'Airtel Money' },
    { value: 'moov_money', label: 'Moov Money' },
  ],
}

export function choiceLabel(ask: Ask, value: string): string {
  return CHOICES[ask]?.find((c) => c.value === value)?.label ?? value
}

export const MOST_CATEGORIES = 5

export type Chapter = 'vous' | 'piece' | 'photos' | 'entreprise' | 'boutique' | 'versements' | 'envoi'

export const CHAPTER_LABELS: Record<Chapter, string> = {
  vous: 'Vous',
  piece: "Pièce d'identité",
  photos: 'Photos',
  entreprise: 'Entreprise',
  boutique: 'Boutique',
  versements: 'Versements',
  envoi: 'Vérification',
}

export function chaptersOf(kind: SellerFileKind): Chapter[] {
  if (kind === 'individual') return ['vous', 'boutique', 'envoi']
  if (kind === 'verified') return ['vous', 'piece', 'photos', 'boutique', 'versements', 'envoi']
  return ['vous', 'piece', 'photos', 'entreprise', 'boutique', 'versements', 'envoi']
}

export function asksOf(chapter: Chapter, kind: SellerFileKind): Ask[] {
  switch (chapter) {
    case 'vous':
      return [
        'person.first_name',
        'person.last_name',
        // A private person is not asked for a date of birth.
        ...(kind === 'individual' ? [] : (['person.birth_date'] as const)),
        'person.phone',
        'person.city',
        'person.district',
      ]
    case 'piece':
      return ['identity.type', 'identity.number', 'identity.expires_on']
    case 'entreprise':
      return [
        'business.legal_name',
        'business.legal_form',
        'business.role',
        'business.trade_register',
        'business.tax_number',
        'business.address',
      ]
    case 'boutique':
      return ['shop.name', 'shop.categories', 'shop.description']
    case 'versements':
      return ['payout.provider', 'payout.phone', 'payout.holder']
    default:
      return []
  }
}

const COMPANY_PAPERS: SellerPaperKind[] = ['trade_register', 'tax_certificate']

export function papersOf(chapter: Chapter, file: SellerFile): SellerPaperKind[] {
  if (chapter === 'photos') return file.needed_papers.filter((k) => !COMPANY_PAPERS.includes(k))
  if (chapter === 'entreprise') return file.needed_papers.filter((k) => COMPANY_PAPERS.includes(k))
  return []
}

/**
 * What a chapter still waits for: missing answers and photos, then the answers the reviewer wants corrected.
 * The server lists those until the file is sent again: the caller tells which chapters were gone through since.
 */
export function leftIn(chapter: Chapter, file: SellerFile, corrected = false): string[] {
  const asks: string[] = asksOf(chapter, file.kind)
  const papers = papersOf(chapter, file).map((kind) => `paper.${kind}`)
  return [
    ...file.missing.filter((name) => asks.includes(name) || papers.includes(name)),
    ...(corrected ? [] : file.to_fix.filter((name) => asks.includes(name) && !file.missing.includes(name))),
  ]
}

const FLAT = 'Posez-la à plat. Les quatre coins et toutes les lignes doivent se voir.'

export const PAPER_LABELS: Record<SellerPaperKind, { title: string; hint: string }> = {
  id_front: { title: 'Le recto de la pièce', hint: FLAT },
  id_back: { title: 'Le verso de la pièce', hint: FLAT },
  selfie: {
    title: 'Vous, avec la pièce',
    hint: 'Tenez-la à côté de votre visage, sans lunettes de soleil ni casquette. Elle doit rester lisible.',
  },
  trade_register: { title: "L'extrait RCCM", hint: 'Toute la page, avec le cachet.' },
  tax_certificate: { title: "L'attestation NIF", hint: 'Toute la page, avec le numéro.' },
}

export function paperTitle(kind: SellerPaperKind, identity: string): string {
  if (kind === 'id_front' && identity === 'passport') return 'La page du passeport avec votre photo'
  return PAPER_LABELS[kind].title
}

export const PAPER_REASONS: Record<PaperReason, { asked: string; told: string }> = {
  unreadable: { asked: 'Illisible', told: "On n'arrive pas à la lire. Reprenez-la à la lumière du jour." },
  expired: { asked: 'Périmée', told: "Cette pièce n'est plus valable. Il en faut une autre." },
  mismatch: { asked: 'Ne correspond pas aux réponses', told: 'Elle ne correspond pas à vos réponses.' },
  incomplete: { asked: 'Coupée ou incomplète', told: 'Il manque une partie du document.' },
  wrong_paper: { asked: 'Mauvais document', told: "Ce n'est pas le document demandé." },
  other: { asked: 'Autre raison', told: 'Lisez le message de notre équipe.' },
}

/** What somebody asks to be. The badge comes with the answer. */
export const KIND_LABELS: Record<SellerFileKind, string> = {
  individual: 'Particulier',
  verified: 'Vendeur à son nom',
  business: 'Entreprise',
}

export const FILE_STATUS_LABELS: Record<SellerFileStatus, string> = {
  draft: 'Dossier commencé',
  submitted: 'Dossier envoyé',
  in_review: 'Examen commencé',
  changes_requested: 'Corrections demandées',
  approved: 'Dossier accepté',
  rejected: 'Dossier non accepté',
  withdrawn: 'Dossier retiré',
  revoked: 'Badge retiré',
}

/** 1990-03-24 becomes 24/03/1990. */
export function shownDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

/** 24/03/1990 becomes 1990-03-24. Null when there is no such day. */
export function dateOf(written: string): string | null {
  const digits = written.replace(/\D/g, '')
  if (digits.length !== 8) return null
  const day = Number(digits.slice(0, 2))
  const month = Number(digits.slice(2, 4))
  const year = Number(digits.slice(4))
  const date = new Date(Date.UTC(year, month - 1, day))
  if (year < 1000 || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null
  return date.toISOString().slice(0, 10)
}

/** Puts the bars of a date while it is typed. */
export function maskDate(typed: string): string {
  const digits = typed.replace(/\D/g, '').slice(0, 8)
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/')
}

const DATES = new Set<Ask>(['person.birth_date', 'identity.expires_on'])
const PHONES = new Set<Ask>(['person.phone', 'payout.phone'])

export function draftOf(answers: SellerAnswers): Draft {
  const { person, identity, business, shop, payout } = answers
  return {
    'person.first_name': person.first_name,
    'person.last_name': person.last_name,
    'person.birth_date': shownDate(person.birth_date),
    'person.phone': shownPhone(person.phone),
    'person.city': person.city,
    'person.district': person.district,
    'identity.type': identity.type,
    'identity.number': identity.number,
    'identity.expires_on': shownDate(identity.expires_on),
    'business.legal_name': business.legal_name,
    'business.legal_form': business.legal_form,
    'business.role': business.role,
    'business.trade_register': business.trade_register,
    'business.tax_number': business.tax_number,
    'business.address': business.address,
    'shop.name': shop.name,
    'shop.categories': shop.categories.join(' '),
    'shop.description': shop.description,
    'payout.provider': payout.provider,
    'payout.phone': shownPhone(payout.phone),
    'payout.holder': payout.holder,
  }
}

/** The sections of a chapter, complete: the server replaces a section as a whole. */
export function sectionOf(chapter: Chapter, d: Draft): Partial<SellerAnswers> {
  const date = (ask: Ask) => dateOf(d[ask]) ?? ''
  switch (chapter) {
    case 'vous':
      return {
        person: {
          first_name: d['person.first_name'],
          last_name: d['person.last_name'],
          birth_date: date('person.birth_date'),
          phone: d['person.phone'],
          city: d['person.city'],
          district: d['person.district'],
        },
      }
    case 'piece':
      return {
        identity: {
          type: d['identity.type'],
          number: d['identity.number'],
          expires_on: date('identity.expires_on'),
        },
      }
    case 'entreprise':
      return {
        business: {
          legal_name: d['business.legal_name'],
          legal_form: d['business.legal_form'],
          role: d['business.role'],
          trade_register: d['business.trade_register'],
          tax_number: d['business.tax_number'],
          address: d['business.address'],
        },
      }
    case 'boutique':
      return {
        shop: {
          name: d['shop.name'],
          description: d['shop.description'],
          categories: d['shop.categories'].split(' ').filter(Boolean),
        },
      }
    case 'versements':
      return {
        payout: { provider: d['payout.provider'], phone: d['payout.phone'], holder: d['payout.holder'] },
      }
    default:
      return {}
  }
}

/** Eight digits are a number of Chad, anything else starts with its country code. */
export function isPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '')
  if (value.trim().startsWith('+')) return digits.length >= 8 && digits.length <= 15
  return digits.length === 8
}

export function shownPhone(value: string): string {
  const m = /^\+235(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(value)
  return m ? `+235 ${m.slice(1).join(' ')}` : value
}

const NUMBER = /^[A-Za-z0-9][A-Za-z0-9 ./-]{2,38}[A-Za-z0-9]$/

const EMPTY: Partial<Record<Ask, string>> = {
  'person.first_name': 'Écrivez votre prénom.',
  'person.last_name': 'Écrivez votre nom de famille.',
  'business.legal_name': "Écrivez le nom de l'entreprise.",
  'business.address': "Écrivez l'adresse, le quartier et la ville.",
  'shop.name': 'Donnez un nom à votre boutique.',
  'shop.categories': 'Choisissez au moins une catégorie.',
  'payout.holder': 'Écrivez le nom enregistré sur ce compte.',
}

/** Null when the answer can be sent. */
export function problemOf(ask: Ask, value: string, today = new Date()): string | null {
  const written = value.trim()
  if (!written && OPTIONAL.has(ask)) return null
  if (DATES.has(ask)) {
    const date = dateOf(written)
    const birth = ask === 'person.birth_date'
    if (!date) return `Écrivez le jour, le mois et l'année, par exemple ${birth ? '24/03/1990' : '24/03/2031'}.`
    const limit = new Date(today)
    if (!birth) return date < limit.toISOString().slice(0, 10) ? "Cette pièce n'est plus valable. Choisissez-en une autre." : null
    limit.setUTCFullYear(limit.getUTCFullYear() - 18)
    if (date > limit.toISOString().slice(0, 10)) return 'Il faut avoir 18 ans pour vendre.'
    return Number(date.slice(0, 4)) < today.getUTCFullYear() - 120 ? "Vérifiez l'année." : null
  }
  if (PHONES.has(ask)) return isPhone(written) ? null : 'Écrivez les 8 chiffres du numéro.'
  if (ask === 'identity.number' || ask === 'business.trade_register' || ask === 'business.tax_number') {
    if (!written) return 'Écrivez ce numéro.'
    return NUMBER.test(written) ? null : 'Vérifiez ce numéro : des chiffres, des lettres, des tirets et des barres.'
  }
  return written ? null : (EMPTY[ask] ?? 'Choisissez une réponse.')
}

/** Which answer the server refused, when it says so. Its words are for developers, ours are in error-messages. */
export function refusedAsk(detail?: string): Ask | null {
  const name = detail?.match(/^[a-z]+\.[a-z_]+/)?.[0]
  return name && name in ASK_LABELS ? (name as Ask) : null
}
