// Owner: talk, live, presenter, search, My CHI (16, 25–28, 30–34, 36). STUB — replaced by the screen implementation.
import { Page } from '../shell';
export const TalkView = ({ k }: { k: string }) => <Page label="Talk"><p>{k}</p></Page>;
export const AskAuthors = ({ k }: { k: string }) => <Page label="Ask the authors"><p>{k}</p></Page>;
export const FindEach = ({ k }: { k: string }) => <Page label="Find each other"><p>{k}</p></Page>;
export const Translate = ({ k }: { k: string }) => <Page label="Live translation"><p>{k}</p></Page>;
export const Presenting = ({ paper }: { paper: string }) => <Page label="Your talk"><p>{paper}</p></Page>;
export const Search = () => <Page label="Search" tabs="search"><p>Search</p></Page>;
export const MyChi = () => <Page label="My CHI" tabs="mychi"><p>My CHI</p></Page>;
