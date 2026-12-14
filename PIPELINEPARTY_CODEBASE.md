# PipelineParty — Codebase snapshot

**Status:** Living summary of the **as-built** app  
**Last updated:** 2026-12-14 (easy ECE552 pack + pack picker)  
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

- **Solo allowed** (`minPlayers: 1`); last-player-standing win only applies with 2+ players in the room
- Starting lives **3**, max **4**, streak **3** correct → +1 life (segmented bar in play UI)
- Invalid/used answers reset streak but **keep the turn** (timer keeps running; no life lost); empty input is ignored; only timeout / correct answer advances
- Turn timer **15s**; deadline stored on room; one scheduled timeout per deadline (active client +350ms, others +1.2s). Must not reschedule on the UI tick or the timeout never fires.
- Answers normalized (case/punct/space); must match pack aliases; no reuse on current question
- New question after **3** accepted answers on the current prompt
- Clockwise seats; random first active seat on start
- End screen shows standings + expandable round review (prompts, answers got, full pack aliases); host rematch returns to same room code lobby
- If the host leaves lobby/ended/playing, `hostUid` passes to the lowest remaining seat so others can start or rematch
- Leaving during `playing` ends the match for everyone (`endReason` notes who left; sole remaining living player wins if applicable)
- Active player’s draft is mirrored to `game.draftAnswer` (debounced ~80ms, field patch) so others see typing live
- `game.questionHistory` archives each prompt’s accepted answers for the end-screen review

## Content

- Default pack: `data/packs/course-ece552-v1.json` — **ECE552 Standard** (**100** prompts)
- Easy pack: `data/packs/course-ece552-easy-v1.json` — **ECE552 Easy Warm-up** (**50** broader intro prompts)
- Fallback/demo pack: `data/packs/sample-v1.json` (**30** questions)
- Host picks pack when creating a room (home page dropdown)
- Raw Quercus export lives under `content/raw/` (gitignored; do not commit PDFs)
- `npm run validate-packs` fails if any question has fewer than 3 answers
- Lobby shows the active pack title
- Prompts are original study prompts inspired by lectures/exams — not copies of exam questions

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
