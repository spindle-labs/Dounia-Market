import type { Metadata } from 'next'
import Link from 'next/link'
import {
  CameraMediaIcon,
  PasswordPinIcon,
  ShieldProtectionIcon,
  CartIcon,
  StatusSuccessIcon,
} from '@/components/icons'
import { Button } from '@/components/ui/button'

export const metadata: Metadata = {
  title: 'Comment ça marche',
  description:
    "De l'annonce à la remise : comment acheter sur Dounia Market, et quand le vendeur est payé.",
}

const STEPS = [
  {
    icon: CameraMediaIcon,
    title: "Trouvez l'article",
    desc: "Cherchez par catégorie, par ville ou par prix. Chaque annonce montre les photos, l'état et les façons de recevoir l'article.",
  },
  {
    icon: CartIcon,
    title: 'Choisissez la quantité',
    desc: "Touchez Acheter maintenant, ou remplissez votre panier. Une question ? Lisez d'abord celles des autres acheteurs, sous l'annonce, ou posez la vôtre.",
  },
  {
    icon: ShieldProtectionIcon,
    title: 'Commandez',
    desc: "Choisissez comment recevoir l'article et comment payer. Si vous payez d'avance, nous gardons l'argent jusqu'à la remise.",
  },
  {
    icon: PasswordPinIcon,
    title: "Vérifiez, puis donnez votre code PIN",
    desc: "Regardez l'article avant tout. S'il vous convient, donnez au vendeur ou au livreur votre code à 6 chiffres.",
  },
  {
    icon: StatusSuccessIcon,
    title: 'Le vendeur est payé',
    desc: "L'argent arrive sur son solde dès que le code est validé. En cas de problème, ouvrez un litige avant de donner le code : tout reste bloqué.",
  },
]

export default function CommentCaMarchePage() {
  return (
    <div className="container-page py-8 md:py-12">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="border-b border-border pb-6">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            Comment ça marche
          </h1>
          <p className="mt-2.5 max-w-[65ch] text-sm leading-relaxed text-muted-foreground sm:text-base">
            Le vendeur est payé quand vous avez l&apos;article en main, pas avant.
          </p>
        </div>

        <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {STEPS.map(({ icon: Icon, title, desc }) => (
            <li key={title} className="grid gap-4 p-5 sm:grid-cols-[auto_1fr] sm:items-start sm:gap-5 sm:p-6">
              <Icon size={28} accent="var(--accent)" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold tracking-[-0.015em] text-foreground">
                  {title}
                </h2>
                <p className="mt-1 max-w-[65ch] text-sm leading-relaxed text-muted-foreground">
                  {desc}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-[-0.015em]">
              Vous avez quelque chose à vendre ?
            </h2>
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
