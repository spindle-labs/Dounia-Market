'use client'

import { useState } from 'react'
import Link from 'next/link'
import { BadgeCheck, Building2, User } from '@/components/icons'
import { BigChoice, NextButton, moveChoice } from '@/components/steps'
import type { SellerDesk, SellerFileKind } from '@/lib/v2/types'

const KINDS: { kind: SellerFileKind; icon: React.ReactNode; title: string; text: string; needs: string }[] = [
  {
    kind: 'individual',
    icon: <User className="size-6" aria-hidden="true" />,
    title: 'Comme particulier',
    text: 'Des articles à vous, de temps en temps.',
    needs: 'Rien à fournir, ouvert tout de suite.',
  },
  {
    kind: 'verified',
    icon: <BadgeCheck className="size-6 text-accent" aria-hidden="true" />,
    title: 'Comme vendeur vérifié',
    text: 'Vous vendez régulièrement à votre nom, avec le badge vert.',
    needs: "Pièce d'identité et compte Airtel Money ou Moov Money.",
  },
  {
    kind: 'business',
    icon: <Building2 className="size-6" aria-hidden="true" />,
    title: "Au nom d'une entreprise",
    text: "Vous vendez au nom d'une boutique ou d'une société déclarée.",
    needs: "Pièce d'identité, RCCM, NIF et compte de l'entreprise.",
  },
]

/** What an account may still ask for. */
function openTo(desk?: SellerDesk): typeof KINDS {
  if (!desk) return KINDS
  const level = desk.verification_status === 'verified' ? desk.tier : 0
  return KINDS.filter((k, tier) => (tier === 0 ? !desk.selling : tier > level))
}

export function StartFile({
  wanted,
  desk,
  busy,
  onStart,
}: {
  wanted: SellerFileKind | null
  desk?: SellerDesk
  busy?: boolean
  onStart: (kind: SellerFileKind) => void
}) {
  const kinds = openTo(desk)
  const [chosen, setChosen] = useState<SellerFileKind | null>(wanted)
  const [problem, setProblem] = useState<string | null>(null)
  const kind = kinds.find((k) => k.kind === chosen)?.kind ?? null

  if (kinds.length === 0) {
    return (
      <div className="container-page py-14">
        <div className="mx-auto max-w-xl">
          <h1 className="text-3xl font-semibold tracking-[-0.025em]">Votre compte est au complet</h1>
          <p className="mt-3 text-muted-foreground">
            Vous vendez déjà comme entreprise vérifiée. Il n&apos;y a rien d&apos;autre à demander.
          </p>
          <Link href="/vendeur" className="mt-6 inline-block font-semibold text-accent underline-offset-4 hover:underline">
            Aller à mon espace vendeur
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container-page py-8 md:py-16">
      <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] md:gap-20">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-balance md:text-[2.75rem] md:leading-[1.08]">
            {desk?.selling ? 'Faites vérifier votre compte' : 'Vendre sur Dounia Market'}
          </h1>
          <p className="mt-4 max-w-[46ch] leading-relaxed text-muted-foreground">
            {desk?.selling
              ? 'Le badge vert rassure les acheteurs. Vos annonces restent en ligne pendant ce temps.'
              : 'Ouvrir une boutique est gratuit. Dounia Market garde 5\u00a0% du prix de ce qui est vendu, et les frais de livraison vous reviennent en entier.'}
          </p>
          <p className="mt-6 hidden max-w-[46ch] border-t border-border pt-6 text-sm leading-relaxed text-muted-foreground md:block">
            Vos documents sont chiffrés. Seule notre équipe de vérification les ouvre, et ils sont supprimés 30 jours
            après sa réponse.
          </p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (kind) onStart(kind)
            else setProblem('Choisissez comment vous voulez vendre.')
          }}
          className="space-y-5"
        >
          <div role="radiogroup" aria-label="Comment voulez-vous vendre ?" className="space-y-3" onKeyDown={moveChoice}>
            {kinds.map((k) => (
              <BigChoice
                key={k.kind}
                icon={k.icon}
                title={k.title}
                text={k.text}
                needs={k.needs}
                chosen={kind === k.kind}
                onClick={() => {
                  setChosen(k.kind)
                  setProblem(null)
                }}
              />
            ))}
          </div>
          <NextButton busy={busy} problem={problem}>
            Continuer
          </NextButton>
          <p className="border-t border-border pt-5 text-sm leading-relaxed text-muted-foreground md:hidden">
            Vos documents sont chiffrés. Seule notre équipe de vérification les ouvre, et ils sont supprimés 30 jours
            après sa réponse.
          </p>
        </form>
      </div>
    </div>
  )
}
