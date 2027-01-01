# The community

One person, one checked volunteer, by text, and only while an admin is on duty.

**It's switched off.** Strings shows nothing about it until a server is set up for it. Before a real person uses it, go through [Before real people join](#before-real-people-join). The code is the easy part: this needs people.

To see every side of it with made-up people, run `npm run build:preview` and open `dist-preview/index.html`.

## What we promise, and what keeps the promise

A promise only counts if the server keeps it. Nothing here depends on a button being hidden.

| We promise | What the server does |
|---|---|
| It's only open while an admin is there | With no admin for two and a half minutes, nobody new can start. When the last one signs out, it closes at once |
| Every volunteer has been checked | Nobody can be approved without a video call with ID, four lessons, five promises and a practice chat. The database itself refuses if the call, the promises or the practice is missing |
| Volunteers never learn who someone is | They see the name that person chose. Phone numbers, links, emails and usernames are taken out of messages |
| Admins can't browse conversations | Opening one needs an alert or a report about that conversation. It lasts half an hour, and it's written in the record |
| Nobody can edit the record | The database refuses to change or delete a line. Each line is signed together with the one before it, so a forced change shows |
| Conversations go after 30 days | Or as soon as the person asks. One that's been reported is kept until the report is decided |
| Blocked means blocked | Deleting the account doesn't help. We keep a scrambled fingerprint of the email, and nothing else |
| Volunteers are looked after | One conversation at a time, a break after a hard one, and "How are you?" before the next |

The rules are all in [`server/community/rules.ts`](../server/community/rules.ts). [`tests/community/suite.ts`](../tests/community/suite.ts) tries to break each one.

## What's kept

| What | Locked? | For how long |
|---|---|---|
| What both sides write, reports, and why someone wants to volunteer | Yes, with AES-256-GCM. The key is only on the server, never in the database | 30 days, or until deleted |
| Emails | Yes, and a scrambled fingerprint for finding them | Until the account is deleted, or a year unused |
| The name someone chose, what it's about, and when | No | Same as the conversation |
| A volunteer's first name and what they've been through | No | Until they leave |
| Sign-in codes, and where they were asked from | Scrambled | A day at most. A code stops working after ten minutes |
| The record of what admins did | No. It has first names, and never what anyone said | Kept |

Your database host makes backups of its own. Choose one that keeps them for a week or less, or "deleted after 30 days" stops being true.

## Trying it on your computer

You need Node 22.9 or newer, and [Postgres](https://www.postgresql.org/download/).

```bash
createdb strings && npm install && npm run build
```

Copy `.env.example` to `.env` and fill in the community part. `npm run community -- key` makes a key. For email, a free test inbox such as Mailtrap shows you the codes without sending anything.

```bash
npm run community -- owner you@example.com "Your first name"
```

That makes the tables and prints a link. Start Strings with `npm start`, open the link in Chrome or Firefox, and set up your sign-in. Safari only keeps sign-ins on `https` sites, so it won't work there until Strings is online.

## Putting it online

1. **A database.** Any Postgres with daily backups. Pick a place near your people: for India, Mumbai. On hosts such as Supabase, use the "pooler" address.
2. **Email.** Any service with SMTP. Set up SPF and DKIM with them, or the codes will land in spam.
3. **The key.** Keep a copy somewhere safe that isn't the database. Without it, nothing can be read again.
4. **The settings** in `.env.example`, on your host. `STRINGS_SITE` is the public address, and it has to start with `https://`.
5. **The tables and the owner.** Run the `owner` command above, on your own computer, with the real settings.
6. **A second admin**, from the Admins tab. You want this before the first evening, not after it.

On Vercel, `vercel.json` already asks once a day for old conversations to be deleted. Our own server does it every hour.

## Running an evening

**Before**
- [ ] Two admins know who's on, and who's the spare
- [ ] At least two volunteers have said they're coming
- [ ] You've had a decent day yourself. If not, swap

**During**
- Open Strings from the dashboard, and keep that page in front of you. It makes a sound when someone needs you
- Get to a handover within two minutes. The volunteer stays until you're there
- Read "What to say" beside the conversation. Everything you need is on that page
- Close to new people half an hour before you want to stop

**After**
- [ ] Every conversation has finished
- [ ] You've checked on any volunteer who said they weren't okay
- [ ] You've talked to your other admin for ten minutes, even if it was quiet
- [ ] Open reports are decided within a day. Someone is waiting on each one

## If something goes wrong

1. **Someone may be in danger, and there's nobody to ask.** Give them the emergency number for where they are, and stay. You can't send anyone, because you don't know who or where they are. Say so.
2. **A volunteer did something wrong.** Pause them from the Volunteers tab. It works at once. Then read the report and decide.
3. **An admin's phone or laptop is lost.** The owner removes them in the Admins tab, which signs them out everywhere, and invites them again. If it's the owner's, run the `owner` command again with the same email.
4. **You have to stop everything.** Set `STRINGS_COMMUNITY=off`. It disappears for everyone within a minute, and the rest of Strings carries on.
5. **The record says it's been changed.** Someone got into the database itself. Switch the community off, change the database password, and get help.
6. **Something private got out.** Write down what, when and whose. From May 2027, India's rules ask you to tell the people affected and the Data Protection Board straight away, with the details within 72 hours. Get advice the same day.
7. Afterwards, write down what happened, and add a test that would have caught it.

## Checked against the security guide

This is Part 2, sections 1, 3 and 6 of the *Mobile App Development Standards & Security Guide*, which didn't apply while Strings had no accounts.

**Built and tested:** ownership checks on every request, two-factor sign-in for admins, limits on guessing codes and passwords by person and by place, strict checks on everything that comes in, separate values in every database question, AES-256-GCM with a new nonce each time, deleting an account and taking a copy inside the app, no other site allowed to frame or call it, and sign-in emails that don't say what Strings is.

**Done differently, on purpose**

| The guide asks for | What we do, and why |
|---|---|
| OAuth with an outside provider, never your own sign-in | Our own, from standard parts: one-time codes, RFC 6238 and server sessions. An outside provider would learn who comes here on their worst nights. It makes the outside test below more important, not less |
| Short tokens that refresh themselves | That's for apps that hold tokens. A browser holds a cookie no script can read, and the server can end it at any moment. A day for someone who needs to talk, two weeks for a volunteer, 15 idle minutes for an admin |
| Argon2id or bcrypt | scrypt at the strength OWASP recommends. It's built into Node, so there's no extra package to trust |
| Changing keys regularly | Not built. Changing the key would lose every account and every block. It would need a slow changeover from old to new |

**Still to do:** an outside security test, OWASP ZAP against a test server, and a firewall in front (most hosts have one). Before the phone apps can have the community, they need to prove requests come from the real app, and a way to tell a volunteer they're needed when the app is closed.

## Before real people join

**Someone qualified has checked**
- [ ] A mental health professional: the four lessons, "What to say", the two questions at the door, what a volunteer is asked to hold, and what happens in an emergency
- [ ] A lawyer: terms, a privacy policy, the details on the "Where your words go" page, and what India's rules for data and for chat services ask of you
- [ ] An outside security tester

**You have**
- [ ] Two admins who've both practised a handover, in the demo and on the test server
- [ ] At least four volunteers who've been through every step
- [ ] Confirmed every number in `src/lib/helplines.ts` and `src/community/guide.tsx`. The Irish and American child helplines have only been checked in a directory
- [ ] An inbox for `STRINGS_CONTACT` that someone reads every day

**Then a small trial.** About five volunteers you know and twenty people, two evenings a week, for a month. Decide beforehand what would make you stop. Look at:
- How long people wait, and how many leave before anyone answers
- How many say they feel lighter afterwards
- How quickly a handover is picked up. More than two minutes means you need more admins
- How volunteers say they are. If they're often shaken, slow down

## What it can't do

- **The danger check misses most things that are said indirectly.** On 40 new sentences it caught 6. Volunteers are the real safeguard, which is why "When to hand over" is a lesson and not a footnote
- **The message filter can be fooled.** It catches numbers that are spaced out or spelled in words. It won't catch a riddle
- **Nobody can stop a photo of a screen**
- **It only speaks English**, and the filter knows a little Hindi
- **Nothing reaches a volunteer whose page is closed.** They have to be there

## What it's based on

- People feel safer saying hard things when they're anonymous, and safety comes from good moderators as much as from rules: [504 people on three UK forums](https://doi.org/10.2196/75320), and [a review of 102 sources](https://doi.org/10.2196/55750)
- Crisis line volunteers are at higher risk of poorer wellbeing themselves: [a review of 13 studies](https://doi.org/10.3390/ijerph17051641)
- Asking someone whether they're thinking about suicide doesn't make it more likely: [a review](https://doi.org/10.1017/S0033291714001299) found no study where it did
- Practising without feedback made beginners' empathy worse, and with feedback they improved: [a trial with 94 people](https://arxiv.org/abs/2505.02428)

We read summaries of these, most of them on PubMed, not the full papers. None of them tested Strings.
