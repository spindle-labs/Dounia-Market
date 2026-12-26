import type { Metadata } from 'next'
import { Suspense } from 'react'
import { RegisterSteps } from '@/components/shop/register-steps'

export const metadata: Metadata = {
  title: 'Créer un compte',
  description: 'Ouvrez un compte pour acheter et vendre au Tchad, comme particulier ou comme professionnel.',
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterSteps />
    </Suspense>
  )
}
