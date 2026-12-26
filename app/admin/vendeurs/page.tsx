'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { PageHeader } from '@/components/admin/admin-kit'
import { SellerFileReview } from '@/components/admin/seller-file-review'
import { SellerFiles } from '@/components/admin/seller-files'
import { SellerList } from '@/components/admin/seller-list'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export default function AdminSellersPage() {
  return (
    <Suspense fallback={null}>
      <Sellers />
    </Suspense>
  )
}

function Sellers() {
  const file = useSearchParams().get('dossier')
  if (file) return <SellerFileReview key={file} id={file} />
  return (
    <div>
      <PageHeader title="Vendeurs" subtitle="Les dossiers à examiner, et tous les vendeurs." />
      <Tabs defaultValue="files">
        <TabsList className="mb-4">
          <TabsTrigger value="files">Dossiers</TabsTrigger>
          <TabsTrigger value="all">Tous les vendeurs</TabsTrigger>
        </TabsList>
        <TabsContent value="files">
          <SellerFiles />
        </TabsContent>
        <TabsContent value="all">
          <SellerList />
        </TabsContent>
      </Tabs>
    </div>
  )
}
