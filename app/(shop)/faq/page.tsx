import type { Metadata } from 'next'
import Link from 'next/link'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'

export const metadata: Metadata = {
  title: 'FAQ',
  description:
    "Payer, être livré, annuler ou vendre sur Dounia Market : les réponses aux questions fréquentes.",
}

const FAQ = [
  {
    q: 'Comment payer ?',
    a: "Les modes disponibles s'affichent au moment de commander : espèces à la remise, transfert ou paiement Mobile Money selon le cas. Pour un transfert, la page de la commande vous dit où envoyer l'argent. Recopiez ensuite la référence du message de confirmation.",
  },
  {
    q: 'À quoi sert le code PIN ?',
    a: "C'est votre protection. Le vendeur est payé quand vous lui donnez ce code à 6 chiffres. Vérifiez l'article d'abord, et ne donnez jamais le code par téléphone.",
  },
  {
    q: "L'article n'arrive pas, ou il est abîmé. Que faire ?",
    a: "Ne donnez pas votre code PIN et ouvrez un litige depuis la page de la commande. L'argent reste bloqué, notre équipe examine la situation, puis vous rembourse ou paie le vendeur. Ne tardez pas : une livraison locale est considérée comme reçue 3 jours après son départ, un colis 7 jours après son envoi.",
  },
  {
    q: 'Puis-je annuler ma commande ?',
    a: "Oui, tant que le vendeur ne l'a pas envoyée. Si vous aviez déjà payé, nous vous remboursons.",
  },
  {
    q: 'Puis-je rendre un article déjà reçu ?',
    a: "Oui, pendant 7 jours après la remise. Demandez le retour depuis la page de la commande et expliquez pourquoi. Si le vendeur accepte, rendez-lui l'article : vous êtes remboursé dès qu'il l'a récupéré. S'il refuse et que vous n'êtes pas d'accord, écrivez-nous.",
  },
  {
    q: 'Dois-je discuter avec le vendeur avant de commander ?',
    a: "Non. Choisissez la quantité, touchez Acheter maintenant et confirmez. Vous pouvez poser une question sous l'annonce ou écrire au vendeur si quelque chose n'est pas clair, mais ce n'est jamais obligatoire.",
  },
  {
    q: "Est-ce moins cher si j'en prends plusieurs ?",
    a: "Oui, quand l'annonce montre un Prix par quantité. Le prix de l'unité baisse tout seul dès que vous atteignez la quantité indiquée, toutes tailles et couleurs confondues.",
  },
  {
    q: 'Puis-je proposer mon prix ?',
    a: "Seulement si le vendeur l'accepte pour cette annonce : vous voyez alors Proposer un prix sous les boutons. S'il est d'accord, l'article se met dans votre panier à ce prix.",
  },
  {
    q: 'Une promotion est-elle une vraie baisse ?',
    a: "Le prix barré est celui que le vendeur demandait depuis au moins 7 jours. Après une promotion, il faut attendre 7 jours avant d'en lancer une autre.",
  },
  {
    q: 'Comment vendre ?',
    a: 'Ouvrez votre espace vendeur depuis Déposer une annonce : c’est gratuit et immédiat. Ajoutez des photos, un prix et votre ville, puis publiez.',
  },
  {
    q: 'Combien coûte la vente ?',
    a: "Publier est gratuit. Quand l'article est vendu, Dounia Market garde 5 % de son prix. Les frais de livraison vous reviennent en entier.",
  },
  {
    q: "Quand le vendeur reçoit-il son argent ?",
    a: "Dès que l'acheteur donne son code PIN ou confirme la réception, l'argent arrive sur le solde du vendeur. Il demande ensuite un retrait vers Airtel Money, Moov Money ou un compte bancaire.",
  },
  {
    q: 'Je vends : puis-je confier le colis à un livreur ?',
    a: "Oui. Sur la page de la vente, choisissez Confier à un livreur et envoyez-lui le lien. Il se connecte, voit l'adresse et le montant à encaisser, puis saisit le code PIN de l'acheteur. Vous pouvez reprendre la livraison tant qu'elle n'est pas terminée. Sa course et l'argent encaissé se règlent directement entre vous.",
  },
  {
    q: 'Que veut dire vendeur vérifié ?',
    a: "Notre équipe a contrôlé sa pièce d'identité, et les documents de son entreprise s'il vend en son nom. C'est facultatif : un vendeur sans badge peut être tout aussi sérieux, regardez aussi ses avis.",
  },
  {
    q: 'Comment faire vérifier mon compte ?',
    a: "Ouvrez un dossier depuis la page Vendre : vos réponses, une photo de votre pièce d'identité, une photo de vous avec elle, et le compte où vous payer. Une entreprise ajoute son RCCM et son NIF. Vous suivez ensuite chaque étape au même endroit, et vous pouvez vendre pendant ce temps.",
  },
]

export default function FaqPage() {
  return (
    <div className="container-page py-12 md:py-16">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
          Questions fréquentes
        </h1>

        <Accordion type="single" collapsible className="mt-10 divide-y divide-border border-y border-border">
          {FAQ.map((item, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="border-0">
              <AccordionTrigger className="py-5 text-left text-[15px] font-semibold text-foreground hover:no-underline">
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="pb-5 text-sm leading-relaxed text-muted-foreground">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        <p className="mt-8 text-sm text-muted-foreground">
          Une autre question ?{' '}
          <Link href="/contact" className="font-semibold text-accent hover:underline">
            Écrivez-nous
          </Link>
          .
        </p>
      </div>
    </div>
  )
}
