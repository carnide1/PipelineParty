# PipelineParty — Codebase snapshot

**Status:** Living summary of the **as-built** app  
**Last updated:** 2026-12-14  
**Local path:** `C:\PipelineParty`  
**GitHub:** `https://github.com/carnide1/PipelineParty.git`  
**Firebase project:** `pipelineparty-31d3b`

This file is the default briefing for “how the app works now.” Product build order lives in `PIPELINEPARTY_IMPLEMENTATION_GUIDE.md`.

---

## What this product is

Private multiplayer study party game. Players pick a display name (no email accounts), create or join a room by code, take timed turns answering course-style questions, lose lives on timeout, and can refill a life via a correct-answer streak bar.

---

## Tech

| Layer | Choice |
|---|---|
| App | Next.js 16 App Router, React 19, TypeScript, `app/` at repo root |
| Auth | Firebase **Anonymous** Auth via client `AuthProvider` + `AuthBoot` |
| Data | Cloud Firestore `rooms/{code}` |
| Content | Static JSON packs in `data/packs/` (default `sample-v1`) |
| Hosting (intended) | Vercel Hobby |
| Package manager | npm |

---

## Routes

| Path | Purpose |
|---|---|
| `/` | Name + create room / join by code |
| `/room/[code]` | Lobby, live play, or ended (same page switches on `status`) |

---

## Firestore

- Collection: `rooms/{roomCode}`
- Important fields: `hostUid`, `status`, `settings`, `players`, `playerUids`, `packId`, `game`
- Rules require signed-in users; `playerUids` mirrors `players[].uid` for membership checks
- No Cloud Functions in V1

---

## Game rules (as built)

- Starting lives **3**, max **4**, streak **3** correct → +1 life
- Turn timer **15s**; deadline stored on room; clients call `timeoutRoomTurn` when due
- Answers normalized (case/punct/space); must match pack aliases; no reuse on current question
- New question after **3** accepted answers on the current prompt
- Clockwise seats; random first active seat on start

---

## Commands

| Command | What |
|---|---|
| `npm run dev` | Local app |
| `npm test` | Engine/unit tests |
| `npm run build` | Production build |
| `firebase deploy --only firestore:rules` | Publish rules |

---

## Env

All `NEXT_PUBLIC_*` — see `.env.local.example`. Never commit `.env.local`.
