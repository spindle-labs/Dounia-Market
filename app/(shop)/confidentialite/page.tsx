import type { Metadata } from 'next'
import { LegalPage, type LegalSection } from '@/components/shop/legal-page'

export const metadata: Metadata = {
  title: 'Confidentialité',
  description: 'Quelles informations Dounia Market garde, pourquoi, et qui peut les voir.',
}

const SECTIONS: LegalSection[] = [
  {
    title: 'Ce que nous gardons',
    body: [
      "Votre compte : nom, e-mail, numéro de téléphone et mot de passe. Le mot de passe est transformé avant d'être enregistré : personne ne peut le lire, nous non plus.",
      'Vos achats et vos ventes : annonces, photos, adresses de livraison, commandes, références de paiement, messages, offres et avis.',
      "Si vous demandez à faire vérifier votre compte vendeur : votre nom, votre date de naissance, le numéro et les photos de votre pièce d'identité, une photo de vous avec elle, et le compte où vous payer. Pour une entreprise : aussi son RCCM, son NIF et leurs documents. Tout cela est chiffré.",
      "Les questions que vous posez sous une annonce, les boutiques que vous suivez, vos favoris et les recherches que vous enregistrez.",
      "Les règles que vous avez acceptées, et la date.",
      "Si vous avez un compte : les annonces que vous ouvrez et vos dernières recherches. Sans compte, ou si vous désactivez les suggestions, rien de cela n'est enregistré.",
      "Pour la sécurité : l'adresse réseau et le navigateur de chaque connexion.",
    ],
  },
  {
    title: 'Pourquoi',
    body: [
      "Pour faire fonctionner votre compte, vos commandes, vos paiements et vos retraits, vous prévenir de ce qui se passe, régler les litiges et empêcher la fraude. Les annonces que vous regardez, gardez en favori, mettez au panier ou achetez, et vos recherches, servent à vous proposer d'autres annonces. Les boutiques suivies, les favoris et les recherches enregistrées servent aussi à vous prévenir d'une nouvelle annonce ou d'un prix qui baisse. Nous ne vendons pas vos données et le site ne contient aucune publicité.",
    ],
  },
  {
    title: 'Qui peut les voir',
    body: [
      "Le vendeur voit le nom, le téléphone et l'adresse de livraison des commandes qu'il doit remettre. L'acheteur voit le nom et la ville du vendeur. Vos avis sont publics.",
      "Une question posée sous une annonce devient publique quand le vendeur y répond, sans votre nom. Une boutique voit combien de personnes la suivent, pas qui elles sont.",
      "Un dossier vendeur n'est lu que par l'équipe qui le vérifie, et chaque ouverture d'un document est enregistrée. Les acheteurs voient seulement le badge, et le nom de l'entreprise s'il y en a une.",
      "Si le vendeur confie le colis à un livreur, celui-ci voit le nom, le téléphone et l'adresse de l'acheteur jusqu'à la fin de la livraison, ainsi que le téléphone du vendeur. L'acheteur et le vendeur voient le nom et le téléphone du livreur.",
      "Si vous payez en ligne, la page de paiement est celle de Kadryza. Nous lui donnons le montant et la référence de la commande. Votre numéro Airtel Money ou Moov Money est saisi chez eux.",
      "L'entreprise qui héberge le site et celle qui envoie nos e-mails traitent ces informations pour nous.",
    ],
  },
  {
    title: 'Combien de temps',
    body: [
      "Les informations de votre compte sont gardées tant qu'il existe. Si vous le supprimez, elles sont effacées tout de suite. Les commandes et les paiements terminés sont gardés sans votre nom, comme preuve des ventes. Vos messages restent visibles pour la personne qui les a reçus.",
      "Les photos d'un dossier vendeur sont effacées 30 jours après notre réponse, ou tout de suite si vous retirez votre dossier. Un dossier jamais terminé est effacé après 90 jours. Les réponses restent chiffrées tant que le compte existe, pour repérer une même pièce utilisée par deux comptes.",
      'Les annonces que vous avez ouvertes et vos recherches sont effacées après 90 jours.',
      "Les notifications sont effacées après 6 mois. Les essais de connexion ratés, et l'adresse réseau de ceux qui nous écrivent par la page Contact, sont effacés après environ un jour.",
    ],
  },
  {
    title: 'Vos droits',
    body: [
      'Dans votre profil, vous pouvez effacer votre historique ou désactiver les suggestions, quand vous voulez.',
      'Vous pouvez modifier votre nom et vos adresses, et supprimer votre compte, depuis votre profil. Pour recevoir une copie de vos informations ou les corriger, écrivez-nous.',
    ],
  },
]

export default function ConfidentialitePage() {
  return <LegalPage title="Confidentialité" updated="26 décembre 2026" sections={SECTIONS} />
}
