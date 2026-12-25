import type { Locale } from "../lib/format";

/**
 * The help and legal pages, for visitors of the app. They only state what the app really does today:
 * change them together with it. `updated` in i18n/locales is the date shown on them.
 */
export const SUPPORT = "support@sinoticket.com";

type Section = { title: string; body: string[]; list?: string[] };
type Text = { title: string; intro: string; sections: Section[] };
export type PublicPageName = "help" | "privacy" | "terms";

const en: Record<PublicPageName, Text> = {
  help: {
    title: "Help",
    intro: "Quick answers about your tickets and your account.",
    sections: [
      { title: "Where is my ticket?", body: ["In the app, under Tickets. Turn the ticket over to show its code. From three hours before the start, the code opens by itself."] },
      { title: "Is there a way in without a network?", body: ["Yes. Your tickets are saved on your phone and open without a connection. Open the app once after buying, so that the copy is there."] },
      { title: "How long is my seat held?", body: ["Fifteen minutes from the moment you hold it. If you have not paid by then, it goes back on sale."] },
      { title: "How do I pay?", body: ["With Mobile Money or a bank card. The app is still a test version: no money is taken for now."] },
      { title: "Can someone else use my ticket?", body: ["Each code opens the door once. Whoever shows it first gets in, so only send it to someone you trust."] },
      { title: "Can I get my money back?", body: ["That depends on the organiser of the event. Write to us with the name of the event and your seat."] },
      { title: "I cannot sign in", body: ["On the sign-in page, choose “Forgot password” and we send you a code by email. If you signed up with Google, use the Google button."] },
    ],
  },
  privacy: {
    title: "Privacy",
    intro: "What SinoTicket knows about you, what it is for, and what you can ask of us.",
    sections: [
      {
        title: "What we keep",
        body: ["Only what the app needs to sell you a ticket and let you in:"],
        list: [
          "your name, your email address and, if you give them, your phone number and photo;",
          "the seats you hold, your tickets, and whether they were used at the door;",
          "your payments: the amount, the day, the way you paid and a reference. We never see your card number or your Mobile Money code;",
          "your language, your last sign-in and, if you allow notifications, the address of your phone for them.",
          "when the app or this website breaks: what broke, on which kind of device and in which town. The last minute on screen is then sent too, with every word and picture covered. Your name, your email address and your tickets are left out.",
        ],
      },
      { title: "What it is for", body: ["To open your account, hold your seats, issue your tickets, check them at the door, tell you about your bookings and answer you when you write. We show no advertising, and we do not sell your data."] },
      {
        title: "Who sees it",
        body: ["Only the organiser of an event you have a ticket for, and SinoTicket, see your name, your email address and that ticket. These companies work for us and store or carry the data, partly outside Chad:"],
        list: ["Clerk, for signing in. Your password is kept there, and we cannot read it;", "Convex, for the database;", "Expo, for notifications;", "Sentry, for reports of errors, kept in Germany;", "Google, if you choose to sign in with Google."],
      },
      { title: "What stays on your phone", body: ["A copy of your tickets, so that they open without a network. Signing out removes it. The camera is only used by staff to read codes, and your photos only when you choose a profile picture or save a ticket."] },
      { title: "What you can ask", body: ["You can see and change your details in the app, under Profile. You can delete your account there too: your name, address, phone number and messages are erased at once. A ticket you bought stays as a sale without your name. To receive a copy of your data, write to us from the email address of your account."] },
      { title: "On this website", body: ["Your browser remembers your language and whether you prefer day or night. The help and legal pages use nothing else."] },
    ],
  },
  terms: {
    title: "Terms",
    intro: "What you can expect from SinoTicket, and what we expect from you.",
    sections: [
      { title: "What SinoTicket does", body: ["SinoTicket sells tickets for events in Chad. The organiser named with the event puts it on, and is responsible for it."] },
      { title: "Your account", body: ["Give your real name and an email address you can read. Keep your password to yourself: what is bought with your account counts as bought by you."] },
      { title: "Buying", body: ["Prices are in FCFA. A seat you choose is held for fifteen minutes. The sale is complete when the ticket appears in the app. The app is still a test version: no money is taken for now."] },
      { title: "Your ticket", body: ["A ticket is for one seat at one event. Its code works once. Do not copy it, publish it or sell it on for more than you paid."] },
      { title: "At the event", body: ["Follow the rules of the venue and what the staff ask. A ticket that was already used, or refunded, does not open the door."] },
      { title: "Changes and refunds", body: ["Whether a ticket can be changed or refunded depends on the organiser’s conditions for that event. Write to us and we pass it on."] },
      { title: "Fair use", body: ["Do not try to get around the limits of the app, disturb it, or use it in someone else’s name. We can close accounts that do."] },
      { title: "If these terms change", body: ["The new version appears on this page with its date."] },
    ],
  },
};

const fr: Record<PublicPageName, Text> = {
  help: {
    title: "Aide",
    intro: "Des réponses rapides sur vos billets et votre compte.",
    sections: [
      { title: "Où est mon billet ?", body: ["Dans l’application, sous Billets. Retournez le billet pour montrer son code. À partir de trois heures avant le début, le code s’ouvre tout seul."] },
      { title: "Peut-on entrer sans réseau ?", body: ["Oui. Vos billets sont enregistrés sur votre téléphone et s’ouvrent sans connexion. Ouvrez l’application une fois après l’achat, pour que la copie y soit."] },
      { title: "Combien de temps ma place est-elle gardée ?", body: ["Quinze minutes à partir du moment où vous la réservez. Sans paiement d’ici là, elle est remise en vente."] },
      { title: "Comment payer ?", body: ["Avec Mobile Money ou une carte bancaire. L’application est encore une version de test : aucun argent n’est prélevé pour l’instant."] },
      { title: "Quelqu’un d’autre peut-il utiliser mon billet ?", body: ["Chaque code ouvre la porte une seule fois. Le premier qui le montre entre : ne l’envoyez qu’à une personne de confiance."] },
      { title: "Puis-je être remboursé ?", body: ["Cela dépend de l’organisateur de l’événement. Écrivez-nous avec le nom de l’événement et votre place."] },
      { title: "Je n’arrive pas à me connecter", body: ["Sur la page de connexion, choisissez « Mot de passe oublié » : nous vous envoyons un code par e-mail. Si vous vous êtes inscrit avec Google, utilisez le bouton Google."] },
    ],
  },
  privacy: {
    title: "Confidentialité",
    intro: "Ce que SinoTicket sait de vous, à quoi cela sert, et ce que vous pouvez nous demander.",
    sections: [
      {
        title: "Ce que nous gardons",
        body: ["Seulement ce qu’il faut pour vous vendre un billet et vous faire entrer :"],
        list: [
          "votre nom, votre adresse e-mail et, si vous les donnez, votre numéro de téléphone et votre photo ;",
          "les places que vous réservez, vos billets, et s’ils ont servi à l’entrée ;",
          "vos paiements : le montant, le jour, le moyen de paiement et une référence. Nous ne voyons jamais votre numéro de carte ni votre code Mobile Money ;",
          "votre langue, votre dernière connexion et, si vous acceptez les notifications, l’adresse de votre téléphone pour les recevoir.",
          "quand l’application ou ce site tombe en panne : ce qui n’a pas marché, sur quel type d’appareil et dans quelle ville. La dernière minute à l’écran est alors envoyée aussi, tous les mots et toutes les images étant masqués. Votre nom, votre adresse e-mail et vos billets n’y figurent pas.",
        ],
      },
      { title: "À quoi cela sert", body: ["À ouvrir votre compte, garder vos places, créer vos billets, les contrôler à l’entrée, vous informer de vos réservations et vous répondre quand vous écrivez. Nous n’affichons aucune publicité et ne vendons pas vos données."] },
      {
        title: "Qui y a accès",
        body: ["Seuls l’organisateur d’un événement pour lequel vous avez un billet et SinoTicket voient votre nom, votre adresse e-mail et ce billet. Ces entreprises travaillent pour nous et conservent ou transportent les données, en partie hors du Tchad :"],
        list: ["Clerk, pour la connexion. Votre mot de passe y est conservé, et nous ne pouvons pas le lire ;", "Convex, pour la base de données ;", "Expo, pour les notifications ;", "Sentry, pour les rapports d’erreurs, conservés en Allemagne ;", "Google, si vous choisissez de vous connecter avec Google."],
      },
      { title: "Ce qui reste sur votre téléphone", body: ["Une copie de vos billets, pour qu’ils s’ouvrent sans réseau. La déconnexion l’efface. L’appareil photo ne sert qu’au personnel pour lire les codes, et vos photos seulement quand vous choisissez une image de profil ou enregistrez un billet."] },
      { title: "Ce que vous pouvez demander", body: ["Vous pouvez voir et changer vos informations dans l’application, sous Profil. Vous pouvez aussi y supprimer votre compte : votre nom, votre adresse, votre numéro et vos messages sont effacés aussitôt. Un billet acheté reste une vente, sans votre nom. Pour recevoir une copie de vos données, écrivez-nous depuis l’adresse e-mail de votre compte."] },
      { title: "Sur ce site", body: ["Votre navigateur retient votre langue et votre préférence pour le jour ou la nuit. Les pages d’aide et les pages légales n’utilisent rien d’autre."] },
    ],
  },
  terms: {
    title: "Conditions",
    intro: "Ce que vous pouvez attendre de SinoTicket, et ce que nous attendons de vous.",
    sections: [
      { title: "Ce que fait SinoTicket", body: ["SinoTicket vend des billets pour des événements au Tchad. L’organisateur indiqué avec l’événement en est responsable."] },
      { title: "Votre compte", body: ["Donnez votre vrai nom et une adresse e-mail que vous pouvez lire. Gardez votre mot de passe pour vous : ce qui est acheté avec votre compte est considéré comme acheté par vous."] },
      { title: "Acheter", body: ["Les prix sont en FCFA. Une place choisie est gardée quinze minutes. La vente est faite quand le billet apparaît dans l’application. L’application est encore une version de test : aucun argent n’est prélevé pour l’instant."] },
      { title: "Votre billet", body: ["Un billet vaut pour une place à un événement. Son code ne sert qu’une fois. Ne le copiez pas, ne le publiez pas et ne le revendez pas plus cher que vous ne l’avez payé."] },
      { title: "À l’événement", body: ["Suivez le règlement du lieu et les consignes du personnel. Un billet déjà utilisé, ou remboursé, n’ouvre pas la porte."] },
      { title: "Changements et remboursements", body: ["Un billet peut être changé ou remboursé selon les conditions de l’organisateur pour cet événement. Écrivez-nous et nous transmettons."] },
      { title: "Bon usage", body: ["N’essayez pas de contourner les limites de l’application, de la perturber ou de l’utiliser au nom d’un autre. Nous pouvons fermer les comptes concernés."] },
      { title: "Si ces conditions changent", body: ["La nouvelle version apparaît sur cette page, avec sa date."] },
    ],
  },
};

/** A French text may not break before : ; ! ? or inside « ». */
const bind = (text: string) => text.replace(/ ([:;!?»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
const bound = (texts: typeof fr) => JSON.parse(JSON.stringify(texts), (_, value) => (typeof value === "string" ? bind(value) : value)) as typeof fr;

export const publicTexts: Record<Locale, Record<PublicPageName, Text>> = { en, fr: bound(fr) };
