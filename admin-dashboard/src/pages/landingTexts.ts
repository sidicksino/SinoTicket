import { filmWords } from "../film/words";
import type { Locale } from "../lib/format";
import type { Words } from "../three/journey";

/** The landing page. Like the help pages it only says what SinoTicket really does today: change them together. */
const en = {
  title: "Tickets for everything on in Chad",
  description: "Concerts, matches, festivals: choose your seat on the map and keep the ticket in your phone.",
  menu: "On this page",
  on: "What’s on",
  organisers: "For organisers",
  app: { get: "Get the app", soon: "Coming soon", ios: { lead: "Download on the", name: "App Store" }, android: { lead: "GET IT ON", name: "Google Play" } },
  hero: {
    title: "Your seat is waiting",
    text: "Concerts, matches, festivals: everything on in Chad. Choose your seat, and keep the ticket in your phone.",
    see: "See what’s on",
    picture: "A strip of tickets in 3D: a concert, a derby, a dance festival, a conference and a fashion show. Drag it to pull it along.",
  },
  steps: {
    seats: { title: "Take a seat", text: "The map shows the hall as it is right now: free, held or taken. Try it: tap a seat.", chosen: (n: number) => `Seat ${n} is yours for 15 minutes`, picture: "A hall in 3D with a stage and five rows of seats" },
    print: { title: "It’s printed", text: "Pay with Mobile Money or by card, and your ticket comes out of the printer. It bears your seat, and no one else can have it.", picture: "A ticket coming out of a printer" },
    code: { title: "Turn it over", text: "On the back is the code that opens the door. It is saved on your phone, so it works without a network too.", picture: "The back of the ticket with its code" },
    door: { title: "You’re in", text: "One scan at the door, the stub comes off, and the code is spent. Nobody gets in twice on the same ticket.", picture: "The stub is torn off the ticket" },
  },
  events: {
    title: "What’s on",
    text: "Straight from the box office. You book in the app.",
    empty: "Nothing on the bill just now",
    emptyText: "The next events will hang here as soon as an organiser announces them.",
    failed: "The posters could not be fetched",
    failedText: "Check your connection and try again.",
  },
  film: { title: "The film", play: "Play the film", pause: "Pause the film", about: "A short film without sound: posters for a concert, a match, a festival, a talk and a fashion show, and the ticket they turn into." },
  organise: {
    title: "Your name on the bill",
    text: "Type the title of your event. SinoTicket sets the poster and the ticket, sells the seats and checks the codes at the door.",
    label: "Title of your event",
    example: "Night of the guitars",
    kind: "Kind of event",
    open: "Open the dashboard",
    note: "Your account needs organiser access. No access yet?",
    section: "Tribune",
  },
  end: { title: "See you inside", text: "The app is still a test version, and no money is taken for now. Write to us if you would like to try it.", stores: "Get the app", ios: "App Store", android: "Google Play" },
  ticket: { title: "Night of the guitars", day: "Saturday", time: "20:00", venue: "N’Djamena", section: "Section", sectionName: "VIP", seat: "Seat", scan: "Show this code at the door", welcome: "You’re in", bills: filmWords.en.bills } satisfies Words,
};

const fr: typeof en = {
  title: "Les billets de tout ce qui se passe au Tchad",
  description: "Concerts, matchs, festivals\u00a0: choisissez votre siège sur le plan et gardez le billet dans votre téléphone.",
  menu: "Sur cette page",
  on: "À l’affiche",
  organisers: "Organisateurs",
  app: { get: "Télécharger l’app", soon: "Bientôt", ios: { lead: "Télécharger dans l’", name: "App Store" }, android: { lead: "DISPONIBLE SUR", name: "Google Play" } },
  hero: {
    title: "Votre place vous attend",
    text: "Concerts, matchs, festivals\u00a0: tout ce qui se passe au Tchad. Choisissez votre siège et gardez le billet dans votre téléphone.",
    see: "Voir l’affiche",
    picture: "Une bande de billets en 3D\u00a0: un concert, un derby, un festival de danse, une conférence et un défilé. Faites-la glisser pour la dérouler.",
  },
  steps: {
    seats: { title: "Prenez place", text: "Le plan montre la salle telle qu’elle est maintenant\u00a0: libre, réservé ou pris. Essayez\u00a0: touchez un siège.", chosen: (n) => `La place ${n} est à vous pendant 15 minutes`, picture: "Une salle en 3D avec une scène et cinq rangs de sièges" },
    print: { title: "C’est imprimé", text: "Payez par Mobile Money ou par carte, et votre billet sort de l’imprimante. Il porte votre siège, et personne d’autre ne peut l’avoir.", picture: "Un billet qui sort d’une imprimante" },
    code: { title: "Retournez-le", text: "Au dos se trouve le code qui ouvre la porte. Il est enregistré dans votre téléphone et marche donc aussi sans réseau.", picture: "Le dos du billet avec son code" },
    door: { title: "Vous y êtes", text: "Un scan à l’entrée, le talon se détache et le code est utilisé. Personne n’entre deux fois avec le même billet.", picture: "Le talon est détaché du billet" },
  },
  events: {
    title: "À l’affiche",
    text: "En direct du guichet. La réservation se fait dans l’application.",
    empty: "Rien à l’affiche en ce moment",
    emptyText: "Les prochains événements seront accrochés ici dès qu’un organisateur les annonce.",
    failed: "Les affiches n’ont pas pu être chargées",
    failedText: "Vérifiez votre connexion et réessayez.",
  },
  film: { title: "Le film", play: "Lancer le film", pause: "Mettre le film en pause", about: "Un court film sans son\u00a0: les affiches d’un concert, d’un match, d’un festival, d’une conférence et d’un défilé, et le billet qu’elles deviennent." },
  organise: {
    title: "Votre nom en grand",
    text: "Écrivez le titre de votre événement. SinoTicket compose l’affiche et le billet, vend les places et vérifie les codes à l’entrée.",
    label: "Titre de votre événement",
    example: "La nuit des guitares",
    kind: "Type d’événement",
    open: "Ouvrir le tableau de bord",
    note: "Votre compte doit avoir l’accès organisateur. Pas encore d’accès\u00a0?",
    section: "Tribune",
  },
  end: { title: "On se voit là-bas", text: "L’application est encore une version de test, et aucun argent n’est prélevé pour l’instant. Écrivez-nous si vous voulez l’essayer.", stores: "Obtenir l’application", ios: "App Store", android: "Google Play" },
  ticket: { title: "La nuit des guitares", day: "Samedi", time: "20:00", venue: "N’Djamena", section: "Section", sectionName: "VIP", seat: "Place", scan: "Montrez ce code à l’entrée", welcome: "Bienvenue", bills: filmWords.fr.bills },
};

export type LandingTexts = typeof en;
export const landingTexts: Record<Locale, LandingTexts> = { en, fr };
