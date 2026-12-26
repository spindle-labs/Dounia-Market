import type { Metadata } from 'next'
import { Suspense } from 'react'
import { SellerFilePage } from '@/components/seller-file/seller-file-page'

export const metadata: Metadata = {
  title: 'Vendre sur Dounia Market',
  description:
    "Vendez au Tchad comme particulier, comme vendeur vérifié ou au nom de votre entreprise. Ce qu'il faut fournir, et comment suivre votre dossier.",
}

export default function BecomeSellerPage() {
  return (
    <Suspense fallback={null}>
      <SellerFilePage />
    </Suspense>
  )
}
