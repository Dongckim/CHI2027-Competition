// The engine contract shared with recsys (Wonjune). Arc matches contracts/Arc.schema.json 0.2.0 (0.1.0 Arcs still read).
// The engine decides only what to show and under which angle; times, rooms, authors and sessions come from data/build by key.

export type Angle = 'S' | 'R' | 'T'; // Support ↑ · Reframe ↻ · Tension ⊣
export type TribeId =
  | 'ai' | 'safety' | 'society' | 'critical' | 'health' | 'access'
  | 'learning' | 'creativity' | 'xr' | 'senses' | 'devices' | 'data'; // the 12 library tribes (model 12/02d)

export interface Evidence { sentence: string; start: number; end: number } // abstract.slice(start, end) === sentence (UTF-16)

export interface ArcNode {
  key: string;               // "chi2026:222795" (with edition)
  angle: Angle;
  label: string;             // short name for the map node, at most 24 characters
  evidence: Evidence | null; // abstract quote; null when not sure
  debut: boolean;            // first author new to CHI (map/list ✦); 14 marks every new author from debut.json
  kind?: ReframeKind;        // 0.2.0, Reframes only: how it looks at the question differently (12, 13, 14 show it)
}
export type ReframeKind = 'subject' | 'factor' | 'measure' | 'people';

export interface Arc {
  schema_version: '0.1.0' | '0.2.0' | '0.3.0'; // new Arcs are 0.3.0 (12 tribes)
  id: string;                // random id made on the device
  edition: string;           // "chi2026"
  query: string;             // as the user wrote it (200 characters at most)
  tribe: TribeId;
  nodes: ArcNode[];
  tension: 'found' | 'none' | 'pending' | 'off'; // none ≠ pending (23 vs 25); off = Tension not chosen (no 23)
  filters: { days: string[]; types: string[] };
  source: 'mine' | 'received';
  engine: string;            // "mock@0.1" | "ondevice@<model version>"
  createdAt: number;
}

// Topic mode (model 12/02d): the library corners the topic's talks sit in, named by Wonjune's Opus pass. Kept on the
// phone with the Arc's id (v7 state), outside the Arc contract, like the wildcards. 원준 확인 필요
export type Theme = { name: string; desc: string; keys: string[] };
export type Progress = { stage: 'download' | 'warmup' | 'ready'; ratio: number };
export type AngleTopic = { id: string; label: string }; // id = sessionKey

export interface Engine {
  init(onProgress: (p: Progress) => void): Promise<void>;
  // runnerUp: the second tribe, first in 11's Change list (user 11/21). The ondevice engine gives it; added after Arc
  // 0.1.0 was shared, outside the Arc contract: Wonjune to confirm.
  // matching: CHI talks that use the words; offTopic: the engine thinks CHI may not cover it (ondevice only)
  /** One talk as /api/why reads it (app/src/engine/why-input.js); ondevice only, the mock has no finding cards. */
  whyInput?(key: string): Promise<WhyCandidate | null>;
  tribeOf(query: string): Promise<{ tribe: TribeId; confidence: number; runnerUp?: TribeId; matching?: number; offTopic?: boolean }>;
  angleTopics(query: string): Promise<Record<Angle, AngleTopic[]>>; // 08: 3–5 per angle
  // walk: 09 "How you walk" (calm, step_free); the mock engine ignores it
  // mine (07r, Figma 11/25 "Is this your paper?"): the person's own talks, never stops of their Arc. 원준 확인 필요
  buildArc(query: string, opts: { angles: Angle[]; topicIds?: string[]; days: string[]; types: string[]; walk?: string[]; mine?: string[] }): Promise<Arc & { themes?: Theme[]; wild?: string[]; also?: TribeId }>;
  // filters (user 11/25 「Swap·24b가 09의 날짜·형식 선택을 따르게 (엔진 선택 필드, 원준 확인 필요)」): the Arc's own days and
  // kinds, so a swap or 24b offers no poster or other day the person left out; none = the whole week, every kind
  suggest(query: string, angle: Angle, excludeKeys: string[], limit?: number, filters?: Arc['filters']): Promise<ArcNode[]>; // 15: same angle
  // 15 Wildcard (user decision 2026-11-20): talks a step away from the question, to break the filter bubble. The engine
  // picks each one's angle. Added after Arc 0.1.0 was shared: Wonjune to confirm.
  wildcard(query: string, excludeKeys: string[], limit?: number, filters?: Arc['filters']): Promise<ArcNode[]>;
  // 15 search (user 11/25 「A로 하고」): the engine's angle and quote for each talk the person searched, in the same order;
  // null = not about the question (cannot be added). Added after Arc 0.2.0: 원준 확인 필요.
  judge(query: string, keys: string[]): Promise<(ArcNode | null)[]>;
  // 07r (Figma 11/25): up to three questions made from a paper's own results (the engine's "mine" screen). 원준 확인 필요
  paperQuestions(key: string): Promise<string[]>;
}

export const QUERY_MAX = 200;

export type WhyCard = { n: number; status: string; factor: string; outcome: string; direction: string; population: string; sentence: string };
export type WhyCandidate = { id: number; title: string; abstract: string; cards: WhyCard[]; session: string | null; when: string | null; room: string | null };
