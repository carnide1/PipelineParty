# PipelineParty

Multiplayer course study party game (Puffer Party–inspired). Private rooms, timed turns, lives, course question packs.

## Stack

- Next.js (App Router) on **Vercel Hobby**
- **Firebase Spark:** Anonymous Auth + Cloud Firestore
- Question packs as static JSON in `data/packs/`

## Local setup

1. Copy `.env.local.example` → `.env.local` and fill Firebase web config values.
2. `npm install`
3. `npm run dev` → http://localhost:3000
4. Deploy rules (once): `firebase deploy --only firestore:rules`

Full click-by-click plan: [`PIPELINEPARTY_IMPLEMENTATION_GUIDE.md`](./PIPELINEPARTY_IMPLEMENTATION_GUIDE.md).
