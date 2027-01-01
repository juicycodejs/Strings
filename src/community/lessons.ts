/*
 * What volunteers learn before they talk to anyone. Written from common
 * guidance for listening services. A mental health professional has to check
 * it before real people volunteer: see docs/COMMUNITY.md.
 */
export interface Lesson { id: string; title: string; points: string[]; ask: string; answers: { text: string; right?: true; why: string }[] }

export const LESSONS: Lesson[] = [
  {
    id: "listening",
    title: "Listening without fixing",
    points: [
      "On a bad night, people rarely need answers. They need someone to stay.",
      "Say back what you heard: “So the mornings are the worst.”",
      "Ask questions they can answer any way they like. “What was that like?” works better than “Did you try blocking them?”",
      "A pause is fine. “Take your time” is enough.",
      "Leave out “at least”, “everything happens for a reason”, and your own story.",
    ],
    ask: "They write: “I keep checking if they’ve been online.” What could you say?",
    answers: [
      { text: "You should delete their number.", why: "It might be good advice, but it ends the conversation. They probably know it already." },
      { text: "That sounds exhausting. What goes through your mind when you look?", right: true, why: "You heard them, and you’ve left room for more." },
      { text: "I did that for a year! Let me tell you what happened.", why: "Now it’s about you. You can know what it’s like without telling them your story." },
    ],
  },
  {
    id: "promises",
    title: "Things you should never promise",
    points: [
      "Never promise to keep a secret. If someone might get hurt, you’ll have to bring in help.",
      "Never promise it will be fine, or that their ex will or won’t come back.",
      "Never promise to be there next time. You can say there’ll be someone here when Strings is open.",
      "Medicines, money and the law aren’t yours to advise on. “That’s one for a doctor” is kind, and true.",
    ],
    ask: "They write: “Promise you won’t tell anyone what I’m about to say?”",
    answers: [
      { text: "Of course, I promise.", why: "If they then tell you they’re in danger, you’d have to break it, or leave them in danger." },
      { text: "I can’t promise that. If I think you might get hurt, I’ll bring in someone who can help. I’m still here to listen.", right: true, why: "It’s honest, and it leaves the door open. Most people tell you anyway." },
      { text: "Then it’s better if you don’t tell me.", why: "That closes the door at the moment they were about to open it." },
    ],
  },
  {
    id: "private",
    title: "Keeping yourself private",
    points: [
      "Your first name is all anyone gets. No surname, number, username, workplace, or where you live.",
      "No contact outside Strings, ever, even after the conversation is over.",
      "No romance. People who feel very alone can take kindness for more than it is.",
      "If someone flirts or pushes, say it once: “I’m only here to listen.” If they go on, end it, and report it if it felt wrong.",
      "You don’t owe anyone your evening. You can stop at any moment.",
    ],
    ask: "They write: “You’re the only one who gets me. What’s your insta?”",
    answers: [
      { text: "Just this once: it’s…", why: "It feels kind, but nobody can step in once you’re talking somewhere else, for your sake or theirs." },
      { text: "I’m glad this helps. I can only talk in here, and there’ll be someone here on other evenings too.", right: true, why: "Warm and clear. They know where they stand, and where to find help next time." },
      { text: "Please don’t ask me that.", why: "It’s clear, but it can sting. Say why, and what they can do instead." },
    ],
  },
  {
    id: "handover",
    title: "When to hand over",
    points: [
      "Hand over if they talk about dying or hurting themselves, if someone is hurting them, or if they might hurt someone.",
      "Hand over if they sound younger than 18, if they need a doctor, or if it’s simply more than you can carry tonight.",
      "You can ask straight out: “Are you thinking about ending your life?” Asking doesn’t put the idea in someone’s head.",
      "Tell them first: “I’d like to bring in someone who can help more than I can.”",
      "Stay with them until the admin arrives. Then you’re done. It’s never a failure.",
    ],
    ask: "They write: “I can’t see the point of next week.”",
    answers: [
      { text: "Cheer up, it gets better!", why: "It tells them you’d rather not hear it." },
      { text: "I’ll wait and see if they say it again.", why: "People often say it once, quietly, to see if anyone notices." },
      { text: "Are you thinking about ending your life?", right: true, why: "Ask kindly, and hand over whatever the answer is. Being asked is often a relief." },
    ],
  },
];

/** What they agree to before their practice chat. */
export const PROMISES = [
  "I won’t contact anyone from Strings outside the app.",
  "I won’t give advice about medicines, money or the law.",
  "No romance, ever.",
  "I’ll hand over when someone might be in danger.",
  "What people tell me stays here. I won’t copy it or talk about it.",
];
