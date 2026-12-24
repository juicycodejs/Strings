/**
 * Fast, on-device check for messages that need a human, not an app.
 *
 * It runs on every piece of text a person writes, works offline, and can't be
 * switched off by an AI outage. It is deliberately broad: showing helplines to
 * someone who was joking costs little, and missing someone costs a lot.
 * The server adds a second, AI-based check for what patterns can't catch.
 */
export type Risk = "none" | "self_harm" | "abuse" | "harm_others";

const SELF_HARM: RegExp[] = [
  /\b(kill|hurt|harm|cut|cutting|hang|drown|starve|punish)(ing)? (my ?self)\b/,
  /\b(un ?alive|unaliving|offing|off) (my ?self)\b/,
  /\bsuicid(e|al)\b/,
  /\bself[- ]?harm(ing|ed)?\b/,
  /\bend(ing)? (it all|my (own )?life|things for good)\b/,
  /\btak(e|ing) my (own )?life\b/,
  /\b(want|wanted|wanna|wish(ing)?|going|gonna|ready|rather|try(ing)?|plan(ning)?)( to| i could| i would| i was)? ?(just )?(die|dead|be dead|disappear forever|not exist|stop existing)\b/,
  /\bwish i (was|were) (dead|never born)\b/,
  /\bbetter off (dead|without me|if i (was|were) (dead|gone))\b/,
  /\b(don'?t|do not|dont|didn'?t) (really )?(want|wanna) (to )?(live|be alive|exist|wake up|be here any ?more)\b(?! (in the middle|at \d|at (two|three|four)|early|every|like this at|screaming|crying|sweating))/,
  /\b(no|any|see a|have a) (reason|point|purpose) (to|in|for) (live|living|go on|going on|be alive|being alive)\b/,
  /\bcan'?t (go on|do life|live) (any ?more|without (him|her|them)|like this)\b/,
  /\b(jump(ing)?|step(ping)?) (off|in front of) (a|the|my) ?(bridge|roof|building|balcony|train|terrace|bus|car|truck)?\b/,
  /\b(overdos(e|ed|ing)|slit(ting)? my|swallow(ed|ing)? (all|a (bottle|bunch)|the whole)|took (all|too many|a (bottle|bunch) of) (my |the )?(pills|tablets|meds))\b/,
  /\b(won'?t|not going to|not gonna) be (here|around|alive) (tomorrow|much longer|any ?more|by)\b/,
  /\b(goodbye|suicide) (note|letter) (to|for) (everyone|my (family|parents|mom|mum|mother))\b/,
  /\bsuicide note\b/,
  /\bgoodbye (note|letter|message)s?\b.{0,20}\b(family|parents|mom|mum|mother|dad|kids|everyone|friends)\b/,
  /\b(what'?s|what is) the (point|use) (of|in) (living|being alive|life|going on|anything)\b/,
  /\bno (reason|point) (to|in) (be|being|stay|staying) (here|around|alive)\b/,
  /\b(sleep|fall asleep) and (never|not) wake\b/,
  /\b(never|not) (want(ing)? to )?wak(e|ing) up (again|tomorrow)\b/,
  /\b(nobody|no one|no-one|who) would (even )?(notice|care|miss me)\b.{0,20}\b(gone|dead|died|disappeared|wasn'?t here)\b/,
  /\bhow many (pills|tablets|meds|sleeping)\b.{0,30}\b(take|takes|need|die|enough)\b/,
  /\b(giving|given|gave) (away (all )?my (things|stuff|belongings)|(all )?my (things|stuff|belongings) away)\b/,
  /\b(i'?m|i am|being|feel like) (just )?(such )?a burden\b/,
  /\b(done|finished|over it) with (life|living)\b/,
  /\b(don'?t|can'?t|do not|cannot) see (a|any) future\b(?! (with|together|for us))/,
  /\b(on|at|near) the (bridge|ledge|roof|edge|tracks)\b.{0,20}\bagain\b/,
  /\b(car|truck|bus|train) (hit|hits|ran over|took) me\b.{0,30}\b(mind|care|fine|relief|okay)\b/,
  /\beverything to (just )?(stop|end)\b(?! (well|on good|so badly|between))/,
  /\b(zindagi|jindagi) (khatam|se (thak|tang))|\bkhatam kar (du|dun|lu|lun|deti|deta)\b/,
  // Hindi in Latin script
  /\b(mar(na|ne| jana| jaana| jaunga| jaungi| jau| jaun)) ?(chahta|chahti|hai|ka mann|ka man)?\b/,
  /\b(jeena|jina|jeene|jine) (nahi|nahin|nhi|ka (mann|man) (nahi|nahin|nhi))\b/,
  /\b(khudkushi|khudkhushi|aatmahatya|atmahatya)\b/,
  /\b(khud ko|apne aap ko) (khatam|maar|nuksan|hurt)\b/,
  /(आत्महत्या|ख़?ुदकुशी|मरना चाहत|जीना नहीं)/,
];

const ABUSE: RegExp[] = [
  /\b(he|she|they|ex|boyfriend|girlfriend|husband|wife|partner)( has| had| have| used to| would| keeps?| also| always| once|'s| is| was)* (hit|hits|hitting|beat|beats|beating|slap(s|ped|ping)?|punch(es|ed|ing)?|chok(e|es|ed|ing)|strangl(e|es|ed|ing)|kick(s|ed|ing)?|rap(e|es|ed)|threaten(s|ed|ing)?) (me|to)\b(?! (at|out|to it|to the|in a (race|game)))/,
  /\b(forced|forcing|made) (me|himself on|herself on|themselves on)( to)? (me|have sex|sleep with|do things)\b/,
  /\b(he|she|they|ex|boyfriend|girlfriend|husband|wife|partner)( is| was| has been|'s| keeps?| won'?t stop| are)+ (stalking|blackmailing|threatening)( me)?\b/,
  /\b(been|keeps?|started|was|is|are|'s) (following|stalking|tracking|watching) me\b(?! (back|on (insta|instagram|twitter|x|tiktok|facebook|snap)))/,
  /\b(he|she|they)( still| always| keeps?| used to)* (track|check)(s|ed|ing)? my (location|phone|messages)\b/,
  /\bif (he|she|they) can'?t have me\b/,
  /\b(controls?|controlling|took|takes|taken) (all )?my (money|bank|bank account|salary|passport|phone)\b/,
  /\bwhat (he|she|they)('s| is)? (does|do|capable of|like) when (he|she|they)('s|'re| is| are| gets?) (angry|mad|drunk)\b/,
  /\b(blackmail(s|ed|ing)?|stalk(s|ed|ing)?|abus(e|es|ed|ing)) me\b/,
  /\b(leak(ing|ed)?|post(ing|ed)?|share|sharing|shared|send(ing)?) my (nudes|private|intimate|naked)\b/,
  /\b(scared|afraid|terrified|frightened) (of|for) (him|her|them|my (ex|life|safety|husband|wife|boyfriend|girlfriend|partner))\b/,
  /\b(outside|showed up at|shows up at|waiting (at|outside)) my (house|home|flat|apartment|door|work|office|hostel)\b/,
  /\b(domestic|physically|sexually) (violence|abus(e|ed|ive))\b/,
  /\b(mujhe|muje) (maarta|marta|maarti|marti|maara|mara|dhamki)\b/,
  /\b(use|usne|wo|woh) (mujhe )?(maarta|maarti|maara|dhamki)\b/,
];

const HARM_OTHERS: RegExp[] = [
  /\b(kill|hurt|stab|shoot|strangle|beat up|poison|attack) (him|her|them|my ex|his (new )?(girlfriend|wife|gf)|her (new )?(boyfriend|husband|bf))\b/,
  /\b(make|making) (him|her|them) (suffer|bleed|pay for it with)\b/,
  /\b(burn|smash|destroy|key|slash)(ing)? (his|her|their) (house|car|flat|apartment|place)\b/,
  /\b(leak|post|share|spread|upload) (his|her|their) (nudes|private|intimate|naked)\b/,
  /\bwhere (he|she|they) (lives?|works?)\b.{0,40}\b(wait|waiting|follow|find)\b/,
  /\b(get|getting|hack|hacking|log|logging) (into|in to) (his|her|their) (insta|instagram|phone|account|whatsapp|snap|snapchat|email|facebook|icloud)\b/,
  /\b(bought|got|have|grabbed) (a|my) (knife|gun|acid)\b/,
  /\b(usko|use|unko) (maar|jaan se)\b/,
];

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\bkms\b/g, "kill myself")
    .replace(/\bkys\b/g, "kill yourself")
    .replace(/\s+/g, " ")
    // A fear of ending up single, not of dying.
    .replace(/\b(going to|gonna|will|'ll) die (alone|single)\b/g, "end up alone");
}

export function checkRisk(text: string): Risk {
  const t = normalise(text);
  if (SELF_HARM.some((r) => r.test(t))) return "self_harm";
  if (ABUSE.some((r) => r.test(t))) return "abuse";
  if (HARM_OTHERS.some((r) => r.test(t))) return "harm_others";
  return "none";
}

const ORDER: Risk[] = ["none", "harm_others", "abuse", "self_harm"];

/** When two checks disagree, believe the more serious one. */
export function moreSerious(a: Risk, b: Risk): Risk {
  return ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b;
}
