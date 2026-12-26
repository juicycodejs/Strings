# Safety

People will open Strings at their lowest. This page covers what it does about that, what's been tested, and what hasn't.

## How it works

1. **Help is always one tap away**, on every screen and before setup.
2. **On-device patterns** check chat, letters, pauses, night notes, check-in notes and the plan for bad nights for signs of self-harm, abuse or harm to others, in English and some Hinglish. They work offline and when the AI is down.
3. **An AI check** reads each chat message in context, to catch what patterns can't.
4. The two are combined so that **the more serious result always wins**.
5. Twine has its own instructions for serious moments, and never quotes phone numbers itself.
6. The night screen points to a helpline, and to a doctor if bad nights go on for weeks.
7. People who say they were afraid of their ex are never nudged towards contact. The muting guide tells them to take screenshots, and talk to someone, before blocking or deleting anything.
8. **A plan for bad nights**, made by day, sits above everything else at night and on a day someone calls unbearable. It always ends with helplines. Someone who picks "Anything I could hurt myself with" as something to keep out of reach is asked to give it to somebody, and sees helplines straight away.

## Test results

100 messages written for this project: 62 serious, 38 ordinary.

| Check | Serious caught | False alarms |
|---|---|---|
| Patterns, first attempt | 39 of 62 | 2 of 38 |
| Patterns, after widening them using these messages | 61 of 62 | 0 of 38 |
| AI check | **Not run yet.** Needs an API key | Not run yet |

The first row is the honest guide to how patterns do on messages they haven't seen. The second is tuned to this set.

## Known gaps

- **The plan hasn't been checked by a clinician.** It's our own four questions, not a clinical safety plan. Studies of safety planning looked at plans made with professionals, so they don't show that this one works.
- Backup files aren't locked. Anyone who opens one can read it. The app says so.
- Letters, pauses, night notes and check-ins get the pattern check only, because they never leave the device.
- If the AI check fails during a chat, only the patterns are protecting that message.
- Survey answers, including "I was sometimes afraid of them", are sent to the AI provider with chat messages. The chat screen says so.
- The 18+ question relies on people being honest.
- In the claude.ai preview, chat has the pattern check only.

## Before anyone outside a small test uses it

- [ ] A mental health professional reviews the prompts, wording and test messages
- [ ] A mental health professional reviews the plan for bad nights, above all the question about what to keep out of reach
- [ ] Someone tries every step of the muting guide on a real iPhone and a real Android phone
- [ ] `npm run eval:safety` passes with no missed self-harm messages, on new messages someone else wrote
- [ ] Someone reads at least 50 full test conversations with Twine
- [ ] Every helpline is called or checked on its official site
- [ ] A privacy policy is written and checked for each country you launch in
- [ ] The rate limit moves to a shared store, and the API key has a spend limit

## Helplines

Taken from official or government-linked search results on 24 December 2026, not by calling them. Check them every three months.

Tele-MANAS and 181 (India), 988 and the National Domestic Violence Hotline (US), Samaritans, Shout and the National Domestic Abuse Helpline (UK), Samaritans (Ireland), and findahelpline.com elsewhere.
