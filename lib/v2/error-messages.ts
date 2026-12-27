import type { ProblemDetails } from './types'

/** Marks the errors written in French by this site, as opposed to the technical ones of the API. */
export const SITE_PROBLEM = 'urn:dounia:site'

export const NETWORK_ERROR = 'Connexion impossible. Vérifiez votre réseau, puis réessayez.'

// The API answers in English for developers. The first match wins, so precise texts come first.
const MESSAGES: Array<[pattern: RegExp, french: string | ((match: RegExpMatchArray) => string)]> = [
  [/request already in progress/, 'Votre demande est déjà en cours. Patientez un instant.'],
  [/order was already placed/, 'Cette commande est déjà passée. Retrouvez-la dans vos commandes.'],

  // Payment and orders
  [/this transfer already paid order (\S+)/, (m) => `Ce transfert a déjà payé la commande ${m[1]}.`],
  [/payment initiation failed/, "Le paiement n'a pas pu être ouvert et rien n'a été débité. Réessayez, ou choisissez un autre mode de paiement."],
  [/unknown payment provider/, "Ce mode de paiement n'est plus proposé. Rechargez la page."],
  [/does not accept [A-Z]{3}\b/, 'Ce mode de paiement ne prend pas la devise de votre panier.'],
  [/transfer reference (needs|contains|cannot)/, 'Recopiez la référence du message de confirmation : lettres sans accent, chiffres et signes seulement.'],
  [/confirms this payment itself/, 'Ce paiement est vérifié par le prestataire. La commande se mettra à jour toute seule.'],
  [/not waiting for a manual payment/, "Cette commande n'attend plus de paiement."],
  [/order was closed and cannot be reopened/, "La commande est annulée et ses articles ne sont plus disponibles. Rendez l'argent à l'acheteur."],
  [/payment was already received/, 'Ce paiement est déjà enregistré.'],
  [/cash order is completed|cash on delivery is settled/, 'Une commande en espèces se termine à la remise, avec le code PIN.'],
  [/prices changed since/, 'Un prix a changé. Vérifiez le nouveau total avant de confirmer.'],
  [/insufficient stock/, "Il n'y a plus assez d'articles en stock."],
  [/cart is empty/, 'Votre panier est vide.'],
  [/single currency per checkout|currency mismatch/, 'Votre panier mélange plusieurs devises. Commandez-les séparément.'],
  [/cannot buy your own listing/, 'Vous ne pouvez pas acheter votre propre annonce.'],
  [/local delivery stays inside/, "Un vendeur ne livre pas lui-même dans cette ville. Choisissez l'expédition ou une autre adresse."],
  [/delivery address has no city/, 'Ajoutez une ville à votre adresse de livraison.'],
  [/option .* is listed twice/, 'Deux options portent le même nom.'],
  [/is listed twice/, 'Une ville apparaît deux fois.'],
  [/invalid city/, 'Une ville est mal écrite.'],
  [/delivery method is not offered/, "Ce mode de remise n'est pas proposé pour tous les articles."],
  [/required address fields|invalid address/, "L'adresse est incomplète."],
  [/too many invalid handoff pin/, 'Trop de codes PIN incorrects. Réessayez plus tard.'],
  [/invalid handoff pin/, 'Code PIN incorrect.'],
  [/dispute reason/, 'Décrivez le problème en 3 à 1 000 caractères.'],
  [/not in frozen_dispute|escrow already|invalid escrow/, 'Ce litige est déjà réglé.'],
  [/already reviewed/, 'Vous avez déjà donné votre avis.'],
  [/before reviewing/, 'Vous pourrez donner votre avis après la remise.'],
  [/invalid order or suborder|order is in status|already in status|cannot cancel|cannot confirm delivery/, "Cette commande a changé d'étape. Rechargez la page."],

  // Couriers
  [/delivery link is no longer valid/, "Ce lien n'est plus valable. Demandez-en un nouveau au vendeur."],
  [/another courier has already taken/, 'Un autre livreur a déjà pris cette livraison.'],
  [/cannot be its courier/, "L'acheteur et le vendeur ne peuvent pas être le livreur de la commande."],

  // Returns
  [/time to return this order has passed/, 'Le délai de 7 jours pour demander un retour est passé.'],
  [/return was already asked/, 'Un retour a déjà été demandé pour ce colis. Rechargez la page.'],
  [/provider already returned money on this order/, 'Le prestataire a déjà rendu de l\'argent sur cette commande. Vérifiez avant de confirmer.'],
  [/refund was already sent with another reference/, "Ce remboursement était déjà noté comme envoyé, avec une autre référence. Si vous venez d'envoyer l'argent, l'acheteur l'a peut-être reçu deux fois."],
  [/this order was already refunded/, 'Cette commande a déjà été remboursée.'],
  [/only the seller can confirm a refund given in cash/, "Commande payée en espèces : seul le vendeur peut confirmer qu'il a rendu l'argent."],
  [/these items were free/, "Ces articles étaient gratuits : il n'y a rien à rembourser."],
  [/return can no longer be changed/, "Ce retour a changé d'étape. Rechargez la page."],
  [/seller's available balance does not cover/, "Le solde disponible du vendeur ne couvre pas ce remboursement. Il faut attendre de nouvelles ventes."],

  // Contact page
  [/too many messages were sent/, 'Vous avez déjà envoyé plusieurs messages. Réessayez dans une heure.'],
  [/support message not found/, "Ce message n'existe plus."],
  [/name, contact, subject and message are required/, 'Remplissez tous les champs.'],

  // Withdrawals
  [/payout was already asked/, 'Vous avez déjà demandé ce retrait, avec un autre montant ou un autre compte. Il est dans la liste.'],
  [/payout provider failed/, "L'envoi a échoué. L'argent est de nouveau sur votre solde."],
  [/insufficient available balance/, 'Votre solde disponible est insuffisant.'],
  [/full account number/, 'Écrivez le numéro complet, sans chiffre masqué.'],
  [/destination_type and destination_masked/, "Indiquez où recevoir l'argent."],
  [/payout already paid|payout in status|invalid payout status|already sending this payout/, 'Ce retrait est déjà traité. Rechargez la page.'],

  // Prices and promotions
  [/at most \d+ quantity prices/, 'Quatre prix par quantité au plus.'],
  [/quantity price starts at 2/, 'Un prix par quantité commence à 2 articles.'],
  [/two quantity prices start/, 'Deux prix commencent à la même quantité.'],
  [/bigger quantity must have a lower price/, "Plus la quantité est grande, plus le prix de l'unité doit baisser."],
  [/quantity price must be lower/, "Un prix par quantité doit être plus bas que le prix d'un seul article."],
  [/promotion lasts between/, 'Une promotion dure entre 1 heure et 30 jours, changements compris.'],
  [/too many saved searches/, 'Vous avez 50 recherches enregistrées. Supprimez-en une dans vos alertes.'],
  [/only a listing on sale can be in promotion/, "Publiez l'annonce avant de lancer une promotion."],
  [/not been asked long enough for a promotion: possible from (\S+)/, (m) =>
    `Le prix normal doit être affiché depuis 7 jours. Promotion possible à partir du ${new Date(m[1]).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}.`],
  [/promotion takes between/, 'La réduction doit être entre 5 et 90 % du prix normal.'],

  // Public questions
  [/ask a question about your own listing/, 'Cette annonce est la vôtre.'],
  [/cannot ask this seller/, 'Vous ne pouvez pas poser de question à ce vendeur.'],
  [/too many questions are waiting/, 'Vous avez déjà des questions en attente. Le vendeur doit y répondre avant.'],
  [/messaging links are not allowed in public/, 'Pas de numéro de téléphone ni de lien ici : tout le monde lit cette page.'],
  [/invalid question/, 'Écrivez un texte plus long, ou plus court.'],
  [/question not found/, "Cette question n'existe plus."],
  [/follow yourself/, 'Cette boutique est la vôtre.'],

  // Listings
  [/held by moderation/, "Notre équipe a retiré cette annonce de la vente. Écrivez au support si vous pensez que c'est une erreur."],
  [/listing is not available|listing not found/, "Cette annonce n'est plus disponible."],
  [/maximum media count/, 'Cette annonce a déjà le nombre maximal de photos.'],
  [/exceeds maximum allowed size/, 'Cette photo est trop lourde.'],
  [/file is (empty|required)/, 'Choisissez une photo.'],
  [/JPEG, PNG|unsupported media type/, 'Choisissez une photo JPEG, PNG ou WebP.'],
  [/category (not found|is inactive|_id)|category_id/, 'Choisissez une catégorie.'],
  [/slug already exists/, 'Cette adresse courte est déjà utilisée par une autre catégorie.'],
  [/title must be/, 'Le titre doit contenir entre 3 et 160 caractères.'],
  [/description exceeds/, 'La description ne peut pas dépasser 10 000 caractères.'],
  [/price_minor|amount must be/, 'Le montant saisi est invalide.'],
  [/delivery fees must be/, 'Les frais de livraison saisis sont invalides.'],
  [/choose an option of this listing/, 'Choisissez une option de cet article.'],
  [/option is no longer sold/, "Cette option n'est plus vendue. Retirez-la du panier."],
  [/at most 50 options/, 'Une annonce peut avoir 50 options au plus.'],
  [/option needs a name/, "Le nom d'une option contient 1 à 60 caractères."],
  [/option .* does not exist any more|has options, set the stock/, "Les options de l'annonce ont changé. Rechargez la page."],
  [/stock_qty|quantity must be/, 'La quantité doit être au moins 1.'],
  [/city (is required|must be|is too long)/, 'Indiquez une ville.'],
  [/cannot (publish|relist) listing|invalid listing state/, "Cette annonce a changé d'état. Rechargez la page."],

  // Offers and messages
  [/does not accept offers/, "Cette annonce n'accepte pas d'offre."],
  [/offer has already been accepted/, 'Une offre est déjà acceptée pour cette annonce.'],
  [/offer has expired/, 'Cette offre a expiré.'],
  [/offer is not in a pending|own offer/, "Cette offre n'attend plus votre réponse."],
  [/deleted their account/, 'Cette personne a supprimé son compte.'],
  [/interaction blocked/, "Vous ne pouvez plus échanger avec cette personne."],
  [/conversation with yourself/, 'Cette annonce est la vôtre.'],
  [/message body is required/, 'Écrivez un message.'],
  [/message body exceeds/, 'Écrivez un message plus court.'],
  [/block yourself/, 'Vous ne pouvez pas vous bloquer vous-même.'],

  // Seller file. It comes before the rest: its texts are precise.
  [/a seller must be an adult/, 'Il faut avoir 18 ans pour vendre.'],
  [/this paper has expired/, "Cette pièce n'est plus valable. Choisissez-en une autre."],
  [/birth_date/, "Écrivez le jour, le mois et l'année, par exemple 24/03/1990."],
  [/seller files cannot be opened on this server/, 'Les vérifications ne sont pas encore ouvertes.'],
  [/photo did not arrive whole/, "La photo n'est pas arrivée en entier. Renvoyez-la."],
  [/photo is too heavy/, 'Cette photo est trop lourde.'],
  [/file cannot be used: send a photo/, 'Ce fichier ne se lit pas. Envoyez une photo JPEG, PNG ou WebP.'],
  [/too many seller files/, 'Vous avez ouvert trop de dossiers ce mois-ci. Écrivez-nous depuis la page Contact.'],
  [/too many photos were sent for this file/, 'Trop de photos ont été envoyées pour ce dossier. Écrivez-nous depuis la page Contact.'],
  [/file changed at the same moment|kind of this file cannot change|file was sent and cannot be changed|does not wait for a decision/, 'Ce dossier a changé entre-temps. Rechargez la page.'],
  [/seller file is already being reviewed/, "Votre dossier est déjà en cours d'examen."],
  [/seller account is already open at this level/, 'Votre compte a déjà ce niveau.'],
  [/file is not complete/, 'Il manque encore des réponses ou des photos.'],
  [/seller file not found|no seller file is open/, 'Ce dossier est introuvable.'],
  [/paper is not kept any more/, "Cette photo n'est plus gardée."],
  [/does not hold every paper/, 'Il manque des photos dans ce dossier. Demandez une correction.'],
  [/take this file before deciding/, "Ce dossier a changé, ou quelqu'un d'autre l'examine. Reprenez-le et relisez-le."],
  [/prove your phone number or your email/, "Confirmez d'abord votre numéro ou votre adresse e-mail."],
  [/company name was verified/, "Le nom de l'entreprise a été vérifié : il ne se change plus ici. Écrivez-nous depuis la page Contact."],
  [/suspended, or verified at a higher level/, 'Ce vendeur est suspendu, ou déjà vérifié à un niveau supérieur.'],
  [/somebody else must decide on your own file/, "Une autre personne de l'équipe doit décider pour votre propre dossier."],
  [/somebody else must decide on your own badge/, "Une autre personne de l'équipe doit décider pour votre propre badge."],
  [/this seller has no badge/, "Ce vendeur n'a plus de badge."],
  [/tell the seller/, 'Écrivez un message au vendeur.'],

  // Account
  [/password is too easy to guess/, 'Ce mot de passe est trop facile à deviner.'],
  [/contact is not proved any more/, 'Trop de temps a passé. Demandez un nouveau code.'],
  [/account with this email or phone already exists/, 'Un compte existe déjà avec ce contact. Connectez-vous.'],
  [/cannot be deleted yet/, 'Une opération est encore en cours sur votre compte.'],
  [/deleted by its owner/, 'Cette personne a supprimé son compte. Il ne peut plus être modifié.'],
  [/used by another operation/, 'Votre compte est utilisé par une autre opération. Réessayez dans un instant.'],
  [/already linked to another account/, 'Ce contact est déjà utilisé par un autre compte.'],
  [/current password is incorrect/, 'Le mot de passe actuel est incorrect.'],
  [/invalid credentials/, 'Identifiant ou mot de passe incorrect.'],
  [/maximum verification attempts|too many failed attempts|too many codes/, 'Trop de tentatives. Réessayez plus tard.'],
  [/code was just sent/, "Un code vient de partir. Attendez une minute avant d'en demander un autre."],
  [/codes cannot be sent on this channel/, 'Nous ne pouvons pas encore envoyer de code ici. Utilisez votre mot de passe.'],
  [/password was changed at the same time/, "Le mot de passe vient d'être changé ailleurs. Réessayez."],
  [/email or phone is required/, 'Indiquez une adresse e-mail ou un numéro de téléphone.'],
  [/verification code/, 'Code incorrect ou expiré.'],
  [/invalid email/, "L'adresse e-mail est invalide."],
  [/start with its country code/, "Commencez le numéro par l'indicatif du pays, par exemple +237."],
  [/phone number|invalid phone/, 'Le numéro de téléphone est invalide.'],
  [/code could not be sent/, "Le code n'a pas pu être envoyé. Réessayez."],
  [/sign in (again|to verify)|session was closed/, 'Reconnectez-vous pour continuer.'],
  [/account or store is suspended|account is not active|(store|profile) is suspended|suspended store/, 'Ce compte est suspendu. Écrivez au support.'],

  // Stores and administration
  [/(multiple|business) stores require/, 'Cette boutique demande un compte professionnel vérifié.'],
  [/activate seller profile/, "Activez d'abord votre profil vendeur."],
  [/store not found|store does not belong/, 'Cette boutique est introuvable.'],
  [/your own account/, 'Vous ne pouvez pas faire cela sur votre propre compte.'],
  [/super_admin/, 'Seul un super administrateur peut faire cela.'],
  [/reason (between|is required|must be|exceeds)/, 'Donnez un motif de 3 à 500 caractères.'],
]

// An internal failure says nothing useful to the person, whatever its text.
const INTERNAL = 'Un problème est survenu de notre côté. Réessayez dans un instant.'

const BY_STATUS: Record<number, string> = {
  400: 'Vérifiez les informations saisies.',
  401: 'Reconnectez-vous pour continuer.',
  403: "Vous n'avez pas accès à cette action.",
  404: 'Cet élément est introuvable. Il a peut-être été supprimé.',
  409: 'La situation a changé entre-temps. Rechargez la page.',
  413: 'Le fichier est trop lourd.',
  415: "Ce type de fichier n'est pas accepté.",
  422: 'Vérifiez les informations saisies.',
  429: 'Trop de demandes. Patientez un instant, puis réessayez.',
}

export function errorMessage(status: number, problem: ProblemDetails): string {
  if (problem.type === SITE_PROBLEM && problem.detail) return problem.detail
  if (status === 500) return INTERNAL
  const details = [problem.detail, ...(problem.errors ?? []).map((e) => e.message)]
  for (const detail of details) {
    if (!detail) continue
    for (const [pattern, french] of MESSAGES) {
      const match = detail.match(pattern)
      if (match) return typeof french === 'string' ? french : french(match)
    }
  }
  return BY_STATUS[status] ?? INTERNAL
}
