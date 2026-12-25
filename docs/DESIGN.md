# SinoTicket design

What the app looks like, why, and how to keep it that way. It covers the mobile app. The website (the landing page and the admin dashboard) follows the same rules; its own parts are listed in [`admin-dashboard/PROJECT_GUIDE.md`](../admin-dashboard/PROJECT_GUIDE.md).

<p align="center"><img src="screenshots/overview.webp" alt="Welcome page, home, event, seat map and wallet" width="100%" /></p>

## The idea

**The ticket is a real thing.** It is printed in one black ink on coloured paper, it comes out of a printer when you buy it, you pull it off, you hold it up at the door, and it is torn when you go in. The rest of the app stays plain so that the paper stands out.

Three rules follow from it:

1. **One ink.** On coloured paper everything is black: titles, text, icons, photographs. Size and weight make the hierarchy, never grey.
2. **Every kind of event has its own paper**, everywhere in the app.
3. **Only a ticket looks like a ticket.** The cut-out shape is for tickets, and for the one button that buys them.

## Colour

All colours are in [`theme/tokens.ts`](../theme/tokens.ts).

| Paper | Colour | Used for |
|---|---|---|
| azur | `#4B8BFF` | SinoTicket itself: launch screen, account pages, home, unknown kinds |
| rose | `#FF77B7` | Music |
| pelouse | `#43CF7C` | Sports |
| soleil | `#FFC21F` | Cultural |
| tomate | `#FF6A4D` | Business |
| lilas | `#B99BFF` | Fashion |

- The ink is `#16141A`. It is readable on all six papers (WCAG AA).
- The stub of a ticket is always soleil. On a soleil ticket it is tomate.
- Your pass is soleil, on a tomate strap.
- Around the paper the app is neutral: a bright hall by day, a dark auditorium by night.
- The seat map, the scanner and the code you show at the door are always dark, like the room they are used in.

Components never name a colour. They ask for a role, and get the right one for where they are:

```tsx
const { c } = useTheme();           // c.ground, c.panel, c.text, c.soft, c.solid…

<OnPaper paper="rose">…</OnPaper>   // everything inside is printed in ink on this paper
<InTheHouse>…</InTheHouse>          // everything inside is in the dark, whatever the theme
```

## Type

| | Typeface | Where |
|---|---|---|
| Posters | **Anybody** 900, bundled in eleven widths | Titles, names of events, big numbers |
| Everything else | **Instrument Sans** 400–700 | Text, labels, buttons |

A title is set the way a poster printer does it: every line fills the full width, all lines have the same height, and the letters are cut narrower or wider to make it fit. `<PosterTitle>` does this for any text, from "Gala" to a conference with fifteen words. The arithmetic is in [`theme/poster.ts`](../theme/poster.ts).

`<PosterText>` sets a single word or number at a given height, without stretching it.

## Photographs

The photograph of an event is printed on its paper in the same black ink, by a small shader ([`components/ui/Print.tsx`](../components/ui/Print.tsx)). This makes any upload fit, whatever its colours.

When an event has no picture, or it doesn't load, a stand-in for its kind takes its place (`assets/prints`). The stand-ins were made with Google Flow: they are AI pictures and show nobody in particular.

The best uploads have one clear subject on a light, empty background.

## 3D objects

The tickets, your pass, the stage, the seats, the printer and the category objects are modelled in Blender by Python scripts, so they always match the papers. Objects that turn are photographed all the way round, and `<Spin3D>` shows the picture that belongs to the angle: real 3D at the cost of a picture.

The pass comes out of Blender blank. The app prints your name, photo and address on it ([`components/PassCard.tsx`](../components/PassCard.tsx)), so the pass is always your own.

| Script | Does |
|---|---|
| `design/3d/ticket.py`, `objects.py`, `lib.py` | The models, the light and the materials |
| `design/3d/render.py` | Renders one or more of them |
| `design/3d/pack.py` | Crops, compresses, and writes `assets/3d/index.ts` |
| `design/prints.py` | Prepares the stand-in photographs |
| `design/type/cut.py` | Cuts the eleven widths of the poster letters and measures them |
| `design/icons/build.mjs` | Collects the line icons the app uses (from Lucide) |

## Account pages

Sign-in, sign-up, the forgotten password and your personal details are built the same way: a real object on azur, and under it a plain sheet with the form.

| Page | The object |
|---|---|
| Sign in, forgotten password | Three tickets stick out of the sheet, as out of a pocket |
| Create an account | Your pass, still blank. What you type is printed on it |
| Personal details | Your pass. What you change is printed at once |

- **Everything is on one screen**, on an iPhone SE too. Only very large text on a small phone makes the page scroll.
- **While you type**, the sheet rises just far enough to keep the lines and the button above the keyboard. The title makes room, and the object gets smaller.
- **The form is one card** with a line for every answer. The label lies on the line and moves up when you write. A mistake takes the place of the label, so nothing jumps.

## The scanner

It is used in a hurry, at arm's length and in the dark.

- **The answer is the whole screen**: pelouse to let someone in, tomate to stop them, soleil when the ticket could not be checked. One or two words say why, in poster letters. Below them stands what helps at the door: the seat, or the event that the ticket is really for.
- **The event** is always at the bottom, with its date and a button to change it. Nobody has to choose it when only one event is on.

## Motion

Short, and only where it explains something. A page has at most one such moment.

| Moment | What happens |
|---|---|
| Start | The ticket on the launch screen turns once and becomes the ticket of the first page |
| Sign in | The tickets come up out of their pocket. When you are let in, they jump |
| Create an account | The pass comes down on its strap. When the account is there, it swings |
| Home | The deck of posters tilts with your finger; a poster grows into the page of its event |
| Category | The colour of the paper runs into the new one |
| Seat map | A seat gives way under your finger and turns the colour of the event |
| Payment done | The ticket comes out of the printer line by line, and you pull it off |
| Wallet | The ticket turns over to its code. The code opens by itself from three hours before the start. Saved to your photos, it is a long ticket lying down, three times as long as it is high, with the code on the stub (`LongTicket`) |
| At the door | "You're in" is stamped on the ticket the moment it is scanned |

- Everything a finger moves is on a spring and can be caught again halfway.
- Screens, sheets and tabs use the transitions of the phone.
- Anything you can press gives way at once (`<Press>`), with a light tap in the hand. [`lib/haptics.ts`](../lib/haptics.ts) has the five kinds there are.
- With "Reduce motion" switched on, nothing turns, tilts or flies: pages simply appear.

## States

Every page that loads something has all of them:

| State | Component |
|---|---|
| Loading | `<Bone>` where something will appear, `<Holes>` for a whole page |
| Empty | `<Nothing>`: what will be here, and the way to fill it |
| No connection | The saved copy with a `<Note>`, or `<Failed>` when there is nothing saved. The wallet has no note: at the door, a saved ticket is as good as a fresh one |
| Gone wrong | What happened and what to do, next to where it happened |

Tickets are saved on the phone. They open without a network, because reception at the door is often bad.

## How to

**Add a page.** Start with `<Screen>` and `<TopBar>`. Pages in the tabs ask `useTabArea()` how much room there is.

**Add a form.** Start with `<AccountPage>` (`components/auth/`). It gets a `scene`, such as `<Tickets>` or `<HangingPass>`, and a `<Slip>` with one `<SlipLine>` for every answer. It takes care of the keyboard and of small phones.

**Add a text.** Put it in `i18n/locales/en.ts` and `fr.ts`. The compiler checks every `t("…")`, and that both languages have the same keys.

**Add an icon.** Add its name to the list in `design/icons/build.mjs` and run `node design/icons/build.mjs`.

**Change a paper.** Change it in `theme/tokens.ts` and in `design/3d/lib.py`, then render the objects again:

```bash
blender -b -P design/3d/render.py -- renders all    # Blender 5; "seats" or "hero" renders only that one
python design/3d/pack.py renders                    # needs Pillow and numpy
```

**Change the app icon.** It is the ticket of the welcome page, with taller letters so that the name can be read on a home screen.

```bash
blender -b -P design/3d/render.py -- renders icon
python design/3d/pack.py renders icons
npx expo prebuild --no-clean -p ios                 # an ios folder that is already there keeps the old icon
```

Phones show it after the next build of the app, not after a reload.

**Add a kind of event.** It needs a paper (`theme/tokens.ts`), an object (`design/3d/objects.py`), a stand-in photograph (`design/prints.py`), its name in both languages, and its place in `KINDS` (`lib/events.ts`).

## Licences

Anybody and Instrument Sans are under the SIL Open Font License, the Lucide icons under the ISC License. The continents on the globe come from Natural Earth (public domain).
