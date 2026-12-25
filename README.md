# 🥏 Bag Creator

A web app for designing, saving, and sharing custom disc golf bags. Pick a max throw distance and bag size, and the builder picks discs across putters, midranges, fairways, and distance drivers to cover every shot.

![Bag Builder screenshot](screenshots/bag-builder.png)

## Features

- **Bag Builder** — distance-based disc selection across throwing putters, midranges, fairway drivers, and distance drivers, filtered by manufacturer (Innova, Discraft, Trilogy, MVP, Discmania, Prodigy). **Keep** the discs you like and **New bag** rerolls the rest (`bag-fit.js`).
- **My Bag** — add, remove and drag discs to build your bag. Signed out it is kept on the device; signed in, in your account. Every change has a 5-second Undo.
- **Share Bag** — a `custom-bag.html?bag=…` link opens the bag read only for anyone, with **Save a copy**.
- **Disc Archive** — browse the full disc catalog and add discs to your bag.
- **Community** — view other users' bags.
- **Share image** — on My Bag and on a shared bag page, **Image** draws a 1080×1350 PNG of the bag (discs by type with flight numbers) and opens the phone share sheet, or downloads it on desktop (`bag-card.js`).
- **Auth + Profiles** — Supabase auth with a per-user profile page; users can only read and write their own bag data.

## Tech stack

- **HTML / CSS / JavaScript** — vanilla, no framework
- **Supabase** — Postgres for bag storage, Auth for accounts, Row-Level Security for per-user data isolation
- Multi-page architecture: `index.html`, `custom-bag.html`, `view-bag.html`, `archive.html`, `social.html`, `profile.html`, `login.html`

## Running locally

Open `index.html` in a browser, or serve the directory with any static server:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

Requires a `supabase-config.js` with a project URL and anon key.

## Tests

```bash
node --test   # catalog checks for discs.js, share-image layout (bag-card.js), bag links, search and storage (bag-store.js), builder counts (bag-fit.js), nav avatar rendering
```
