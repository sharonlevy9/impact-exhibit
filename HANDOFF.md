# HANDOFF — FEELING LUCKY? exhibit (Interaction course)

Formerly "IMPACT". The repo name and URLs still say impact-exhibit / projects/crack.

Handoff from a Claude.ai chat session to Claude Code. Owner: **Sharon Levy** (industrial-design student, HIT). She
writes in Hebrew and English; reply in the language she uses (usually Hebrew). Project partner: Ohad Fishbain.

## What this is

A physical/phone installation built on a "micro:bit ↔ phone" protocol given in the course (the original course
example was "Autumn Leaves"; its code was never available, so this repo was written from scratch from that example's
SETUP description).

**Visitor flow:** scan QR → phone page opens → game-style **PRESS START** → instructions: put the phone **face-down on
the stand** and **press the physical button** → a solenoid knocks the back of the phone → at that moment the page
switches to a fake **cracked screen** (procedural SVG cracks, LCD lines, ink bleed, static, sound, vibration) → visitor
lifts the phone and sees it "broken" → tap → reveal "Relax — your phone is fine" → Play again / Exit.

Live site (GitHub Pages, branch `main`, root):
- Phone: `https://sharonlevy9.github.io/impact-exhibit/projects/crack/` (`?demo` = no Ably/hardware, shows a DEMO: HIT button)
- Gateway (laptop, Chrome/Edge only): `https://sharonlevy9.github.io/impact-exhibit/gateway/`
- Hub: `https://sharonlevy9.github.io/impact-exhibit/`

## Architecture

```
P2 button → CONTROLLER micro:bit ──P1 HIGH 60 ms──► Gravity MOSFET ──► JF-0826B solenoid
                              └── radio "crack:HIT" (sent twice) ──► RECEIVER micro:bit ──USB serial──►
      gateway page (laptop) ──Ably channel "exhibit:crack", message name "HIT"──► phone page → cracked screen

phone PRESS START ──Ably presence enter on "exhibit:crack"──► gateway ──USB──► RECEIVER ──radio "crack:PLACED"──► CONTROLLER shows 🙂
phone exits / hides tab ──presence leave──► … "crack:LEFT" ──► CONTROLLER shows 💤
CONTROLLER boots ── "crack:HELLO" ──► gateway replies PLACED/LEFT
```

- Radio group **77**. Messages `project:COMMAND`, ≤ 19 chars (project ≤ 10 `[a-z0-9-]`, command ≤ 8 `[A-Z0-9_]`).
- **Safety invariant:** the solenoid fires ONLY from the physical button (P2) or micro:bit button A. Nothing received
  by radio — hence nothing from a phone — can fire it. Keep it that way.
- One phone per station: phones enter Ably presence; earliest timestamp wins, later phones see "Station in use".
- Leaving the tab / locking the phone → presence leave → station freed.

## Files

| Path | What |
|---|---|
| `projects/crack/index.html` | Phone page. `TEXT` object at top = all UI strings in English and Hebrew (EN/HE switch, RTL, saved choice, `?lang=`). Design canvas: Claude artifact "IMPACT — Wireframes & Design System", page "A1 · Feeling Lucky (EN/HE)". `?x=&y=` = crack impact point (0–1). `HINT_AFTER_MS`. |
| `lib/exhibit.js` | Shared phone helper: `Exhibit.init/claim/release/exit/send/simulate`, wake lock, persistent clientId, demo mode. |
| `lib/config.js` | **Limited** Ably `phones` key (public by design — publish/subscribe/presence on `exhibit:*` and `phone` only). |
| `lib/ably.min.js` | Vendored `@ably/pubsub-device` 3.3.0 CDN bundle (global `AblyPubSub.createClient`). Ably accounts on MAU pricing require this v3 lib — don't swap for `ably` v2. |
| `lib/qrcode.js` | Vendored `qrcode-generator` (global `qrcode`). |
| `gateway/index.html` | Laptop page: Ably (gateway key in localStorage, never in files), Web Serial (`baudRate 115200`, `bufferSize: 16`), HELLO/READY handshake, `gateway:ALIVE` heartbeat watch, dedupe (600 ms), garbled-line banner, presence → PLACED/LEFT, `phone` channel → radio, QR + full-screen, "Test without hardware". `PROJECTS = ["crack"]`. |
| `microbit/crack-station.ts` | CONTROLLER (MakeCode JS). Constants: `STRIKE_MS=60`, `COOLDOWN_MS=2500`, `PRESSED=1`, `REQUIRE_PHONE=false`. |
| `microbit/gateway-microbit.ts` | RECEIVER (MakeCode JS). Pads every serial line with a line of spaces (forces the USB chip to flush — keep this). |
| `SETUP.md` | Full setup guide **in Hebrew** (wiring, Ably, MakeCode, testing, log reference). |
| `index.html` | Hub with links. |

## Hardware (CONTROLLER)

- micro:bit V2 on **DFRobot IO Extender for micro:bit V2.0**.
- **P2** ← Gravity Digital Push Button (reads 1 while pressed).
- **P1** → Gravity MOSFET Power Controller (DFR0457; VIN 5–36 V; load between VOUT and GND).
- **JF-0826B** push-pull solenoid on VOUT/GND, own battery pack on VIN (match the solenoid's rated voltage).
- Advised: flyback diode (1N4007 / 1N5819) across the solenoid, stripe to VOUT — DFR0457 has none. Status unknown.
- Advised: soft tip (rubber/felt) on the plunger; ramp `STRIKE_MS` up from low.

## Status (as of 2026-12-04)

Done / confirmed:
- Repo created and pushed; GitHub Pages is live.
- Phone page + gateway page tested headless in demo mode (crack renders, no JS errors).
- Solenoid confirmed working with a P1 on/off test program (Sharon, 2026-11-29).
- Ably app created; keys `Phone` (in `lib/config.js`) and `gateway` created with Publish/Subscribe/Presence and
  channel restrictions `exhibit:*` + `phone`.

Not yet confirmed:
- **End-to-end run** (button → phone cracks) has not been reported back.
- MakeCode programs were never compiled outside MakeCode; the solenoid test worked, the full station/gateway programs
  were flashed but full behaviour is unconfirmed.
- Whether Sharon removed a stray trailing backslash in the `Phone` key's restriction (`exhibit:*\` → `exhibit:*`).
  If phones get "Channel denied access", this is why.
- **The `gateway` key was exposed in a screenshot in the chat** — recommended revoking it in Ably and creating a new one.
  Unknown whether done. Never write the gateway key or the Root key into any file.

## Likely next steps

1. Walk Sharon through the end-to-end test (SETUP.md §5); debug from the gateway log.
2. Tune feel: `STRIKE_MS`, crack impact point (`?x=&y=` to match the solenoid position, mirrored since phone is face-down), timing of hint/reveal.
3. Translate `TEXT` to Hebrew if she wants (watch RTL: add `dir="rtl"` to text containers).
4. Possibly: stand design, gallery-laptop shortcut (the original course kit had a PowerShell shortcut script — not ported).

## Gotchas

- GitHub Pages takes up to ~10 min to update; Ctrl+Shift+R on laptop, close/reopen tab on phone.
- Never "Connect device"/pair MakeCode to the RECEIVER — it steals serial bytes (garbled lines).
- MakeCode: always a NEW empty project, JavaScript mode, paste the whole `.ts`.
- `basic.showIcon` blocks 600 ms by default — the code passes `0` as interval; keep it that way around the strike.
- Commit identity used so far: `Sharon Levy <sharonlevy9@users.noreply.github.com>`.
