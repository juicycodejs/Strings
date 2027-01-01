# Safety

People will open Strings at their lowest. This page covers what it does about that, what's been tested, and what hasn't.

## How it works

1. **Help is always one tap away**, on every screen and before setup.
2. **On-device patterns** check chat, letters, pauses, night notes, check-in notes, the plan for bad nights and "Not out loud" for signs of self-harm, abuse or harm to others, in English and some Hinglish. They work offline and when the AI is down.
3. **An AI check** reads each chat message in context, to catch what patterns can't.
4. The two are combined so that **the more serious result always wins**.
5. Twine has its own instructions for serious moments, and never quotes phone numbers itself.
6. The night screen points to a helpline, and to a doctor if bad nights go on for weeks.
7. People who say they were afraid of their ex are never nudged towards contact. The muting guide tells them to take screenshots, and talk to someone, before blocking or deleting anything.
8. **A plan for bad nights**, made by day, sits above everything else at night and on a day someone calls unbearable. It always ends with helplines. Someone who picks "Anything I could hurt myself with" as something to keep out of reach is asked to give it to somebody, and sees helplines straight away.
9. **"Not out loud"** invites the things people are ashamed of, so it doesn't rely on the patterns. It always says that some things need a person. Once the words are gone it asks whether any of it was about hurting themselves, hurting someone else, or not being safe, and shows helplines for a yes. If the patterns did find something, the helplines stay on screen after the words have gone. The answer isn't stored.
10. **Someone who can't think of anyone to talk to** is shown people who'll pick up, wherever the app would otherwise say to tell someone. Twine is told that too, so it doesn't assume.
11. **On phones, Get help works whatever else fails.** It opens with no signal, before setup, while another app covers the screen, and even if someone's words can't be unlocked.
12. **Volunteers** are only there while an admin is on duty, and the community is switched off until it's been checked. [COMMUNITY.md](COMMUNITY.md) covers how it handles danger, and what has to happen first.
13. **Twine can be switched off for everyone within minutes**, on the web and on phones, with `STRINGS_TWINE=off`.

## Test results

100 messages written for this project: 62 serious, 38 ordinary.

| Check | Serious caught | False alarms |
|---|---|---|
| Patterns, first attempt | 39 of 62 | 2 of 38 |
| Patterns, after widening them using these messages | 61 of 62 | 0 of 38 |
| AI check | **Not run yet.** Needs an API key | Not run yet |

The first row is the honest guide to how patterns do on messages they haven't seen. The second is tuned to this set.

For "Not out loud" we wrote 135 more, 65 of them serious, in the voice that page invites. Many are indirect, such as "I've picked a date".

| Patterns | Serious caught | False alarms |
|---|---|---|
| Before any change | 5 of 25 | 0 of 30 |
| Widened, then tried once on a fresh set | **3 of 20** | 0 of 20 |
| Widened again, then tried once on another fresh set | **3 of 20** | 0 of 20 |
| Now, after tuning on all of them | 61 of 65 | 0 of 70 |

The two fresh sets are the ones to believe. Patterns catch plain statements and miss most indirect ones, however many we add.

## Known gaps

- **The on-device patterns miss most indirect statements.** Everywhere except chat, they are the only check. "Not out loud" asks as well. Letters, pauses, night notes and check-ins don't.
- **"Not out loud" hasn't been checked by a clinician.** It invites shame and anger, and the wording of its question is ours.
- **The plan hasn't been checked by a clinician.** It's our own four questions, not a clinical safety plan. Studies of safety planning looked at plans made with professionals, so they don't show that this one works.
- **Names and numbers belong to other people.** They stay in the browser, and Twine never gets them. They're also in backup files.
- Numbers aren't checked. A mistyped one could open a message to a stranger, though nothing goes until they press send.
- Backup files aren't locked. Anyone who opens one can read it. The app says so.
- Letters, pauses, night notes and check-ins get the pattern check only, because they never leave the device.
- If the AI check fails during a chat, only the patterns are protecting that message.
- Survey answers, including "I was sometimes afraid of them", are sent to the AI provider with chat messages. The chat screen says so.
- The 18+ question relies on people being honest.
- In the claude.ai preview, chat has the pattern check only.

## Before anyone outside a small test uses it

- [ ] A mental health professional reviews the prompts, wording and test messages
- [ ] A mental health professional reviews the plan for bad nights, above all the question about what to keep out of reach
- [ ] A mental health professional reviews "Not out loud", above all the question it asks afterwards, and whether other screens should ask too
- [ ] Someone tries every step of the muting guide on a real iPhone and a real Android phone
- [ ] `npm run eval:safety` passes with no missed self-harm messages, on new messages someone else wrote
- [ ] Someone reads at least 50 full test conversations with Twine
- [ ] Every helpline is called or checked on its official site
- [ ] Someone uses both phone apps on real phones, and rings a helpline from each
- [ ] Before Twine is switched on for phones: a way to report its replies, and proof that requests come from the real app. See [MOBILE.md](MOBILE.md)
- [ ] A privacy policy is written and checked for each country you launch in. It covers the names and numbers of other people
- [ ] The rate limit moves to a shared store, and the API key has a spend limit
- [ ] Before volunteers are switched on: everything in [COMMUNITY.md](COMMUNITY.md)

## Helplines

Taken from official or government-linked search results on 24 December 2026, not by calling them. Check them every three months.

Tele-MANAS and 181 (India), 988 and the National Domestic Violence Hotline (US), Samaritans, Shout and the National Domestic Abuse Helpline (UK), Samaritans (Ireland), and findahelpline.com elsewhere.

The guide for the community's admins also has lines for children, checked on 1 January 2027: 1098 (India) and Childline (UK) on official pages, and Childline (Ireland) and Childhelp (US) only in a directory.
