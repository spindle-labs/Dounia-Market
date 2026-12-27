'use client'

import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/stores/auth'
import { EmptyList } from './empty-list'

/** Shows its content to people who are signed in, and the way there to the others. */
export function SignInFirst({ next, children }: { next: string; children: React.ReactNode }) {
  const status = useAuth((s) => s.status)
  if (status === 'authenticated') return children
  if (status === 'guest') {
    return (
      <EmptyList
        title="Connectez-vous"
        text="Vos boutiques et vos alertes sont liées à votre compte."
        href={`/auth/login?next=${encodeURIComponent(next)}`}
        action="Se connecter"
      />
    )
  }
  return <Skeleton className="h-40 rounded-2xl" />
}
