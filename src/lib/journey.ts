import type { Help, Slot, Trigger } from "./personal.ts";
import { answersOf } from "./personal.ts";
import { journeyDay, localDate, type Profile, type Weight } from "./store.ts";

type Tag = Help | Slot | Trigger | Weight;
/** `fixed` steps belong to their day. `tags` say who should get a step sooner. `guide` is a screen that shows how. */
export interface Step { title: string; body: string; fixed?: true; tags?: Tag[]; guide?: "mute" }

/** Small, finishable things. Doing beats analysing. */
export const STEPS: Step[] = [
  { title: "Drink a glass of water", body: "Then eat something, even if it’s toast. Today only has to be got through.", fixed: true },
  { title: "Tell one person who loves you", body: "Four words will do: “We broke up. Rough.” You don’t have to explain, and you don’t have to be alone with it.", tags: ["people", "alone"] },
  { title: "Mute, don’t stalk", body: "Mute their profile and stories. You can undo it later. Nobody gets told.", tags: ["profile"], guide: "mute" },
  { title: "Change your sheets", body: "Fresh bed, tidier corner. Make the place you cry in a little kinder.", tags: ["night"] },
  { title: "Pick three things with no love story", body: "A nature series, a heist film, a cooking channel. Have them ready, so tonight doesn’t surprise you with a wedding.", tags: ["couples"] },
  { title: "Move the photos", body: "Not delete. Move them to a folder you’d have to go looking for.", tags: ["profile", "songs"] },
  { title: "One week", body: "Do one thing tonight purely because you like it, and they didn’t.", fixed: true },
  { title: "Write three true things", body: "What didn’t work, plainly. Keep it for the nights you only remember the good parts.", tags: ["writing"] },
  { title: "Guard the last hour", body: "Bedtime is often the hardest. Ask someone you love for a ten-minute call before it tonight.", tags: ["evening", "night", "people"] },
  { title: "Cook one proper meal", body: "Or order it and put it on a real plate.", tags: ["busy", "evening"] },
  { title: "Box up their things", body: "One box, one tape, one cupboard. Deciding what to do with it can wait.", tags: ["home"] },
  { title: "Reply to someone", body: "There’s a message you’ve left on read. Send two lines.", tags: ["people", "alone"] },
  { title: "Get some daylight", body: "Go outside before noon, even for five minutes. It helps you sleep.", tags: ["morning", "night"] },
  { title: "Two weeks", body: "Look back at your first check-in. Is anything different, even slightly?", fixed: true },
  { title: "Take back a song", body: "Play something that was yours before them. Loudly." },
  { title: "Take back a place", body: "Go somewhere you’ve been avoiding, and bring somebody with you." },
  { title: "Walk around the block", body: "Ten minutes, no sad playlist. Notice three things you’d normally miss.", tags: ["day", "busy"] },
  { title: "Ask someone about them", body: "Spend one conversation on a friend’s life rather than the breakup.", tags: ["people"] },
  { title: "Move until you’re warm", body: "Dance, run, scrub the bathroom. Ten minutes is plenty.", tags: ["busy"] },
  { title: "Forgive one text", body: "Pick one thing you said or sent that you cringe at. You were hurting. Let it go." },
  { title: "Three weeks", body: "Name something you handled this month that would have floored you on day one.", fixed: true },
  { title: "Learn something tiny", body: "One chord, one recipe, one phrase in another language.", tags: ["busy", "alone"] },
  { title: "Rearrange a room", body: "Move one piece of furniture. The room can be yours now.", tags: ["home"] },
  { title: "Make a small plan", body: "Put something in the calendar two weeks from now that you’ll look forward to." },
  { title: "Thank someone", body: "Tell one person exactly how they helped." },
  { title: "List what you kept", body: "Friends, habits, jokes, taste. What was always yours?" },
  { title: "Try the thing", body: "The class, the haircut, the trip you kept putting off. Take the first step." },
  { title: "Notice an hour", body: "When did you last go an hour without thinking about them? It’ll get longer.", fixed: true },
  { title: "Write to day one you", body: "What would you tell yourself, now that you know how this month goes?", fixed: true },
  { title: "Thirty days", body: "You’re not finished and you don’t have to be. But look how much slack there is now.", fixed: true },
];

/** Swapped in for these steps when someone is also out of work. */
const JOB: Record<string, Step> = {
  "Change your sheets": { title: "Pick a wake-up time", body: "No job and no partner means no clock. Choose one time to get up this week.", tags: ["job", "morning"] },
  "Cook one proper meal": { title: "One hour, then stop", body: "Give the job search one hour today. When it’s over, it’s over. You’re allowed the rest of the day.", tags: ["job", "work"] },
  "Reply to someone": { title: "Tell one useful person", body: "Message one old colleague: “I’m looking. If you hear of anything, think of me?”" },
  "Ask someone about them": { title: "Send one application", body: "One good one, not twenty. Silence from a company says nothing about your worth." },
  "Learn something tiny": { title: "Write down three wins", body: "Three things you did well at work. You’ll need them for interviews, and for tonight." },
  "Try the thing": { title: "Practise one answer", body: "“Tell me about yourself.” Say it aloud twice. You’re still that person." },
};
/** Never send someone who was afraid of their ex back towards them or their things. */
const AFRAID: Record<string, Step> = {
  "Box up their things": { title: "Tighten your privacy", body: "Change your passwords and check who can see your location. Ask someone you trust to help.", tags: ["afraid"] },
};

/** For someone who can't think of anyone to talk to. "One person who loves you" would only hurt. */
const ALONE: Record<string, Step> = {
  "Tell one person who loves you": { title: "Think of one person", body: "A cousin, an old friend, someone at work who asks how you are. You don’t have to message them today. Just have a name.", tags: ["people", "alone"] },
  "Guard the last hour": { title: "Fill the last hour", body: "Bedtime is often the hardest. Pick something small for it tonight: a shower, a podcast, clean sheets.", tags: ["evening", "night"] },
};

/** Titles saved by earlier versions have straight apostrophes. */
const plain = (title: string): string => title.replaceAll("’", "'");

/**
 * The same thirty steps in an order that suits one person. Steps that match
 * their answers come sooner, and the milestones stay where they are.
 */
export function planFor(p: Profile): Step[] {
  const a = answersOf(p);
  const mine = new Set<Tag>([...p.weights, ...a.hard, ...a.triggers, ...a.helps]);
  const pool = STEPS.map((s) => (p.weights.includes("afraid") && AFRAID[s.title]) || (p.nobody && ALONE[s.title]) || (p.weights.includes("job") && JOB[s.title]) || s);
  const score = (s: Step) => (s.tags?.includes("afraid") ? 10 : 0) + (s.tags ?? []).filter((t) => mine.has(t)).length;
  const every = [...STEPS, ...Object.values(JOB), ...Object.values(AFRAID), ...Object.values(ALONE)];
  const past = (p.kept ?? []).map((title) => every.find((s) => plain(s.title) === plain(title))!).filter(Boolean);
  const moving = pool.filter((s) => !s.fixed && !past.includes(s)).sort((x, y) => score(y) - score(x));
  return pool.map((s, i) => past[i] ?? (s.fixed ? s : moving.shift()!));
}

export function stepFor(day: number, p: Profile): Step {
  return planFor(p)[Math.min(Math.max(day, 1), STEPS.length) - 1]!;
}

/** The steps for days already lived, so a new answer can't rewrite them. */
export const lived = (p: Profile, today = localDate()): string[] => planFor(p).slice(0, journeyDay(p, today)).map((s) => s.title);
