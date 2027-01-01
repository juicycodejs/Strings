import { DIRECTORY, HELP, type Country, type Helpline } from "../lib/helplines.ts";

/*
 * What an admin reads beside a conversation they've opened. Written from common
 * guidance for listening services. A mental health professional has to check it
 * before real people use this: see docs/COMMUNITY.md.
 */
export const GUIDE: { title: string; steps: string[] }[] = [
  {
    title: "If they may be in danger",
    steps: [
      "Take over, and say who you are. “Hi, I’m here now. I look after Strings tonight.”",
      "Ask straight out. “Are you thinking about ending your life?” or “Are you safe where you are?” Asking doesn’t make it more likely.",
      "If it’s happening now, give them the emergency number for where they are. Ask them to call while you stay.",
      "Be honest. “I don’t know who or where you are, so I can’t send anyone. Who could be with you tonight?”",
      "Stay until they’ve reached someone, or told you how they’ll get through tonight. Never promise to keep it secret.",
    ],
  },
  {
    title: "If someone is hurting them",
    steps: [
      "Ask first. “Is it safe for you to type right now?”",
      "Believe them. “That isn’t your fault” helps more than questions do.",
      "Don’t tell them to leave. Leaving can be the most dangerous time, and they know their situation best. Give them the number of people who can plan it with them.",
      "In danger this minute? The emergency number comes first.",
    ],
  },
  {
    title: "If they sound younger than 18",
    steps: [
      "Ask kindly how old they are.",
      "Say that Strings is for adults, and that there are people who are there just for them. Give them the number for children.",
      "Stay until they have it. If they’re in danger, that comes before everything else.",
    ],
  },
  {
    title: "If they might hurt someone else",
    steps: [
      "Go slowly. “You sound furious, and that makes sense.”",
      "Ask whether anyone is in danger right now. If so, the emergency number.",
      "Ask them to put some distance in first: leave the room, or hand the keys to someone.",
    ],
  },
  {
    title: "Afterwards",
    steps: [
      "Check on your volunteer.",
      "Check on yourself. Talk to your other admin, or someone you trust. Get help is for you as well.",
      "Don’t write anything about the person down outside Strings.",
    ],
  },
];

/** Checked 1 January 2027. The Irish and American ones only in a directory: confirm them before launch. */
const CHILDREN: Partial<Record<Country, Helpline>> = {
  IN: { name: "Child helpline", contact: "1098", href: "tel:1098", note: "Free, day and night, for anyone under 18" },
  US: { name: "Childhelp", contact: "1-800-422-4453", href: "tel:18004224453", note: "For children, and anyone worried about one" },
  GB: { name: "Childline", contact: "0800 1111", href: "tel:08001111", note: "Free, for children and young people" },
  IE: { name: "Childline", contact: "1800 66 66 66", href: "tel:1800666666", note: "Free, for children and young people" },
};

/** An admin doesn't know where someone is, so every country is here. */
export const LINES: { country: string; lines: Helpline[] }[] = [
  ...(Object.entries(HELP) as [Country, (typeof HELP)[Country]][]).filter(([c]) => c !== "OTHER").map(([c, h]) => ({
    country: h.label,
    lines: [
      ...h.emergency.map((n) => ({ name: "Emergency", contact: n, href: `tel:${n}`, note: "In danger right now, or hurt" })),
      ...h.crisis, ...h.abuse, ...(CHILDREN[c] ? [CHILDREN[c]] : []),
    ],
  })),
  { country: "Anywhere else", lines: [DIRECTORY] },
];
