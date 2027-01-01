# Strings

Get through the next ten minutes, then the next thirty days.

Strings is for adults in the first weeks after a breakup. It runs in a browser, and as an app for Android and iPhone. It opens with one question, "What do you need right now?", and gives you one thing to do about it.

| When you're thinking | Strings gives you |
|---|---|
| "I can't sleep" | A place to leave the thought until morning, help after a bad dream, and something dull to think about |
| "I need my people" | A message to a friend or family, already written, and one tap from WhatsApp, a text or a call |
| "Something set me off" | Help when a couple, a film or a song turns into "why me?" |
| "I'm about to text my ex" | A ten-minute pause, with somewhere to type it instead |
| "I need to talk" | Twine, an AI that listens, helps you think, or makes you laugh |
| "Calm me down" | A string to breathe with, or five prompts to come back to the room |
| "Take my mind off it" | A puzzle about untangling knots |
| "Get it out of my head" | Unsent letters you can keep or let unravel, and a place for what you don't say out loud |

For calmer moments there's a plan for bad nights, a guide to muting an ex in seven places, and backups people can keep and bring back. A plan made by day comes first on the screen at night.

Opening Strings always starts at the landing page. New people go on to six questions they can skip, and anyone who's set up can go straight in from its first scene. The answers, the time of day and what has left them lighter decide what comes first, which small task they get each day, and what Twine knows about them. A daily check-in and one small task a day run underneath. After a heavy day, the check-in asks whether anyone knows, with a message ready to send. People who are also out of work get a version that covers that.

**Strings is not therapy or an emergency service.** It hasn't been reviewed by a clinician yet. See [docs/SAFETY.md](docs/SAFETY.md) for what has to happen before a public launch.

## Run it

You need Node 22.9 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

Add an Anthropic API key to `.env` to turn on Twine. Everything else works without one.

| Command | What it does |
|---|---|
| `npm test` | Runs the tests. No key needed. Set `TEST_DATABASE_URL` to an empty Postgres database to run the community's rules on a real one as well. It gets wiped |
| `node tests/community.cjs` | Runs the community for real, with a browser each for a person, a volunteer and an admin. Needs the same database |
| `npm run test:browser` | Walks through the app and checks every screen at 14 sizes, in a real browser. Needs the app running and Playwright installed. To save time, split the second half into parts that run at once, such as `PART=1/2 node tests/responsive.cjs` |
| `npm run build` then `npm start` | Runs the production version |
| `npm run eval:safety` | Measures the AI safety check on 235 made-up messages. Needs a key and costs a little |

## The phone apps

Both are in `/mobile`, and carry the same screens as the web app. [docs/MOBILE.md](docs/MOBILE.md) covers how to build them, how they keep people's words private, and what has to happen before they go to a store.

## The community

Trained volunteers who listen, one person at a time, by text, while an admin is on duty. It has its own sign-in, an admin dashboard and a database. **It's switched off** until you set it up, because it needs people on duty and not just a server. [docs/COMMUNITY.md](docs/COMMUNITY.md) is the handbook. `npm run build:preview` makes a page where you can try every side with made-up people.

## Put it online

The repository is laid out for Vercel, though it hasn't been deployed there yet: import it, add `ANTHROPIC_API_KEY` as an environment variable, and deploy. Any host that runs Node also works, with `npm run build` and `npm start`. Set a monthly spend limit on the key first. The built-in rate limit is only a first line of defence.

## How it's built

- React, TypeScript and Tailwind CSS in `src/`
- One small endpoint in `server/chat.ts`, shared by local development, `npm start` and Vercel
- No database and no accounts, unless you switch on the community. Entries stay in the browser, and only messages to Twine, with the survey answers, leave the device
- The community is in `server/community` and `src/community`. What anyone may do is decided in `server/community/rules.ts`, never on a screen
- Browsers can clear what a site has saved, so people can keep a backup as a file. `src/lib/backup.ts` checks every part of a file before letting it in, and adds it to what's there instead of replacing it
- People and their numbers are in `src/lib/people.ts` and `src/lib/phone.ts`
- The muting steps are in `src/lib/mute.ts`, and the questions in the plan are in `src/lib/plan.ts`. Read [docs/SAFETY.md](docs/SAFETY.md) before changing the plan
- Styling is Tailwind classes in the components. `src/styles.css` holds the theme: colours, text sizes and animations. Buttons, text boxes and other shared pieces are in `src/components/ui.tsx`
- Titles are set in Marcellus and everything else in Overlock. Both are open fonts that ship with the app, so nothing loads from another site
- The menu is `src/components/Header.tsx`. On a phone the tabs sit at the bottom, where a thumb can reach them. "Get help" stays at the top on every screen
- Colours follow the time of day, chosen in `src/lib/sky.ts`. Use the theme's own names, such as `text-soft` or `bg-raw`, instead of Tailwind's fixed colours. They change with the sky, and a test keeps them readable
- The thread is drawn in `src/lib/thread.ts`. It starts with four loops, and they come undone on days 5, 11, 17 and 22. Animation is reduced for people who ask their device for less motion
- What each person sees first is decided in `src/lib/personal.ts`
- `src/lib/native.ts` is the one place the phone apps plug into. In a browser it stays empty
- Prompts in `src/lib/prompt.ts`, on-device safety patterns in `src/lib/safety.ts`

## Read more

- [Product brief](docs/PRD.md): who it's for, what's in, what's out, how we'll know
- [Research](docs/RESEARCH.md): what shaped it, and the gaps
- [Safety](docs/SAFETY.md): how risk is handled, test results, launch checklist
- [Community](docs/COMMUNITY.md): what it promises, how to run an evening, and what has to happen before real people join
- [Phone apps](docs/MOBILE.md): how they're built, the security checklist, and what the stores need
