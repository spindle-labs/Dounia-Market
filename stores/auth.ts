import { create } from 'zustand'
import { v2Auth, v2Sellers, V2ApiError } from '@/lib/v2/client'
import type {
  LoginRequestBody,
  OTPSendResult,
  OtpSendRequestBody,
  OtpVerifyRequestBody,
  SellerMeResponse,
  UpdateMeRequestBody,
  User,
} from '@/lib/v2/types'
import { useCart } from './cart'
import { useFavorites } from './favorites'
import { useNotifications } from './notifications'

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'guest'

export interface AuthActionResult {
  success: boolean
  user?: User
  roles?: string[]
  error?: string
}

interface AuthState {
  user: User | null
  seller: SellerMeResponse | null
  status: AuthStatus
  error: string | null
  hasRole: (role: string) => boolean
  isSeller: () => boolean
  isAdmin: () => boolean
  primaryRole: () => 'super_admin' | 'admin' | 'seller' | 'buyer'
  checkSession: (force?: boolean) => Promise<void>
  refreshSeller: () => Promise<SellerMeResponse | null>
  login: (input: LoginRequestBody) => Promise<AuthActionResult>
  sendOtp: (input: OtpSendRequestBody) => Promise<{ success: boolean; data?: OTPSendResult; error?: string }>
  verifyOtp: (input: OtpVerifyRequestBody) => Promise<AuthActionResult>
  logout: () => Promise<void>
  logoutAll: () => Promise<{ success: boolean; revokedCount?: number; error?: string }>
  updateProfile: (input: UpdateMeRequestBody) => Promise<{ success: boolean; user?: User; error?: string }>
}

function normalizeRoles(user: User | null): string[] {
  return Array.isArray(user?.roles) ? user.roles : []
}

async function hydrateAuthenticatedSideEffects(refreshSeller: () => Promise<SellerMeResponse | null>) {
  await Promise.allSettled([
    refreshSeller(),
    useCart.getState().syncWithServer(true),
    useFavorites.getState().syncWithServer(true),
  ])
  useNotifications.getState().connect()
}

const SIGN_IN_ERRORS: Record<number, string> = {
  401: 'Identifiants incorrects.',
  403: "Ce compte n'est pas actif. Contactez le support.",
  429: "Trop d'essais. Réessayez dans 15 minutes.",
}

const CODE_ERRORS: Record<number, string> = {
  429: 'Un code vient déjà de vous être envoyé. Patientez avant de réessayer.',
  503: "L'envoi de codes n'est pas encore disponible. Utilisez un mot de passe.",
}

const VERIFY_ERRORS: Record<number, string> = {
  401: 'Code incorrect ou expiré.',
  403: "Ce compte n'est pas actif. Contactez le support.",
  429: "Trop d'essais. Demandez un nouveau code.",
}

function authErrorMessage(err: unknown, messages: Record<number, string>, fallback: string): string {
  if (!(err instanceof V2ApiError)) return err instanceof Error ? err.message : fallback
  return messages[err.status] ?? err.message
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  seller: null,
  status: 'idle',
  error: null,

  hasRole: (role) => normalizeRoles(get().user).includes(role),

  isSeller: () => {
    const roles = normalizeRoles(get().user)
    return roles.includes('seller') || get().seller !== null
  },

  isAdmin: () => {
    const roles = normalizeRoles(get().user)
    return roles.includes('admin') || roles.includes('super_admin')
  },

  primaryRole: () => {
    const roles = normalizeRoles(get().user)
    if (roles.includes('super_admin')) return 'super_admin'
    if (roles.includes('admin')) return 'admin'
    if (roles.includes('seller') || get().seller !== null) return 'seller'
    return 'buyer'
  },

  refreshSeller: async () => {
    if (!get().user) {
      set({ seller: null })
      return null
    }
    try {
      const seller = await v2Sellers.me()
      set({ seller })
      return seller
    } catch (err) {
      if (err instanceof V2ApiError && (err.status === 404 || err.status === 403)) {
        set({ seller: null })
        return null
      }
      return get().seller
    }
  },

  checkSession: async (force = false) => {
    if (!force && (get().status === 'authenticated' || get().status === 'loading')) return
    set({ status: 'loading', error: null })
    try {
      const session = await v2Auth.session()
      if (!session.authenticated || !session.user) {
        set({ user: null, seller: null, status: 'guest', error: null })
        await useCart.getState().syncWithServer(false)
        await useFavorites.getState().syncWithServer(false)
        useNotifications.getState().disconnect()
        return
      }
      set({ user: session.user, status: 'authenticated', error: null })
      await hydrateAuthenticatedSideEffects(get().refreshSeller)
    } catch (err) {
      if (err instanceof V2ApiError && err.status === 401) {
        set({ user: null, seller: null, status: 'guest', error: null })
        await useCart.getState().syncWithServer(false)
        await useFavorites.getState().syncWithServer(false)
        useNotifications.getState().disconnect()
        return
      }
      const message = err instanceof V2ApiError ? err.message : 'Erreur de session.'
      set({ user: null, seller: null, status: 'guest', error: message })
      useNotifications.getState().disconnect()
    }
  },

  login: async (input) => {
    set({ error: null })
    try {
      const res = await v2Auth.login(input)
      set({ user: res.user, status: 'authenticated', error: null })
      await hydrateAuthenticatedSideEffects(get().refreshSeller)
      return { success: true, user: res.user, roles: normalizeRoles(res.user) }
    } catch (err) {
      const message = authErrorMessage(err, SIGN_IN_ERRORS, 'Connexion impossible.')
      set({ error: message })
      return { success: false, error: message }
    }
  },

  sendOtp: async (input) => {
    set({ error: null })
    try {
      const data = await v2Auth.sendOtp(input)
      return { success: true, data }
    } catch (err) {
      const message = authErrorMessage(err, CODE_ERRORS, 'Envoi du code impossible.')
      set({ error: message })
      return { success: false, error: message }
    }
  },

  verifyOtp: async (input) => {
    set({ error: null })
    try {
      const res = await v2Auth.verifyOtp(input)
      set({ user: res.user, status: 'authenticated', error: null })
      await hydrateAuthenticatedSideEffects(get().refreshSeller)
      return { success: true, user: res.user, roles: normalizeRoles(res.user) }
    } catch (err) {
      const message = authErrorMessage(err, VERIFY_ERRORS, 'Vérification du code impossible.')
      set({ error: message })
      return { success: false, error: message }
    }
  },

  logout: async () => {
    try {
      await v2Auth.logout()
    } catch {
      // BFF always clears the HttpOnly cookie; clear local state regardless.
    } finally {
      useNotifications.getState().disconnect()
      useCart.getState().resetToGuest()
      useFavorites.getState().resetToGuest()
      set({ user: null, seller: null, status: 'guest', error: null })
    }
  },

  logoutAll: async () => {
    set({ error: null })
    try {
      const res = await v2Auth.logoutAll()
      useNotifications.getState().disconnect()
      useCart.getState().resetToGuest()
      useFavorites.getState().resetToGuest()
      set({ user: null, seller: null, status: 'guest', error: null })
      return { success: true, revokedCount: res.revoked_count }
    } catch (err) {
      const message = err instanceof V2ApiError ? err.message : 'Déconnexion des autres appareils impossible.'
      set({ error: message })
      return { success: false, error: message }
    }
  },

  updateProfile: async (input) => {
    if (!get().user) return { success: false, error: "Vous n'êtes pas connecté." }
    set({ error: null })
    try {
      const user = await v2Auth.updateMe(input)
      set({ user, error: null })
      return { success: true, user }
    } catch (err) {
      const message = err instanceof V2ApiError ? err.message : 'Mise à jour impossible.'
      set({ error: message })
      return { success: false, error: message }
    }
  },
}))
