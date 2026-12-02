// The 12 tribes (neighbourhoods) of Wonjune's CHI library (model 12/02d, recsys/docs/library.md): ids and names exactly
// as the engine gives them. Colour + shape + name always together (never colour alone). Keywords follow the CHI 2026
// subcommittees and session names; the mock engine and the title rule (37 Browse, 32 Find each other) vote with them.
// Pure, so node (tests, tests/engine/try.mjs) and the phone share it.

/** @typedef {'ai'|'safety'|'society'|'critical'|'health'|'access'|'learning'|'creativity'|'xr'|'senses'|'devices'|'data'} TribeId */

// look: "Look for the {look}." (colour + shape words, so the tribe is never colour alone).
// Order matters: field keywords first, AI last; otherwise AI takes half of CHI (most sessions mention it somewhere).
// The four new shapes and colours (safety ▼, critical ✿, senses ☾, data ◐) are 해석(확인 전), 디자이너 확인 전.
export const TRIBES = [
  { id: 'access', name: 'Accessibility & Aging', shape: '●', color: '#4CCF9E', look: 'green circle',
    keywords: ['accessib', 'disabilit', 'blind', 'low vision', 'deaf', 'hard of hearing', 'sign language', 'caption', 'screen reader', 'older adult', 'aging', 'ageing', 'later life', 'neurodiver', 'autis', 'adhd', 'dyslexi', 'assistive', 'wheelchair', 'sensory access', 'inclusion', 'impair'] },
  { id: 'health', name: 'Health & Wellbeing', shape: '✚', color: '#FF8E86', look: 'coral cross',
    keywords: ['health', 'wellbeing', 'well-being', 'mental', 'clinic', 'patient', 'care', 'therap', 'medical', 'stress', 'mindful', 'biofeedback', 'illness', 'diagnos', 'physical activity', 'behavior change', 'behaviour change', 'self-tracking', 'eating', 'food', 'sleep', 'reproductive'] },
  { id: 'learning', name: 'Learning & Children', shape: '■', color: '#FFCC70', look: 'yellow square',
    keywords: ['learning', 'education', 'student', 'teach', 'tutor', 'classroom', 'school', 'child', 'youth', 'teen', 'famil', 'parent', 'literacy', 'training'] },
  { id: 'xr', name: 'XR & Immersive', shape: '◆', color: '#6E8BFF', look: 'blue diamond',
    keywords: ['virtual reality', 'vr', 'augmented reality', 'ar', 'mixed reality', 'xr', 'immersive', 'spatial computing', 'metaverse', 'headset', '3dui', 'social vr', 'virtual world', 'avatar'] },
  { id: 'senses', name: 'Haptics & the Body', shape: '☾', color: '#C99AC0', look: 'mauve moon',
    keywords: ['haptic', 'tactile', 'thermal', 'electrical stimulation', 'ems', 'vibrotactile', 'proprioce', 'olfact', 'smell', 'taste', 'skin', 'muscle', 'somat', 'body', 'bodies', 'embodi', 'force feedback'] },
  { id: 'data', name: 'Data & Visualization', shape: '◐', color: '#D2A27F', look: 'tan half circle',
    keywords: ['visualization', 'visualisation', 'chart', 'dashboard', 'data', 'analytics', 'notebook', 'spreadsheet', 'sensemaking'] },
  { id: 'devices', name: 'Devices, Robots & Making', shape: '⬢', color: '#6CCFE3', look: 'teal hexagon',
    keywords: ['wearable', 'tangible', 'fabrication', 'sensing', 'shape-chang', 'gesture', 'gaze', 'touch', 'input', 'device', 'robot', 'drone', 'textile', 'mobile', 'smartphone', 'driving', 'vehicle', 'pcb', 'hand pose', 'keyboard', 'smart home', 'internet of things', 'iot', 'making', 'maker'] },
  { id: 'safety', name: 'Privacy, Safety & Responsible AI', shape: '▼', color: '#8FA3C2', look: 'slate down triangle',
    keywords: ['privacy', 'security', 'surveillance', 'safety', 'online harm', 'harass', 'abuse', 'misinformation', 'deepfake', 'scam', 'fraud', 'dark pattern', 'moderation', 'fairness', 'bias', 'accountab', 'explainab', 'responsible', 'ethic', 'governance', 'policy', 'consent', 'audit'] },
  { id: 'critical', name: 'Sustainability & Critical HCI', shape: '✿', color: '#9CCB3B', look: 'green flower',
    keywords: ['sustainab', 'climate', 'environment', 'energy', 'ecolog', 'justice', 'equity', 'decoloni', 'feminis', 'critical', 'more-than-human', 'global south', 'politic', 'activis', 'religio', 'labor', 'labour', 'gig work'] },
  { id: 'society', name: 'Communities & Social Media', shape: '★', color: '#F49CCB', look: 'pink star',
    keywords: ['social media', 'communit', 'online', 'platform', 'creator', 'influencer', 'fandom', 'collaborat', 'group work', 'relationship', 'identity', 'gender', 'lgbtq', 'marginal', 'culture', 'workplace', 'remote work', 'social'] },
  { id: 'creativity', name: 'Creativity, Design & Play', shape: '⬟', color: '#E6E0F6', look: 'white pentagon', // TODO(designer): confirm, near the white angle icons
    keywords: ['design', 'creativ', 'art', 'music', 'sound', 'dance', 'game', 'play', 'player', 'craft', 'speculative', 'fashion', 'heritage', 'museum', 'storytelling', 'writing', 'fiction'] },
  { id: 'ai', name: 'AI & Agents', shape: '▲', color: '#A78BFF', look: 'purple triangle',
    keywords: ['ai', 'artificial intelligence', 'llm', 'language model', 'genai', 'generative', 'agent', 'chatbot', 'conversational', 'machine learning', 'prompt', 'algorithm', 'model', 'automation'] },
];

/** Arcs and links made before the 12 tribes (11/20–12/02) say 'design'; it is the library's 'creativity'. */
export const OLD_TRIBE = { design: 'creativity' };
export const tribeNow = id => OLD_TRIBE[id] ?? id;

export const TRIBE = Object.fromEntries(TRIBES.map(t => [t.id, t]));

const padded = text => ` ${(text ?? '').toLowerCase().replace(/[^\p{L}\p{N}-]+/gu, ' ')} `;
// A keyword matches at the start of a word ("accessib" → accessibility); 3 letters or fewer only as a whole word (ai, vr, art).
const pattern = k => new RegExp(`\\s${k.replace(/[-]/g, '\\-')}${k.length <= 3 ? '(?=\\s)' : ''}`);
const PATTERNS = new Map();
const hit = (text, k) => (PATTERNS.get(k) ?? PATTERNS.set(k, pattern(k)).get(k)).test(text);

/** The first tribe (in TRIBES order) whose keyword is in the text, or null. */
export function tribeOfText(text) {
  const t = padded(text);
  return TRIBES.find(tr => tr.keywords.some(k => hit(t, k)))?.id ?? null;
}

/** Keyword hits per tribe in a longer text (an abstract): the tribe with the most hits (ties: TRIBES order), or null. */
export function tribeByCount(text) {
  const t = padded(text);
  let best = null, most = 0;
  for (const tr of TRIBES) {
    const n = tr.keywords.filter(k => hit(t, k)).length;
    if (n > most) { best = tr.id; most = n; }
  }
  return best;
}

/** Majority of the votes (ties: TRIBES order); confidence = share of the winning votes among all votes. */
export function majority(votes) {
  const n = new Map();
  for (const v of votes) if (v) n.set(v, (n.get(v) ?? 0) + 1);
  const total = [...n.values()].reduce((a, b) => a + b, 0);
  if (!total) return null;
  const best = TRIBES.map(t => t.id).filter(id => n.has(id)).sort((a, b) => n.get(b) - n.get(a))[0];
  return { tribe: best, confidence: Math.round((n.get(best) / total) * 100) / 100 };
}
