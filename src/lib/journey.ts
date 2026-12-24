import type { Weight } from "./store.ts";

export interface Step { title: string; body: string }

/** Small, finishable things. Doing beats analysing. */
export const STEPS: Step[] = [
  { title: "Drink a glass of water", body: "Then eat something, even if it's toast. Today only has to be got through." },
  { title: "Tell one person who loves you", body: "Four words will do: “We broke up. Rough.” You don't have to explain, and you don't have to be alone with it." },
  { title: "Mute, don't stalk", body: "Mute their profile and stories. You can undo it later. Nobody gets told." },
  { title: "Change your sheets", body: "Fresh bed, tidier corner. Make the place you cry in a little kinder." },
  { title: "Pick three things with no love story", body: "A nature series, a heist film, a cooking channel. Have them ready, so tonight doesn't surprise you with a wedding." },
  { title: "Move the photos", body: "Not delete. Move them to a folder you'd have to go looking for." },
  { title: "One week", body: "Do one thing tonight purely because you like it, and they didn't." },
  { title: "Write three true things", body: "What didn't work, plainly. Keep it for the nights you only remember the good parts." },
  { title: "Guard the last hour", body: "Bedtime is often the hardest. Ask someone you love for a ten-minute call before it tonight." },
  { title: "Cook one proper meal", body: "Or order it and put it on a real plate." },
  { title: "Box up their things", body: "One box, one tape, one cupboard. Deciding what to do with it can wait." },
  { title: "Reply to someone", body: "There's a message you've left on read. Send two lines." },
  { title: "Get some daylight", body: "Go outside before noon, even for five minutes. It helps you sleep." },
  { title: "Two weeks", body: "Look back at your first check-in. Is anything different, even slightly?" },
  { title: "Take back a song", body: "Play something that was yours before them. Loudly." },
  { title: "Take back a place", body: "Go somewhere you've been avoiding, and bring somebody with you." },
  { title: "Walk around the block", body: "Ten minutes, no sad playlist. Notice three things you'd normally miss." },
  { title: "Ask someone about them", body: "Spend one conversation on a friend's life rather than the breakup." },
  { title: "Move until you're warm", body: "Dance, run, scrub the bathroom. Ten minutes is plenty." },
  { title: "Forgive one text", body: "Pick one thing you said or sent that you cringe at. You were hurting. Let it go." },
  { title: "Three weeks", body: "Name something you handled this month that would have floored you on day one." },
  { title: "Learn something tiny", body: "One chord, one recipe, one phrase in another language." },
  { title: "Rearrange a room", body: "Move one piece of furniture. The room can be yours now." },
  { title: "Make a small plan", body: "Put something in the calendar two weeks from now that you'll look forward to." },
  { title: "Thank someone", body: "Tell one person exactly how they helped." },
  { title: "List what you kept", body: "Friends, habits, jokes, taste. What was always yours?" },
  { title: "Try the thing", body: "The class, the haircut, the trip you kept putting off. Take the first step." },
  { title: "Notice an hour", body: "When did you last go an hour without thinking about them? It'll get longer." },
  { title: "Write to day one you", body: "What would you tell yourself, now that you know how this month goes?" },
  { title: "Thirty days", body: "You're not finished and you don't have to be. But look how much slack there is now." },
];

/** Swapped in when someone is also out of work, so days keep some shape. */
const JOB_STEPS: Record<number, Step> = {
  3: { title: "Pick a wake-up time", body: "No job and no partner means no clock. Choose one time to get up this week." },
  9: { title: "One hour, then stop", body: "Give the job search one hour today. When it's over, it's over. You're allowed the rest of the day." },
  12: { title: "Tell one useful person", body: "Message one old colleague: “I'm looking. If you hear of anything, think of me?”" },
  17: { title: "Send one application", body: "One good one, not twenty. Silence from a company says nothing about your worth." },
  22: { title: "Write down three wins", body: "Three things you did well at work. You'll need them for interviews, and for tonight." },
  27: { title: "Practise one answer", body: "“Tell me about yourself.” Say it aloud twice. You're still that person." },
};

export function stepFor(day: number, weights: Weight[]): Step {
  const d = Math.min(Math.max(day, 1), STEPS.length);
  if (weights.includes("job") && JOB_STEPS[d]) return JOB_STEPS[d];
  // Never send someone who was afraid of their ex back towards them or their things.
  if (weights.includes("afraid") && d === 11) {
    return { title: "Tighten your privacy", body: "Change your passwords and check who can see your location. Ask someone you trust to help." };
  }
  return STEPS[d - 1]!;
}
