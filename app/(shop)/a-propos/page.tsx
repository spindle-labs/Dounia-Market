import type { Metadata } from 'next'
import Link from 'next/link'
import {
  MerchantStoreIcon,
  ShieldProtectionIcon,
  PriceTagIcon,
} from '@/components/icons'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = {
  title: 'À propos',
  description:
    "Dounia Market permet d'acheter et de vendre au Tchad, entre particuliers et avec les boutiques.",
}

const PRINCIPLES = [
  {
    icon: MerchantStoreIcon,
    title: 'Tout le monde peut vendre',
    desc: 'Un téléphone que vous n’utilisez plus ou le stock entier de votre boutique : le compte est le même.',
  },
  {
    icon: PriceTagIcon,
    title: 'Le prix est clair',
    desc: "Le vendeur affiche son prix, et souvent un prix plus bas quand vous en prenez plusieurs. Vous commandez sans discuter.",
  },
  {
    icon: ShieldProtectionIcon,
    title: "L'argent attend la remise",
    desc: "Le vendeur est payé quand l'acheteur a vérifié l'article et donné son code PIN.",
  },
]

export default function AProposPage() {
  return (
    <div className="container-page py-8 md:py-12">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="border-b border-border pb-6">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            À propos de Dounia Market
          </h1>
          <p className="mt-2.5 max-w-[65ch] text-sm leading-relaxed text-muted-foreground sm:text-base">
            Le marché en ligne du Tchad, pour les particuliers et les commerçants.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 md:gap-8">
          <p className="text-sm leading-relaxed text-foreground/90 sm:text-[15px]">
            Acheter à quelqu&apos;un qu&apos;on ne connaît pas fait peur : et si l&apos;article n&apos;arrivait jamais ? Envoyer un article avant d&apos;être payé fait peur aussi. Dounia Market se place entre les deux. Nous gardons l&apos;argent, et nous le versons au vendeur quand l&apos;acheteur a son article.
          </p>
          <p className="text-sm leading-relaxed text-foreground/90 sm:text-[15px]">
            Vous pouvez chercher à N&apos;Djamena, Moundou, Sarh, Abéché ou ailleurs, commander au prix affiché ou poser une question au vendeur. Si quelque chose se passe mal, une personne de notre équipe lit votre message et tranche.
          </p>
        </div>

        <div className="grid divide-y divide-border overflow-hidden rounded-xl border border-border bg-card md:grid-cols-3 md:divide-x md:divide-y-0">
          {PRINCIPLES.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="p-5 sm:p-6">
              <Icon size={28} accent="var(--accent)" aria-hidden="true" />
              <h2 className="mt-4 text-base font-semibold tracking-[-0.015em] text-foreground">{title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.015em]">Prêt à commencer ?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Publier une annonce est gratuit.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button asChild className="h-9 rounded-lg bg-accent px-4 text-sm font-medium text-accent-foreground hover:bg-accent/90">
              <Link href="/devenir-vendeur">Déposer une annonce</Link>
            </Button>
            <Button asChild variant="outline" className="h-9 rounded-lg border-border bg-background px-4 text-sm">
              <Link href="/catalogue">Voir le catalogue</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
