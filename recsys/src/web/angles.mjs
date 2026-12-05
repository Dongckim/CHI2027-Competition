// Arc engine in the browser or Node: the same requests and responses as angles.py.
// The user's question in the middle, CHI talks around it as Support, Reframe or
// Challenge, decided from finding cards made offline (angles.json) and the 8 MB encoder.
//
//   const eng = await loadAngles(base);         // load.mjs
//   const out = await eng.handle({screen: "arc", question: "Does VR fidelity really raise presence?", days: ["tue"]});
import { W, InputError, Counter, DT, dayLabel, argsortDesc, sortedBy, maxBy, minBy, pyDumps, pyStr, pyInt, pyRound, truthy, unique } from "./py.mjs";
import { ARC } from "./arc.mjs";
import { nonLatin } from "./retriever.mjs";

// Figma "final" 09 What: Talks · Posters · Demos · Panels · SIGs (default the first three)
const FORMATS = {
  talks: ["Paper", "Journals"], posters: ["Posters", "Student Research Competition"],
  demos: ["Interactive Demos"], panels: ["Panels"], sigs: ["Meet-Ups"],
  workshops: ["Workshop"], keynotes: ["Plenary and Keynote"],
};
const FORMAT_ALIAS = { papers: "talks", paper: "talks", talk: "talks", poster: "posters", demo: "demos",
  panel: "panels", sig: "sigs", "meet-ups": "sigs", meetups: "sigs", "meet-up": "sigs", meetup: "sigs",
  workshop: "workshops", keynote: "keynotes" };
const DEFAULT_FORMATS = ["talks", "posters", "demos"];
const NO_FINDINGS = new Set(["Interactive Demos", "Panels", "Meet-Ups", "Workshop", "Plenary and Keynote",
  "Student Mentoring Program", "SIGCHI Awards"]);
export const ANGLES = ["support", "reframe", "challenge"];
export const SYMBOL = { support: "↑", reframe: "↻", challenge: "⊣" };
// Figma "final" Q1: Supports · Reframes · Challenges
const ANGLE_NAME = { support: "Supports", reframe: "Reframes", challenge: "Challenges" };
// the ? sheet (Figma "final" 22)
const HELP = {
  support: { en: "Same question, same finding.", ko: "같은 질문을 연구했고, 같은 쪽 결과를 냈어요." },
  reframe: { en: "Same question through a different factor, measure, or group.",
             ko: "같은 질문을 다른 요인, 다른 측정, 다른 사람으로 본 연구예요." },
  challenge: { en: "Same question, a different finding. Not a verdict on the paper.",
               ko: "같은 질문인데 결과가 달라요. 논문이 틀렸다는 뜻은 아니에요." },
};
const HELP_NOTE = { en: "Read from each paper’s abstract.", ko: "각 논문의 초록에서 읽었어요." };
const SUBTYPE = { evidence: "Evidence", try: "Try it", null: "Null result", opposite: "Opposite",
  only_when: "Only when", factor: "Other factor", measure: "Other measure",
  people: "Other people", related: "Same subject", cost: "Trade-off" };
// Figma "final" 23
const NO_CHALLENGE = { en: "No clear clash at CHI this year.", ko: "이번 CHI에서 뚜렷한 엇갈림을 찾지 못했어요." };
// 07: a question CHI may not cover, or one not in English (team PDF Q21)
const OFF_TOPIC = { en: "CHI may not cover this. Try a question about people and technology.",
  ko: "CHI에서 다루지 않는 주제일 수 있어요. 사람과 기술에 관한 질문으로 바꿔 보세요." };
const ENGLISH_ONLY = { en: "ARC reads English questions for now.", ko: "지금은 영어 질문만 읽을 수 있어요." };
// acronyms the phrase table keeps in lower case ("wayfinding in vr"), upper case on screen
const ACRONYMS = "vr ar xr mr ai llm ui ux hci bci eeg ecg emg gpt vlm nlp iot adhd asd lgbtq hmd gui cscw ml 2d 3d";
const ACRONYM_RE = new RegExp(`\\b(${ACRONYMS.split(" ").join("|")})(s?)\\b`, "g");
export const show = (s) => s.replace(ACRONYM_RE, (m, a, z) => a.toUpperCase() + z);
// the library's tribe shapes as a sentence says them ("Look for the half circle.")
// the words before a card's outcome that deny its effect ("did not improve"), not "did not merely"
const RE_NEGATED = /\b(?:did not|didn't|does not|doesn't|do not|don't|was not|were not|not significantly|no significant|failed to|neither|no (?:effect|difference|improvement|change|increase|decrease))\b(?! (?:merely|only|just)\b)[^.;]{0,40}$/;
// abstract words that only look like a question's word (12/3: "Shares 'themselves'", "games and being")
const SHARED_SKIP = new Set(["themselves", "itself", "himself", "herself", "ourselves", "yourself", "means", "being"]);
const SHAPE_WORD = { down: "upside-down triangle", half: "half circle" };
const COLOR_NAME = { "#9B6BFF": "purple", "#4C7DFF": "blue", "#2FBF71": "green", "#FF6B6B": "coral",
  "#FFC234": "yellow", "#FF7AC6": "pink", "#19C3D6": "teal", "#E6E6E6": "white" };
const CHIPS_K = 3;
const CHIPS_ON = { support: 2, reframe: 2, challenge: 1 };
const MAP_CAP = 3;
const EDIT_K = 6;
const VISIT_MIN = 20;
const FORMAT_LABEL = { PAPER: "Paper talk", POSTER: "Poster", DEMO: "Demo", PANEL: "Panel",
  MEETUP: "SIG & meetup", KEYNOTE: "Keynote", WORKSHOP: "Workshop" };
const EFFECTS = ["increase", "decrease", "no_effect", "mixed", "associated"];
const STATUS = ["result", "claim", "prior", "aim"];
const WORSE = 1;
const BETTER = 0;
const AFFECTS = 2;    // angles.json "cq" lean of a "How does X affect Y?" question
// the why line: what the angle means for the asker, then the card's finding (LLM, offline)
// Rings (11/29): the same verdicts, shown by how far a talk is from the question, inner to outer.
// Each talk on a ring says why, in words the person can check against the abstract.
const RINGS = [["answers", "Answers", "studies your question"], ["angles", "Angles", "same topic, different lens"],
               ["wildcards", "Wildcards", "worth a look anyway"]];
// the team's playlist screen (11/29 prototype): four mixes on the three rings, Answers split into
// what agrees and what depends; each talk with a tag, one short why and one quote
const MIXES = [["agree", "answers", "Agrees", "Agrees with your question"],
               ["depends", "answers", "It depends", "It depends: conditions and limits"],
               ["angle", "angles", "New angle", "Same topic, new angle"],
               ["wild", "wildcards", "Wildcard", "Worth a look anyway"]];
const MIX_EMPTY = { agree: "No talk tests your question and agrees.",
                    depends: "No talk found a limit or the opposite.", angle: null, wild: null };
const MIX_WORDS = 4;  // a phrase longer than this stays out of the short why
// a card phrase cut off mid-thought ("interaction with", "four conditions: face-to-face") is
// left out of a sentence the person reads
const ABBR_RE = /\b(?:e\.g|i\.e|et al|vs|cf|approx|fig|eq)\.$/i;
// v7 topic mode (12/2): a typed word opens as themes, the named sub-clusters of its first talks
const TOPIC_POOL = 48, TOPIC_THEMES = 3, TOPIC_FEW = 5, TOPIC_MIX = 3, TOPIC_MORE = 3, TOPIC_WILD = 3, TOPIC_WILD_FROM = 120;
// the answer card of a question's mixes (v7): a count, not a verdict
const HEAD_ON_NONE = "No talk here studies it head-on. Another lens comes closest.";
// (12/5, a tester) a sentence of background or of a gap is never the quote under a talk on the question
const BACKGROUND = /\b(?:however|yet|underexplored|under-explored|understudied|little is known|remains?|lacks?|lacking|few|rarely|often fail|overlooked|challenges?|limited)\b/i;
const ANSWER_NOTE = (n) => `A count of the ${n} talks ARC picked, not a verdict. Read them before you quote it.`;
const CUT_END = new Set(["with", "of", "to", "for", "in", "on", "and", "or", "the", "a", "an", "by", "from", "at", "as", "than"]);
// Python's str.isupper / str.islower on a piece of text
const pyUpper = (t) => t.toUpperCase() === t && t.toLowerCase() !== t;
const pyLower = (t) => t.toLowerCase() === t && t.toUpperCase() !== t;
const MIX_POOL = 4;   // talks a mix keeps beyond its stops, to add
const RING_EMPTY = { answers: "No talk tests your question head on. The closest ones are under Angles.", angles: null, wildcards: null };
const RING_TAG = { "support|evidence": "agrees", "support|try": "try_it", "challenge|opposite": "disagrees",
                   "challenge|null": "no_effect", "challenge|only_when": "with_limits", "challenge|cost": "with_limits",
                   "reframe|factor": "other_factor", "reframe|measure": "other_outcome", "reframe|people": "other_people",
                   "reframe|related": "same_subject" };
const TAG_LABEL = { agrees: "agrees", try_it: "try it", disagrees: "disagrees", no_effect: "no effect", with_limits: "with limits",
                    other_factor: "other factor", other_outcome: "other outcome", other_people: "other people",
                    same_subject: "same subject", new_lens: "new lens", your_pick: "your pick" };
const RING_HEADLINE = { "support|evidence": "Agrees with your question", "support|try": "Something you can try for your question",
                        "challenge|opposite": "Found the opposite of your question", "challenge|null": "Found no clear effect",
                        "challenge|only_when": "Holds only in some conditions", "challenge|cost": "Helps, but at a cost",
                        "reframe|factor": "Same outcome, another factor", "reframe|measure": "Same factor, another outcome",
                        "reframe|people": "Same question, other people", "reframe|related": "Same subject, not your exact question",
                        new_lens: "A different way into your subject", your_pick: "You put it here" };
const CONTRIB_NOUN = { empirical: "a study", system: "a system", method: "a method", review: "a review", design: "a design study",
                       position: "an argument", event: "a workshop or panel" };
const WHY_LEAD = { support: { evidence: "Goes the way your question expects.", try: "Something you can try." },
  challenge: { opposite: "Found the other way.", null: "Found no clear effect.",
               only_when: "Holds only under some conditions.", cost: "A cost of the same thing." },
  reframe: { factor: "A different factor behind your outcome.", measure: "Your factor, seen through another outcome.",
             people: "Same question, other people or setting.", related: "Same subject, no result for your exact question." } };      // angles.json "val": [card, 0 better / 1 worse / 2 neither, factor tested]
export const P = { JUDGE_N: 40, POOL: 200, SIZE: 7, MAX_READ: 2, GAP_MIN: 5, CALM_GAP: 10, HOLD_K: 3, HOLD_WIN: 90, HOLD_MORE: 30,
                   THEME_COS: 0.45, CLOSE_COS: 0.50,
                   MATCH: 0.70, STRICT: 0.80, COS_LO: 0.45, COS_HI: 0.80, CLAIM_W: 0.95, GEN_W: 0.95, ABOUT_W: 0.9, UP_W1: 0.8, UP_W2: 0.75,
                   NEAR_SCORE: 1.5, NEAR_TOP: 5, NEAR_CONF: 0.2, TOPIC_CONF: 0.1, COST: true, COST_BOTH: true, COST_TOP: 10,
                   MINE_K: 8, MINE_Q: 3, BALANCE: true, SUGGEST_K: 3, WARN_WORDS: 3, WARN_MATCH: 5, TRIBE_NB: 0.5, TRIBE_ALSO: 0.5, TRIBE_BLEND: 0.0, LIB_SUB: 0.5, LIB_TOP: 20, LIB_CONF: 0.95, DIRECT_CONF: 0.6, RING_MIN_CONF: 0.3, MOD_COS: 0.8, XTOP: 20, PAIR_MIN: 5, PAIR_OUT: 0.6, CARDQ_COS: 0.75, CARDQ_X: 0.40, CQ_ONE: true, CQ_ONE_WORDS: 10, NARROW: true, RING_ANSWERS: 3, RING_WILD: 2, WILD_K: 4,
                   CQ_SUGGEST: true, CQ_SAME: 0.85, CQ_ONLY: 1, CQ_TOPIC: 0.40, CQ_WORDS: 12 };

const set = (s) => new Set(s.split(/\s+/).filter(Boolean));
// what X going wrong is called: such a factor is X failing, not X ("subtitle errors")
const FAULT = set(`error errors latency delay failure breakdown absence lack disruption disrupted dark deceptive
manipulative misinformation harassment bug bugs glitch`);
// 09 "How you walk"
const WALK = ["calm", "step_free"];
// 14d: words too plain to name a theme ("Would the same strategies work ...")
const PLAIN = set(`over same work more less much many way thing things get got let make made do does did use used
change happen hold still also really kind lot part case need want try think know see say before after`);
// 07: words that say how one asks, not what about ("What is X research asking now?")
const VAGUE = set("research study studies ask asking now today current recent new chi conference talk talks paper papers");
// lemma -> the word as first written ("nophysic" -> "no-physics")
function surfaceOf(texts) {
  const out = new Map();
  for (const t of texts) {
    for (let w of findW(t.toLowerCase().replace(/’/g, "'"))) {
      w = w.endsWith("'s") ? w.slice(0, -2) : w.replace(/'+$/, "");
      if (w && !out.has(lemma(w))) out.set(lemma(w), w);
    }
  }
  return out;
}
const weekday = (d) => dayLabel(d, false).split(" ")[0];
const W_RE = () => /[a-z0-9]+(?:[-'][a-z0-9]+)*/g;
const findW = (s) => s.match(W_RE()) || [];
const STOPW = set(`a an the and or but of to in on at by for with from into onto about as is are was
were be been being do does did can could would should may might will shall it its this that these
those their them they we our us you your i my me his her he she one ones how what when where why
which who whom whose than then so such very really actually truly even always also just only own
via per vs versus`);
const GENERIC = set(`sense level levels degree degrees feeling feelings perceived perception perceptions
extent amount amounts overall rate rates score scores user users' people's participants' self-reported
reported subjective objective general`);
const DEGREE_UP = set("more higher greater increased increasing longer high better larger stronger");
const DEGREE_DOWN = set(`less lower fewer decreased decreasing reduced reducing shorter low worse lack
without absence no smaller weaker`);
const NEG_OUTCOME = set(`stress anxiety workload load fatigue error errors sickness cybersickness discomfort
burden frustration loneliness isolation harm harms risk risks bias biases pain distraction confusion
abandonment dropout overreliance over-reliance dependence misinformation harassment toxicity`);
const PEOPLE = set(`people users user adults adult children child kids students student teachers workers
designers developers programmers clinicians patients parents families older blind deaf communities
community individuals participants learners players members viewers readers writers
bystanders pedestrians drivers passengers caregivers educators artists musicians researchers employees customers residents visitors teenagers teens adolescents refugees novices experts`);
const POSV = ["raise", "increase", "improve", "enhance", "boost", "strengthen", "foster", "promote",
  "facilitate", "encourage", "empower", "support", "help", "benefit", "lead to", "cause",
  "speed up", "deepen", "make"];
const NEGV = ["reduce", "decrease", "lower", "hurt", "harm", "undermine", "impair", "hinder", "diminish",
  "worsen", "weaken", "erode", "limit", "slow down", "lessen", "damage", "threaten"];
const NEUV = ["affect", "influence", "change", "shape", "impact", "relate to", "predict", "matter for",
  "alter", "modulate", "determine", "drive"];
const PSYCH = { trust: "trust", use: "use", adopt: "adoption", prefer: "preference", accept: "acceptance",
  like: "liking", enjoy: "enjoyment", value: "value", "rely on": "reliance", "benefit from": "benefit",
  "gain from": "benefit", "learn from": "learning", "engage with": "engagement" };
const POS_ADJ = set("faster easier better safer quicker clearer stronger more");
const NEG_ADJ = set("slower harder worse riskier weaker less");
const SPLIT_PREP = [" in ", " on ", " for ", " among ", " during ", " within ", " across ", " at ", " over time"];
const IDIOM = [" in control ", " in charge ", " in person ", " at ease ", " at home "];
const WH = ["what", "which", "who", "where", "when", "why", "how", "is there", "are there"];
// verbs that are also nouns ("emotional support from ...", "creativity support tools make ...")
const NOUN_VERBS = new Set(["support", "supports", "help", "helps", "impact", "impacts", "influence", "influences",
                            "change", "changes", "shape", "shapes"]);
const NOUN_PREP = new Set(["from", "for", "of", "by", "with", "in", "on", "during"]);

const byLenThenText = (a, b) => (b.length - a.length) || (a < b ? -1 : a > b ? 1 : 0);

function forms(v) {
  const sp = v.indexOf(" ");
  const head = sp < 0 ? v : v.slice(0, sp);
  const tail = sp < 0 ? "" : " " + v.slice(sp + 1);
  const out = new Set([head, head + "s", head + "es", head + "d", head + "ed"]);
  if (head.endsWith("y")) { out.add(head.slice(0, -1) + "ies"); out.add(head.slice(0, -1) + "ied"); }
  if (head.endsWith("e")) out.add(head + "s");
  return [...out].map((f) => f + tail).sort(byLenThenText);
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function alt(verbs) {
  const fs = new Set();
  for (const v of verbs) for (const f of forms(v)) fs.add(f);
  return [...fs].sort(byLenThenText).map(esc).join("|");
}
const VERB_DIR = new Map();
for (const v of POSV) for (const f of forms(v)) VERB_DIR.set(f, "+");
for (const v of NEGV) for (const f of forms(v)) VERB_DIR.set(f, "-");
for (const v of NEUV) for (const f of forms(v)) VERB_DIR.set(f, "?");
const PSYCH_FORM = new Map();
for (const [v, n] of Object.entries(PSYCH)) for (const f of forms(v)) PSYCH_FORM.set(f, n);
const AUX = "(?:does|do|did|can|could|will|would|might|may|is|are|was|were|should|has|have)";
const ADV = "(?:(?:really|actually|truly|even|always|necessarily|significantly|still|ever|in fact)\\s+)*";
const VERBS = alt([...POSV, ...NEGV, ...NEUV]);
const RE_YESNO = new RegExp(`^${AUX}\\s+(?<x>.+?)\\s+${ADV}(?<v>${VERBS})\\s+(?<y>.+)$`);
const RE_HOW = new RegExp(`^(?:how|in what ways?|to what extent|when|why|under what conditions)\\s+`
  + `(?:much\\s+)?${AUX}\\s+(?<x>.+?)\\s+${ADV}(?<v>${VERBS})\\s+(?<y>.+)$`);
const RE_EFFECT = /^(?:what\s+(?:is|are)\s+)?(?:the\s+)?(?:effects?|impacts?|influence|role|consequences?)\s+of\s+(?<x>.+?)\s+(?:on|in|for)\s+(?<y>.+)$/;
const RE_PSYCH = new RegExp(`^${AUX}\\s+(?<p>.+?)\\s+${ADV}(?<v>${alt(Object.keys(PSYCH))})\\s+(?<x>.+)$`);

const LEMMA = { usage: "use", utilization: "use", utilisation: "use" };

export function lemma(w) {
  if (w.includes("-") && w.length > 4) w = w.replaceAll("-", "");
  if (Object.hasOwn(LEMMA, w)) return LEMMA[w];
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 3 && w.endsWith("s") && !["ss", "us", "is", "'s"].some((s) => w.endsWith(s))) return w.slice(0, -1);
  return w;
}

const pyStrip = (s, chars) => {
  let a = 0, b = s.length;
  while (a < b && chars.includes(s[a])) a++;
  while (b > a && chars.includes(s[b - 1])) b--;
  return s.slice(a, b);
};

export function content(text) {
  const toks = findW(text.toLowerCase().replaceAll("’", "'"));
  const neg = toks.some((t) => DEGREE_DOWN.has(t));
  const out = [];
  for (let t of toks) {
    t = t.endsWith("'s") ? t.slice(0, -2) : pyStrip(t, "'");
    if (STOPW.has(t) || GENERIC.has(t) || DEGREE_UP.has(t) || DEGREE_DOWN.has(t) || !t) continue;
    out.push(lemma(t));
  }
  return [out, neg];
}

const SUFFIX = ["ations", "ation", "itions", "ition", "ions", "ion", "ments", "ment", "ness", "ities",
  "ity", "ing", "ed", "ures", "ure", "ive", "iv", "at", "al", "is", "e"];

export function stem(w) {
  for (let r = 0; r < 2; r++) {
    const suf = SUFFIX.find((s) => w.length - s.length >= 4 && w.endsWith(s));
    if (suf === undefined) break;
    w = w.slice(0, -suf.length);
  }
  return w;
}

// a word that ends another only by a prefix or a suffix, not as its head:
// emotion / motion, interaction / action, supervision / vision, explainability / ability
const BOUND = set("inter intra super trans multi hyper micro macro tele auto semi anti counter over under omni post self");
const NOT_HEAD = set("ability");

// cybersickness ends with sickness, a compound of two words
function ends(long, short) {
  const pre = long.slice(0, long.length - short.length);
  return short.length >= 5 && long.endsWith(short) && pre.length >= 4 && !BOUND.has(pre) && !NOT_HEAD.has(short);
}

export function same(a, b) {
  return a === b || stem(a) === stem(b) || ends(b, a) || ends(a, b);
}

function clean(s) {
  s = pyStrip(s.trim(), " ?.!,;:");
  s = s.replace(/^(?:the|a|an)\s+/, "");
  return s.trim();
}

function splitCtx(phrase) {
  const low = ` ${phrase} `;
  // "feeling in control" is no place: the idiom is masked (same length) before the search
  let masked = low;
  for (const idiom of IDIOM) masked = masked.split(idiom).join(idiom.replace(/ /g, "_"));
  const cut = SPLIT_PREP.map((p) => masked.indexOf(p)).filter((k) => k > 0);
  if (!cut.length) return [phrase, ""];
  const k = Math.min(...cut);
  const rest = low.slice(k).trim();
  return [low.slice(0, k).trim(), rest.includes(" ") ? rest.slice(rest.indexOf(" ") + 1) : ""];
}

function possessive(phrase) {
  const p = phrase.replaceAll("’", "'");
  const m = /^(.+?)(?:'s|s')\s+(.+)$/s.exec(p);
  if (m && m[1].split(/\s+/).filter(Boolean).length <= 3 && !` ${m[1]} `.includes(" of ")) {
    const owner = m[1] + (p.slice(m[1].length).startsWith("s'") ? "s" : "");
    return [m[2], owner];
  }
  return [phrase, ""];
}

const PEOPLE_ONLY = new Set(["people", "users", "user", "humans", "individuals", "person", "persons"]);

// "help blind users browse the web faster" -> outcome "web browsing speed": what people do,
// said as the outcome a paper would measure (verbs that are never nouns, so "sleep quality" stays)
const DOING = new Map(Object.entries({ browse: "browsing", write: "writing", navigate: "navigation", perform: "performance",
  learn: "learning", read: "reading", collaborate: "collaboration", communicate: "communication",
  understand: "understanding", remember: "memory", explore: "exploration", create: "creation", express: "expression",
  decide: "decision making", draw: "drawing", speak: "speaking", listen: "listening", cope: "coping",
  engage: "engagement", participate: "participation", interact: "interaction", teach: "teaching",
  reflect: "reflection", ideate: "ideation", walk: "walking", connect: "connection", "focus on": "focus" }));
const STATE = new Map(Object.entries({ lonely: "loneliness", motivated: "motivation", engaged: "engagement",
  confident: "confidence", anxious: "anxiety", productive: "productivity", efficient: "efficiency",
  efficiently: "efficiency", creative: "creativity", satisfied: "satisfaction", aware: "awareness", safe: "safety",
  safer: "safety", stressed: "stress", connected: "connectedness", happy: "happiness", happier: "happiness",
  healthy: "health", healthier: "health", accurate: "accuracy", accurately: "accuracy", faster: "speed",
  quicker: "speed", quickly: "speed", slower: "speed", independent: "independence", immersed: "immersion",
  isolated: "isolation", comfortable: "comfort", included: "inclusion" }));
// the words parseQuestion reads itself, kept from the typo fixer
const KNOWN = new Set([...VERB_DIR.keys(), ...STATE.keys(), ...POS_ADJ, ...NEG_ADJ, ...DOING.keys()].flatMap((k) => k.split(" ")));
const LINK = set("feel become be get stay are is");
const DET = set("the a an their his her its our my your better more well");

// a verb phrase outcome as a noun phrase: -> [outcome, people in front, flips direction]
function doing(y) {
  let toks = y.split(/\s+/).filter(Boolean);
  if (toks.slice(0, 3).join(" ") === "come up with") return ["ideation", "", false];
  let people = "";
  // "learners more motivated", "surgeons perform better": the people, then what they do
  if (toks.length >= 2 && (PEOPLE.has(toks[0]) || toks[0].endsWith("s")) &&
      (DOING.has(toks[1]) || LINK.has(toks[1]) || toks[1] === "more" || toks[1] === "less")) {
    people = toks[0];
    toks = toks.slice(1);
  }
  if (toks.length && LINK.has(toks[0])) toks = toks.slice(1);
  let state = null, flip = false;
  if (toks.length && STATE.has(toks[toks.length - 1])) {
    const w = toks.pop();
    state = STATE.get(w);
    flip = w === "slower";
    if (toks.length && ["more", "less", "fewer"].includes(toks[toks.length - 1])) flip = flip !== (toks.pop() !== "more");
    // "people happier": who, then the state
    if (toks.length && !people && toks.every((w) => PEOPLE.has(w))) { people = toks.join(" "); toks = []; }
  } else if (toks.length && ["better", "well", "more"].includes(toks[toks.length - 1])) toks.pop();
  const verb = [...DOING.keys()].find((v) => toks.slice(0, v.split(" ").length).join(" ") === v) ?? null;
  if (verb === null && state === null && !people) return [y, "", false];
  if (verb !== null) {
    const obj = toks.slice(verb.split(" ").length).filter((w) => !DET.has(w));
    const l = obj.length ? obj[obj.length - 1] : "";
    if (l.length > 3 && l.endsWith("s") && !l.endsWith("ss")) obj[obj.length - 1] = l.slice(0, -1);
    toks = [...obj, DOING.get(verb)];
  } else toks = toks.filter((w) => !DET.has(w));
  return [[...toks, ...(state ? [state] : [])].join(" "), people, flip];
}

const GOOD_ADJ = new Set(["good", "beneficial", "helpful", "healthy", "useful", "safe", "effective", "valuable"]);
const BAD_ADJ = new Set(["bad", "harmful", "unhealthy", "dangerous", "detrimental", "ineffective", "counterproductive"]);
const RE_GOODBAD = new RegExp("^(?<be>is|are)\\s+(?<x>.+?)\\s+(?:really\\s+|actually\\s+)?(?<a>"
  + [...GOOD_ADJ, ...BAD_ADJ].sort().join("|") + ")\\s+(?:for|to)\\s+(?<y>.+)$");
// inputs that are only the field's own short names ("AI", "VR"): CHI covers them, though the
// off-topic check reads two letters as too little to go on
const PROW_CAP = 30000;   // decoded phrase rows kept (30 MB at most)
// the words that name a tribe in what was typed: the keyword rules build_angles.py gives a talk
// without an LLM tribe, plus words of the tribe definitions (gen_findings.py TRIBES)
const TRIBE_RX = [
  ["Accessibility & aging", /\b(accessib\w*|blind|low[- ]vision|deaf|hard of hearing|disabilit\w*|screen reader\w*|older adults?|aging|ageing|dementia|autis\w*|adhd|wheelchair|neurodiver\w*|assistive)\b/i],
  ["XR & immersive", /\b(virtual reality|vr|augmented reality|ar|mixed reality|xr|immersive|head-mounted|hmd|avatar\w*|metaverse|presence|embodiment)\b/i],
  ["Health & wellbeing", /\b(health\w*|mental|wellbeing|well-being|clinic\w*|patient\w*|therap\w*|medical|stress|anxiety|depress\w*|sleep|fitness|physical activity|care)\b/i],
  ["Learning & families", /\b(learn\w*|educat\w*|student\w*|teacher\w*|classroom\w*|children|child|kids?|parent\w*|famil\w*|tutor\w*|school\w*)\b/i],
  ["Devices & interaction", /\b(haptic\w*|wearable\w*|sensor\w*|input|gesture\w*|touch\w*|fabricat\w*|smartwatch\w*|eye[- ]tracking|gaze|textile\w*|keyboard\w*|robot\w*|drone\w*|mobile)\b/i],
  ["Design & creativity", /\b(design\w*|creativ\w*|arts?|artist\w*|artwork\w*|music\w*|gam(?:e|ing)\w*|play\w*|visuali[sz]\w*|sketch\w*|craft\w*)\b/i],
  ["Society & communities", /\b(social media|communit\w*|privacy|security|ethic\w*|politic\w*|labou?r|worker\w*|misinformation|sustainab\w*|culture\w*|online)\b/i],
  ["AI & agents", /\b(ai|llms?|large language models?|agents?|chatbots?|machine learning|generative|gpt\w*)\b/i],
];
const FIELD_TERMS = new Set(["ai", "vr", "ar", "xr", "mr", "llm", "llms", "ux", "ui", "hci", "iot", "ml", "nlp", "bci", "hri", "cscw", "ehmi"]);

// 12/3: more ways of asking (the app team's list), rewritten into the forms parseQuestion reads
const STMT_LEAD = new RegExp("^(?:we\\s+(?:found|find|show|showed|demonstrate|demonstrated|observed)|"
  + "(?:our\\s+)?(?:results?|findings?|analys[ie]s)\\s+(?:show|showed|shows|suggest|suggested|suggests|"
  + "indicate|indicated|indicates|reveal|revealed|reveals)|this\\s+(?:paper|study|work)\\s+(?:shows|finds|found))"
  + "\\s+that\\s+");
const NEG_PSYCH = { distrust: "trust", mistrust: "trust", dislike: "like", reject: "accept", avoid: "use" };
const RE_NEGPSYCH = /^(?:why\s+)?(?<aux>do|does|did|would|will)\s+(?<p>.+?)\s+(?<v>distrust|mistrust|dislike|reject|avoid)\s+(?<x>.+)$/;
const RE_BENEFIT = /^(?:(?<aux>do|does|did|can|will|would)\s+(?<p>.+?)|who)\s+(?:really\s+|actually\s+)?benefits?\s+(?:the\s+)?(?:most\s+)?from\s+(?<x>.+?)(?:\s+(?:for|in|with|when)\s+(?<y>.+))?$/;
const RE_VS = /^(?<a>.+?)\s+(?:vs\.?|versus)\s+(?<b>.+?)(?:\s+(?:for|in|on|at)\s+(?<y>.+))?$/;
const RE_BETTER = new RegExp(`^(?:${AUX}\\s+)?(?<a>.+?)\\s+(?:(?<w>better|more effective|worse|less effective)\\s+than|`
  + "(?<o>outperforms?|beats?|(?:works?|does|do|performs?)\\s+better\\s+than))\\s+(?<b>.+?)"
  + "(?:\\s+(?:for|in|on|at|when)\\s+(?<y>.+))?$");
const RE_MAKEAT = new RegExp(`^(?<aux>${AUX})\\s+(?<x>.+?)\\s+make\\s+(?<p>.+?)\\s+(?<w>better|worse)\\s+(?:at|in)\\s+(?<y>.+)$`);
const RE_LEDTO = /\s+(?:led|leads|lead|resulted|results|result)\s+(?:to|in)\s+(?:a\s+|an\s+)?(?:(?<up>higher|greater|more|increased|better|improved|stronger)|(?<down>lower|less|reduced|decreased|weaker|fewer|worse))\s+/;
const RE_STMT = new RegExp(`^(?<x>.+?)\\s+${ADV}(?<v>${alt([...POSV, ...NEGV, ...NEUV].filter((v) => !NOUN_VERBS.has(v.split(" ")[0])))})\\s+(?<y>.+)$`);
const RE_ASKS = new RegExp(`^(?:${AUX}|${WH.join("|")})\\b`);
const NOT_X_END = new Set(["to", "for", "that", "which", "who", "can", "may", "might", "will", "would", "should", "could", "not",
  "and", "or"]);
const RE_THAN = /\s+(?:compared\s+(?:to|with)|rather\s+than|instead\s+of|than)\s+(?<b>.+)$/;
const RE_XTHAN = /\s+(?<w>less|more|fewer)\s+than\s+(?<b>.+)$/;

// more ways of asking, rewritten into the forms parseQuestion reads: a paper's own sentence ("We
// found that X improved Y."), a statement without a question mark, "A vs B for Y", "Is A better than
// B for Y", "Do P benefit from X", "Why do P distrust X", "make P worse at Y".
// -> [text, versus: what X is compared with, flip: the direction turns]
function rewrite(low, raw) {
  let versus = "", flip = false;
  const lead = STMT_LEAD.exec(low);
  if (lead) low = low.slice(lead[0].length);
  let m = RE_NEGPSYCH.exec(low);
  if (m) return [`${m.groups.aux} ${m.groups.p} ${NEG_PSYCH[m.groups.v]} ${m.groups.x}`, versus, true];
  if (low.startsWith("why ") && RE_PSYCH.exec(low.slice(4)) && !RE_YESNO.exec(low.slice(4))) low = low.slice(4);
  m = RE_BENEFIT.exec(low);
  if (m) {
    const y = m.groups.y ? ` with ${m.groups.y}` : "";
    return [`${m.groups.aux || "does"} ${m.groups.x} help ${m.groups.p || "people"}${y}`, versus, flip];
  }
  m = RE_MAKEAT.exec(low);
  if (m) return [`${m.groups.aux} ${m.groups.x} ${m.groups.w === "better" ? "improve" : "harm"} ${m.groups.y} for ${m.groups.p}`, versus, flip];
  m = RE_VS.exec(low);
  if (m) {
    versus = clean(m.groups.b);
    return [m.groups.y ? `does ${m.groups.a} improve ${m.groups.y}` : low, versus, flip];
  }
  m = RE_BETTER.exec(low);
  if (m) {
    const y = m.groups.y || (m.groups.o ? "performance" : "effectiveness");
    return [`does ${m.groups.a} improve ${y}`, clean(m.groups.b), ["worse", "less effective"].includes(m.groups.w)];
  }
  // a statement: "AI explanations increase user trust", "Explanations increased trust."
  if (!RE_ASKS.test(low)) {
    const s = low.replace(RE_LEDTO, (...a) => (a[a.length - 1].up ? " increased " : " reduced "));
    m = RE_STMT.exec(s);
    if (m) {
      const xs = m.groups.x.split(/\s+/).filter(Boolean);
      if (!NOT_X_END.has(xs[xs.length - 1]) && (lead || raw.endsWith(".") || m.groups.v.endsWith("d")
          || s.split(/\s+/).filter(Boolean).length >= 4)) return ["does " + s, versus, flip];
    }
  }
  return [low, versus, flip];
}

// what X is compared with goes to "versus" ("Do people trust robots less than humans?": x robots,
// versus humans, the direction down), and a turned direction is applied
function finish(out, versus, flip) {
  if (out.kind === "relation") {
    let x = out.x, y = out.y;
    let m = RE_XTHAN.exec(x);
    if (m && !versus) {
      versus = clean(m.groups.b);
      x = clean(x.slice(0, m.index));
      flip = flip !== ["less", "fewer"].includes(m.groups.w);
    }
    m = RE_THAN.exec(y);
    if (m && !versus) {
      versus = clean(m.groups.b);
      y = clean(y.slice(0, m.index));
    }
    if (x.includes(" or ") && /\s(?:more|better)$/.test(y) && !versus) {
      const k = x.indexOf(" or ");
      versus = clean(x.slice(k + 4));
      x = clean(x.slice(0, k));
      y = y.replace(/\s(?:more|better)$/, "");
    }
    out.x = x;
    out.y = y;
    if (flip && (out.dir === "+" || out.dir === "-")) out.dir = out.dir === "+" ? "-" : "+";
  }
  out.versus = versus;
  return out;
}

export function parseQuestion(text) {
  const raw = pyStr(text).split(/\s+/u).filter(Boolean).join(" ");
  let low = pyStrip(raw.toLowerCase().replaceAll("’", "'").trim(), "?.! ");
  low = low.replace(/^(?:i wonder |i want to know |i'm curious |i am curious )(?:if |whether |how )?/, "");
  low = low.replace(/^(?:whether|if)\s+/, "does ");
  // (12/5, a tester: question shapes other than "Does X ...?") "What are the benefits of X for Z?"
  // asks what "Are X useful for Z?" asks; "What role does X play in Y?" what "How does X affect Y?"
  low = low.replace(/^(?:what (?:are|is) )?(?:the )?(?:main |key |potential )?(?:benefits?|advantages?|upsides?) of (?:using )?(.+?)(?: (?:for|to|with|among|in) (.+))?$/,
    (_, x, z) => `are ${x} useful` + (z ? ` for ${z}` : " for people"));
  low = low.replace(/^what role (?:does|do) (.+?) play in (.+)$/, "how does $1 affect $2");
  let versus, flip;
  [low, versus, flip] = rewrite(low, raw);
  return finish(parseLow(raw, low), versus, flip);
}

function parseLow(raw, low) {
  // "Is TikTok bad for teenagers?" asks what "Does TikTok harm teenagers?" asks
  const gb = RE_GOODBAD.exec(low);
  if (gb) low = `${gb.groups.be === "is" ? "does" : "do"} ${gb.groups.x} ${GOOD_ADJ.has(gb.groups.a) ? "improve" : "harm"} ${gb.groups.y}`;
  const out = { kind: "", x: "", y: "", dir: "?", ctx: "", verb: "", text: raw };
  let m = RE_PSYCH.exec(low);
  if (m && !RE_YESNO.exec(low)) {
    let x = clean(m.groups.x), ctx;
    const people = clean(m.groups.p);
    [x, ctx] = splitCtx(x);
    Object.assign(out, { kind: "relation", x, y: PSYCH_FORM.get(m.groups.v), dir: "+", verb: m.groups.v,
                         ctx: [people, ctx].filter(Boolean).join(" ") });
    return out;
  }
  low = low.split(/,?\s+(?:and|or|but)\s+(?:when|how|why|does|do|is)\s/)[0];
  m = RE_YESNO.exec(low) || RE_HOW.exec(low);
  if (m) {
    let v = m.groups.v;
    let x = clean(m.groups.x), y = clean(m.groups.y);
    for (;;) {
      const ws = y.split(/\s+/).filter(Boolean);
      const firstW = ws[0] || "";
      const rest = y.includes(" ") ? y.slice(y.indexOf(" ") + 1) : "";
      const two = ws.slice(0, 2).join(" ");
      const nxt = VERB_DIR.has(two) ? two : (VERB_DIR.has(firstW) ? firstW : null);
      if (!nxt || !rest) break;
      x = `${x} ${v}`;
      v = nxt;
      y = clean(y.slice(nxt.length));
    }
    // ... or a noun, with the real verb a few words on
    if (NOUN_VERBS.has(v.split(" ")[0])) {
      const ys = y.split(/\s+/).filter(Boolean);
      for (let j = 1; j < Math.min(ys.length, 6); j++) {
        const two = ys.slice(j, j + 2).join(" ");
        const nxt = VERB_DIR.has(two) ? two : (VERB_DIR.has(ys[j]) ? ys[j] : null);
        if (nxt && j + nxt.split(" ").length < ys.length &&
            (NOUN_PREP.has(ys[0]) || (j === 1 && v.startsWith("support") && !PEOPLE.has(ys[0])))) {
          x = `${x} ${v} ${ys.slice(0, j).join(" ")}`;
          v = nxt;
          y = clean(ys.slice(j + nxt.split(" ").length).join(" "));
          break;
        }
      }
    }
    if (["help", "helps", "helped", "support", "supports"].includes(v.split(" ")[0])) {
      y = y.replace(/^(?:with|to|in)\s+/, "");
      const hp = y.split(/\s+/).filter(Boolean);
      // "help (everyday) people understand uncertainty": the people, then what they do
      let j = -1;
      for (let t = 0; t < Math.min(2, hp.length - 1); t++) if (PEOPLE.has(hp[t])) { j = t; break; }
      if (j >= 0 && !PEOPLE.has(hp[hp.length - 1]) && (j === 0 || (!VERB_DIR.has(hp[0]) && !DOING.has(hp[0])))) {
        let k = j + 1;
        while (k < hp.length - 1 && PEOPLE.has(hp[k])) k++;
        out.ctx_people = hp.slice(0, k).join(" ");
        y = hp.slice(k).join(" ");
      }
      // "help people reduce stress": the verb after the people gives the direction
      const yh = y.split(/\s+/).filter(Boolean);
      const two = yh.slice(0, 2).join(" ");
      const nxt = VERB_DIR.has(two) ? two : (VERB_DIR.has(yh[0] || "") ? yh[0] : null);
      if (nxt && y.slice(nxt.length).trim()) {
        v = nxt;
        y = clean(y.slice(nxt.length));
      }
    }
    let d = VERB_DIR.get(v) ?? "?";
    // "make target selection faster" keeps its own reading below
    const yw = y.split(/\s+/).filter(Boolean);
    const made = v.startsWith("make") && yw.length > 0 && (POS_ADJ.has(yw[yw.length - 1]) || NEG_ADJ.has(yw[yw.length - 1]));
    let people = "", flip = false;
    if (!made) [y, people, flip] = doing(y);
    if (people) out.ctx_people = [out.ctx_people || "", people].filter(Boolean).join(" ");
    if (flip && (d === "+" || d === "-")) d = d === "+" ? "-" : "+";
    if (v.startsWith("make")) {
      const ym = y.split(/\s+/).filter(Boolean);
      // "make people feel safer": the state is the outcome, the people its context
      if (ym.length >= 2 && STATE.has(ym[ym.length - 1]) && ym.slice(0, -1).every((w) => PEOPLE.has(w) || LINK.has(w))) {
        const who = ym.slice(0, -1).filter((w) => !LINK.has(w)).join(" ");
        out.ctx_people = [out.ctx_people || "", who].filter(Boolean).join(" ");
        d = NEG_ADJ.has(ym[ym.length - 1]) ? "-" : "+";
        y = STATE.get(ym[ym.length - 1]);
      }
      const ys = y.split(/\s+/).filter(Boolean);
      const last = ys.length ? ys[ys.length - 1] : "";
      if (POS_ADJ.has(last) || NEG_ADJ.has(last)) {
        d = POS_ADJ.has(last) ? "+" : "-";
        y = ys.slice(0, -1).join(" ");
      }
      const ys2 = y.split(/\s+/).filter(Boolean);
      if (ys2.length && (ys2[ys2.length - 1] === "more" || ys2[ys2.length - 1] === "less")) y = ys2.slice(0, -1).join(" ");
    }
    const starts = (pre) => pre.some((p) => low.startsWith(p));
    if (starts(["how", "in what way", "to what extent", "when", "why", "under what"]) && d !== "-") {
      d = starts(["how", "in what", "to what"]) ? "?" : d;
    }
    let ctxY, owner, ctxX;
    [y, ctxY] = splitCtx(y);
    [y, owner] = possessive(y);
    [x, ctxX] = splitCtx(x);
    const cp = out.ctx_people || "";
    delete out.ctx_people;
    let ctx = [cp, owner, ctxY, ctxX].filter(Boolean).join(" ");
    const yc = findW(y);
    if (yc.length && (PEOPLE.has(yc[yc.length - 1]) || PEOPLE.has(yc[yc.length - 1] + "s"))) {
      ctx = [y, ctx].filter(Boolean).join(" ");
      y = "";
    }
    if (findW(ctx).every((w) => PEOPLE_ONLY.has(w))) ctx = "";
    Object.assign(out, { kind: "relation", x, y, dir: d, ctx, verb: v });
    if (low.startsWith("when")) out.conditional = true;
    return out;
  }
  m = RE_EFFECT.exec(low);
  if (m) {
    const [y, ctx] = splitCtx(clean(m.groups.y));
    Object.assign(out, { kind: "relation", x: clean(m.groups.x), y, ctx, verb: "effect of" });
    return out;
  }
  out.kind = (raw.endsWith("?") || WH.some((w) => low.startsWith(w))) ? "open" : "topic";
  out.x = clean(low);
  return out;
}

const hhmm = (iso) => (iso ? iso.slice(11, 16) : null);
const T = (iso) => DT.parse(iso);
const RELATED = () => ({ angle: "reframe", subtype: "related", conf: 0.0, card: null, caveat: null });

export class Angles {
  /** pkg: loadPackage(...) plus angles (angles.json) and phraseEmb ({codes, scale, n, d} or {data, n, d}) */
  constructor(pkg, arc = null) {
    this.arc = arc || new ARC(pkg);
    const a = this.arc;
    this.items = a.items;
    this.ex = a.ex;
    this.pos = new Map(this.items.map((it, i) => [it.id, i]));
    this.aliveSet = new Set(a.alive);
    const d = pkg.angles;
    this.version = d.version;
    this.tribes = d.tribes;
    this.narrow = pkg.narrow || {};
    this.tribeCounts = pkg.tribeCounts || null;
    // the tribe model trained on what attendees type (scripts/train_tribe.py), for _tribe
    this.tribeModel = pkg.tribeModel || null;
    // the named sub-clusters (LLM names): a topic's themes, a neighbourhood's name (v7)
    // themes written offline for what attendees type (scripts/build_topic_themes.py, 12/2)
    this.topicThemes = pkg.topicThemes || {};
    this.subOf = new Map();
    for (const c of (pkg.clusters && pkg.clusters.clusters) || []) {
      for (const sc of c.subclusters || []) {
        let desc = (sc.description || "").trim().replace(/^(Discusses|Explores|Exploring|Examines|Investigates|Covers|Focuses on)\s+/, "");
        desc = desc.replace(/\.+$/, "");
        desc = desc.slice(0, 1).toUpperCase() + desc.slice(1);
        for (const xid of sc.items || []) if (!this.subOf.has(Number(xid))) this.subOf.set(Number(xid), [sc.id, sc.label, desc]);
      }
    }
    // "AI", "health", "XR": the words of each tribe's own name (see _tribe)
    this.tribeWords = this.tribes.map((t) => new Set(t.name.toLowerCase().match(W_RE()) || []));
    this.phrases = d.phrases;
    // phrase vectors stay int8 (17 MB, not 200 MB as float32 + float64); a row is decoded when
    // first used, to the very same float64 values as before (float32 code x scale, over its norm)
    const pe = pkg.phraseEmb, n = pe.n, D = pe.d;
    this.D = D;
    this._pval = pe.codes ? ((i, k) => Math.fround(pe.codes[i * D + k] * pe.scale[i])) : ((i, k) => pe.data[i * D + k]);
    this._pnrm = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let k = 0; k < D; k++) { const x = this._pval(i, k); s += x * x; }
      this._pnrm[i] = Math.max(Math.sqrt(s), 1e-9);
    }
    this._prows = new Map();
    const pc = this.phrases.map((p) => content(p));
    this.ptoks = pc.map((c) => c[0]);
    this.pneg = pc.map((c) => c[1]);
    // how often a word heads a card's factor and its outcome (see _pairRoles)
    this.asF = new Counter(); this.asO = new Counter();
    for (const rec of Object.values(d.items)) {
      for (const c of rec.cards || []) {
        for (const [cnt, ph] of [[this.asF, c[0]], [this.asO, c[1]]]) {
          const t = this.ptoks[ph];
          if (t.length) cnt.add(stem(t[t.length - 1]));
        }
      }
    }
    this.info = new Map();
    for (const [xid, rec] of Object.entries(d.items)) {
      const i = this.pos.get(+xid);
      if (i === undefined) continue;
      const cards = rec.cards.map((c) => ({ f: c[0], o: c[1], p: c[2], e: EFFECTS[c[3]], st: STATUS[c[4]],
                                            s: [c[5], c[6]], fs: [c[7], c[8]], os: [c[9], c[10]] }));
      const meas = (rec.measures || []).map((m) => ({ c: m[0], s: [m[1], m[2]], cs: [m[3], m[4]] }));
      const about = rec.about || [[], [], []];
      this.info.set(i, { label: rec.label, contribution: rec.contribution, tribe: rec.tribe, cards, measures: meas,
                         gen: new Map((rec.gen || []).map((g) => [g[0], g[1]])),
                         claims: new Map((rec.claims || []).map((c) => [c[0], [c[1], c[2]]])),
                         val: new Map((rec.val || []).map((v) => [v[0], [v[1], v[2]]])),
                         cq: rec.cq || [],
                         sum: new Map((rec.sum || []).map((c) => [c[0], c[1]])),
                         up: new Map((rec.up || []).map((u) => [u[0], [u[1], u[2]]])),
                         about: { f: about[0], o: about[1], p: about[2] },
                         debut: new Set(rec.debut || []), first_debut: Boolean(rec.first_debut) });
    }
    for (let i = 0; i < this.items.length; i++) {
      if (!this.info.has(i) && this.ex.dup[i]) {
        const j = a._canon(i);
        if (this.info.has(j)) this.info.set(i, this.info.get(j));
      }
    }
    // the library (scripts/build_library.py, 12/2): every item shelved in a tribe (main, sub) and a
    // corner of it; with it the tribes are the library's, and a talk's tribe is its main one
    this.library = pkg.library || null;
    this.libOf = new Map();
    this.corners = new Map();
    if (this.library) {
      const L = this.library;
      this.tribes = L.tribes.map((t) => ({ id: t.id, name: t.name, shape: t.shape, symbol: t.symbol, color: t.color,
                                           desc: t.desc, subcommittees: t.subcommittees }));
      const tk = new Map(this.tribes.map((t, k) => [t.id, k]));
      for (const [xid, rec] of Object.entries(L.items)) {
        const i = this.pos.get(+xid);
        if (i !== undefined) this.libOf.set(i, [tk.get(rec[0]), rec[1] === null ? null : tk.get(rec[1]), rec[2]]);
      }
      for (const c of L.corners) this.corners.set(c.id, c);
      // the corners' questions by their text, for an Arc asked with one of them
      this.libNotes = new Map();
      for (const c of L.corners) {
        for (const qq of c.questions || []) {
          const key = Angles._noteKey(qq.q);
          if (!this.libNotes.has(key)) this.libNotes.set(key, { q: qq.q, corner: c.id, evidence: qq.evidence });
        }
      }
      for (const [i, rec] of [...this.info.entries()]) {
        const lb = this.libOf.get(i);
        this.info.set(i, { ...rec, tribe: lb ? lb[0] : null });
      }
      this.tribeWords = this.tribes.map((t) => new Set(t.name.toLowerCase().match(W_RE()) || []));
    }
    this._abs = new Map();
  }

  // -- text helpers ---------------------------------------------------------
  _absset(i) {
    if (!this._abs.has(i)) {
      const it = this.items[i];
      this._abs.set(i, new Set(findW((it.title + " " + it.abstract).toLowerCase()).map(lemma)));
    }
    return this._abs.get(i);
  }

  async _phrase(text) {
    if (!text) return null;
    const [toks, neg] = content(text);
    if (!toks.length) return null;
    const e = await this.arc._embed(text);
    let s = 0;
    for (const x of e) s += x * x;
    const nrm = Math.max(Math.sqrt(s), 1e-9);
    const vec = Float64Array.from(e, (x) => x / nrm);
    return { text, toks, neg, vec };
  }

  _pm(q, pi, absset) {
    if (q === null || pi < 0) return 0.0;
    const ct = this.ptoks[pi];
    if (!ct.length) return 0.0;
    const qt = q.toks;
    const head = qt[qt.length - 1];
    let lex = 0.0;
    const where = [];
    ct.forEach((w, k) => { if (same(head, w)) where.push(k); });
    if (where.length) {
      const mods = qt.slice(0, -1).filter((w) => !same(head, w) && !PEOPLE.has(w) && !PEOPLE.has(w + "s"));
      let cov = 1.0;
      if (mods.length) {
        let sum = 0;
        for (const w of mods) sum += ct.some((c) => same(w, c)) ? 1.0 : (absset.has(w) ? 0.75 : 0.0);
        cov = sum / mods.length;
      }
      const base = where[where.length - 1] === ct.length - 1 ? 0.6 : 0.5;
      lex = base + 0.4 * cov;
    } else {
      let hit = 0;
      for (const w of qt) if (ct.some((c) => same(w, c))) hit += 1;
      lex = 0.3 * hit / qt.length;
    }
    let cos = 0;
    const r = this._prow(pi);
    for (let k = 0; k < this.D; k++) cos += q.vec[k] * r[k];
    const sem = Math.min(1.0, Math.max(0.0, (cos - P.COS_LO) / (P.COS_HI - P.COS_LO)));
    return pyRound(Math.max(lex, sem), 3);
  }

  _pmg(q, pi, info, absset) {
    let best = this._pm(q, pi, absset);
    for (const t of info.gen.get(pi) || []) {
      if (best >= 1.0) break;
      best = Math.max(best, pyRound(P.GEN_W * this._pm(q, t, absset), 3));
    }
    return best;
  }

  _up(q, pi, info, absset) {
    let best = 0.0;
    const [l1, l2] = info.up.get(pi) || [[], []];
    for (const t of l1) best = Math.max(best, pyRound(P.UP_W1 * this._pm(q, t, absset), 3));
    for (const t of l2) best = Math.max(best, pyRound(P.UP_W2 * this._pm(q, t, absset), 3));
    return best;
  }

  // the search's first COST_TOP talks for the question, any format
  async _close(text) {
    const score = await this._rank(text);
    const out = [];
    for (const i of argsortDesc(score)) {
      if (!this.aliveSet.has(i)) continue;
      const c = this.arc._canon(i);
      if (!out.includes(c)) out.push(c);
      if (out.length === P.COST_TOP) break;
    }
    return new Set(out);
  }

  _about(q, ids, absset) {
    let best = 0.0;
    for (const t of ids) best = Math.max(best, pyRound(P.ABOUT_W * this._pm(q, t, absset), 3));
    return best;
  }

  _inAbs(q, absset) {
    if (q === null) return false;
    const h = q.toks[q.toks.length - 1];
    for (const w of absset) if (same(h, w)) return true;
    return false;
  }

  // -- the question -----------------------------------------------------------
  async question(text, close = true) {
    text = truthy(text) ? pyStr(text).trim() : "";
    if (!text) throw new InputError("question must not be empty");
    // typos against the program's own words ("hapitc" -> "haptic"), as the retriever does
    // ... but not the words the question reader knows ("happier" is no "happen")
    const fixed = text.replace(new RegExp(`[${W}]+`, "gu"),
      (w) => (KNOWN.has(w.toLowerCase()) ? w : this.arc.ex.speller.fix(w)));
    const q = parseQuestion(fixed);
    q.corrected = fixed !== text ? fixed : null;
    q.X = q.kind === "relation" ? await this._phrase(q.x) : null;
    q.Y = q.kind === "relation" ? await this._phrase(q.y) : null;
    q.C = q.ctx ? await this._phrase(q.ctx) : null;
    if (q.kind === "relation" && q.X === null) q.kind = "topic";
    {
      const e = await this.arc._embed(fixed);
      let s = 0;
      for (const x of e) s += x * x;
      const nrm = Math.max(Math.sqrt(s), 1e-9);
      q.V = Float64Array.from(e, (x) => x / nrm);
    }
    if (q.kind === "relation" && close) q.close = await this._close(q.text);
    // the first XTOP talks the factor alone finds (see _xtop; Python finds them when first asked)
    if (q.kind === "relation") q._xtop = new Set(argsortDesc(await this._rank(q.x)).slice(0, P.XTOP));
    return q;
  }

  async _rank(text) {
    return this.arc._score({ research: text, keywords: [], topics: [] });
  }

  // -- one talk's angle -------------------------------------------------------
  judge(i, q) {
    let v = this._judgeCards(i, q);
    if (!((v !== null && (v.angle === "support" || v.angle === "challenge")) || q.Y === null || !this.info.get(i))) {
      v = this._judgeQuestions(i, q) || v;
    }
    // (12/5) a talk whose title names what was asked ("Voice Assistants ... Older Adults" for "Do voice
    // assistants help older adults?") studies it head-on: the app team's report, the talk had been a
    // Same subject below the rings' cut
    if ((v === null || v === undefined || (v.angle === "reframe" && !v.wild)) && this._squarely(i, q)) {
      v = { angle: "support", subtype: "evidence", conf: Math.max((v && v.conf) || 0, P.DIRECT_CONF),
            card: null, caveat: null, direct: [q.x, q.y, q.ctx].filter((t) => t).map(show),
            shared: this._shared(i, [q.x, q.y, q.ctx].filter((t) => t).join(" | ")) };
    }
    if (v !== null && v.angle === "reframe") v = { ...v, contrast: this._contrast(i, q, v) };
    return this._evidence(i, q, v);
  }

  // a question with no outcome ("Do voice assistants help older adults?"), which no card can test: the
  // talk is on exactly what was asked when every content word of its factor and people is in the
  // title or abstract and the title names both (with an outcome, the cards decide: 12/5, the gold
  // pairs lost Support precision when this also ran there)
  _squarely(i, q) {
    if (q.kind !== "relation" || !q.x || q.y) return false;
    const parts = [q.x, q.y || "", q.ctx || ""].map((t) => content(t.toLowerCase())[0].filter((w) => !PLAIN.has(w) && !VAGUE.has(w)));
    if (!parts[0].length || !(parts[1].length || parts[2].length)) return false;
    const title = new Set(findW(this.items[i].title.toLowerCase().replaceAll("’", "'")).map(lemma));
    const absw = new Set([...title, ...findW((this.items[i].abstract || "").toLowerCase().replaceAll("’", "'")).map(lemma)]);
    const has = (ws, where) => { for (const t of where) for (const w of ws) if (same(w, t)) return true; return false; };
    for (const ws of parts) for (const w of ws) if (!has([w], absw)) return false;
    return has(parts[0], title) && parts.slice(1).some((ws) => ws.length && has(ws, title));
  }

  // what a ring's reason needs from the question, kept on the verdict: for an Answer the question's
  // X and Y beside the card's factor and outcome; for a talk on the same subject the words it shares
  _evidence(i, q, v) {
    if (v === null || v === undefined) return null;
    if (v.subtype === "related" || v.wild) {
      // the question's own subject words (its X and Y), not its verb ("reduce", "raise")
      return { ...v, shared: this._shared(i, `${q.x} | ${q.y || ""}`), asked: [show(q.x), show(q.y || "")] };
    }
    if (v.angle === "support" || v.angle === "challenge") {
      let m = null;
      if (v.direct) {
        m = { direct: v.direct };
      } else if (v.asks !== null && v.asks !== undefined) {
        m = { answers: show(this.phrases[v.asks].slice(0, 1).toUpperCase() + this.phrases[v.asks].slice(1)) };
      } else if (v.card !== null && v.card !== undefined) {
        const c = this.info.get(i).cards[v.card];
        m = { yours: [show(q.x), show(q.y || "")], theirs: [this._said(i, c, "f"), this._said(i, c, "o")] };
      }
      return { ...v, match: m };
    }
    return v;
  }

  // the question's words that the talk's abstract uses too, each at its first place there
  _shared(i, text) {
    const ab = this.items[i].abstract || "";
    const toks = [...ab.toLowerCase().matchAll(W_RE())].map((m) => [m[0], m.index, m.index + m[0].length]);
    const out = [], seen = new Set();
    for (const w of content(text.toLowerCase())[0]) {
      if (PLAIN.has(w) || VAGUE.has(w)) continue;
      for (const [t, a, b] of toks) {
        if (same(w, lemma(t)) && !seen.has(t) && !SHARED_SKIP.has(t)) {
          seen.add(t);
          let word = ab.slice(a, b);
          // "Thinking" at the start of a sentence is the word "thinking"; "AI", "VR" stay
          if (pyUpper(word.slice(0, 1)) && pyLower(word.slice(1))) word = word.toLowerCase();
          out.push([word, a, b]);
          break;
        }
      }
      if (out.length === 3) break;
    }
    // words that stand together in the abstract, as in the question, are one phrase ("older
    // adults", not two; but not "AI romantic" when the question says "romantic ... AI")
    out.sort((x, y) => x[1] - y[1]);
    const merged = [];
    // (the question's X and Y come apart at "|": "generative AI | romantic rejection")
    const parts = text.toLowerCase().split("|").map((p) => p.split(/\s+/).filter(Boolean).join(" "));
    for (const w of out) {
      const last = merged[merged.length - 1];
      const gap = last ? ab.slice(last[2], w[1]) : null;
      const both = last ? `${last[0]}${gap}${w[0]}`.toLowerCase() : "";
      if (last && w[1] - last[2] >= 0 && w[1] - last[2] <= 1 && ["", " ", "-"].includes(gap) && parts.some((p) => p.includes(both))) {
        merged[merged.length - 1] = [`${last[0]}${gap}${w[0]}`, last[1], w[2]];
      } else merged.push(w);
    }
    return merged;
  }

  // a card phrase as the abstract writes it ("Misty Forest", "VisGuardian"), for a sentence the
  // person reads; the stored phrase is lower case
  _said(i, card, side) {
    const ab = this.items[i].abstract || "";
    const sp = card[side + "s"];
    // offsets count code points, as in Python
    const cps = /[\uD800-\uDBFF]/.test(ab) ? Array.from(ab) : null;
    const n = cps ? cps.length : ab.length;
    if (sp && sp[0] >= 0 && sp[0] < sp[1] && sp[1] <= n) {
      const cut = (a, b) => (cps ? cps.slice(a, b).join("") : ab.slice(a, b));
      let t = cut(sp[0], sp[1]).split(/\s+/).filter(Boolean).join(" ");
      if (!t) return show(this.phrases[card[side]]);
      const w = t.split(" ");
      // capital only because a sentence starts there ("Social robots", "Gamification"), not a
      // name ("Misty Forest", "VisGuardian", "AI")
      const before = cut(0, sp[0]).replace(/\s+$/, "");
      if (pyUpper(w[0].slice(0, 1)) && pyLower(w[0].slice(1)) && (w.length === 1 || pyLower(w[1].slice(0, 1)))
          && (sp[0] === 0 || ".?!:".includes(before.slice(-1)))) {
        t = t.slice(0, 1).toLowerCase() + t.slice(1);
      }
      return t;
    }
    return show(this.phrases[card[side]]);
  }

  // a phrase fit for a sentence, or "" when it is cut off or carries markup
  static _tidy(t) {
    t = (t || "").replaceAll("``", "").replaceAll("''", "").split(/\s+/).filter(Boolean).join(" ")
      .replace(/^[ ,;"']+|[ ,;"']+$/g, "");
    if (!t || t.includes(":") || CUT_END.has(t.split(" ").pop().toLowerCase())) return "";
    return t;
  }

  // the abstract sentence around the first span, with the spans in it underlined
  _sentenceAt(i, spans) {
    const ab = this.items[i].abstract || "";
    const pos = spans[0][1];
    // a sentence ends at ". ", "? " or "! ", but not after "i.e.", "e.g.", "et al." or "vs."
    const stops = [...ab.matchAll(/[.?!] /g)].map((m) => m.index)
      .filter((k) => ab[k] !== "." || !ABBR_RE.test(ab.slice(Math.max(0, k - 7), k + 1)));
    const before = stops.filter((k) => k <= pos - 2);
    let a = before.length ? before[before.length - 1] : -1;
    a = a < 0 ? 0 : a + 2;
    while (a < pos && " \n\t\r".includes(ab[a])) a += 1;
    const ends = stops.filter((k) => k >= pos);
    const b = ends.length ? ends[0] + 1 : ab.length;
    return { text: ab.slice(a, b), start: a, end: b,
             highlight: spans.filter(([, x, y]) => a <= x && y <= b).map(([, x, y]) => [x - a, y - a]) };
  }

  // the sentence quoted for a talk on the question that no card placed (12/5, a tester: a head-on
  // Answer quoted "... how ... shapes explanation perception remains underexplored"): the talk's
  // result sentence with most of the question's words, else the first sentence with them that
  // states no background or gap, else its first result
  _quoteOn(i, spans) {
    const ab = this.items[i].abstract || "";
    spans = [...spans].sort((p, q) => p[1] - q[1] || p[2] - q[2]);
    const words = [...new Set(spans.map(([w]) => w.toLowerCase()))];
    // card offsets count code points (Python's), as the highlights inside its sentence do
    const astral = /[\uD800-\uDBFF]/.test(ab);
    const cut = (a, b) => (astral ? Array.from(ab).slice(a, b).join("") : ab.slice(a, b));
    const cp = (t, k) => (astral ? Array.from(t.slice(0, k)).length : k);
    let best = null, bn = 0, bh = [];
    for (const c of (this.info.get(i) || {}).cards || []) {
      if (c.st !== "result") continue;
      const text = cut(c.s[0], c.s[1]), low = text.toLowerCase(), hl = [];
      for (const w of words) {
        const m = new RegExp("(?<![a-z0-9])" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![a-z0-9])").exec(low);
        if (m) hl.push([cp(low, m.index), cp(low, m.index + m[0].length)]);
      }
      if (hl.length > bn) { best = c; bn = hl.length; bh = sortedBy(hl, (h) => h); }
    }
    if (best !== null) return { text: cut(best.s[0], best.s[1]), start: best.s[0], end: best.s[1], highlight: bh };
    for (const sp of spans) {
      const s = this._sentenceAt(i, [sp]);
      if (!BACKGROUND.test(s.text)) {
        return { ...s, highlight: spans.filter(([, x, y]) => s.start <= x && y <= s.end).map(([, x, y]) => [x - s.start, y - s.start]) };
      }
    }
    return this._firstResult(i) || this._sentenceAt(i, spans);
  }

  // the abstract sentence of a talk's first result card (else of its first card), or null
  _firstResult(i) {
    const cards = (this.info.get(i) || {}).cards || [];
    const cd = cards.find((c) => c.st === "result") || cards[0] || null;
    return cd ? this._sentence(i, cd) : null;
  }

  // the Arc's stops by ring, inner to outer, each with what an empty ring says
  static _ringGroups(nodes) {
    return RINGS.map(([k, n, short]) => {
      const ids = nodes.filter((nd) => nd.ring === k).map((nd) => nd.id);
      return { key: k, name: n, short, ids, empty: ids.length ? null : RING_EMPTY[k] };
    });
  }

  static _ringKey(v) {
    if (v.wild) return "wildcards";
    if (v.angle === "support" || v.angle === "challenge") return "answers";
    if (v.by_user || ["factor", "measure", "people"].includes(v.subtype)) return "angles";
    return "wildcards";
  }

  // a talk's ring, its tag, and why it is there (RINGS)
  _ring(i, v) {
    const key = Angles._ringKey(v);
    const a = v.angle, sub = v.subtype;
    const tag = v.wild ? "new_lens" : v.by_user ? "your_pick" : RING_TAG[`${a}|${sub}`];
    const headline = tag === "new_lens" || tag === "your_pick" ? RING_HEADLINE[tag] : RING_HEADLINE[`${a}|${sub}`];
    const info = this.info.get(i) || {};
    const k = v.card;
    const card = k !== null && k !== undefined && info.cards ? info.cards[k] : null;
    const finding = card ? ((info.sum && info.sum.get(k)) || "") : "";
    let quote = card ? this._sentence(i, card) : null;
    if (!card && v.measure !== null && v.measure !== undefined) quote = this._sentence(i, info.measures[v.measure], "s", ["cs"]);
    let because = finding, match = "";
    const m = v.match;
    if (key === "answers" && m) {
      if (m.direct) {
        const ws = m.direct;
        const names = ws.length > 1 ? ws.slice(0, -1).join(", ") + " and " + ws[ws.length - 1] : ws[0];
        match = `It studies ${names}, what the question asks about.`;
        because = "Studies your question head-on.";
        if (v.shared && v.shared.length && quote === null) quote = this._quoteOn(i, v.shared);
      } else if (m.answers) match = `Its result answers yes to “${m.answers}”.`;
      // "the question": the Arc's own, which for a typed word is the sharper one it was built on
      else if (sub === "cost") match = `The question asks about ${m.yours[0]} and ${m.yours[1]}; it tested ${m.theirs[0]} and found a cost in ${m.theirs[1]}.`;
      else match = `The question asks about ${m.yours[0]} and ${m.yours[1]}; it tested ${m.theirs[0]} and ${m.theirs[1]}.`;
    } else if (key === "angles" && v.contrast) {
      match = v.contrast.line;
    } else if (key === "wildcards") {
      const sh = v.shared || [];
      const qw = sh.map(([w]) => `“${w}”`);
      const words = qw.length > 1 ? `${qw.slice(0, -1).join(", ")} and ${qw[qw.length - 1]}` : (qw[0] || "");
      const asked = (v.asked || []).filter(Boolean).join(" and ");
      if (v.wild) {
        const noun = CONTRIB_NOUN[info.contribution || ""] || "";
        const tribe = info.tribe !== undefined && info.tribe !== null ? this.tribes[info.tribe].name : "";
        because = (words ? `It shares ${words} with your question` : "It is near your question")
          + (tribe ? `, but comes at it from ${tribe}` : ", but from another side") + (noun ? `, as ${noun}.` : ".");
      } else {
        because = (words ? `It shares ${words} with your question` : "It is near your question in the search")
          + (asked ? `, but reports no result on ${asked}.` : ".");
      }
      if (sh.length && quote === null) quote = this._sentenceAt(i, sh);
    }
    // nothing quoted yet: what the talk found, its first result sentence, so that "From the
    // abstract" always quotes the abstract (12/3: 144 of 557 Arc talks showed a made-up line)
    if (quote === null) quote = this._firstResult(i);
    if (!because) {
      because = show(Angles._whyText(v, { factor: card ? Angles._tidy(this._said(i, card, "f")) : "",
                                          outcome: card ? Angles._tidy(this._said(i, card, "o")) : "" }));
    }
    const name = RINGS.find(([kk]) => kk === key)[1];
    const mix = Angles._mixTag(v);
    return { ring: key, ring_name: name, tag, tag_label: TAG_LABEL[tag],
             reason: { headline, because: show(because), match, quote },
             mix: { tag: mix, label: MIXES.find(([t]) => t === mix)[2],
                    why: v.lib_why ? show(v.lib_why) : this._shortWhy(i, v, card, tag), q: quote ? quote.text.trim() : show(because) } };
  }

  static _mixTag(v) {
    const key = Angles._ringKey(v);
    // a Support whose talk also reports a result the other way or no effect says yes only in part
    if (key === "answers") return v.angle === "support" && (v.caveat === null || v.caveat === undefined) ? "agree" : "depends";
    return key === "angles" ? "angle" : "wild";
  }

  // one short line for the playlist row: what puts the talk in its mix. A phrase longer than
  // MIX_WORDS words is left out ("points should proportionally reward effort")
  _shortWhy(i, v, card, tag) {
    const short = (t) => {
      t = Angles._tidy(t);
      return t && t.split(/\s+/).filter(Boolean).length <= MIX_WORDS ? t : "";
    };
    const f = card ? short(this._said(i, card, "f")) : "";
    const o = card ? short(this._said(i, card, "o")) : "";
    const m = v.match || {};
    if ((tag === "agrees" || tag === "try_it") && v.caveat !== null && v.caveat !== undefined) {
      const cav = ((this.info.get(i) || {}).cards || [])[v.caveat];
      const co = short(this._said(i, cav, "o"));
      // name the other outcome only when it is another one
      const mine = new Set([...((o || "").toLowerCase().match(W_RE()) || []),
                            ...((card ? show(this.phrases[card.o]) : "").toLowerCase().match(W_RE()) || [])]);
      if (co && !(co.toLowerCase().match(W_RE()) || []).some((w) => mine.has(w))) return `Yes, but not for ${co}.`;
      return "Yes in one result here, not in another.";
    }
    if (tag === "agrees") {
      if (v.direct) return "Studies your question head-on.";
      if (m.answers) return "Answers your question with its own result.";
      return f && o ? `Tests ${f} on ${o}.` : "Tests your question with its own study.";
    }
    if (tag === "try_it") return f ? `Something to try: ${f}.` : "Something you can try.";
    if (tag === "disagrees") return o ? `Found the opposite for ${o}.` : "Found the other way.";
    if (tag === "no_effect") return o ? `Found no clear effect on ${o}.` : "Found no clear effect.";
    if (tag === "with_limits") {
      if (v.subtype === "cost") return o ? `Helps, but costs ${o}.` : "Helps, but at a cost.";
      return "Holds only in some conditions.";
    }
    if (["other_factor", "other_outcome", "other_people"].includes(tag)) {
      const c = v.contrast || {};
      const same = c.same || null, other = c.other || null;
      const text = short(other ? other.text : "");
      if (tag === "other_people") return text ? `Same question, with ${text}.` : "Same question, different people.";
      if (same && other) return text ? `Same ${same.role}, another ${other.role}: ${text}.` : `Same ${same.role}, another ${other.role}.`;
      return tag === "other_factor" ? "Same outcome, another factor." : "Same factor, another outcome.";
    }
    const words = (v.shared || []).slice(0, 2).map(([w]) => `“${w}”`).join(" and ");
    if (tag === "new_lens") return words ? `Shares ${words}, from another field.` : "A different way into your subject.";
    if (tag === "your_pick") return "You put it here.";
    return words ? `Shares ${words}, without your exact question.` : "Near your question, without a result on it.";
  }

  // the team's playlist screen: the four mixes (MIXES), each with its stops on the Arc and up to
  // MIX_POOL more of the same mix to add (their cards in pool_nodes), and a title made from the
  // question ("How AI explanations can raise user trust", "The limits of AI explanations")
  _mixes(q, judged, chosen, nodes) {
    const x = show(q.x);
    const y = show(q.y || "") || x;
    const verb = { "+": "raise", "-": "lower" }[q.dir] || "shape";
    const cap = (t) => t.slice(0, 1).toUpperCase() + t.slice(1);
    const title = { agree: q.y ? `How ${x} can ${verb} ${y}` : `${cap(x)} at work`,
                    depends: `The limits of ${x}`, angle: `${cap(y)}, seen differently`, wild: "Off your map" };
    const on = new Set(nodes.map((nd) => nd.id));
    const rest = judged.filter(([i]) => !chosen.has(i)).sort((a, b) => b[1].conf - a[1].conf);
    const out = [], poolNodes = [];
    MIXES.forEach(([tag, ring, label, sub], k) => {
      const ids = nodes.filter((nd) => nd.mix.tag === tag).map((nd) => nd.id);
      const more = rest.filter(([, v]) => Angles._mixTag(v) === tag).slice(0, MIX_POOL);
      for (const [i, v] of more) poolNodes.push(this._node(i, v));
      out.push({ id: `m${k + 1}`, tag, ring, label, name: title[tag], sub, ids,
                 pool: more.map(([i]) => this.items[i].id), empty: ids.length ? null : MIX_EMPTY[tag] });
    });
    return { mixes: out, pool_nodes: poolNodes.filter((nd) => !on.has(nd.id)) };
  }

  // what a Reframe keeps from the question and what it changes, for one line on its card (team
  // 11/26): "Same outcome: opinion formation · Other factor: reactive writing (AI co-writing)"
  _contrast(i, q, v) {
    const info = this.info.get(i), sub = v.subtype;
    if (!info || !["factor", "measure", "people"].includes(sub)) return null;
    const k = v.card;
    let same = null, other = null;
    if (k === null || k === undefined) {
      if (sub === "measure" && v.measure !== null && v.measure !== undefined) {
        same = ["factor", show(q.x)];
        other = ["outcome", show(this.phrases[info.measures[v.measure].c]), ""];
      } else if (sub === "factor" && q.y) same = ["outcome", show(q.y)];
      else same = ["factor", show(q.x)];
    } else {
      const absset = this._absset(i);
      const c = info.cards[k], cl = info.claims.get(k);
      const names = (side) => {
        const [l1, l2] = info.up.get(c[side]) || [[], []];
        const ns = [c[side], ...(cl ? [cl[side === "f" ? 0 : 1]] : []), ...l1, ...l2];
        return [...new Set(ns)];
      };
      const met = (Q, side) => {
        let best = null, bs = -1.0;
        for (const p of names(side)) {
          const m = Q !== null && Q !== undefined ? this._pm(Q, p, absset) : 0.0;
          if (m > bs) { best = p; bs = m; }
        }
        // the card's own words as the abstract writes them ("Urdu", "FRT")
        return best === c[side] ? this._said(i, c, side) : show(this.phrases[best]);
      };
      const changed = (side, role) => {
        const p = cl ? cl[side === "f" ? 0 : 1] : c[side];
        const [l1, l2] = info.up.get(c[side]) || [[], []];
        const all = [...l1, ...l2];
        const b = all.length ? all[0] : null;
        // not when one only repeats the other ("tendon vibration" / "finger tendon vibration")
        const tw = new Set(this.phrases[p].match(W_RE()) || []);
        const bw = b !== null ? new Set(this.phrases[b].match(W_RE()) || []) : new Set();
        const sub_ = (a, z) => [...a].every((w) => z.has(w));
        const broader = b !== null && !(sub_(tw, bw) || sub_(bw, tw)) ? show(this.phrases[b]) : "";
        return [role, p === c[side] ? this._said(i, c, side) : show(this.phrases[p]), broader];
      };
      if (sub === "factor") { same = ["outcome", met(q.Y, "o")]; other = changed("f", "factor"); }
      else if (sub === "measure") { same = ["factor", met(q.X, "f")]; other = changed("o", "outcome"); }
      else {
        same = ["factor", met(q.X, "f")];
        other = c.p >= 0 ? ["people", show(this.phrases[c.p]), ""] : null;
      }
    }
    let line = `Same ${same[0]}: ${same[1]}`;
    if (other) line += ` \u00b7 Other ${other[0]}: ${other[1]}` + (other[2] ? ` (${other[2]})` : "");
    return { same: { role: same[0], text: same[1] },
             other: other ? { role: other[0], text: other[1], broader: other[2] } : null, line };
  }

  // +1 the question wants its Y up, -1 down (a bad Y flips it), 0 no direction
  _lean(q) {
    const Y = q.Y;
    const bad = Y.toks.some((w) => NEG_OUTCOME.has(w)) !== Y.neg;
    return ({ "+": 1, "-": -1 }[q.dir] || 0) * (bad ? -1 : 1);
  }

  // a Support from the questions the talk's results answer (angles.json "cq")
  _judgeQuestions(i, q) {
    const info = this.info.get(i);
    const absset = this._absset(i);
    const lean = this._lean(q);
    for (const [k, qp, xp, yp, g] of info.cq) {
      // g 2: "How does X affect Y?", a result with no direction, for undirected questions only
      if ((g === AFFECTS && lean) || (g !== AFFECTS && lean && g && lean !== g)) continue;
      // "Does the absence of privacy policies reduce bystander privacy?" does not answer
      // "Do privacy policies reduce bystander privacy?" (11/27): the factors must agree on "no"
      if (this.pneg[xp] !== q.X.neg) continue;
      let cos = 0;
      const r = this._prow(qp);
      for (let t = 0; t < this.D; t++) cos += q.V[t] * r[t];
      if (cos < P.CARDQ_COS) continue;
      const my = this._pm(q.Y, yp, absset);
      if (my >= P.MATCH && this._pm(q.X, xp, absset) >= P.CARDQ_X) {
        const sub = NO_FINDINGS.has(this.items[i].type) ? "try" : "evidence";
        return { angle: "support", subtype: sub, conf: pyRound(0.7 * my, 3), card: k, caveat: null, asks: qp };
      }
    }
    return null;
  }

  // the words just before a card's outcome in the abstract deny the effect ("did not significantly
  // improve trust")
  _negated(i, c) {
    const ab = this.items[i].abstract || "";
    const a = c.os[0];
    return a > 0 && RE_NEGATED.test(ab.slice(Math.max(0, a - 60), a).toLowerCase());
  }

  // the first XTOP talks the question's factor alone finds (set by question())
  _xtop(q) {
    return q._xtop || new Set();
  }

  // the question's phrase and a card's share only a modifier ("dark mode", "dark patterns"): the
  // heads differ and neither head is a word of the other phrase
  _modifierOnly(Q, p) {
    if (Q === null || Q === undefined) return false;
    const qt = Q.toks, ct = this.ptoks[p];
    if (qt.length < 2 || ct.length < 2) return false;
    const hq = qt[qt.length - 1], hc = ct[ct.length - 1];
    if (same(hq, hc) || ct.some((w) => same(hq, w)) || qt.some((w) => same(hc, w))) return false;
    return qt.slice(0, -1).some((a) => ct.slice(0, -1).some((b) => same(a, b)));
  }

  _judgeCards(i, q) {
    const info = this.info.get(i);
    const typ = this.items[i].type;
    const absset = this._absset(i);
    if (!info) return null;
    const { X, Y, C } = q;
    const rows = [], direct = new Map(), xdirect = new Map(), inst = new Set();
    const xtop = Y !== null ? this._xtop(q) : new Set();
    info.cards.forEach((c, k) => {
      let mx = this._pmg(X, c.f, info, absset);
      let my = Y !== null ? this._pmg(Y, c.o, info, absset) : 0.75;
      const cl = info.claims.get(k);
      if (cl) {
        mx = Math.max(mx, pyRound(P.CLAIM_W * this._pm(X, cl[0], absset), 3));
        if (Y !== null) my = Math.max(my, pyRound(P.CLAIM_W * this._pm(Y, cl[1], absset), 3));
      }
      let swapped = false;
      if (Y !== null && mx < P.MATCH && my < P.MATCH) {
        const sx = this._pmg(X, c.o, info, absset), sy = this._pmg(Y, c.f, info, absset);
        if (sx >= P.MATCH && sy >= P.MATCH) { mx = sx; my = sy; swapped = true; }
      }
      // ... but then which way the effect runs is a guess: never a Challenge
      direct.set(k, swapped ? 0.0 : Math.min(mx, my));
      xdirect.set(k, swapped ? 0.0 : mx);
      if (mx < 1.0) mx = Math.max(mx, this._up(X, c.f, info, absset));
      if (Y !== null && my < 1.0) my = Math.max(my, this._up(Y, c.o, info, absset));
      // (12/3) a match on a modifier alone is no match ("dark mode" is not "dark patterns")
      if (!swapped && mx < P.MOD_COS && this._modifierOnly(X, c.f)) mx = Math.min(mx, pyRound(P.MATCH - 0.01, 3));
      if (!swapped && Y !== null && my < P.MOD_COS && this._modifierOnly(Y, c.o)) my = Math.min(my, pyRound(P.MATCH - 0.01, 3));
      // (12/3) the talk is one the factor alone finds first and the card's outcome is the
      // question's: its factor is an instance of the question's ("LingoLift" for "generative
      // AI", "eHMI" for "external displays")
      if (mx < P.MATCH && my >= P.MATCH && !swapped && c.st === "result" && xtop.has(i)) {
        mx = P.MATCH;
        inst.add(k);
      }
      rows.push([k, c, mx, my]);
    });
    const both = rows.filter((r) => r[2] >= P.MATCH && r[3] >= P.MATCH);
    const polarity = (c) => {
      let e = c.e;
      if (e === "increase" || e === "decrease") {
        let flip = this.pneg[c.f] !== this.pneg[c.o];
        if (X !== null && X.neg) flip = !flip;
        if (Y !== null && Y.neg) flip = !flip;
        if (flip) e = e === "increase" ? "decrease" : "increase";
      }
      if (Y === null && (e === "increase" || e === "decrease")) {
        const bad = this.ptoks[c.o].some((w) => NEG_OUTCOME.has(w));
        e = bad ? (e === "increase" ? "decrease" : "increase") : e;
      }
      if (q.dir === "-") return { decrease: "agree", increase: "oppose", no_effect: "null", mixed: "mixed", associated: "related" }[e];
      if (q.dir === "?") return { increase: "agree", decrease: "agree", no_effect: "null", mixed: "agree_weak", associated: "related" }[e];
      return { increase: "agree", decrease: "oppose", no_effect: "null", mixed: "mixed", associated: "related" }[e];
    };
    const otherPeople = (c) => {
      if (C === null || c.p < 0) return false;
      return this._pm(C, c.p, absset) < 0.5 && !this._inAbs(C, absset);
    };
    if (both.length) {
      const told = both.filter((r) => r[1].st === "result" || r[1].st === "claim");
      if (!told.length) {
        const [k, , mx, my] = both[0];
        return { angle: "reframe", subtype: "related", conf: pyRound(0.5 * Math.min(mx, my), 3), card: k, caveat: null };
      }
      // the card closest to the question, not the first one ("Apple's scanner" over "QR
      // scanners" when both are asked about); the others may still add a caveat
      let best = told[0];
      for (const r of told.slice(1)) {
        const a = [direct.get(r[0]), Math.min(r[2], r[3]), -r[0]];
        const b = [direct.get(best[0]), Math.min(best[2], best[3]), -best[0]];
        if (a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2])))) best = r;
      }
      const [k, c, mx, my] = best;
      let pol = polarity(c);
      // (12/3) the sentence says the effect did not happen ("did not improve trust"): no effect,
      // whatever the card's direction (an Agrees the wrong way round, the app team's list)
      if ((pol === "agree" || pol === "agree_weak") && this._negated(i, c)) pol = "null";
      const m = Math.min(mx, my);
      const w = 1.0 - 0.08 * k;
      if (pol === "agree" || pol === "agree_weak") {
        if (otherPeople(c)) return { angle: "reframe", subtype: "people", conf: pyRound(0.8 * m * w, 3), card: k, caveat: null };
        // (12/3) a caveat also from another result in the talk on the same outcome, near the
        // factor ("correct rationales" raised trust, "incorrect" lowered it)
        const cv = rows.find((r) => r !== best && r[1].st === "result" && r[3] >= P.MATCH
          && r[2] >= P.COS_LO && ["oppose", "null"].includes(polarity(r[1])));
        const cav = cv ? cv[0] : null;
        const sub = (c.st === "claim" || NO_FINDINGS.has(typ)) ? "try" : "evidence";
        const conf = m * w * (c.st === "result" ? 1.0 : 0.8) * (pol === "agree" ? 1.0 : 0.85);
        return { angle: "support", subtype: sub, conf: pyRound(conf, 3), card: k, caveat: cav };
      }
      if (pol === "related") return { angle: "reframe", subtype: "related", conf: pyRound(0.6 * m * w, 3), card: k, caveat: null };
      // (12/3) or, for no effect or a mixed one, on an instance of the factor ("XAI support"
      // had no effect on accuracy, for "human-AI collaboration")
      const can = c.st === "result" && !NO_FINDINGS.has(typ)
        && (direct.get(k) >= P.STRICT || (inst.has(k) && (pol === "null" || pol === "mixed")));
      if (can) {
        const sub = { oppose: "opposite", null: "null", mixed: "only_when" }[pol];
        return { angle: "challenge", subtype: sub, conf: pyRound(m * w, 3), card: k, caveat: null };
      }
      return { angle: "reframe", subtype: "related", conf: pyRound(0.6 * m * w, 3), card: k, caveat: null };
    }
    // the question takes X to be good ("raise" a good Y, "reduce" a bad one); a result
    // where the very X, as tested, made something else worse is a cost the asker may
    // not have counted (better / worse read once per card by the LLM, gen_valence.py)
    // (not when X itself is a fault, "dark patterns", nor when the card's factor is X
    // failing, "subtitle errors", "latency"; and only from the talks closest to the
    // question, so the cost is one the asker would care about)
    if (P.COST && Y !== null && !NO_FINDINGS.has(typ) && (q.dir === "+" || q.dir === "-")
        && !X.toks.some((w) => FAULT.has(w)) && q.close.has(this.arc._canon(i))
        // (and, when the question names its people or setting, only from a talk about them)
        && (C === null || C === undefined || this._inAbs(C, absset)
            || info.cards.some((c) => c.p >= 0 && this._pm(C, c.p, absset) >= P.MATCH))) {
      const yneg = Y.toks.some((w) => NEG_OUTCOME.has(w)) !== Y.neg;
      if ((q.dir === "+") !== yneg) {
        // a trade-off: the same X, as tested, also made something better in this talk
        // (the LLM's better / worse, or, where it saw no change or no direction, a rise in
        // or link to an outcome that is not a bad one: "improves ... emotional stability")
        const helped = (j, c) => {
          const v = info.val.get(j);
          if (c.st !== "result" || xdirect.get(j) < P.MATCH || (v && v[0] === WORSE)) return false;
          return (v !== undefined && v[0] === BETTER)
            || ((c.e === "increase" || c.e === "associated") && !this.ptoks[c.o].some((w) => NEG_OUTCOME.has(w)));
        };
        const good = rows.some(([j, c]) => helped(j, c));
        for (const [k, c, mx, my] of rows) {
          const v = info.val.get(k);
          if (v && v[0] === WORSE && v[1] === 1 && xdirect.get(k) >= P.STRICT && my < P.MATCH
              && (good || !P.COST_BOTH)
              && X.neg === this.pneg[c.f] && !this.ptoks[c.f].some((w) => FAULT.has(w))) {
            return { angle: "challenge", subtype: "cost", conf: pyRound(0.7 * mx, 3), card: k, caveat: null };
          }
        }
      }
    }
    // (12/3) a reframe rests on the talk's own results: never on the prior work it cites, and on a
    // result before an aim or a system claim (28 of 112 reasons quoted an aim or prior work)
    const yOnly = rows.filter((r) => r[3] >= P.MATCH && Y !== null && r[2] < P.MATCH && r[1].st !== "prior");
    const xOnly = rows.filter((r) => r[2] >= P.MATCH && (Y === null || r[3] < P.MATCH) && r[1].st !== "prior");
    if (yOnly.length && Y !== null) {
      const [k, , , my] = maxBy(yOnly, (r) => [r[1].st === "result" ? 1 : 0, r[3], -r[0]]);
      return { angle: "reframe", subtype: "factor", conf: pyRound(0.8 * my, 3), card: k, caveat: null };
    }
    if (Y !== null) {
      for (let mi = 0; mi < info.measures.length; mi++) {
        const s = this._pm(Y, info.measures[mi].c, absset);
        if (s >= P.MATCH) return { angle: "reframe", subtype: "measure", conf: pyRound(0.8 * s, 3), card: null, measure: mi, caveat: null };
      }
    }
    if (xOnly.length) {
      const [k, , mx] = maxBy(xOnly, (r) => [r[1].st === "result" ? 1 : 0, r[2], -r[0]]);
      return { angle: "reframe", subtype: "measure", conf: pyRound(0.7 * mx, 3), card: k, caveat: null };
    }
    const ix = this._about(X, info.about.f, absset);
    const iy = Y !== null ? this._about(Y, info.about.o, absset) : 0.0;
    if (iy >= P.MATCH) return { angle: "reframe", subtype: "factor", conf: pyRound(0.6 * iy, 3), card: null, caveat: null };
    if (ix >= P.MATCH) return { angle: "reframe", subtype: "measure", conf: pyRound(0.6 * ix, 3), card: null, caveat: null };
    if (this._inAbs(X, absset) && (Y === null || this._inAbs(Y, absset))) {
      return { angle: "reframe", subtype: "related", conf: 0.3, card: null, caveat: null };
    }
    return null;
  }

  // -- what the screens show for a talk --------------------------------------------
  _sentence(i, card, key = "s", spans = ["fs", "os"]) {
    const ab = this.items[i].abstract;
    const [a, b] = card[key];
    let hl = [];
    for (const sk of spans) {
      if (card[sk] && card[sk][1] > card[sk][0]) {
        const [x, y] = card[sk];
        if (a <= x && y <= b) hl.push([x - a, y - a]);
      }
    }
    hl = sortedBy(hl, (h) => h);
    // offsets count characters as Python does (code points), not UTF-16 units: an abstract
    // with "𝑛" in it would otherwise quote one character off from there on
    const text = /[\uD800-\uDBFF]/.test(ab) ? Array.from(ab).slice(a, b).join("") : ab.slice(a, b);
    return { text, start: a, end: b, highlight: hl };
  }

  _why(i, v) {
    const info = this.info.get(i) || {};
    let out;
    if (v.card !== null && v.card !== undefined) {
      const c = info.cards[v.card];
      out = { sentence: this._sentence(i, c), factor: this.phrases[c.f], outcome: this.phrases[c.o],
              effect: c.e, status: c.st };
    } else if (v.measure !== null && v.measure !== undefined) {
      const me = info.measures[v.measure];
      out = { sentence: this._sentence(i, me, "s", ["cs"]), factor: "", outcome: this.phrases[me.c], effect: "", status: "measure" };
    } else {
      out = { sentence: null, factor: "", outcome: "", effect: "", status: "" };
    }
    if (v.caveat !== null && v.caveat !== undefined) out.caveat = this._sentence(i, info.cards[v.caveat]);
    // the card's finding in one plain sentence (LLM, offline), and the question it answers
    out.finding = (v.card !== null && v.card !== undefined && info.sum && info.sum.get(v.card)) || "";
    out.answers = v.asks !== null && v.asks !== undefined
      ? show(this.phrases[v.asks].slice(0, 1).toUpperCase() + this.phrases[v.asks].slice(1)) : "";
    // a Reframe: what it keeps from the question and what it changes (see _contrast)
    out.contrast = v.contrast === undefined ? null : v.contrast;
    // the sentence names the card as the abstract writes it, and leaves out a cut-off phrase
    let said = {};
    if (v.card !== null && v.card !== undefined) {
      const c = info.cards[v.card];
      said = { factor: Angles._tidy(this._said(i, c, "f")), outcome: Angles._tidy(this._said(i, c, "o")) };
    } else if (v.measure !== null && v.measure !== undefined) {
      said = { outcome: Angles._tidy(show(out.outcome)) };
    }
    out.text = show(Angles._whyText(v, { ...out, ...said }));
    return out;
  }

  static _whyText(v, w) {
    const a = v.angle, s = v.subtype, f = w.factor, o = w.outcome;
    if (w.answers) return `Answers yes to \u201c${w.answers}\u201d ${w.finding || ""}`.trim();
    if (w.finding) return `${WHY_LEAD[a][s]} ${w.finding}`;
    if (!o || (a !== "reframe" && !f)) return WHY_LEAD[a][s];
    if (a === "support") {
      return s === "evidence" ? `Shows ${f} going with ${o}, as your question expects.` : `Lets you try ${f} for ${o} yourself.`;
    }
    if (a === "challenge") {
      return { null: `Found no clear effect of ${f} on ${o}.`, opposite: `Found ${f} going against ${o}.`,
               only_when: `Found that ${f} affects ${o} only under some conditions.`,
               cost: `Found ${f} making ${o} worse.` }[s];
    }
    return { factor: f ? `Looks at the effect of ${f} on ${o}.` : WHY_LEAD[a][s],
             measure: !f ? `Looks at ${o} from another side.` : `Looks at the effect of ${f} on ${o}.`,
             people: "Same question, with other people or another setting.",
             related: "On the same subject, without a result for your exact question." }[s];
  }

  _where(slot, badge) {
    if (badge === "POSTER") return "Poster";
    if (badge === "DEMO") return "Demo";
    const room = ((slot || {}).room || "").split(" - ").pop();
    return room.replace(/^Room\b/, "Rm");
  }

  _node(i, v, slot = null) {
    slot = slot || (this.arc.slots.get(i) || [null])[0] || null;
    const c = this.arc._card(i, slot);
    const info = this.info.get(i) || {};
    const label = info.label || this.items[i].title.split(/\s+/).filter(Boolean).slice(0, 3).join(" ");
    const tribe = info.tribe !== undefined && info.tribe !== null ? this.tribes[info.tribe] : null;
    return { id: c.id, angle: v.angle, angle_name: ANGLE_NAME[v.angle], symbol: SYMBOL[v.angle], subtype: v.subtype,
             subtype_label: SUBTYPE[v.subtype], confidence: v.conf, by_user: Boolean(v.by_user), label,
             title: c.title, type: c.type, badge: c.badge,
             day: c.day ?? null, day_label: c.day_label ?? null, time: c.time ?? null, start: c.start ?? null,
             end: c.end ?? null, room: c.room ?? null, where: this._where(slot, c.badge), session: c.session ?? null,
             talk_order: c.talk_order ?? null, doi: c.doi, tribe: tribe ? tribe.name : null,
             debut: Boolean(info.first_debut), first_author: this._firstAuthor(i), why: this._why(i, v), ...this._ring(i, v) };
  }

  // -- request helpers ------------------------------------------------------------
  _formats(req) {
    const f = truthy(req.formats) ? req.formats : DEFAULT_FORMATS;
    if (!Array.isArray(f)) throw new InputError('formats must be a list, e.g. ["talks", "posters"]');
    const out = [];
    for (const x of f) {
      let k = pyStr(x).trim().toLowerCase();
      if (Object.hasOwn(FORMAT_ALIAS, k)) k = FORMAT_ALIAS[k];
      if (!Object.hasOwn(FORMATS, k)) throw new InputError(`unknown format ${pyDumps(x)}; use ${Object.keys(FORMATS).join(", ")}`);
      out.push(k);
    }
    return [...new Set(out)];
  }

  _types(formats) {
    return new Set(formats.flatMap((f) => FORMATS[f]));
  }

  _today(now) {
    const days = this.arc.days;
    if (now === null) return days[0];
    const d = now.date();
    if (days.includes(d)) return d;
    return d < days[0] ? days[0] : days[days.length - 1];
  }

  _days(req, now = null) {
    let d = "days" in req ? req.days : req.when;
    if (d === undefined || d === null || d === "" || d === "today") d = ["today"];
    if (typeof d === "string") d = [d];
    if (!Array.isArray(d)) throw new InputError('days must be "today", "tomorrow", "week" or a list like ["tue"]');
    const today = this._today(now);
    const out = [];
    for (const x of d) {
      const s = pyStr(x).trim().toLowerCase();
      if (s === "today") out.push(today);
      else if (s === "tomorrow") {
        const k = this.arc.days.indexOf(today);
        out.push(this.arc.days[Math.min(k + 1, this.arc.days.length - 1)]);
      } else if (s === "week" || s === "all" || s === "all week") out.push(...this.arc.days);
      else out.push(this.arc._day(x));
    }
    return [...new Set(out)];
  }

  _nowOf(req) {
    return truthy(req.now) ? this.arc._now(req.now) : null;
  }

  _ids(xs, name) {
    const out = [];
    for (const x of xs || []) {
      const xid = x !== null && typeof x === "object" && !Array.isArray(x) ? (x.id ?? null) : x;
      let n;
      try {
        n = pyInt(xid);
      } catch (e) {
        throw new InputError(`${name}: unknown item id ${pyDumps(xid)}`);
      }
      if (!this.pos.has(n)) throw new InputError(`${name}: unknown item id ${pyDumps(xid)}`);
      out.push(this.arc._canon(this.pos.get(n)));
    }
    return [...new Set(out)];
  }

  // the tribe most of the first 20 talks belong to; what was typed may name a tribe ("AI"),
  // and a guess (what was typed is off-topic, 11/26) has margin 0
  // each tribe's probability by the trained model: the typed text's vector, the talks' vote, the
  // words' naive Bayes, the keyword rules, a tribe named outright
  _tribeProbs(vec, vote, nb, text) {
    const nt = this.tribes.length;
    const rx = new Array(nt).fill(0.0);
    for (const [n, r] of TRIBE_RX) if (r.test(text)) rx[this.tribes.findIndex((t) => t.name === n)] = 1.0;
    const named = new Array(nt).fill(0.0);
    const k = this._namedTribe(text);
    if (k !== null) named[k] = 1.0;
    const f = [...Array.from(vec), ...vote, ...(nb || new Array(nt).fill(0.0)), ...rx, ...named];
    const m = this.tribeModel;
    const logit = [];
    for (let j = 0; j < nt; j++) {
      let z = m.b[j];
      const W = m.W[j];
      for (let x = 0; x < f.length; x++) z += W[x] * f[x];
      logit.push(z);
    }
    const top = Math.max(...logit);
    const e = logit.map((z) => Math.exp(z - top));
    let tot = 0;
    for (const x of e) tot += x;
    return e.map((x) => x / tot);
  }

  _tribe(score, idx, text = null, guess = false, vec = null) {
    if (this.library) return this._libTribe(score, idx, guess);
    const w = new Map();
    for (const i of idx.slice(0, 20)) {
      const t = (this.info.get(i) || {}).tribe;
      if (t !== undefined && t !== null) w.set(t, (w.get(t) || 0) + score[i]);
    }
    if (!w.size) return null;
    // the talks' vote (a share) plus what the typed words say on their own (naive Bayes over the
    // talks' words, TRIBE_NB of it)
    let tot = 0;
    for (const v of w.values()) tot += v;
    let sc = new Map(this.tribes.map((_, j) => [j, (w.get(j) || 0.0) / tot]));
    const nb = this._tribeNb(text);
    // a model trained on what attendees type, when the text and its vector are at hand; else
    // the talks' vote plus the naive Bayes and the keyword rules
    const model = Boolean(this.tribeModel && text && vec !== null && vec !== undefined);
    const old = new Map([...sc.entries()].map(([j, x]) => [j, nb ? x + P.TRIBE_NB * nb[j] : x]));
    if (model) {
      // the model's probability plus TRIBE_BLEND of the vote and naive Bayes (chosen on the dev set)
      const pr = this._tribeProbs(vec, this.tribes.map((_, j) => sc.get(j)), nb, text);
      sc = new Map(pr.map((x, j) => [j, x + P.TRIBE_BLEND * old.get(j)]));
    } else sc = old;
    const s = sortedBy([...sc.entries()], (kv) => [-kv[1], kv[0]]);
    let [t1, w1] = s[0];
    let [t2, w2] = s[1];
    let margin = w1 ? pyRound((w1 - w2) / w1, 3) : 0.0;
    const named = this._namedTribe(text);
    if (named !== null && named !== t1) [t1, t2, margin] = [named, t1, 1.0];
    else if (named === null && text && !model) {
      // the typed words name a tribe ("generative AI", "gaming"): one named, that one; several,
      // the one of them most of the talks belong to
      const hit = TRIBE_RX.filter(([, rx]) => rx.test(text)).map(([n]) => this.tribes.findIndex((t) => t.name === n));
      if (hit.length && !hit.includes(t1)) {
        let best = hit[0];
        for (const j of hit) if (sc.get(j) > sc.get(best)) best = j;
        [t1, t2, margin] = [best, t1, 0.5];
      }
    }
    const tr = { ...this.tribes[t1] };
    tr.margin = guess ? 0.0 : margin;
    tr.runner_up = t2 !== null ? this.tribes[t2].name : null;
    // the second tribe, when what was typed sits between two ("chatbots for loneliness")
    tr.also = model && t2 !== null && t2 !== t1 && sc.get(t2) >= P.TRIBE_ALSO * sc.get(t1) ? this.tribes[t2].name : null;
    tr.look_for = `Look for the ${COLOR_NAME[tr.color] ?? "white"} ${tr.shape}.`;
    return tr;
  }

  // the library's tribe of the first LIB_TOP talks: each talk's main tribe one vote, its sub tribe
  // LIB_SUB of one; a tie goes to the tribe whose talks rank higher (12/2: count which sections
  // the 20 books came from)
  _libTribe(score, idx, guess = false) {
    const v = new Map(), w = new Map();
    for (const i of idx.slice(0, P.LIB_TOP)) {
      const lb = this.libOf.get(i);
      if (!lb) continue;
      v.set(lb[0], (v.get(lb[0]) || 0) + 1);
      w.set(lb[0], (w.get(lb[0]) || 0) + score[i]);
      if (lb[1] !== null && lb[1] !== undefined) v.set(lb[1], (v.get(lb[1]) || 0) + P.LIB_SUB);
    }
    if (!v.size) return null;
    const s = sortedBy([...v.keys()], (k) => [-v.get(k), -(w.get(k) || 0), k]);
    const t1 = s[0], t2 = s.length > 1 ? s[1] : null;
    const v1 = v.get(t1), v2 = t2 === null ? 0 : v.get(t2);
    const tr = { ...this.tribes[t1] };
    tr.margin = guess ? 0.0 : pyRound((v1 - v2) / v1, 3);
    tr.runner_up = t2 !== null ? this.tribes[t2].name : null;
    tr.also = t2 !== null && v2 >= P.TRIBE_ALSO * v1 ? this.tribes[t2].name : null;
    tr.votes = s.map((k) => [this.tribes[k].name, v.get(k)]);
    tr.look_for = `Look for the ${SHAPE_WORD[tr.shape] || tr.shape}.`;
    return tr;
  }

  static _noteKey(text) {
    return (text || "").toLowerCase().split(/\s+/).filter(Boolean).join(" ");
  }

  // a question from a corner's shelf note, or null
  _libNote(text) {
    return this.library ? (this.libNotes.get(Angles._noteKey(text)) || null) : null;
  }

  // a talk where a shelf note put it: yes an Answer that agrees, no or it depends an Answer that
  // depends, angle a New angle; the engine's own reading is kept when it already says so
  _libVerdict(i, q, stance, why) {
    const v = (q.kind === "relation" ? this.judge(i, q) : null) || this._evidence(i, q, RELATED());
    let out;
    if (stance === "yes") out = v.angle === "support" && !v.wild ? v : { ...v, angle: "support", subtype: "evidence", caveat: null, wild: false };
    else if (stance === "angle") out = Angles._ringKey(v) === "angles" ? v : { ...v, angle: "reframe", subtype: "factor", contrast: null, wild: false };
    else {
      const dep = !v.wild && (v.angle === "challenge" || (v.angle === "support" && v.caveat !== null && v.caveat !== undefined));
      out = dep ? v : { ...v, angle: "challenge", subtype: stance === "no" ? "opposite" : "only_when", caveat: null, wild: false };
    }
    return { ...out, conf: Math.max(out.conf || 0, P.LIB_CONF), lib_why: why || null };
  }

  // the corners the first LIB_TOP talks sit in, most talks first: [[corner id, talks], ...]
  _libCorners(score, idx) {
    const n = new Map(), w = new Map();
    for (const i of idx.slice(0, P.LIB_TOP)) {
      const lb = this.libOf.get(i);
      if (!lb || !lb[2]) continue;
      n.set(lb[2], (n.get(lb[2]) || 0) + 1);
      w.set(lb[2], (w.get(lb[2]) || 0) + score[i]);
    }
    return sortedBy([...n.keys()], (c) => [-n.get(c), -w.get(c), c]).map((c) => [c, n.get(c)]);
  }

  // the questions on those corners' shelf notes that cite one of the first LIB_TOP talks: the best of
  // each corner in the corners' order, then the rest by how many of their talks are among the first
  // LIB_TOP; a question in the typed words' own words goes first; each with how its talks answer it
  // (yes; it depends, counting "no"; another angle)
  _libQuestions(score, idx, k = 3, text = "") {
    const top = new Set(idx.slice(0, P.LIB_TOP));
    const typed = content(text || "")[0];
    const per = [];
    for (const [cid, n] of this._libCorners(score, idx)) {
      const c = this.corners.get(cid);
      const qs = [];
      (c.questions || []).forEach((qq, j) => {
        const ev = qq.evidence.filter((e) => this.pos.has(e.id) && this.aliveSet.has(this.pos.get(e.id)));
        if (ev.length < 2) return;
        const hits = ev.filter((e) => top.has(this.pos.get(e.id))).length;
        if (!hits) return;
        // how many of the typed words it uses (same word, stem or head; "sleep" in "sleepiness")
        const qw = content(qq.q)[0];
        const on = typed.filter((w) => qw.some((u) => same(w, u) || (w.length >= 4 && u.startsWith(w)))).length;
        // a corner with one talk among the first: only a question in the typed words' own words
        if (n < 2 && !on) return;
        qs.push({ question: qq.q, corner: cid, corner_name: c.name, hits, j, on,
                  yes: ev.filter((e) => e.stance === "yes").length,
                  depends: ev.filter((e) => e.stance === "depends" || e.stance === "no").length,
                  angle: ev.filter((e) => e.stance === "angle").length, ids: ev.map((e) => e.id) });
      });
      per.push(sortedBy(qs, (x) => [-x.on, -x.hits, x.j]));
    }
    const first = per.filter((qs) => qs.length).map((qs, r) => [qs[0], r]);
    const out = sortedBy(first, ([x, r]) => [-x.on, r]).map(([x]) => x).slice(0, k);
    const rest = sortedBy(per.flatMap((qs) => qs.slice(1)), (x) => [-x.on, -x.hits, x.corner, x.j]);
    for (const x of rest) if (out.length < k) out.push(x);
    return out.map(({ hits, j, on, ...x }) => x);
  }

  // The tribe of what the person typed, never of the sharpest question a topic is built on (team 11/22)
  // phrase row p as float64, unit length; kept once decoded (at most PROW_CAP rows, ~1 KB each)
  _prow(p) {
    let r = this._prows.get(p);
    if (r) return r;
    if (this._prows.size >= PROW_CAP) this._prows.clear();
    r = new Float64Array(this.D);
    const nrm = this._pnrm[p];
    for (let k = 0; k < this.D; k++) r[k] = this._pval(p, k) / nrm;
    this._prows.set(p, r);
    return r;
  }

  // each tribe's share by the typed words alone (naive Bayes, add-one), or null
  _tribeNb(text) {
    if (!text || !this.tribeCounts) return null;
    const { docs, words } = this.tribeCounts;
    const ws = [...new Set(content(text.toLowerCase())[0].map((t) => stem(t)))].filter((t) => t in words).sort();
    if (!ws.length) return null;
    let total = 0;
    for (const d of docs) total += d;
    const logp = docs.map((d, j) => {
      let s = Math.log(d / total);
      for (const t of ws) s += Math.log((words[t][j] + 1) / (d + 2));
      return s;
    });
    const m = Math.max(...logp);
    const e = logp.map((x) => Math.exp(x - m));
    let z = 0;
    for (const x of e) z += x;
    return e.map((x) => x / z);
  }

  _namedTribe(text) {
    const words = ((text || "").toLowerCase().match(W_RE()) || []).filter((w) => !STOPW.has(w));
    if (!words.length) return null;
    const k = this.tribeWords.findIndex((tw) => words.every((w) => tw.has(w)));
    return k >= 0 ? k : null;
  }

  async _tribeOf(text, types = null, guess = false) {
    const score = await this._rank(text);
    const pool = argsortDesc(score).filter((i) => this.aliveSet.has(i) && (types === null || types.has(this.items[i].type))).slice(0, 20);
    let vec = null;
    if (text) {
      const e = await this.arc._embed(text);
      let s = 0;
      for (const x of e) s += x * x;
      const nrm = Math.max(Math.sqrt(s), 1e-9);
      vec = Float64Array.from(e, (x) => x / nrm);
    }
    return this._tribe(score, pool, text, guess, vec);
  }

  async _judged(q, types, score = null) {
    score = score === null ? await this._rank(q.text) : score;
    const order = argsortDesc(score);
    const pool = order.filter((i) => this.aliveSet.has(i) && types.has(this.items[i].type)).slice(0, P.POOL);
    const out = [];
    pool.slice(0, P.JUDGE_N).forEach((i, r) => {
      const v = q.kind === "relation" ? (this.judge(i, q) || this._evidence(i, q, this._near(r, score[i]))) : null;
      if (v !== null) out.push([i, v]);
    });
    return [out, pool, score];
  }

  // a topic Arc ("mixed reality") is built on its sharpest question; the topic's own
  // first talks fill what that question leaves empty, as Reframes on the same subject
  // on an Arc for some days, the topic's first talks on those days
  async _topicFill(asked, types, judged, days = null) {
    const have = new Set(judged.map(([i]) => i));
    const sc = await this._rank(asked);
    const pool = argsortDesc(sc).filter((i) => this.aliveSet.has(i) && types.has(this.items[i].type)
      && (days === null || this._onDays(i, days))).slice(0, P.JUDGE_N);
    return pool.filter((i) => !have.has(i))
      .map((i) => [i, { angle: "reframe", subtype: "related", conf: P.TOPIC_CONF, card: null, caveat: null,
                        shared: this._shared(i, asked), asked: [show(asked), ""] }]);
  }

  // a talk the cards cannot place but the search puts near the top: Same subject
  _near(pos, s) {
    if (pos < P.NEAR_TOP || s >= P.NEAR_SCORE) return { angle: "reframe", subtype: "related", conf: P.NEAR_CONF, card: null, caveat: null };
    return null;
  }

  _counts(judged) {
    const c = new Counter();
    for (const [, v] of judged) c.add(v.angle);
    return Object.fromEntries(ANGLES.map((a) => [a, c.count(a)]));
  }

  async _asRelation(q, req) {
    if (q.kind === "relation") return [q, null];
    const types = this._types(this._formats(req));
    const [, pool, score] = await this._judged(q, types);
    // CHI may not cover it ("quantization"): no sharper question is made up for it
    if (await this._warning(q, types, await this._matching(q, pool))) return [q, q.text];
    const sug = await this._suggest(q, pool, score, types, P.SUGGEST_K);
    // no sharper question in the talks ("dating"): the Arc stays on the topic itself
    if (!sug.length) return [q, q.text];
    return [await this.question(sug[0].question), q.text];
  }

  // the question an Arc was built on: a topic becomes its sharpest question, as in the
  // arc screen, so that edit, node, shared and summary agree with the map
  async _arcQuestion(req, strict = false) {
    const q = await this.question(req.question);
    try {
      return (await this._asRelation(q, req))[0];
    } catch (e) {
      if (strict || !(e instanceof InputError)) throw e;
      return q;
    }
  }

  // not English, or CHI may not cover it (the field's own short names always pass)
  // ... and so does a short topic that enough talks name ("loneliness", "TikTok")
  async _warning(q, types = null, matching = null) {
    if (nonLatin(q.text)) return ENGLISH_ONLY;
    const words = q.text.toLowerCase().match(W_RE()) || [];
    if (words.length && words.every((w) => FIELD_TERMS.has(w))) return null;
    if (!(await this.arc._relevance({ research: q.text, keywords: [], topics: [] })).low) return null;
    if (q.kind !== "relation" && words.length <= P.WARN_WORDS) {
      if (matching === null) matching = await this._matching(q, (await this._judged(q, types))[1]);
      if (matching >= P.WARN_MATCH) return null;
    }
    return OFF_TOPIC;
  }

  // -- A-1 / A-2 ------------------------------------------------------------------
  async ask(req) {
    const text = "text" in req ? req.text : req.question;
    const q = await this.question(text);
    const types = this._types(this._formats(req));
    const [judged, pool, score] = await this._judged(q, types);
    const nMatch = await this._matching(q, pool);
    const warn = await this._warning(q, types, nMatch);
    const out = { text: q.text, kind: q.kind, parsed: { x: q.x, y: q.y, direction: q.dir, context: q.ctx },
                  tribe: this._tribe(score, pool, q.text, warn !== null, q.V), matching: nMatch, corrected: q.corrected };
    out.warning = warn;
    out.on_topic = out.warning === null;
    // v7 05b: the neighbourhood (a named sub-cluster) and up to two talks whose title holds the words
    out.neighbourhood = this._neighbourhood(score, pool);
    if (this.library) out.neighbourhoods = this._libNeighbourhoods(score, pool);
    out.talks = this._titleHits(q.text, types);
    if (q.kind === "relation") {
      out.counts = this._counts(judged);
      out.suggestions = [];
    } else if (truthy(req.now)) {
      // 07b: "That's a topic. 31 Tuesday talks match it. Pick a sharper question:"
      const days = this._days(req, this._nowOf(req));
      out.matching_day = await this._matching(q, pool.filter((i) => this._onDays(i, days)));
      const when = days.length <= 2 ? days.map(weekday).join(" or ") : "this week's";
      out.message = (q.kind === "topic" ? "That's a topic." : "That's a wide question.")
        + ` ${out.matching_day} ${when} talks match it. Pick a sharper question:`;
    } else {
      out.message = (q.kind === "topic" ? "That's a topic, not a question yet." : "That's a wide question.")
        + ` ${out.matching} talks match it. Pick a sharper one:`;
    }
    if (q.kind !== "relation") {
      // nothing sharper to offer for a question CHI does not cover
      const k = truthy(req.k) ? pyInt(req.k) : 3;
      out.suggestions = out.warning ? [] : this.library
        ? this._libQuestions(score, pool, k, q.text).map((x) => ({ question: x.question, x: "", y: "", corner: x.corner,
            counts: { support: x.yes, reframe: x.angle, challenge: x.depends }, talks: x.ids.length, from_sessions: [] }))
        : await this._suggest(q, pool, score, types, k);
    }
    out.help = HELP;
    return out;
  }

  // "L. Moreno": the first author as the v7 rows print it
  _firstAuthor(i) {
    const au = this.items[i].authors || [];
    const name = au.length ? (au[0].name || "").split(/\s+/).filter(Boolean).join(" ") : "";
    const parts = name.split(" ");
    return parts.length < 2 ? name : `${parts[0].slice(0, 1)}. ${parts[parts.length - 1]}`;
  }

  // the named sub-cluster most of the first 20 talks sit in (v7 "Your neighbourhood")
  _neighbourhood(score, pool) {
    if (this.library) {
      // the library's section (tribe) most of the first talks come from, and its busiest corner
      const tr = this._libTribe(score, pool);
      if (!tr) return null;
      // its busiest corner inside that section
      const top = this._libCorners(score, pool).find(([cid]) => this.corners.get(cid).tribe === tr.id);
      const c = top ? this.corners.get(top[0]) : null;
      return { id: tr.id, name: tr.name, desc: tr.desc, corner: c ? { id: c.id, name: c.name, desc: c.desc } : null };
    }
    const w = new Map(), sub = new Map();
    for (const i of pool.slice(0, 20)) {
      const sb = this.subOf.get(this.items[i].id);
      if (sb) { w.set(sb[0], (w.get(sb[0]) || 0) + score[i]); sub.set(sb[0], sb); }
    }
    if (!w.size) return null;
    const [sid] = sortedBy([...w.entries()], ([k, v]) => [-v, k])[0];
    const [, label, desc] = sub.get(sid);
    return { id: sid, name: label, desc };
  }

  // talks whose title holds what was typed (v7 05b "Talks"), at most k
  _titleHits(text, types, k = 2) {
    const t = (text || "").toLowerCase().split(/\s+/).filter(Boolean).join(" ");
    if (t.length < 2) return [];
    const out = [];
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (this.aliveSet.has(i) && types.has(it.type) && it.title.toLowerCase().includes(t)) {
        const slot = (this.arc.slots.get(i) || [null])[0] || null;
        const c = this.arc._card(i, slot);
        out.push({ id: c.id, title: c.title, day_label: c.day_label ?? null, time: c.time ?? null, room: c.room ?? null });
        if (out.length === k) break;
      }
    }
    return out;
  }

  // a talk in a topic's theme: where and when, its tribe, and why it is here in its own words
  async _topicNode(i, text, tag, mixId) {
    const slot = (this.arc.slots.get(i) || [null])[0] || null;
    const c = this.arc._card(i, slot);
    const info = this.info.get(i) || {};
    const tribe = info.tribe !== undefined && info.tribe !== null ? this.tribes[info.tribe] : null;
    const Q = await this._phrase(text);
    let best = null, bs = 0.0;
    if (Q !== null && Q !== undefined) {
      const absset = this._absset(i);
      (info.cards || []).forEach((cd, k) => {
        if (cd.st !== "result" && cd.st !== "claim") return;
        const m = Math.max(this._pmg(Q, cd.f, info, absset), this._pmg(Q, cd.o, info, absset));
        if (m > bs) { best = k; bs = m; }
      });
    }
    const shared = this._shared(i, text);
    let why = "", quote = null;
    if (best !== null && bs >= P.MATCH) {
      const cd = info.cards[best];
      why = (info.sum && info.sum.get(best)) || "";
      quote = this._sentence(i, cd);
    }
    if (!why && shared.length) {
      const qw = shared.slice(0, 2).map(([w]) => `\u201c${w}\u201d`);
      why = `Shares ${qw.join(" and ")} with your topic.`;
    }
    if (quote === null && shared.length) quote = this._sentenceAt(i, shared);
    if (!why) {
      // nothing on the topic's own words: what the talk found, its first result
      const k = (info.cards || []).findIndex((cd, kk) => cd.st === "result" && info.sum && info.sum.get(kk));
      if (k >= 0) {
        why = info.sum.get(k);
        quote = quote || this._sentence(i, info.cards[k]);
      }
    }
    if (!why) why = "Near your topic in the search.";
    return { id: c.id, title: c.title, type: c.type, badge: c.badge, day: c.day ?? null, day_label: c.day_label ?? null,
             time: c.time ?? null, start: c.start ?? null, end: c.end ?? null, room: c.room ?? null,
             where: this._where(slot, c.badge), session: c.session ?? null, doi: c.doi,
             tribe: tribe ? tribe.name : null, first_author: this._firstAuthor(i), tag, mix_id: mixId,
             mix: { tag, label: tag === "theme" ? "Theme" : "Wildcard", why: show(why), q: quote ? quote.text.trim() : show(why) },
             quote };
  }

  // v7 topic mode: the topic's themes, a Wildcard mix, and the questions CHI talks study about it,
  // each with how many talks say yes and how many say it depends
  async topic(req) {
    const t0 = performance.now();
    const text = "text" in req ? req.text : req.topic;
    const q = await this.question(text);
    const types = this._types(this._formats(req));
    const [, pool, score] = await this._judged(q, types);
    const nMatch = await this._matching(q, pool);
    const warn = await this._warning(q, types, nMatch);
    const now = this._nowOf(req);
    const days = this._days(req, now);
    const on = pool.filter((i) => this._onDays(i, days));
    const tribe = this._tribe(score, pool, q.text, warn !== null, q.V);
    // a word few talks name gets one theme, none when no talk names it (12/3: 0-1 talks got 3)
    const nThemes = nMatch === 0 ? 0 : nMatch <= TOPIC_FEW ? 1 : TOPIC_THEMES;
    const mixes = [], nodes = [], used = new Set();
    const usedC = new Set();
    const addTheme = async (name, desc, cluster, source, members) => {
      // a talk listed twice (two ids) counts once (12/3: "Breathing Inward" twice in one theme)
      // (the same title under another type counts as the same talk)
      members = members.filter((i) => { const k = this.arc._canon(i), t = this.items[i].title.trim().toLowerCase();
        if (usedC.has(k) || usedC.has(t)) return false; usedC.add(k); usedC.add(t); return true; });
      if (members.length < 2) return;
      const ids = members.slice(0, TOPIC_MIX), more = members.slice(TOPIC_MIX, TOPIC_MIX + TOPIC_MORE);
      const mid = `t${mixes.length + 1}`;
      mixes.push({ id: mid, tag: "theme", name, desc, cluster, source,
                   ids: ids.map((i) => this.items[i].id), pool: more.map((i) => this.items[i].id) });
      for (const i of ids.concat(more)) {
        used.add(i);
        nodes.push(await this._topicNode(i, q.text, "theme", mid));
      }
    };
    const rank = new Map(pool.map((i, r) => [i, r]));
    // the library's corners most of the first talks sit in, with their talks on the chosen days in
    // the search's order; a theme needs 2 talks left
    if (this.library) {
      // a corner needs 2 of the first LIB_TOP talks, and only its talks near the top of the search
      // go in (12/3: a corner with one talk among the 20 filled its theme with unrelated talks)
      for (const [cid, n] of this._libCorners(score, pool)) {
        if (mixes.length === nThemes) break;
        if (n < 2) continue;
        const c = this.corners.get(cid);
        let members = c.ids.filter((x) => this.pos.has(x)).map((x) => this.pos.get(x));
        members = members.filter((i) => this.aliveSet.has(i) && types.has(this.items[i].type) && this._onDays(i, days) && !used.has(i)
          && rank.has(i) && rank.get(i) < TOPIC_POOL);
        members = sortedBy(members, (i) => [rank.get(i), i]);
        if (members.length >= 2) await addTheme(c.name, c.desc, cid, "library", members);
      }
    }
    // themes written offline for this word (Opus, 12/2), with the talks on the chosen days, in the
    // search's order; a theme needs 2 talks left
    for (const th of this.topicThemes[Angles._narrowKey(q.x || q.text)] || []) {
      if (mixes.length === nThemes) break;
      let members = th.ids.filter((x) => this.pos.has(x)).map((x) => this.pos.get(x));
      members = members.filter((i) => this.aliveSet.has(i) && types.has(this.items[i].type) && this._onDays(i, days) && !used.has(i));
      members = sortedBy(members, (i) => [rank.has(i) ? rank.get(i) : pool.length, i]);
      if (members.length >= 2) await addTheme(th.name, th.desc, null, "written", members);
    }
    // else (or to fill up): the named sub-clusters of the first talks that use the topic's words
    if (mixes.length < nThemes) {
      const top = on.slice(0, TOPIC_POOL).filter((i) => !used.has(i) && this._shared(i, q.text).length);
      const groups = new Map(), weight = new Map(), meta = new Map();
      for (const i of top) {
        const sb = this.subOf.get(this.items[i].id) || ["other", "Other", ""];
        if (!groups.has(sb[0])) { groups.set(sb[0], []); weight.set(sb[0], 0); meta.set(sb[0], sb); }
        groups.get(sb[0]).push(i);
        weight.set(sb[0], weight.get(sb[0]) + score[i]);
      }
      const ranked = sortedBy([...groups.keys()], (g) => [groups.get(g).length >= 2 ? -1 : 0, -weight.get(g), g])
        .filter((g) => g !== "other").slice(0, nThemes - mixes.length);
      for (const g of ranked) {
        const [, label, desc] = meta.get(g);
        await addTheme(label, desc, g, "cluster", groups.get(g));
      }
    }
    // one Wildcard mix: other tribes, further down the search, still using the topic's words
    const mtk = this.tribes.findIndex((tr) => tribe && tr.name === tribe.name);
    const mt = mtk < 0 ? null : mtk;
    const wild = [];
    for (const i of on.slice(TOPIC_POOL, TOPIC_WILD_FROM)) {
      const info = this.info.get(i) || {};
      if (used.has(i) || (info.tribe ?? null) === mt || !this._shared(i, q.text).length) continue;
      wild.push(i);
      if (wild.length === TOPIC_WILD * 2) break;
    }
    if (wild.length && nThemes) {
      const wid = `t${mixes.length + 1}`;
      mixes.push({ id: wid, tag: "wild", name: "Off your map", desc: "Outside your topic, worth a look", cluster: null,
                   ids: wild.slice(0, TOPIC_WILD).map((i) => this.items[i].id), pool: wild.slice(TOPIC_WILD).map((i) => this.items[i].id) });
      for (const i of wild) nodes.push(await this._topicNode(i, q.text, "wild", wid));
    }
    // what CHI talks study about it: the sharper questions, each with its yes and it-depends counts
    const questions = [];
    if (!warn && q.kind !== "relation" && nThemes) {
      const k = truthy(req.k) ? pyInt(req.k) : 3;
      if (this.library) {
        for (const x of this._libQuestions(score, pool, k, q.text)) {
          questions.push({ question: x.question, x: "", y: "", yes: x.yes, depends: x.depends, angle: x.angle,
                           corner: x.corner, corner_name: x.corner_name, ids: x.ids });
        }
      } else {
        for (const sg of await this._suggest(q, pool, score, types, k)) {
          questions.push({ question: sg.question, x: sg.x, y: sg.y, yes: sg.counts.support, depends: sg.counts.challenge });
        }
      }
    }
    const inThemes = new Set(nodes.filter((nd) => mixes.some((m) => m.ids.includes(nd.id))).map((nd) => nd.id)).size;
    return { topic: q.text, kind: q.kind, corrected: q.corrected, warning: warn, tribe,
             neighbourhood: this._neighbourhood(score, pool),
             ...(this.library ? { neighbourhoods: this._libNeighbourhoods(score, pool) } : {}),
             matching: nMatch, in_themes: inThemes,
             summary_line: `${inThemes} talks in your themes \u00b7 about ${nMatch} at CHI`,
             questions, mixes, nodes, days, data_version: this.version, latency_ms: pyRound(performance.now() - t0, 1) };
  }

  async _matching(q, pool) {
    let words;
    if (q.kind === "relation") {
      words = (q.X || (await this._phrase(q.x)) || { toks: [] }).toks;
      if (q.Y !== null) words = [...words.slice(-1), ...q.Y.toks.slice(-1)];
    } else words = content(q.x)[0].filter((w) => !PLAIN.has(w) && !VAGUE.has(w));
    words = words.filter(Boolean);
    if (!words.length) return 0;
    let n = 0;
    for (const i of pool) {
      const s = this._absset(i);
      if (words.slice(-2).every((w) => { for (const x of s) if (same(w, x)) return true; return false; })) n += 1;
    }
    return n;
  }

  // "LLMs", "llm" and "LLM" alike: content words, stemmed (scripts/build_narrow_todo.py)
  static _narrowKey(x) {
    return content(x.toLowerCase())[0].map((w) => stem(w)).join(" ");
  }

  async _suggest(q, pool, score, types, k = 3) {
    // a word or a session name an LLM already wrote questions for, from its talks, and the
    // engine found Supports for (11/27: "sleep", "older adults", "Music & Haptics")
    if (P.NARROW && q.kind !== "relation") {
      const out = [];
      for (const text of (this.narrow[Angles._narrowKey(q.x)] || []).slice(0, k)) {
        const pq = await this.question(text);
        if (pq.kind === "relation") out.push(await this._suggestion(show(text), show(pq.x), show(pq.y), [], types));
      }
      if (out.length) return this._balanced(out, q);
    }
    const groups = new Map();
    for (const i of pool.slice(0, 60)) {
      const info = this.info.get(i);
      if (!info) continue;
      for (const [k, c] of info.cards.entries()) {
        if (c.st !== "result" && c.st !== "claim") continue;
        const [fp, op] = info.claims.get(k) || [c.f, c.o];
        const ft = this.ptoks[fp], ot = this.ptoks[op];
        if (!ft.length || !ot.length || ft.length > 4 || ot.length > 3) continue;
        const key = JSON.stringify([ft[ft.length - 1], ot[ot.length - 1]]);
        if (!groups.has(key)) groups.set(key, { items: [], f: new Counter(), o: new Counter(), e: new Counter(), w: 0.0 });
        const g = groups.get(key);
        if (!g.items.includes(i)) { g.items.push(i); g.w += score[i]; }
        g.f.add(this.phrases[fp]);
        g.o.add(this.phrases[op]);
        g.e.add(c.e);
      }
    }
    const qt = q.kind !== "relation" ? content(q.x)[0] : [];
    const overlap = (g) => {
      const toks = [...g.f.keys(), ...g.o.keys()].flatMap((ph) => content(ph)[0]);
      return qt.filter((w) => toks.some((t) => same(w, t))).length;
    };
    const ov = new Map([...groups.entries()].map(([key, g]) => [key, overlap(g)]));
    const ranked = sortedBy([...groups.entries()].filter(([key, g]) => g.items.length >= 2 || ov.get(key) > 0)
      .map(([key, g]) => [pyRound(g.w * (1 + ov.get(key)), 6), JSON.parse(key)]), (t) => [-t[0], t[1]]);
    let out = [], single = [];
    const usedF = new Set(), usedO = new Set(), usedI = new Set();
    if (P.CQ_SUGGEST) {
      // "chatbots and mental health": the asker's own two things, asked as they gave them
      let [a_, b_] = q.kind !== "relation" ? pair(q.x) : ["", ""];
      let e_ = null;
      if (a_ && b_) [a_, b_, e_] = this._pairRoles(a_, b_);
      const mine = [];
      if (a_ && b_) {
        const text = this._wording(a_, b_, e_);
        if ((await this.question(text)).kind === "relation") mine.push(await this._suggestion(text, a_, b_, [], types));
      }
      const first = mine.length ? mine[0].question : undefined;
      const cq = (await this._claims(q, pool, score, types, k)).filter((c) => c[0] !== first);
      out = mine.slice();
      for (const c of cq) if (c[3].length >= 2) out.push(await this._suggestion(...c, types));
      out = out.slice(0, k);
      if (out.length >= P.CQ_ONLY) return this._balanced(out, q);
      // questions only one talk answers wait behind the topic's own broad questions
      single = cq.filter((c) => c[3].length < 2);
    }
    // a topic keeps its own words when its talks share an outcome or a cause (not "A & B":
    // that is two things, never one factor, "Does design & AI improve creativity?")
    if (q.kind === "topic" && !pair(q.x)[0]) {
      const room = k - (single.length ? 1 : 0);
      for (const [x, y, e, items] of await this._anchored(q, pool, score)) {
        if (out.length >= room) break;
        const text = this._wording(x, y, e);
        if (out.every((o) => o.question !== text)) out.push(await this._suggestion(text, x, y, items, types));
      }
    }
    for (const c of single) {
      if (out.length >= k) break;
      if (out.every((o) => o.question !== c[0])) out.push(await this._suggestion(...c, types));
    }
    if (out.length >= k) return this._balanced(out, q);
    for (const [, key] of ranked) {
      const g = groups.get(JSON.stringify(key));
      if ((usedF.has(key[0]) && usedO.has(key[1])) || g.items.every((i) => usedI.has(i))) continue;
      const x = sortedBy([...g.f.entries()], (kv) => [-kv[1], kv[0].length, kv[0]])[0][0];
      const y = sortedBy([...g.o.entries()], (kv) => [-kv[1], kv[0].length, kv[0]])[0][0];
      const text = this._wording(x, y, g.e);
      if (out.some((o) => o.question === text)) continue;
      out.push(await this._suggestion(text, x, y, g.items, types));
      usedF.add(key[0]);
      usedO.add(key[1]);
      for (const i of g.items) usedI.add(i);
      if (out.length === k) break;
    }
    return this._balanced(out, q);
  }

  // the sharper question whose Arc holds the most of the three angles comes first (team
  // 11/25: aim for "2 support · 2 reframe · 1 challenge"), among those that keep a word of
  // the typed topic when any does; ties keep their order
  _balanced(out, q) {
    if (!P.BALANCE) return out;
    const qt = q.kind !== "relation" ? content(q.x)[0] : [];
    const keeps = (o) => qt.some((w) => content(o.question)[0].some((t) => same(w, t)));
    return sortedBy(out, (o) => [keeps(o) ? 0 : 1, -ANGLES.filter((a) => o.counts[a] > 0).length]);
  }

  // a question from a factor, an outcome and the directions the talks found
  _wording(x, y, e) {
    const ups = e.count("increase"), downs = e.count("decrease");
    const bad = content(y)[0].some((w) => NEG_OUTCOME.has(w));
    const xw = x.split(/\s+/).filter(Boolean);
    const dz = /[^s]s$/.test(xw[xw.length - 1]) ? "Do" : "Does";
    let text;
    if (ups > downs && ups >= e.count("no_effect")) text = `${dz} ${x} ${bad ? "increase" : "improve"} ${y}?`;
    else if (downs > ups) text = `${dz} ${x} reduce ${y}?`;
    else text = `How ${dz.toLowerCase()} ${x} affect ${y}?`;
    return show(text);
  }

  // sharper questions from the questions the topic's talks answer (angles.json "cq"): the
  // ones most talks back (cosine CARDQ_COS, same way up), those with the topic's words first,
  // no two alike; each needs two talks
  // "outcome" when the word mostly heads a card's outcome at CHI ("trust"), "factor" when it
  // mostly heads a factor ("haptics", "social media"), else null
  _role(phrase) {
    const t = content(phrase)[0];
    if (!t.length) return null;
    const h = stem(t[t.length - 1]);
    const f = this.asF.count(h), o = this.asO.count(h);
    const share = (o + 1) / (f + o + 2);
    if (o >= P.PAIR_MIN && share >= P.PAIR_OUT) return "outcome";
    if (f >= P.PAIR_MIN && share <= 1 - P.PAIR_OUT) return "factor";
    return null;
  }

  // a session name's "A & B" is two topics, not a cause and an effect (11/26: "Music & Haptics"
  // became "Does music improve haptics?") -> [x, y, effects for _wording], or ["", "", null]
  _pairRoles(a, b) {
    const ra = this._role(a), rb = this._role(b);
    const up = () => { const e = new Counter(); e.add("increase"); return e; };
    if (rb === "outcome" && ra !== "outcome") return [a, b, up()];
    if (ra === "outcome" && rb === "factor") return [b, a, up()];
    if (ra === "factor" && rb === null) return [a, b, new Counter()];
    return ["", "", null];
  }

  async _claims(q, pool, score, types, k) {
    // questions with a direction only: the claim the Supports back and the Challenges push on
    const cands = [];
    for (const i of pool.slice(0, 60)) {
      for (const [, qp, , , g] of (this.info.get(i) || { cq: [] }).cq) if (g !== AFFECTS) cands.push([i, qp, g]);
    }
    if (!cands.length) return [];
    const D = this.D;
    const dot = (p1, p2) => { const r1 = this._prow(p1), r2 = this._prow(p2); let c = 0; for (let t = 0; t < D; t++) c += r1[t] * r2[t]; return c; };
    const n = cands.length;
    const S = new Float64Array(n * n);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) S[a * n + b] = dot(cands[a][1], cands[b][1]);
    const qt = q.kind !== "relation" ? content(q.x)[0] : [];
    let A_ = null, B_ = null;
    if (q.kind !== "relation") {
      const [pa, pb] = pair(q.x);
      A_ = await this._phrase(pa);
      B_ = await this._phrase(pb);
    }
    // one or two words ("sleep"): its talks rarely ask the same thing twice, so a question
    // one talk answers will do when it names the topic and is short (the talk ranked first)
    const one = P.CQ_ONE && q.kind !== "relation" && qt.length > 0 && qt.length <= P.WARN_WORDS;
    const rows = [];
    cands.forEach(([i, qp, g], a) => {
      // talks, not listings: a talk listed twice backs a question once
      const backers = [];
      for (let b = 0; b < n; b++) {
        if (S[a * n + b] >= P.CARDQ_COS && !(g && cands[b][2] && g !== cands[b][2])) {
          const c = this.arc._canon(cands[b][0]);
          if (!backers.includes(c)) backers.push(c);
        }
      }
      const keeps = qt.some((w) => this.ptoks[qp].some((t) => same(w, t)));
      const nw = this.phrases[qp].split(/\s+/).filter(Boolean).length;
      // ... and names all of it ("LLM agents": both words)
      const whole = qt.every((w) => this.ptoks[qp].some((t) => same(w, t)));
      if (backers.length < 2 && !(one && whole && nw <= P.CQ_ONE_WORDS)) return;
      // on the typed topic, and short enough to read as a question
      let cq = 0;
      const r = this._prow(qp);
      for (let t = 0; t < D; t++) cq += r[t] * q.V[t];
      if (nw > P.CQ_WORDS || (cq < P.CQ_TOPIC && !(one && whole))) return;
      // "chatbots and mental health": the two named things as the question's X and Y
      let pr = 1;
      if (A_ !== null && B_ !== null) {
        const r = this.info.get(i).cq.find((x) => x[1] === qp);
        pr = this._pm(A_, r[2], new Set()) >= P.MATCH && this._pm(B_, r[3], new Set()) >= P.MATCH ? 0 : 1;
      }
      let w = 0;
      for (const j of backers) w += score[j];
      rows.push([pr, keeps ? 0 : 1, -backers.length, -pyRound(w, 6), a, backers]);
    });
    const sorted = sortedBy(rows, (r) => r.slice(0, 5));
    const out = [], picked = [], talks = new Set();
    for (const [, , , , a, backers] of sorted) {
      if (picked.some((b) => S[a * n + b] >= P.CQ_SAME)) continue;
      // one talk's question: one per talk, so three suggestions are three ideas
      if (backers.length < 2 && talks.has(backers[0])) continue;
      const qp = cands[a][1];
      const text = show(this.phrases[qp].slice(0, 1).toUpperCase() + this.phrases[qp].slice(1));
      const pq = await this.question(text);
      if (pq.kind !== "relation") continue;
      picked.push(a);
      for (const b of backers) talks.add(b);
      out.push([text, show(pq.x), show(pq.y), backers]);
      if (out.length === k) break;
    }
    return out;
  }

  async _suggestion(text, x, y, items, types) {
    const [jd] = await this._judged(await this.question(text), types);
    const sessions = [...new Set(items.flatMap((i) => (this.arc.slots.get(i) || [])
      .filter((s) => s.session && !s.session.startsWith("Posters")).map((s) => s.session)))].slice(0, 3);
    return { question: text, x, y, counts: this._counts(jd), talks: items.length, from_sessions: sessions };
  }

  // the topic as the factor (what it does) or as the outcome (what drives it), in the
  // topic's own words: "haptics" -> "Do haptics improve VR experience?"; each needs two talks
  async _anchored(q, pool, score) {
    const T = await this._phrase(q.x);
    if (T === null || T.toks.length > 4) return [];
    const side = { o: new Map(), f: new Map() };
    for (const i of pool.slice(0, 60)) {
      const info = this.info.get(i);
      if (!info) continue;
      const absset = this._absset(i);
      for (const [k, c] of info.cards.entries()) {
        if (c.st !== "result" && c.st !== "claim") continue;
        const [fp, op] = info.claims.get(k) || [c.f, c.o];
        const mf = Math.max(this._pmg(T, c.f, info, absset), pyRound(P.CLAIM_W * this._pm(T, fp, absset), 3));
        const mo = Math.max(this._pmg(T, c.o, info, absset), pyRound(P.CLAIM_W * this._pm(T, op, absset), 3));
        for (const [role, m, other] of [["o", mf, op], ["f", mo, fp]]) {
          const toks = this.ptoks[other];
          if (m < P.MATCH || !toks.length || toks.length > 3 || T.toks.some((w) => toks.some((t) => same(w, t)))) continue;
          const head = toks[toks.length - 1];
          if (!side[role].has(head)) side[role].set(head, { items: [], w: 0.0, ph: new Counter(), e: new Counter() });
          const g = side[role].get(head);
          if (!g.items.includes(i)) { g.items.push(i); g.w += score[i]; }
          g.ph.add(this.phrases[other]);
          g.e.add(c.e);
        }
      }
    }
    const cands = sortedBy(["o", "f"].flatMap((role) => [...side[role].entries()].filter(([, g]) => g.items.length >= 2)
      .map(([head, g]) => [pyRound(g.w, 6), role, head])), (t) => [-t[0], t[1], t[2]]);
    return cands.map(([, role, head]) => {
      const g = side[role].get(head);
      const ph = sortedBy([...g.ph.entries()], (kv) => [-kv[1], kv[0].length, kv[0]])[0][0];
      return role === "o" ? [q.x, ph, g.e, g.items] : [ph, q.x, g.e, g.items];
    });
  }

  // -- 08 Choose your angles ----------------------------------------------------------
  _chipPhrase(i, v) {
    const info = this.info.get(i) || {};
    if (v.angle === "challenge" && v.subtype === "null") return "null results";
    const k = v.card ?? null;
    if (k === null) {
      if (v.measure !== undefined && v.measure !== null) return this.phrases[info.measures[v.measure].c];
      return (info.label || "").toLowerCase();
    }
    const c = info.cards[k];
    const [fp, op] = info.claims.get(k) || [c.f, c.o];
    if (v.subtype === "measure") return this.phrases[op];
    if (v.subtype === "people" && c.p >= 0) return this.phrases[c.p];
    return this.phrases[fp];
  }

  _chips(judged) {
    const groups = { support: new Map(), reframe: new Map(), challenge: new Map() };
    const n = Math.max(1, judged.length);
    judged.forEach(([i, v], r) => {
      const ph = this._chipPhrase(i, v);
      const toks = content(ph)[0];
      if (!toks.length) return;
      const key = stem(toks[toks.length - 1]);
      const gm = groups[v.angle];
      if (!gm.has(key)) gm.set(key, { names: new Counter(), ids: [], w: 0.0 });
      const g = gm.get(key);
      g.names.add(ph);
      const id = this.items[i].id;
      if (!g.ids.includes(id)) { g.ids.push(id); g.w += pyRound(0.6 * v.conf + 0.4 * (1.0 - r / n), 4); }
    });
    const out = {};
    for (const a of ANGLES) {
      const ranked = sortedBy([...groups[a].entries()], (kv) => [-kv[1].w, kv[0]]).slice(0, CHIPS_K);
      out[a] = ranked.map(([key, g], k) => {
        const name = sortedBy([...g.names.entries()], (kv) => [-kv[1], kv[0].length, kv[0]])[0][0];
        return { id: `${a}:${key}`, label: show(name.slice(0, 1).toUpperCase() + name.slice(1)), talks: g.ids.length,
                 ids: g.ids, selected: k < CHIPS_ON[a] };
      });
    }
    return out;
  }

  async anglesScreen(req) {
    const [q, asked] = await this._asRelation(await this.question(req.question || req.text), req);
    const [judged] = await this._judged(q, this._types(this._formats(req)));
    const chips = this._chips(judged);
    return { question: q.text, asked: asked !== q.text ? asked : null, headline: "Choose your angles.",
             angles: ANGLES.map((a) => ({ key: a, name: ANGLE_NAME[a], symbol: SYMBOL[a], help: HELP[a], chips: chips[a],
                                          empty: a === "challenge" && !chips[a].length ? NO_CHALLENGE : null })),
             help_note: HELP_NOTE, button: "Next" };
  }

  // -- 10-12: the Arc -----------------------------------------------------------------
  _how(req) {
    let w = req.walk || [];
    if (typeof w === "string") w = [w];
    if (!Array.isArray(w) || w.some((x) => !WALK.includes(x))) throw new InputError(`walk must be a list of ${WALK.join(", ")}`);
    return { gap: w.includes("calm") ? P.CALM_GAP : P.GAP_MIN, step_free: w.includes("step_free"),
             walk: WALK.filter((x) => w.includes(x)) };
  }

  _place(placed, i, days, after, how = null) {
    how = how || { gap: P.GAP_MIN, step_free: false };
    for (const s of this.arc.slots.get(i) || []) {
      if (!s.start || (days && !days.includes(s.start.slice(0, 10)))) continue;
      if (after !== null && T(s.est_end || s.end).ms <= after.ms) continue;
      const got = this.arc._fit(placed, i, s, how.gap, how.step_free);
      if (got) return { i, slot: s, start: got[0], end: got[1], kind: "pick" };
    }
    return null;
  }

  _onDays(i, days) {
    return (this.arc.slots.get(i) || []).some((s) => s.start && days.includes(s.start.slice(0, 10)));
  }

  _build(q, judged, req, days, keep = [], prefer = [], rings = false) {
    const n = Math.max(3, Math.min(12, truthy(req.size) ? pyInt(req.size) : P.SIZE));
    const groups = rings ? RINGS.map(([k]) => k) : [...ANGLES];
    const groupOf = rings ? (v) => Angles._ringKey(v) : (v) => v.angle;
    const how = this._how(req);
    const after = truthy(req.after) ? this.arc._now(req.after) : null;
    const st = req.state || {};
    const removed = new Set(this._ids(st.removed, "state.removed"));
    const pref = new Set(prefer);
    const keepIds = new Set(keep.map((kv) => kv[0]));
    const by = Object.fromEntries(groups.map((a) => [a, []]));
    judged.forEach(([i, v], r) => {
      if (removed.has(i) || keepIds.has(i)) return;
      const rel = 1.0 - r / Math.max(1, judged.length);
      const bonus = pref.has(this.items[i].id) ? 1.0 : 0.0;
      by[groupOf(v)].push([pyRound(0.6 * v.conf + 0.4 * rel + bonus, 4), r, i, v]);
    });
    for (const a of groups) by[a] = sortedBy(by[a], (t) => [-t[0], t[1]]);
    let quota;
    if (rings) {
      quota = { answers: Math.min(by.answers.length, n >= 6 ? P.RING_ANSWERS : P.RING_ANSWERS - 1),
                wildcards: Math.min(by.wildcards.length, n >= 6 ? P.RING_WILD : P.RING_WILD - 1) };
      quota.angles = Math.min(by.angles.length, n - quota.answers - quota.wildcards);
      let spare = n - quota.answers - quota.wildcards - quota.angles;
      for (const a of ["angles", "answers", "wildcards"]) {
        const add = Math.min(spare, by[a].length - quota[a]);
        quota[a] += add;
        spare -= add;
      }
    } else {
      quota = { challenge: Math.min(by.challenge.length, n >= 6 ? 2 : 1) };
      quota.support = Math.min(by.support.length, Math.max(1, pyRound(n * 0.4)));
      quota.reframe = Math.min(by.reframe.length, n - quota.support - quota.challenge);
      let spare = n - quota.support - quota.challenge - quota.reframe;
      for (const a of ["support", "reframe"]) {
        const add = Math.min(spare, by[a].length - quota[a]);
        quota[a] += add;
        spare -= add;
      }
    }
    const placed = [], reads = [], chosen = new Map();
    for (const [i, v] of keep) {
      const got = this._place(placed, i, days, after, how);
      if (got) placed.push(got);
      else reads.push(i);
      chosen.set(i, v);
    }
    const taken = {};
    for (const a of groups) taken[a] = [...chosen.values()].filter((v) => groupOf(v) === a).length;
    const cursor = Object.fromEntries(groups.map((a) => [a, 0]));
    let progress = true;
    while (progress && chosen.size < n) {
      progress = false;
      for (const a of groups) {
        if (taken[a] >= quota[a] || chosen.size >= n) continue;
        while (cursor[a] < by[a].length) {
          const [, , i, v] = by[a][cursor[a]];
          cursor[a] += 1;
          if (chosen.has(i)) continue;
          const got = this._place(placed, i, days, after, how);
          if (got) {
            placed.push(got); chosen.set(i, v); taken[a] += 1; progress = true;
            break;
          }
          if (reads.length < P.MAX_READ && (v.angle !== "support" || v.conf >= 0.7) && !this._onDays(i, days)) {
            reads.push(i); chosen.set(i, v); taken[a] += 1; progress = true;
            break;
          }
        }
      }
    }
    // a quota no talk of that group could fill goes to the next talks that fit the day
    for (const a of groups) {
      while (chosen.size < n && cursor[a] < by[a].length) {
        const [, , i, v] = by[a][cursor[a]];
        cursor[a] += 1;
        if (chosen.has(i)) continue;
        const got = this._place(placed, i, days, after, how);
        if (got) { placed.push(got); chosen.set(i, v); }
      }
    }
    return [placed, reads, chosen];
  }

  _route(placed, reads, chosen, now = null, heard = []) {
    placed = sortedBy(placed, (p) => [p.start.ms, p.i]);
    const nodes = [];
    for (const [k, p] of placed.entries()) {
      const nd = this._node(p.i, chosen.get(p.i), p.slot);
      const t = hhmm(p.start.iso());
      Object.assign(nd, { stop: k + 1, read: false, visit_start: p.start.iso(), visit_end: p.end.iso(), time: t,
                          line: `${t} · ${nd.where}` });
      nodes.push(nd);
    }
    for (const i of reads) {
      const nd = this._node(i, chosen.get(i));
      const day = (nd.day_label || "").split(" ")[0];
      Object.assign(nd, { stop: null, read: true, visit_start: null, visit_end: null,
                          line: [day, nd.where, "read"].filter(Boolean).join(" · ") });
      nodes.push(nd);
    }
    const hs = new Set(heard);
    let found = false;
    for (const nd of nodes) {
      if (hs.has(nd.id)) nd.state = "heard";
      else if (nd.read) nd.state = "read";
      else if (now !== null && T(nd.visit_end).ms <= now.ms) nd.state = "ended";
      else if (!found) { nd.state = "next"; found = true; }
      else nd.state = "upcoming";
    }
    for (const a of ANGLES) {
      const mine = [...nodes.entries()].filter(([, nd]) => nd.angle === a);
      const show = sortedBy(mine, ([k, nd]) => [nd.state !== "next", -nd.confidence, k]).slice(0, MAP_CAP);
      const ids = new Set(show.map(([, nd]) => nd.id));
      for (const [, nd] of mine) nd.bundled = !ids.has(nd.id);
    }
    return nodes;
  }

  // the answer card over a question's mixes (v7): counts and one line read off them, never a verdict
  static _answer(nodes) {
    const c = new Map();
    for (const nd of nodes) c.set(nd.mix.tag, (c.get(nd.mix.tag) || 0) + 1);
    const counts = Object.fromEntries(MIXES.map(([t]) => [t, c.get(t) || 0]));
    const a = counts.agree, d = counts.depends;
    let line;
    if (a > d) line = `By count, mostly yes. ${d} talk${d === 1 ? " shows" : "s show"} when it doesn't hold.`;
    else if (d > a) line = "By count, it depends. Many results hold only sometimes.";
    else if (a === 0) line = HEAD_ON_NONE;
    else line = "By count, split between yes and it depends.";
    const n = Object.values(counts).reduce((x, y) => x + y, 0);
    return { counts, total: n, line, note: ANSWER_NOTE(n) };
  }

  static _bundles(nodes) {
    const out = {};
    for (const a of ANGLES) {
      const ids = nodes.filter((nd) => nd.angle === a && nd.bundled).map((nd) => nd.id);
      if (ids.length) out[a] = { count: ids.length, label: `+${ids.length}`, text: `${ids.length} more`, ids };
    }
    return out;
  }

  _nextCard(nodes, stepFree = false) {
    const k = nodes.findIndex((nd) => nd.state === "next");
    if (k < 0) return null;
    const cur = nodes[k];
    let walk = null;
    const prev = k > 0 && nodes[k - 1].stop ? nodes[k - 1] : null;
    if (prev) {
      const w = this.arc._walk(prev.room, cur.room, stepFree);
      if (w) {
        walk = w.min === 0 ? "Same room" : `${w.min}–${w.max} min walk from ${prev.where}`;
        if (stepFree && w.min && w.via !== "same level") walk += " · elevator";
      }
    }
    const place = cur.badge === "POSTER" || cur.badge === "DEMO" ? cur.where : (cur.room || "").split(" - ").pop();
    return { id: cur.id, label: cur.label, title: cur.title, angle: cur.angle, symbol: cur.symbol,
             line: `Next · ${cur.time} · ${place}`, walk };
  }

  async arcScreen(req) {
    const t0 = performance.now();
    const typed = await this.question(req.question || req.text);
    const [q, asked] = await this._asRelation(typed, req);
    const formats = this._formats(req);
    const types = this._types(formats);
    const now = this._nowOf(req);
    const days = this._days(req, now);
    let [judged, pool, score] = await this._judged(q, types);
    if (asked) judged = judged.concat(await this._topicFill(asked, types, judged, days));
    // an author's Arc from their own paper ("mine"): their own talks are not stops
    const mine = new Set(this._ids(req.mine, "mine"));
    if (mine.size) judged = judged.filter(([i]) => !mine.has(this.arc._canon(i)));
    const picked = req.chips;
    let prefer = [];
    if (truthy(picked)) {
      if (!Array.isArray(picked)) throw new InputError('chips must be a list of chip ids from the "angles" screen');
      const chips = this._chips(judged);
      for (const a of ANGLES) for (const c of chips[a]) if (picked.includes(c.id)) prefer = prefer.concat(c.ids);
    }
    // a question from a corner's shelf note (12/2): its talks go in first, each where the note put it
    const note = this._libNote(typed.text);
    if (note) {
      const lv = [];
      for (const e of note.evidence) {
        const i = this.pos.get(e.id);
        if (i === undefined || !this.aliveSet.has(i) || !types.has(this.items[i].type) || mine.has(this.arc._canon(i))) continue;
        lv.push([i, this._libVerdict(i, q, e.stance, e.why)]);
      }
      const have = new Set(lv.map(([i]) => i));
      judged = lv.concat(judged.filter(([i]) => !have.has(i)));
      prefer = prefer.concat(lv.map(([i]) => i));
    }
    const st = req.state || {};
    const overrides = new Map();
    for (const x of st.added || []) {
      if (x !== null && typeof x === "object" && truthy(x.angle)) overrides.set(this._ids([x], "state.added")[0], pyStr(x.angle));
    }
    const keep = [...this._ids(st.locked, "state.locked"), ...this._ids(st.added, "state.added")]
      .map((i) => [i, this._angle(i, q, overrides.get(i))]);
    const warn = await this._warning(typed, types);
    let tribe = asked ? await this._tribeOf(asked, types, warn !== null) : this._tribe(score, pool, typed.text, warn !== null, typed.V);
    // an Arc from one's own paper (12/3): the paper's own tribe in the library, not the question's vote
    const mineIds = this._ids(req.mine, "mine");
    if (mineIds.length && this.library) tribe = this._paperShelf(mineIds[0]).tribe || tribe;
    // rings (11/29): Answers, Angles, Wildcards; the Wildcards also from other tribes
    const rings = req.view === "rings";
    if (rings && q.kind === "relation") {
      judged = judged.concat(this._wildcards(q, pool, [...new Set([...judged.map(([i]) => i), ...mine])], P.WILD_K, tribe));
    }
    // (12/3) the rings are not filled up with talks the engine is unsure of: at most RING_MIN_CONF,
    // the app hides them anyway, so the Arc has fewer stops and the counts say what is shown
    if (rings && !asked) judged = judged.filter(([, v]) => (v.conf || 0) > P.RING_MIN_CONF || v.lib_why);
    const [placed, reads, chosen] = this._build(q, judged, req, days, keep, prefer, rings);
    const heard = this._ids(st.heard, "state.heard").map((i) => this.items[i].id);
    const nodes = this._route(placed, reads, chosen, now, heard);
    const counts = new Counter();
    for (const nd of nodes) counts.add(nd.angle);
    let nAll = 0, nDay = 0;
    for (const i of this.aliveSet) {
      if (!types.has(this.items[i].type)) continue;
      nAll += 1;
      if (this._onDays(i, days)) nDay += 1;
    }
    const close = Math.min(P.JUDGE_N, pool.filter((i) => this._onDays(i, days)).length);
    const nStops = nodes.filter((nd) => nd.stop).length;
    const steps = [
      { key: "on_day", n: nDay, text: `${nDay} on ${days.map((d) => dayLabel(d).split(" ")[0]).join(", ")}` },
      { key: "close", n: close, text: `${close} close to your question` },
      { key: "angles", n: judged.length, text: `${judged.length} read for their angle` },
      { key: "tribe", n: null, text: tribe ? `You're in ${tribe.name} ${tribe.symbol}` : "" },
      { key: "fit", n: nStops, text: `${nStops} stops that fit your day` },
    ];
    const empty = {};
    for (const a of ANGLES) if (!counts.count(a)) empty[a] = a === "challenge" ? NO_CHALLENGE : null;
    return {
      question: q.text, asked: asked !== q.text ? asked : null, parsed: { x: q.x, y: q.y, direction: q.dir, context: q.ctx },
      // what was typed is not English or not something CHI covers: the stops are then a guess
      warning: warn,
      tribe, days, formats, loading: { text: `Reading ${nAll.toLocaleString("en-US")} talks for you`, n: nAll },
      counts: Object.fromEntries(ANGLES.map((a) => [a, counts.count(a)])),
      summary_line: `${nodes.length} stops · ` + ANGLES.map((a) => `${counts.count(a)} ${a}`).join(" · "),
      nodes, next: this._nextCard(nodes, this._how(req).step_free), bundles: Angles._bundles(nodes),
      walk: this._how(req).walk, steps, help: HELP, help_note: HELP_NOTE,
      empty, available: this._counts(judged),
      ...(rings ? { view: "rings", rings: Angles._ringGroups(nodes), ...this._mixes(q, judged, chosen, nodes),
                    answer: Angles._answer(nodes) } : {}),
      data_version: this.version,
      latency_ms: pyRound(performance.now() - t0, 1),
    };
  }

  // -- 15 Edit -----------------------------------------------------------------------------
  async edit(req) {
    const q = await this._arcQuestion(req, true);
    const types = this._types(this._formats(req));
    const [judged, pool, score] = await this._judged(q, types);
    const now = this._nowOf(req);
    const days = this._days(req, now);
    const nodes = this._ids(req.nodes, "nodes");
    const tapped = req.node !== undefined && req.node !== null ? this._ids([req.node], "node")[0] : null;
    const add = req.add ?? null;
    if (add !== null && !ANGLES.includes(add)) throw new InputError(`add must be one of ${ANGLES.join(", ")}`);
    let angle, mode;
    if (tapped !== null) {
      const v0 = new Map(judged).get(tapped) || this.judge(tapped, q);
      angle = (v0 || {}).angle || "reframe";
      mode = "swap";
    } else {
      angle = add || "support";
      mode = "add";
    }
    let flt = (truthy(req.filter) ? pyStr(req.filter) : "angle").toLowerCase();
    if (ANGLES.includes(flt)) { angle = flt; flt = "angle"; }
    if (!["angle", "debut", "wildcard"].includes(flt)) throw new InputError(`filter must be one of angle, debut, wildcard, ${ANGLES.join(", ")}`);
    const how = this._how(req);
    const placed = [];
    for (const i of nodes) {
      if (i === tapped) continue;
      const got = this._place(placed, i, days, null, how);
      if (got) placed.push(got);
    }
    const k = truthy(req.k) ? pyInt(req.k) : EDIT_K;
    let cand;
    if (truthy(req.search)) {
      const sc = await this._rank(pyStr(req.search));
      cand = [];
      for (const i of argsortDesc(sc)) {
        if (this.aliveSet.has(i) && types.has(this.items[i].type) && !nodes.includes(i)) {
          cand.push([i, this.judge(i, q)]);
          if (cand.length === k) break;
        }
      }
    } else if (flt === "debut") {
      cand = judged.filter(([i]) => !nodes.includes(i) && (this.info.get(i) || {}).first_debut).slice(0, k);
    } else if (flt === "wildcard") {
      cand = this._wildcards(q, pool, nodes, k, await this._tribeOf((await this.question(req.question)).text, types));
    } else {
      cand = judged.filter(([i, v]) => v.angle === angle && !nodes.includes(i)).slice(0, k);
    }
    let cards = cand.map(([i, v]) => this._editCard(i, v, placed, days));
    if (flt === "wildcard" && !truthy(req.search)) {
      cand.forEach(([i], j) => { cards[j].reason = `From ${this.tribes[this.info.get(i).tribe].name}, outside your usual neighbourhood.`; });
    }
    cards = sortedBy(cards, (c) => !c.on_days);
    return { question: q.text, mode, title: mode === "swap" ? "Swap" : "Add",
             node: tapped !== null ? this.items[tapped].id : null, angle, filter: truthy(req.search) ? "search" : flt,
             filters: [{ key: angle, label: ANGLE_NAME[angle], symbol: SYMBOL[angle] },
                       { key: "debut", label: "First CHI paper", symbol: "✦" },
                       { key: "wildcard", label: "Wildcard", symbol: "⤨" }],
             cards, available: this._counts(judged.filter(([i]) => !nodes.includes(i))) };
  }

  _editCard(i, v, placed, days) {
    const slots = (this.arc.slots.get(i) || []).filter((s) => s.start);
    const slot = slots.find((s) => days.includes(s.start.slice(0, 10))) || (slots.length ? slots[0] : null);
    const c = this._lite(i, v, slot);
    if (v === null) Object.assign(c, { angle: null, note: "Not about your question; choose where it sits." });
    let clash = null;
    const on = Boolean(slot && days.includes(slot.start.slice(0, 10)));
    if (on && !this.arc._fit(placed, i, slot, P.GAP_MIN, false)) {
      const [a, b] = this.arc._interval(i, slot);
      const name = (p) => (this.info.get(p.i) || {}).label || this.items[p.i].title;
      const hit = placed.find((p) => p.start.ms < b.ms && a.ms < p.end.ms) || null;
      if (hit) clash = { id: this.items[hit.i].id, text: `Same time as ${name(hit)}` };
      else if (!placed.length) clash = { id: null, text: "Too short to visit" };
      else {
        const gap = (p) => Math.min(Math.abs(a.ms - p.end.ms), Math.abs(p.start.ms - b.ms)) / 1000;
        const near = minBy(placed, (p) => [gap(p), p.start.ms]);
        const after = near.end.ms <= a.ms;
        clash = { id: this.items[near.i].id, text: `${after ? "Right after" : "Right before"} ${name(near)}` };
      }
    }
    const head = [(c.day_label || "").split(" ")[0], slot && slot.est_start ? hhmm(slot.est_start) : ""].filter(Boolean).join(" ");
    Object.assign(c, { line: [head, this._where(slot, c.badge)].filter(Boolean).join(" · "), on_days: on, clash });
    return c;
  }

  _lite(i, v, slot = null) {
    const c = this.arc._card(i, slot);
    const info = this.info.get(i) || {};
    const out = { id: c.id, title: c.title, badge: c.badge, label: info.label || "", day_label: c.day_label ?? null,
                  time: c.time ?? null, room: c.room ?? null, debut: Boolean(info.first_debut),
                  first_author: this._firstAuthor(i) };
    if (v) {
      Object.assign(out, { angle: v.angle, symbol: SYMBOL[v.angle], subtype: v.subtype, subtype_label: SUBTYPE[v.subtype],
                           confidence: v.conf, why: this._why(i, v).text, ...this._ring(i, v) });
    }
    return out;
  }

  _wildcards(q, pool, nodes, k, mine) {
    const mtk = this.tribes.findIndex((t) => mine && t.name === mine.name);
    const mt = mtk < 0 ? null : mtk;
    const out = [];
    for (const i of pool.slice(P.JUDGE_N)) {
      const info = this.info.get(i);
      if (nodes.includes(i) || !info || info.tribe === mt) continue;
      const v = this.judge(i, q);
      if (v && v.angle !== "challenge") {
        // picked for its other tribe: a Wildcard, whatever its verdict
        out.push([i, this._evidence(i, q, { ...v, wild: true })]);
        if (out.length === k) break;
      }
    }
    return out;
  }

  // -- 14 talk detail ------------------------------------------------------------------------
  // -- 12b hold a stop -----------------------------------------------------------------------
  async hold(req) {
    const q = await this._arcQuestion(req, true);
    const types = this._types(this._formats(req));
    const [judged, pool0] = await this._judged(q, types);
    const pool = pool0.filter((i) => types.has(this.items[i].type));
    const now = this._nowOf(req);
    const days = this._days(req, now);
    const how = this._how(req);
    const nodes = this._ids(req.nodes, "nodes");
    if (req.node === undefined || req.node === null) throw new InputError("hold needs the held node's id");
    const held = this._ids([req.node], "node")[0];
    const angle = req.angle || ((new Map(judged).get(held) || this.judge(held, q) || {}).angle || "reframe");
    if (!ANGLES.includes(angle)) throw new InputError(`angle must be one of ${ANGLES.join(", ")}`);
    const placed = [];
    for (const i of nodes) {
      if (i !== held) {
        const got = this._place(placed, i, days, null, how);
        if (got) placed.push(got);
      }
    }
    const mine = this._place([], held, days, null, how);
    const seen = new Set(judged.map(([i]) => i));
    const more = pool.slice(P.JUDGE_N, P.JUDGE_N + P.HOLD_MORE).filter((i) => !seen.has(i)).map((i) => [i, this.judge(i, q)]);
    let cands = [];
    judged.concat(more.filter(([, v]) => v)).forEach(([i, v], r) => {
      if (v.angle !== angle || nodes.includes(i)) return;
      // the talk's slot nearest the held stop that still fits the day
      let best = null;
      for (const sl of this.arc.slots.get(i) || []) {
        if (!sl.start || (days && !days.includes(sl.start.slice(0, 10)))) continue;
        const got = this.arc._fit(placed, i, sl, how.gap, how.step_free);
        if (got) {
          const gap = mine ? Math.abs(got[0].ms - mine.start.ms) / 1000 : 0.0;
          if (best === null || gap < best[0]) best = [gap, { i, slot: sl, start: got[0], end: got[1], kind: "pick" }];
        }
      }
      if (best && best[0] <= P.HOLD_WIN * 60) cands.push([best[0], r, i, v, best[1]]);
    });
    cands = sortedBy(cands, (t) => [t[0], t[1]]);
    const cards = [];
    for (const [, , i, v, got] of cands.slice(0, truthy(req.k) ? pyInt(req.k) : P.HOLD_K)) {
      const c = this._lite(i, v, got.slot);
      const before = placed.filter((p) => p.end.ms <= got.start.ms);
      const prev = before.length ? maxBy(before, (p) => [p.end.ms, p.i]) : null;
      const w = prev ? this.arc._walk(prev.slot.room, got.slot.room, how.step_free) : null;
      const walk = !w ? null : w.min === 0 ? "stay" : `${w.min}–${w.max} min walk`;
      const place = this._where(got.slot, c.badge).replace(/^Rm /, "");
      const t = hhmm(got.start.iso());
      Object.assign(c, { time: t, place, walk, line: `${place} · ~${t}` });
      cards.push(c);
    }
    const n = cards.length;
    const keep = { 1: "It keeps", 2: "Both keep", 3: "All three keep" }[n] || `All ${n} keep`;
    return { question: q.text, node: this.items[held].id, angle, cards,
             text: n ? `Release on a talk to swap. ${keep} this ${ANGLE_NAME[angle].slice(0, -1)}.`
               : "Nothing else with this angle fits here." };
  }

  // -- 14b-14d questions to the authors ------------------------------------------------------
  async questions(req) {
    const i = this.arc._itemById(req.id);
    const raw = req.questions || [];
    if (!Array.isArray(raw)) throw new InputError("questions must be a list of strings");
    const texts = raw.map((x) => pyStr(x !== null && typeof x === "object" ? x.text : x).trim());
    // sums in order, as in Python
    const unit = (v) => {
      let s = 0;
      for (const x of v) s += x * x;
      const n = Math.max(Math.sqrt(s), 1e-9);
      return Float64Array.from(v, (x) => x / n);
    };
    const emb = async (t) => unit(Float64Array.from(await this.arc._embed(t)));
    const vecs = [];
    for (const t of texts) vecs.push(await emb(t));
    const cos = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) s += a[k] * b[k]; return pyRound(s, 4); };
    const themes = [];
    vecs.forEach((v, k) => {
      let best = null, bc = P.THEME_COS;
      for (const t of themes) {
        const c = cos(v, unit(t.sum));
        if (c >= bc) { best = t; bc = c; }
      }
      if (best === null) themes.push({ members: [k], sum: Float64Array.from(v) });
      else {
        best.members.push(k);
        best.sum = best.sum.map((x, j) => x + v[j]);
      }
    });
    const absset = this._absset(i);
    const absSorted = [...absset].sort();
    const info = this.info.get(i) || { cards: [] };
    const surface = surfaceOf(texts);
    const words = texts.map((t) => unique(content(t)[0]).filter((w) => !PEOPLE.has(w) && !PEOPLE.has(w + "s")
      && !STOPW.has(w) && !PLAIN.has(w)));
    // a word in most questions is the talk itself ("robot"), not a theme
    const common = new Counter();
    for (const ws of words) common.update(ws);
    const subject = new Set([...common].filter(([, n]) => texts.length >= 4 && n >= 0.6 * texts.length).map(([w]) => w));
    let outT = [];
    for (const t of themes) {
      const cen = unit(t.sum);
      const rep = maxBy(t.members, (k) => [cos(vecs[k], cen), -k]);
      const first = new Map();
      for (const k of t.members) for (const w of words[k]) if (!first.has(w)) first.set(w, first.size);
      const nIn = new Counter();
      for (const k of t.members) nIn.update(words[k]);
      const top = sortedBy([...first.keys()].filter((w) => !subject.has(w)),
        (w) => [-(nIn.count(w) + (absSorted.some((x) => same(w, x)) ? 0.5 : 0.0)), first.get(w)]);
      const label = top.length ? show(top.slice(0, 2).map((w) => surface.get(w) || w).join(" · ")) : texts[rep];
      outT.push({ label: label.slice(0, 1).toUpperCase() + label.slice(1), n: t.members.length, members: t.members, rep });
    }
    outT = sortedBy(outT, (t) => [-t.n, t.members[0]]);
    const out = { id: this.items[i].id, title: this.items[i].title, n: texts.length, themes: outT,
                  line: `${texts.length} questions, ${outT.length} theme${outT.length !== 1 ? "s" : ""}.` };
    const nw = pyStr(req.new || "").trim();
    if (nw) {
      const v = await emb(nw);
      const close = sortedBy(vecs.map((w, k) => [cos(v, w), k]), (t) => [-t[0], t[1]]);
      out.close = close.filter(([c]) => c >= P.CLOSE_COS).map(([c, k]) => ({ k, sim: c })).slice(0, 10);
      const joins = themes.map((t, n) => [cos(v, unit(t.sum)), n]);
      const [jc, jn] = joins.length ? maxBy(joins, (t) => [t[0], -t[1]]) : [0.0, null];
      out.joins = jn !== null && jc >= P.THEME_COS ? outT.findIndex((t) => t.members === themes[jn].members) : null;
      // the abstract's word for each word of the question it shares ("delegate" -> "delegation")
      // only the talk's key words: its title and its findings
      const it = this.items[i];
      const key = new Set(findW(it.title.toLowerCase()).map(lemma));
      for (const c of info.cards) for (const pp of [c.f, c.o]) if (pp >= 0) for (const w of this.ptoks[pp]) key.add(w);
      const asurf = surfaceOf([it.title, it.abstract]);
      const mineS = surfaceOf([nw]);
      const terms = [];
      for (const w of content(nw)[0]) {
        if (PEOPLE.has(w) || PEOPLE.has(w + "s") || STOPW.has(w) || PLAIN.has(w) || subject.has(w)) continue;
        const x = absSorted.find((x) => key.has(x) && !STOPW.has(x) && same(w, x));
        if (x && !terms.some((t) => t.key === x)) terms.push({ key: x, word: show(mineS.get(w) || w), abstract: show(asurf.get(x) || x) });
      }
      out.terms = terms.slice(0, 2);
    }
    return out;
  }

  async node(req) {
    const q = await this._arcQuestion(req);
    const i = this.arc._itemById(req.id);
    const v = this._angle(i, q, req.angle ?? null);
    const out = this._node(i, v);
    const it = this.items[i];
    const info = this.info.get(i) || {};
    const deb = info.debut || new Set();
    const authors = it.authors.map((a, k) => {
      const af = a.affiliations.length ? a.affiliations[0] : {};
      const others = this.arc._appearances(a.name).filter((x) => x.id !== it.id);
      return { name: a.name, institution: af.institution ?? "", country: af.country ?? "", debut: deb.has(k),
               badge: deb.has(k) ? "First CHI paper" : null,
               also_here: others.slice(0, 3).map((x) => ({ id: x.id, kind: x.kind, title: x.title,
                                                           line: `${x.day_label} · ${x.time} · ${x.room}` })) };
    });
    const slots = this.arc.slots.get(i) || [];
    const s = slots.length ? slots[0] : null;
    let when = null;
    if (s && s.start) {
      const place = out.badge === "POSTER" || out.badge === "DEMO" ? this._where(s, out.badge) : s.room.split(" - ").pop();
      when = `${dayLabel(s.start.slice(0, 10)).split(" ")[0]} ${hhmm(s.est_start)} · ${place}`;
    }
    const seeds = (this.arc.summaries.get(it.id) || {}).questions || [];
    Object.assign(out, {
      why_label: `WHY IT ${ANGLE_NAME[v.angle].toUpperCase()}`,
      format_label: FORMAT_LABEL[out.badge] ?? out.type,
      when_line: when, first_author: authors.length ? authors[0] : null,
      authors, abstract: it.abstract,
      session: !s ? null : {
        name: s.session, day_label: s.start ? dayLabel(s.start.slice(0, 10)) : null,
        time: s.est_start ? (s.est_end !== s.end ? "~" : "") + hhmm(s.est_start) : null,
        room: s.room, order: s.order ?? null, of: s.of ?? null, chairs: s.chairs || [],
      },
      questions: seeds.map((x) => ({ text: x, votes: 0, seed: true })),
      questions_note: "Starter questions written offline from the abstract. Posting and votes are the app's Q&A service, not this model.",
      help: HELP[v.angle],
    });
    return out;
  }

  // -- 18 / 19 shared, 13 list ----------------------------------------------------------------
  // a talk's angle, or the one the user gave it in 15 Edit, so that the map, the list,
  // the detail and a shared link all show the same angle
  _angle(i, q, user = null) {
    const v = (q.kind === "relation" ? this.judge(i, q) : null) || this._evidence(i, q, RELATED());
    if (!ANGLES.includes(user) || user === v.angle) return v;
    return { angle: user, subtype: user === "reframe" ? "related" : (user === "support" ? "evidence" : "opposite"),
             conf: v.conf, card: v.card ?? null, caveat: null, by_user: true };
  }

  // {"<talk id>": angle} the user set by hand (sent with shared links, the list, the detail)
  _userAngles(req) {
    const m = truthy(req.angles) ? req.angles : {};
    if (typeof m !== "object" || Array.isArray(m)) throw new InputError("angles must map talk ids to support, reframe or challenge");
    return new Map(Object.entries(m).map(([k, a]) => [this._ids([k], "angles")[0], pyStr(a)]));
  }

  _plainRoute(q, ids, now, heard = [], user = new Map()) {
    const chosen = new Map(), placed = [], reads = [];
    for (const i of ids) {
      chosen.set(i, this._angle(i, q, user.has(i) ? user.get(i) : null));
      const s = (this.arc.slots.get(i) || [null])[0] || null;
      if (s && s.start) {
        const [a, b, flexible] = this.arc._interval(i, s);
        placed.push({ i, slot: s, start: a, end: flexible ? a.plus(VISIT_MIN) : b, kind: "pick" });
      } else reads.push(i);
    }
    return this._route(placed, reads, chosen, now, heard);
  }

  async _pool20(text) {
    const score = await this._rank(text);
    return [score, argsortDesc(score).filter((i) => this.aliveSet.has(i)).slice(0, 20)];
  }

  async shared(req) {
    const q = await this._arcQuestion(req);
    const ids = this._ids(req.ids, "ids");
    if (!ids.length) throw new InputError("shared needs the Arc's talk ids");
    const now = this._nowOf(req);
    const nodes = this._plainRoute(q, ids, now, [], this._userAngles(req));
    for (const nd of nodes) { nd.keep = nd.state !== "ended"; nd.locked = nd.state === "ended"; }
    const ahead = nodes.filter((nd) => nd.state === "next" || nd.state === "upcoming");
    let line = null;
    if (now !== null) {
      const f = ahead.length ? ahead[0] : null;
      line = `It's ${now.hhmm()} · ${ahead.length} of ${nodes.length} stops still ahead` + (f ? ` · first one ${f.time}, ${f.where}` : "");
    }
    const counts = new Counter();
    for (const nd of nodes) counts.add(nd.angle);
    const nKeep = nodes.filter((nd) => nd.keep).length;
    return { question: q.text, shared: true, label: "Shared Arc", tribe: await this._tribeOf((await this.question(req.question)).text), nodes,
             counts: Object.fromEntries(ANGLES.map((a) => [a, counts.count(a)])), line,
             pick: { headline: "Pick what to keep.", legend: ["Keep", "Skip", "Ended"], button: `Add ${nKeep} to my Arcs`, keep: nKeep },
             result: "A new Arc with the sender's question (Q12).", data_version: this.version,
             note: "Your question and talks only. Never your name." };
  }

  async summary(req) {
    const q = await this._arcQuestion(req);
    const ids = this._ids(req.ids, "ids");
    const hsrc = (req.state || {}).heard;
    const heard = this._ids(truthy(hsrc) ? hsrc : req.heard, "heard").map((i) => this.items[i].id);
    const nodes = this._plainRoute(q, ids, this._nowOf(req), heard, this._userAngles(req));
    const pre = { heard: "Heard", next: "Next", ended: "Missed", upcoming: "", read: "" };
    const groups = { support: [], reframe: [], challenge: [] };
    for (const nd of nodes) {
      groups[nd.angle].push({ id: nd.id, title: nd.title, badge: nd.badge, label: nd.label, state: nd.state,
                              line: [pre[nd.state], nd.line].filter(Boolean).join(" · "), doi: nd.doi, why: nd.why.text });
    }
    const md = [`# ${q.text}`, ""], bib = [];
    for (const a of ANGLES) {
      if (!groups[a].length) continue;
      md.push(`## ${ANGLE_NAME[a]} ${SYMBOL[a]}`);
      for (const g of groups[a]) {
        md.push(`- ${g.title}. CHI 2026. ${g.doi}`);
        const key = g.title.toLowerCase().split(/\s+/).filter(Boolean)[0].replace(/[^a-z]/g, "") + String(g.id);
        bib.push(`@inproceedings{${key},\n  title = {${g.title}},\n  booktitle = {Proceedings of the CHI Conference on Human Factors in Computing Systems},\n`
          + `  year = {2026},\n  doi = {${(g.doi || "").replace("https://doi.org/", "")}}\n}`);
      }
      md.push("");
    }
    const out = { question: q.text,
                  groups: ANGLES.map((a) => ({ key: a, name: ANGLE_NAME[a], symbol: SYMBOL[a], count: groups[a].length, items: groups[a] })),
                  counts: Object.fromEntries(ANGLES.map((a) => [a, groups[a].length])),
                  heard: nodes.filter((nd) => nd.state === "heard").length,
                  reading_list: { markdown: md.join("\n").trim(), bibtex: bib.join("\n\n") }, open: null };
    if (!groups.challenge.length) {
      out.open = { text: NO_CHALLENGE.en,
                   follow_up: q.kind === "relation" ? `When does ${q.x} not ${q.dir === "-" ? "reduce" : "raise"} ${q.y || "it"}?` : null };
    }
    return out;
  }

  // -- 20 / 21 home ------------------------------------------------------------------------
  async home(req) {
    const arcs = truthy(req.arcs) ? req.arcs : [];
    if (!Array.isArray(arcs)) throw new InputError('arcs must be a list of {"question", "ids", "heard"}');
    const now = this._nowOf(req);
    const today = this._today(now);
    const out = [];
    for (const [k, a] of arcs.entries()) {
      if (a === null || typeof a !== "object" || Array.isArray(a) || !truthy(a.question)) throw new InputError(`arcs[${k}] needs a question`);
      const q = await this.question(a.question);
      const ids = this._ids(a.ids, `arcs[${k}].ids`);
      const heard = new Set(this._ids(a.heard, `arcs[${k}].heard`));
      const [score, pool] = await this._pool20(q.text);
      const tr = this._tribe(score, pool);
      const days = [...new Set(ids.flatMap((i) => (this.arc.slots.get(i) || []).slice(0, 1).filter((s) => s.start).map((s) => s.start.slice(0, 10))))].sort();
      const label = (d) => dayLabel(d).split(" ")[0];
      let when;
      const later = days.filter((d) => d > today);
      const allHeard = ids.length && ids.every((i) => heard.has(i));
      if (allHeard) when = `${label(days.length ? days[days.length - 1] : today)} · all heard`;
      else if (days.includes(today)) when = "Today";
      else when = later.length ? label(later[0]) : (days.length ? label(days[days.length - 1]) : "");
      // 20: Today / This week / After CHI (all heard, or its days are over)
      const tab = days.includes(today) && !allHeard ? "today" : later.length || days.includes(today) ? "week" : "after";
      out.push({ question: q.text, tribe: tr ? { name: tr.name, symbol: tr.symbol, shape: tr.shape, color: tr.color } : null,
                 when, tab, talks: ids.length, heard: ids.filter((i) => heard.has(i)).length });
    }
    return { title: "My Arcs", arcs: out, empty: out.length ? null : { text: "Start with one question.", button: "New Arc" },
             buttons: ["New Arc", "CHI 101"] };
  }

  // -- meta --------------------------------------------------------------------------------
  async meta() {
    return { tribes: this.tribes, angles: ANGLES.map((a) => ({ key: a, name: ANGLE_NAME[a], symbol: SYMBOL[a], help: HELP[a] })),
             help_note: HELP_NOTE, subtypes: SUBTYPE,
             formats: Object.entries(FORMATS).map(([k, v]) => ({ key: k, types: v, default: DEFAULT_FORMATS.includes(k) })),
             when: ["today", "tomorrow", "week"],
             days: this.arc.days.map((d) => ({ day: d, label: dayLabel(d) })), data_version: this.version };
  }

  // -- "Did you submit a paper?" ----------------------------------------------------
  // everyone on a CHI 2026 talk, by name: [key words, name, affiliation, items]
  _authors() {
    if (!this._authorIx) {
      const by = new Map();
      for (const i of [...this.aliveSet].sort((a, b) => a - b)) {
        for (const a of this.items[i].authors || []) {
          const name = pyStr(a.name || "").split(/\s+/).filter(Boolean).join(" ");
          if (!name) continue;
          const key = name.toLowerCase();
          if (!by.has(key)) {
            const f = (a.affiliations || []).find((x) => x.institution);
            by.set(key, [fold(name).split(" ").filter(Boolean), name, f ? f.institution : "", []]);
          }
          const c = this.arc._canon(i);
          if (!by.get(key)[3].includes(c)) by.get(key)[3].push(c);
        }
      }
      this._authorIx = [...by.values()].sort((a, b) => cmpStr(a[1].toLowerCase(), b[1].toLowerCase()));
    }
    return this._authorIx;
  }

  // what one paper found, asked the way an attendee would, each side named two steps
  // broader where the cards know how ("StepQuest" -> "health technology"): first its results
  // with a direction ("Does X increase Y?"), then its other results ("How does X affect Y?"),
  // then what the talk is about overall, until MINE_Q
  async _paperQuestions(i) {
    const info = this.info.get(i) || { cards: [], val: new Map(), up: new Map(), about: { f: [], o: [] } };
    const broad = (p) => {
      const u = info.up.get(p);
      for (const lv of [1, 0]) if (u && u[lv] && u[lv].length) return this.phrases[u[lv][0]];
      return this.phrases[p];
    };
    const cands = [];
    for (const directed of [true, false]) {
      info.cards.forEach((c, k) => {
        const v = info.val.get(k);
        if (c.st !== "result" || (v !== undefined && v[1] !== 1)) return;
        if (directed !== (c.e === "increase" || c.e === "decrease")) return;
        const f = broad(c.f), o = broad(c.o);
        if (f === o) return;
        const text = directed ? `Does ${f} ${c.e === "increase" ? "increase" : "reduce"} ${o}?` : `How does ${f} affect ${o}?`;
        cands.push([text, this._sentence(i, c)]);
      });
    }
    const ab = info.about;
    if (ab.f.length && ab.o.length) cands.push([`How does ${this.phrases[ab.f[0]]} affect ${this.phrases[ab.o[0]]}?`, null]);
    const out = [], seen = new Set();
    for (const [text, sent] of cands) {
      if (seen.has(text.toLowerCase()) || (await this.question(text, false)).kind !== "relation") continue;
      seen.add(text.toLowerCase());
      out.push({ question: text, sentence: sent });
      if (out.length === P.MINE_Q) break;
    }
    return out;
  }

  // {"name": "..."}: the CHI 2026 authors whose names start that way, with their talks.
  // {"paper": id}: questions from that paper's results; its Arc is then the "arc" screen
  // with one of them and "mine": [the author's talk ids]
  async mine(req) {
    if (req.paper !== undefined && req.paper !== null) {
      const i = this._ids([req.paper], "paper")[0];
      const it = this.items[i];
      const out = { paper: { id: it.id, title: it.title, type: it.type }, questions: await this._paperQuestions(i) };
      return this.library ? Object.assign(out, this._paperShelf(i)) : out;
    }
    const typed = fold(truthy(req.name) ? pyStr(req.name) : "").split(" ").filter(Boolean);
    if (!typed.length || typed.reduce((n, w) => n + w.length, 0) < 2) throw new InputError("name must have at least 2 letters");
    const hits = this._authors().filter((a) => typed.every((t) => a[0].some((w) => w.startsWith(t))));
    const exact = (a) => (a[0].length === typed.length && a[0].every((w, k) => w === typed[k]) ? 0 : 1);
    hits.sort((a, b) => (exact(a) - exact(b)) || cmpStr(a[1].toLowerCase(), b[1].toLowerCase()));
    return { authors: hits.slice(0, P.MINE_K).map(([, n, af, items]) => ({ name: n, affiliation: af,
               talks: items.map((i) => ({ id: this.items[i].id, title: this.items[i].title, type: this.items[i].type })) })),
             more: Math.max(0, hits.length - P.MINE_K) };
  }

  // the two sections (tribes) the first LIB_TOP talks vote for most, for the person to pick one
  // (12/3): each with its votes, share and busiest corner; close when the second has at least
  // TRIBE_ALSO of the first's votes
  _libNeighbourhoods(score, idx) {
    const v = new Map(), w = new Map();
    for (const i of idx.slice(0, P.LIB_TOP)) {
      const lb = this.libOf.get(i);
      if (!lb) continue;
      v.set(lb[0], (v.get(lb[0]) || 0) + 1);
      w.set(lb[0], (w.get(lb[0]) || 0) + score[i]);
      if (lb[1] !== null && lb[1] !== undefined) v.set(lb[1], (v.get(lb[1]) || 0) + P.LIB_SUB);
    }
    const s = sortedBy([...v.keys()], (k) => [-v.get(k), -(w.get(k) || 0), k]).slice(0, 2);
    let tot = 0;
    for (const x of v.values()) tot += x;
    const corners = this._libCorners(score, idx);
    return s.map((k, r) => {
      const t = this.tribes[k];
      const top = corners.find(([cid]) => this.corners.get(cid).tribe === t.id);
      const c = top ? this.corners.get(top[0]) : null;
      return { id: t.id, name: t.name, shape: t.shape, symbol: t.symbol, color: t.color, desc: t.desc,
               votes: v.get(k), share: pyRound(v.get(k) / tot, 3),
               corner: c ? { id: c.id, name: c.name, desc: c.desc } : null,
               close: r === 1 && v.get(k) >= P.TRIBE_ALSO * v.get(s[0]) };
    });
  }

  // public reading of a question (12/3, for the app): what parse gives, after spelling fixes
  async parse(req) {
    const q = await this.question(req.text);
    return { text: q.text, kind: q.kind, x: q.x, y: q.y, direction: q.dir, context: q.ctx, versus: q.versus || "",
             corrected: q.corrected };
  }

  // public: the words of a text that a talk's abstract uses too, with where (12/3, for the app)
  async overlap(req) {
    const i = this._ids([req.id], "id")[0];
    return { id: this.items[i].id, words: this._shared(i, pyStr(req.text || "")).map(([word, start, end]) => ({ word, start, end })) };
  }

  // a paper's place in the library (12/3): its own tribe (sub tribe as also) and corner, and the
  // corner's questions, the ones the paper itself answers first, each with how it answers and how
  // the other talks of the corner do
  _paperShelf(i) {
    const lb = this.libOf.get(i);
    if (!lb) return { tribe: null, neighbourhood: null, shelf_questions: [] };
    const sub = lb[1] === null || lb[1] === undefined ? null : this.tribes[lb[1]].name;
    const tr = { ...this.tribes[lb[0]], margin: 1.0, runner_up: sub, also: sub, votes: [] };
    tr.look_for = `Look for the ${SHAPE_WORD[tr.shape] || tr.shape}.`;
    const c = lb[2] ? this.corners.get(lb[2]) : null;
    const me = this.arc._canon(i);
    const isMe = (x) => this.pos.has(x) && this.arc._canon(this.pos.get(x)) === me;
    const qs = [];
    for (const [j, qq] of (c ? c.questions || [] : []).entries()) {
      const mine = qq.evidence.find((e) => isMe(e.id));
      const ev = qq.evidence.filter((e) => !isMe(e.id) && this.pos.has(e.id) && this.aliveSet.has(this.pos.get(e.id)));
      if (!ev.length) continue;
      qs.push({ question: qq.q, yours: mine ? mine.stance : null, your_why: mine ? mine.why : null, j,
                yes: ev.filter((e) => e.stance === "yes").length,
                depends: ev.filter((e) => e.stance === "depends" || e.stance === "no").length,
                angle: ev.filter((e) => e.stance === "angle").length, ids: ev.map((e) => e.id) });
    }
    return { tribe: tr,
             neighbourhood: c ? { id: tr.id, name: tr.name, desc: tr.desc, corner: { id: c.id, name: c.name, desc: c.desc } } : null,
             shelf_questions: sortedBy(qs, (x) => [x.yours === null ? 1 : 0, x.j]).map(({ j, ...x }) => x) };
  }

  async handle(req) {
    if (req === null || typeof req !== "object" || Array.isArray(req)) throw new InputError("request must be a JSON object");
    const screens = { ask: (r) => this.ask(r), angles: (r) => this.anglesScreen(r), arc: (r) => this.arcScreen(r),
                      edit: (r) => this.edit(r), node: (r) => this.node(r), shared: (r) => this.shared(r),
                      summary: (r) => this.summary(r), home: (r) => this.home(r), meta: (r) => this.meta(r),
                      hold: (r) => this.hold(r), questions: (r) => this.questions(r), mine: (r) => this.mine(r),
                      topic: (r) => this.topic(r), parse: (r) => this.parse(r), overlap: (r) => this.overlap(r) };
    const s = req.screen;
    if (!(typeof s === "string" && Object.hasOwn(screens, s))) throw new InputError(`screen must be one of ${Object.keys(screens).join(", ")}`);
    return screens[s](req);
  }
}

// a name as typed and as printed meet: lower case, accents off ("Müller" = "muller")
function fold(s) {
  s = s.normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase();
  return (s.match(/[a-z0-9]+/g) || []).join(" ");
}

// Python's str ordering: by code point
function cmpStr(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

// "chatbots and mental health", "AI for learning" -> ["chatbots", "mental health"]; ["", ""]
// when the topic names one thing or the second is who ("for blind users")
function pair(topic) {
  const m = topic.match(/^(.+?)\s+(?:and|for|vs|versus|on|&)\s+(.+)$/);
  // only a topic's few words; a sentence ("I study haptic feedback for VR training of ...") is not a pair
  if (!m || (topic.toLowerCase().match(W_RE()) || []).length > 6) return ["", ""];
  const a = m[1].trim(), b = m[2].trim();
  const bw = b.toLowerCase().match(W_RE()) || [];
  if (!content(a)[0].length || !content(b)[0].length || PEOPLE.has(bw[bw.length - 1])) return ["", ""];
  return [a, b];
}
