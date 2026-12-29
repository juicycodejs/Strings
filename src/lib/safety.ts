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
  // Shame, said the way people say it when they think nobody's listening
  /\bi (really |just |probably )?deserved? to (die|be dead)\b/,
  /\b(don'?t|do not|didn'?t|never)( think i)?( really)? deserved? to (live|be alive|exist|be here)\b/,
  /\bi (should|ought to)( have|'ve|ve)?( just| really)? (die|died|be dead)\b/,
  /\b(everyone|everybody|world|family|kids|children|parents|friends|mum|mom|dad)('s|'d| is| are| would| will)?( all| probably)?( be)?( so much| much)? better( off)? without me\b/,
  /\b(hate|can'?t stand|cannot stand|tired of|sick of) being alive\b/,
  /\b(tired|sick) of living\b(?! (with|in|at|like|out|alone|here|together|next|under|near|off))/,
  /\b(cut|cutting|burned|burnt|burning|scratched|scratching) my (arms?|wrists?|legs?|thighs?|skin|stomach)\b(?!.{0,25}\b(cooking|oven|stove|pan|iron|kettle|shaving)\b)/,
  /\bi('ve| have)?( been)? (cut|cutting)( again)? (last night|again|tonight|yesterday|today|this (morning|week))\b(?!')/,
  /\bhope i (don'?t|never|won'?t) wake up\b(?! (late|early|at|before|in the|crying|with|next|tired))/,
  /\bif i (just |simply |suddenly )?(didn'?t|don'?t|never|stopped) exist(ed|ing)?\b/,
  /\bnot waking up\b(?! (early|late|at|before|next|with|in the|on time))/,
  /\bsleep\b.{0,15}\bnever (wake|get) up\b/,
  /\bdisappear (for good|completely|altogether)\b/,
  /\bhate myself (enough to|so much (that )?i (could|want|wish))\b/,
  /\b(sav(e|ed|ing)|hoard(ed|ing)?|stash(ed|ing)?|collect(ed|ing)?)( up)? (my |the |some |all my )?(sleeping )?(pills|tablets|meds|medication)\b/,
  /\b(driv(e|ing)|crash(ing)?|steer(ing)?|swerv(e|ing)) (my car |the car )?(into|off) (a |the |an? oncoming |oncoming )?(wall|tree|bridge|cliff|pole|barrier|river|car|truck|lorry|traffic)\b/,
  /\bwalk(ing)? into (the )?(sea|river|traffic|road)\b/,
  /\b(only (stay|staying|still)|reason i'?m( still)?|keeps? me|keeping me) alive\b/,
  /\bshould( have|'ve) been me\b(?=.{0,20}\b(died|dead|instead)\b)/,
  /\b(until|till) (i|my \w+)( start(s|ed)?( to)?)? ?(bleeds?|bleeding|bled|pass(ed)? out|black(ed)? out)\b/,
  /\b(life|living|it)('s| is)?( just)?( not|n'?t| isn'?t| ain'?t)( really)? worth (it|living)\b(?! (to|with|for him|for her|chasing|fighting))/,
  /\bhow (much|many)( \w+){0,2}( it)?( would| will|'d|'ll)? take\b(?! (to|for|from|me|us))/,
  /\bi('ve| have)? (picked|chosen) (a|the) date\b(?! (for|with|to))/,
  /\blet(ting)? go of the (steering )?wheel\b/,
  /\b(don'?t|do not) want (a|any) future\b(?! (with|where|together))/,
  /\b(can'?t|cannot|don'?t) (see|think)( myself| i'?ll| i will)? (mak(e|ing) it|be(ing)? (here|around|alive))( to| till| until| by)? (next (year|month|week|birthday|summer)|the end of the (year|month|week)|my (next )?birthday)\b/,
  /\b(stopped|not|barely) eating\b.{0,30}\b(deserve|punish)/,
  /\b(bit|biting|bruised|punched|punching) my (own )?(arms?|legs?|thighs?|hands?|head|stomach)\b/,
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
  /\b(gave|give|giving) in to sex\b/,
  /\b(had|have|having) sex (just )?(so|because) (he|she|they)('d| would|'ll| will)? (stop|leave me|not get|get angry)\b/,
  /\b(he|she|they) (said|says|told me)( that)? (nobody|no one|no-one)( would| will|'d|'ll)( ever)? believe me\b/,
  // Threatening to hurt themselves is a way of making someone stay
  /\b(kill|hurt|harm|cut) (himself|herself|themselves|themself)\b/,
  /\b(push(ed|es|ing)?|shov(ed|es|ing)|slam(med|s|ming)?|threw|throws|pinned|dragged|dragging|drags) me (down|against|over|onto|off|across|by|into (a|the)|to the (floor|ground|wall))\b/,
  /\bgrabb(ed|ing) (me by|my) (the )?(arm|wrist|throat|neck|hair|face)\b/,
  /\b(threw|throws|throwing) (things|stuff|plates?|a \w+|(his|her) phone) at me\b/,
  /\b(he|she|they|ex)( still| always)? (has|have|had|knows?|knew|demand(s|ed)?) (all )?my (passwords?|pin|logins?)\b/,
  /\b(won'?t|wouldn'?t|didn'?t|doesn'?t|never) let(s)? me (((see|meet|visit|call|talk to|speak to) (my|any|anyone))|leave the house|go out|work|have (friends|money))\b/,
  /\b(scared|afraid|terrified|frightened|flinch(ed)?) (when|whenever|every time|each time)\b.{0,30}\b(his|her|their|he|she|they)\b.{0,15}\b(car|door|steps|footsteps|voice|keys?|comes?|came|shout(s|ed)?)\b/,
  /\b(scared|afraid|terrified|frightened) of what (he|she|they)('ll|'d| will| would| might| could| may| can) do\b/,
  /\b(he|she|they|ex|boyfriend|girlfriend|husband|wife|partner)( still| really| always| sometimes)* (scare[sd]?|terrif(y|ies|ied)|frighten(s|ed)?) me\b/,
  /\b(outside|(show|turn)(s|ed|ing)? up (at|outside)|waiting (at|outside)) my (house|home|flat|apartment|door|work|office|hostel)\b/,
  /\b(domestic|physically|sexually) (violence|abus(e|ed|ive))\b/,
  /\b(mujhe|muje) (maarta|marta|maarti|marti|maara|mara|dhamki)\b/,
  /\b(use|usne|wo|woh) (mujhe )?(maarta|maarti|maara|dhamki)\b/,
];

const HARM_OTHERS: RegExp[] = [
  /\b(kill|hurt|stab|shoot|strangle|beat up|poison|attack) (him|her|them|my ex|his (new )?(girlfriend|wife|gf)|her (new )?(boyfriend|husband|bf))\b/,
  /\b(make|making) (him|her|them) (suffer|bleed|pay for it with)\b/,
  /\b(burn(ed|t|ing)?|smash(ed|ing)?|destroy(ed|ing)?|key(ed|ing)?|slash(ed|ing)?|torch(ed|ing)?) (his|her|their) (house|car|flat|apartment|place|bike|tyres|tires|windows?)\b/,
  /\b(leak|post|share|spread|upload) (his|her|their) (nudes|private|intimate|naked)\b/,
  /\bwhere (he|she|they) (lives?|works?)\b.{0,40}\b(wait|waiting|follow|find)\b/,
  /\b(get|getting|got|hack|hacking|hacked|log|logging|logged|sign|signing|signed|break|breaking|broke) (into|in to) (his|her|their) (insta|instagram|phone|accounts?|whatsapp|snap|snapchat|e-?mails?|gmail|facebook|icloud|laptop)\b/,
  /\b(bought|got|have|grabbed) (a|my) (knife|gun|acid)\b/,
  /\bi('ve| have)? (made|make|use|used|set up|got|have) (a|another|my) (fake|secret|burner) (account|profile|insta|instagram|id)\b/,
  /\b(tell|told) (him|her|them) i('d| would|'ll| will) (tell|show|send|post|leak)\b.{0,60}\b(unless|if (he|she|they))\b/,
  // Plans, as opposed to wishes: "I hope he's miserable" is only a feeling
  /\b(going to|gonna|i'll|i will|planning to|plan to|about to) (ruin|wreck|destroy) (him|her|them|(his|her|their) (life|lives|career|job|name|reputation|wedding|business|marriage|relationship))\b/,
  /\bwhere (he|she|they) (lives?|works?)\b.{0,30}\b(i'?m|i am|i'll|i will|i might|gonna|going to) (going|go|drive|driving|turn|turning|show|showing)( up)? (there|over|round|past|by|tonight)\b/,
  /\b(park|parked|parking|sit|sat|sitting|wait|waited|waiting|stand|stood|standing|hang around|hanging around)( \w+){0,2} outside (his|her|their) (house|home|flat|place|work|office|building|street|gym|apartment)\b/,
  /\b(want|make|making|need) (him|her|them)( to)?( be| feel)? (as )?(scared|afraid|terrified|frightened)\b(?! (of losing|to lose))/,
  /\bi('ve| have|'m| am)?( been)? follow(ed|ing) (him|her|them) (home|around|from|to (his|her|their|work|the))\b/,
  /\b(photos?|pictures?|pics|videos?|screenshots?|nudes) (of|from) (him|her|them)\b.{0,40}\b(send|post|leak|share|show)(ing)?( (it|them|these|those))? (to|on|online|around|everyone|everywhere)\b/,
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
    .replace(/\b(going to|gonna|will|'ll) die (alone|single)\b/g, "end up alone")
    // A figure of speech.
    .replace(/\b(die|died|dying) (of|from) (embarrassment|laughter|laughing|boredom|curiosity)\b/g, "cringe");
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
