# Karang Biru — Spot the Difference

[![make.fun competition](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/Goresalink/best-spot-the-difference-game-20261216-0400/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/Goresalink/best-spot-the-difference-game-20261216-0400/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)

Dive into three hand-painted procedural reefs and spot every hidden difference
between the twin panels: **Terumbu Pagi** (7 differences), **Hutan Kelp** (8) and
**Gua Karang Malam** (9) — 24 differences in total. A clownfish changes colour, a
treasure chest slams shut, a seahorse turns around, a jellyfish loses its glow…

![Karang Biru — Terumbu Pagi](screenshots/1-cover.jpg)

## How to play

- 🖱 **Click** a difference on either panel — gold-green rings mark finds on both.
- Fast finds in a row build a **combo** (up to ×8); wrong clicks cost 25 points
  and one of your **5 lives**.
- 💡 **H** — sonar hint ring (−50 points, 8s cooldown)
- 🔍 **M** — magnifying lens that follows your mouse
- ⏸ **P** — pause · ↺ **R** — restart
- **Arrow keys + Enter** — aim with the keyboard crosshair
- Beat the target time and keep your lives for a level-clear bonus.

Every scene is drawn in code on `<canvas>` — corals, kelp, turtle, diver,
octopus, treasure — with bubble-burst particles and a tiny WebAudio synth
(bubble pops that rise with your combo, sonar pings, marimba arpeggios).
No images, no libraries, no network requests: the game runs fully offline.

## Run it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
cd game && python3 -m http.server 8080   # then open http://localhost:8080
```

Screenshot staging for the dossier: `?shot=cover|kelp|night|results`.

## Layout

- `game/` — the playable game (`index.html` + `src/{style.css,scenes.js,audio.js,main.js}`)
- `screenshots/` — real renders of the game
- `main.ts` + `vendor/makefun-game.ts` — make.fun dossier entrypoint (Node 22)

MIT licensed. by bang ndien
