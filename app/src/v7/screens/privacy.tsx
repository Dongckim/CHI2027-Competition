// Privacy: what stays on this phone, what is sent and not kept, what is public, and what ARC never does (사용자 12/04
// 「Privacy 링크 … 진행해줘」; CHI's data protection hurdle: "be mindful of what you are capturing and how you are storing data").
// Every line here is what the code does: functions/why.mjs, functions/soniox-key.mjs, functions/qa.mjs, app/src/arc/link.js.
import { Page, Card, Lead, Fine } from '../shell';
import { Back } from '../ui';

const SECTIONS: [string, string, string[]][] = [
  ['Stays on this phone', 'Kept in this browser only. Clear the site’s data to remove it.', [
    'Your questions and their mixes, your day, saved and heard talks, My picks',
    'The days you are at CHI and how you like to walk',
    'Why-it’s-here notes ARC already wrote for you, so they are not asked for twice',
  ]],
  ['Sent, not kept', 'Only while you use these, never stored or logged by ARC.', [
    'Why a talk fits: your question and the public abstracts of the talks matched to it go to Claude (Anthropic) to write the note. That is any question you start from: one you type, an example, a topic’s suggested question or one ARC drafted from your paper.',
    'Why a person fits: your question, the person’s name and affiliation from the CHI programme, and the public abstracts of their talks go to Claude for the note on their page.',
    'Nothing of this is stored; a daily count per phone uses a random number, not you.',
    'Live translation: your voice goes to Soniox while you talk and is not recorded. The words on screen are cleared when you stop.',
  ]],
  ['Public', 'Seen by others, on purpose.', [
    'Questions you post to the authors, their “Me too” counts and reports: no name or e-mail is kept; your network address is held in memory briefly for request limits, never written to storage; all of it is deleted on 13 June 2027.',
    'A link you share: it carries your question and the talk numbers, nothing about you.',
  ]],
  ['Never', '', [
    'No account or login, no analytics, trackers or ads, no location, no contacts.',
  ]],
];

export function Privacy() {
  return (
    <Page label="Privacy">
      <div className="rise"><Back /></div>
      <div className="rise flex flex-col gap-[8px] pt-[8px]">
        <h1 className="t-title-page m-0">Privacy</h1>
        <Lead>ARC works without an account. Almost everything stays on your phone.</Lead>
      </div>
      {SECTIONS.map(([title, sub, items]) => (
        <Card key={title}>
          <h2 className="t-eyebrow text-v7-muted m-0">{title}</h2>
          {sub && <p className="t-body-small m-0 text-v7-muted">{sub}</p>}
          <ul className="m-0 flex list-disc flex-col gap-[6px] pl-[20px] t-body">{items.map(x => <li key={x}>{x}</li>)}</ul>
        </Card>
      ))}
      <div className="rise flex flex-col">
        <Fine>ARC is an unofficial CHI 2027 Digital Experience Competition entry. Its code is open (MIT).</Fine>
        <a className="t-label-semibold inline-flex min-h-[44px] items-center self-start text-v7-accent underline" href="https://github.com/Dongckim/CHI2027-Competition" target="_blank" rel="noreferrer">Source code on GitHub</a>
      </div>
    </Page>
  );
}
