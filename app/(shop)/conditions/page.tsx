import type { Metadata } from 'next'
import { LegalPage, type LegalSection } from '@/components/shop/legal-page'

export const metadata: Metadata = {
  title: "Conditions d'utilisation",
  description: 'Les règles pour acheter et vendre sur Dounia Market.',
}

const SECTIONS: LegalSection[] = [
  {
    title: '1. Qui vend',
    body: [
      "Sur Dounia Market, les articles sont vendus par des particuliers et des boutiques. Le vendeur est celui qui est indiqué sur l'annonce : c'est avec lui que vous concluez la vente.",
      "Le badge vert veut dire que notre équipe a contrôlé la pièce d'identité du vendeur, et les documents de son entreprise s'il vend en son nom. Il ne garantit pas chaque article. Nous le retirons si les informations étaient fausses.",
      "Dounia Market reçoit le paiement, le garde jusqu'à la remise de l'article, puis le verse au vendeur. Notre équipe tranche aussi les litiges.",
    ],
  },
  {
    title: '2. Votre compte',
    body: [
      "Donnez des informations exactes et gardez votre mot de passe pour vous. Vous êtes responsable de ce qui est fait depuis votre compte.",
      "Il faut avoir 18 ans pour faire vérifier un compte vendeur.",
      'Nous pouvons suspendre un compte en cas de fraude, de menace ou de non-respect de ces règles.',
    ],
  },
  {
    title: '3. Les annonces',
    body: [
      "Le vendeur décrit l'article tel qu'il est, avec ses propres photos, et doit avoir le droit de le vendre. Les articles interdits par la loi, volés ou contrefaits sont refusés.",
      "Notre équipe peut retirer une annonce. Chacun peut en signaler une depuis sa page.",
    ],
  },
  {
    title: '4. Prix et paiement',
    body: [
      "Vous payez le prix de l'annonce, ou celui que le vendeur a accepté dans la messagerie, plus les frais de livraison qu'il a fixés. Le total s'affiche avant de confirmer.",
      "Les modes de paiement disponibles s'affichent au moment de commander. Un transfert doit arriver dans les 48 heures et un paiement en ligne dans les 30 minutes. Passé ce délai, la commande est annulée et les articles sont remis en vente.",
      "Si votre argent arrive trop tard et que l'article n'est plus disponible, nous vous remboursons.",
    ],
  },
  {
    title: '5. La remise et le code PIN',
    body: [
      "Chaque commande a un code PIN à 6 chiffres. Vérifiez l'article, puis donnez le code au vendeur ou au livreur. Donner le code, ou confirmer la réception sur le site, veut dire que vous avez reçu l'article et qu'il vous convient.",
      "Le vendeur peut confier le colis à un livreur de son choix. Il reste responsable du colis jusqu'à la remise, et règle directement avec le livreur sa course et l'argent encaissé.",
      'Ne donnez jamais ce code avant la remise, ni par téléphone.',
    ],
  },
  {
    title: '6. Quand le vendeur est payé',
    body: [
      "Le vendeur est payé dès que vous donnez le code ou confirmez la réception.",
      "Sans réponse de votre part, il est payé automatiquement 3 jours après le départ d'une livraison locale, et 7 jours après l'envoi d'un colis. Ouvrez un litige avant ce délai si quelque chose ne va pas. Pour un retrait sur place, rien n'est automatique.",
      "Dounia Market garde 5 % du prix des articles vendus. Les frais de livraison reviennent en entier au vendeur. Si l'acheteur paie en espèces, le vendeur garde l'argent et la commission est retirée de son solde.",
    ],
  },
  {
    title: '7. Annulation, litige et remboursement',
    body: [
      "Vous pouvez annuler tant que la commande n'est pas partie. Si vous aviez déjà payé, nous vous remboursons.",
      "Article abîmé, différent de l'annonce ou jamais reçu : ne donnez pas votre code et ouvrez un litige depuis la commande. L'argent reste bloqué pendant que notre équipe examine la situation. Elle paie ensuite le vendeur ou rembourse l'acheteur.",
      "Pendant 7 jours après la remise, vous pouvez aussi demander un retour depuis la commande. Le vendeur accepte, ou refuse en expliquant pourquoi. S'il accepte, il vous rembourse quand il a récupéré l'article : le prix des articles rendus, plus la livraison si vous rendez tout et que le problème vient de lui.",
      "Si vous avez payé en ligne ou par transfert, l'argent du retour est mis de côté dès que le vendeur accepte. Si vous avez payé en espèces, il vous le rend en main propre et nous ne pouvons pas le bloquer. En cas de désaccord, écrivez-nous.",
      'Ces règles ne retirent aucun des droits que la loi vous donne.',
    ],
  },
  {
    title: '8. Messages et avis',
    body: [
      "Avant le paiement, les numéros de téléphone et les liens sont masqués dans la messagerie. Payer en dehors du site vous fait perdre la protection décrite ici.",
      "Seuls l'acheteur et le vendeur d'une commande terminée peuvent donner un avis.",
    ],
  },
]

export default function ConditionsPage() {
  return (
    <LegalPage title="Conditions d'utilisation" updated="26 décembre 2026" sections={SECTIONS} />
  )
}
