# Research behind Strings

December 2026. Desk research, not user research.

## What this is missing

**No Reddit threads or X posts were read.** Both sites were blocked where this was built, and search results didn't surface their posts. No interviews were done either. Treat every product decision here as a hypothesis.

The studies below were read as abstracts and summaries in search results, not in full.

## What shaped the product

**Writing about feelings can backfire.** In a trial of 90 recently separated adults, people prone to rumination reported the least distress eight months later if they'd kept a plain log of daily activities. ([Sbarra et al., 2013](https://pmc.ncbi.nlm.nih.gov/articles/PMC4297672)) These were separating married couples, so it may not carry over fully. *In Strings: the "Just today" diary and the nudge after three letters.*

**Writing can also help.** In a small study, 73 students who wrote for 15 minutes on three days felt less distress afterwards, whatever the prompt. There was no non-writing group to compare with. ([Purdue dissertation](https://docs.lib.purdue.edu/dissertations/AAI30506513)) *In Strings: letters stay, but aren't pushed.*

**Watching an ex online goes with feeling worse.** Among 464 people, checking an ex's Facebook was linked to more distress and longing and less personal growth. It's a one-off survey, so it can't show which causes which. ([Marshall, 2012](https://pubmed.ncbi.nlm.nih.gov/22946958/)) *In Strings: the pause covers looking, not only texting.*

**Distraction lifts mood, though not love.** In a lab study of 24 people, distraction made them feel better but didn't change how in love they felt. ([BPS digest of Langeslag and Sanchez, 2018](https://bps.org.uk/research-digest/researchers-have-compared-different-cognitive-strategies-falling-out-love)) *In Strings: the puzzle gets equal billing.*

**Most people come back to themselves within months.** A study of about 6,800 r/BreakUps users found their language returned to normal around six months after a breakup. Some kept retelling the story for months, which the researchers suggested slowed healing. ([UT Austin](https://news.utexas.edu/2021/02/01/use-of-pronouns-may-show-signs-of-an-impeding-breakup/)) *In Strings: Twine gently points out the third lap of the same question.*

**Nightmares can be rewritten.** Imagery rehearsal, where you change a nightmare and picture the new version, is the recommended first treatment for nightmare disorder in adults. ([AASM position paper, 2018](https://pubmed.ncbi.nlm.nih.gov/29852917/)) *In Strings: a dream saved at night can be given a new ending in the daytime.* This is a light self-help version, not the therapy, and it tells people to leave real traumatic events to a professional.

**Having the number isn't enough.** In one set of studies, fewer than a third of people messaged an old friend, even when they wanted to, had the number and were given time to write. ([Aknin and Sandstrom, 2024](https://doi.org/10.1038/s44271-024-00075-8)) *In Strings: a saved number opens WhatsApp, a text or a call with the message already written.*

**People are gladder to hear from you than you'd think.** Across several experiments, people underestimated how much a message would be appreciated, above all by someone they weren't close to. ([Liu et al., 2023](https://doi.org/10.1037/pspi0000402)) *In Strings: someone who can't think of anyone is reminded of cousins, colleagues and friends they've lost touch with.*

**If sleep won't come, get up.** Sleep clinics advise leaving bed after roughly 20 minutes awake, going back when sleepy, and not watching the clock. ([Penn handout](https://www.med.upenn.edu/cbti/assets/user-content/documents/btsd--stimuluscontrol-bsmtxprotocols.pdf)) *In Strings: "I've been lying here for ages".*

**Put tomorrow on paper.** Fifty-seven young adults fell asleep faster after writing a to-do list than after writing about what they'd finished. None had sleep problems. ([Scullin et al., 2018](https://pubmed.ncbi.nlm.nih.gov/29058942/)) *In Strings: the prompt asks what you could do about a worry, not how it feels.*

**Swap "why" for something concrete.** Training people to think concretely lowered low mood in a trial of 60 people. A larger trial in depression also found benefit, though relaxation did about as well. ([2009](https://ore.exeter.ac.uk/articles/journal_contribution/Concreteness_training_reduces_dysphoria_proof-of-principle_for_repeated_cognitive_bias_modification_in_depression_/29698868), [2011](https://www.cambridge.org/core/services/aop-cambridge-core/content/view/S0033291711002480)) *In Strings: "Something set me off".*

**Not backed by a study we found:** the word game for falling asleep. It's harmless and plausible, and no more than that.

## What to add next, and what to leave out

A second round, for version 0.6. The first three were built in version 0.7, and the rest are still ideas.

| Idea | Advice | Why |
|---|---|---|
| Backup and restore | Add first | Safari on iPhone can delete a site's saved data after seven days of use without a visit ([WebKit](https://webkit.org/?p=14403)). Someone who skips a week could lose every letter |
| Help with muting an ex | Add first | In studies with 762 people, looking at an ex's social media was linked to more distress ([Marshall, 2026](https://experts.mcmaster.ca/scholarly-works/3795386)) |
| A plan for bad nights | Add first | Safety planning was linked to 43% less suicidal behaviour across six studies ([Nuij et al., 2021](https://www.doi.org/10.1192/bjp.2021.50)). Those plans were made with professionals, and [evidence for apps is thin](https://mental.jmir.org/2024/1/e52763), so a clinician should check ours |
| One guided talk about a painful belief | After the AI is tested | In a trial of 254 people, one chatbot session lowered breakup distress a week later, with a smaller effect at a month ([preprint, 2026](https://arxiv.org/abs/2605.03261)). The comparison group only filled in surveys |
| Slow sounds for sleep | Later | Music improved how people with insomnia rated their sleep in a review of 13 studies ([Cochrane, 2022](https://pubmed.ncbi.nlm.nih.gov/36000763/)) |
| Passcode and quick hide | Later | Helps anyone who shares a phone, but it can only hide things, not fully secure them ([GOV.UK pattern](https://design-system.service.gov.uk/components/exit-this-page)) |
| Hindi | Later | Would reach many more people, and every safety check would have to be rebuilt and tested again |
| Reminders | Later | They need a server, and in one trial a message made people only about 4% more likely to open the app that day ([Bidargaddi et al., 2018](https://mhealth.jmir.org/2018/11/e10123/)) |
| Streaks | Leave out | People whose streak breaks are less likely to carry on ([INSEAD](https://knowledge.insead.edu/marketing/consumer-streaks-are-motivating-key-keeping-them-alive)) |
| An always-on AI companion | Leave out | In a four-week trial of 981 people, those who used a chatbot most fared worst, including on loneliness ([Fang et al., 2025](https://arxiv.org/html/2503.17473v2)) |
| An AI that plays the ex | Leave out | It works against letting go, and no study testing it was found |
| Volunteers, channels and voice rooms | Volunteers were built in 0.11 and are switched off. Leave out the rest for now | They need trained moderators at all hours. A 2024 Mashable investigation found safety problems on a large peer support service ([summary](https://healthjournalism.org/blog/2024/06/how-a-mashable-senior-reporter-exposed-hidden-dangers-of-online-teen-peer-support-forums/)) |

### What building them turned up

**The plan can't be the well-known one.** The Stanley-Brown Safety Plan is copyrighted, and putting it or a changed version of it in a website needs [written permission](https://suicidesafetyplan.com/forms/). Ours is four questions of our own. The studies above were about plans made with professionals, so they aren't evidence that ours works.

**A Home Screen copy starts empty.** On an iPhone, a site opened from the Home Screen keeps its own storage, [separate from Safari's](https://openpwa.net/lab/behaviour/storage-isolation-and-cookie-copy/). Anyone who moves there without a backup would think they'd lost everything, so the app says to save one first.

**Where the muting steps come from.** Each company's help pages, as shown in search results on 26 December 2026. Nobody has tried every step on a real phone yet.

- [Instagram](https://about.instagram.com/blog/tips-and-tricks/restrict-mute-block-report-guide), [Snapchat](https://help.snapchat.com/hc/en-us/articles/7012323873940-How-to-Mute-a-Friend-s-Story-on-Snapchat) and [X](https://help.x.com/en/using-x/x-mute): each says the other person isn't told
- WhatsApp: [muting a status](https://faq.whatsapp.com/2591456361101386/?locale=en_US) and [archiving a chat](https://faq.whatsapp.com/1426887324388733/?cms_platform=android)
- Facebook: [unfollowing](https://www.messenger.com/help/190078864497547) and [taking a break](https://www.facebook.com/help/1638212473101795). These pages don't say whether the other person is told
- [Google Photos](https://support.google.com/photos/answer/9454489?hl=en-GB&co=GENIE.Platform%3DAndroid) and [Photos on iPhone](https://support.apple.com/guide/personal-safety/feature-a-person-place-memory-ipsa4c9edc62/web)

**Keep the evidence.** Advice for people facing abuse is to [save messages before deleting anything](https://www.techsafety.org/documentationtips). So the guide mutes instead of blocking, and says to take screenshots first.

## What we took from Jung

Carl Jung's theory of personality was read for version 0.8. Most of his own writing was blocked from here, so this rests on excerpts, and on studies of similar modern ideas found through PubMed. His ideas suggested the questions. They aren't the evidence: a 2013 review found [no controlled trials of Jungian therapy](https://doi.org/10.3390/bs3040562).

| Jung's idea | In Strings | Why |
|---|---|---|
| Persona, the face we show others | Added: "Does anyone know it's this heavy?" | New students who hid their feelings [got less support and felt less close to people](https://doi.org/10.1037/a0014755) |
| Shadow, the side we disown | Added: "Not out loud" | People who accept bad feelings without judging themselves [tended to do better six months later](https://doi.org/10.1037/pspp0000157) |
| Individuation, becoming yourself | Left out for now, by the product owner | The evidence is good. In 70 students, feeling less like themselves [came before a worse week](https://doi.org/10.1111/j.1475-6811.2011.01378.x), and people asked regularly about their breakup [recovered better](https://www.eurekalert.org/news-releases/493814) |
| Personality types | Left out | Jung called using them to label people ["a childish parlour game"](https://www.academia.edu/34071899/Psychological_Types) |
| The 12 archetypes | Left out | They come from [Carol Pearson](https://carolspearson.com/about/the-pearson-12-archetype-system-human-development-and-evolution), not Jung |
| Dream meanings and "signs" | Left out | Someone missing their ex could take either as a reason to text them |
| Talking to imagined figures | Left out | Jung [warned against doing it without an expert](https://jungiancenter.org/jung-on-active-imagination-features-methods-and-warnings/) |

### What shaped "Not out loud"

**Letting go beats keeping.** In two experiments, people wrote down why they were angry. Those who threw the page away or shredded it [calmed right down, and those who kept it stayed angrier](https://doi.org/10.1038/s41598-024-57916-z). That was on paper, so a screen may work less well. *In Strings: there's no way to keep what's said there.*

**Venting doesn't calm anger. Slowing down does.** A review of 154 studies found that [breathing and relaxation lowered anger, while activities that get the heart going didn't](https://doi.org/10.1016/j.cpr.2024.102414). *In Strings: one line is enough, and after anger it offers slow breathing.*

## What shaped the community

| Finding | What we did with it |
|---|---|
| In a survey of 504 people on three UK mental health forums, 59% felt safe to post because they were anonymous, and safety came from careful moderation as much as from rules ([2025](https://doi.org/10.2196/75320)) | A volunteer only sees the name someone chose. An admin is always there |
| A review of 102 sources found moderators vital to these spaces ([2024](https://doi.org/10.2196/55750)) | No group rooms until there are people to look after them |
| Across 13 studies, crisis line volunteers were at higher risk of poorer wellbeing ([2020](https://doi.org/10.3390/ijerph17051641)) | One conversation at a time, a break after a hard one, and "How are you?" every time |
| In a trial of 94 beginners, practising on an AI without feedback made their empathy worse. With feedback, they got better at reflecting and asking questions ([2025](https://arxiv.org/abs/2505.02428)) | The practice chat is with a person, who then says what went well and what to try |
| A review found no study where asking about suicide made such thoughts more likely ([2014](https://doi.org/10.1017/S0033291714001299)) | The lessons and the admin's guide say to ask straight out |
| People who'd used volunteer listeners on 7 Cups rated them highly, in a survey of people who chose to answer ([2015](https://doi.org/10.3109/09638237.2015.1079308)) | Encouraging, and weak evidence. We found no controlled trial |
| Apple can remove apps used mainly for "random or anonymous chat" without notice, and asks for a filter, reports, blocking and contact details ([guideline 1.2](https://developer.apple.com/app-store/review/guidelines/#user-generated-content)) | One side is always a checked volunteer, and all four are built |

We read summaries, most of them on PubMed, not the full papers.

## Other apps

Several no-contact trackers exist, and many put core features behind a subscription. One charges [$7.99 a week](https://apps.apple.com/us/app/-/id6753717164). Reviewers of Mend complained about [an almost immediate paywall](https://justuseapp.com/en/app/1074475992/mend-go-within/reviews). No tracker found in this search was built around breakup plus job loss.

## Next

1. Read r/BreakUps, r/ExNoContact and r/layoffs for the words people use and what they say worked.
2. Watch ten people use it.
