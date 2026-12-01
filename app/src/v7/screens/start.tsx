// Owner: start flow (01–11). STUB — replaced by the screen implementation.
import { Page } from '../shell';
const Stub = ({ n }: { n: string }) => <Page label={n}><p>{n}</p></Page>;
export const Welcome = () => <Stub n="01 Welcome" />;
export const Tour = ({ i }: { i: number }) => <Stub n={`Tour ${i}`} />;
export const Ask = () => <Stub n="05 Ask" />;
export const FindPaper = () => <Stub n="06 Find your paper" />;
export const Papers = ({ person }: { person: string }) => <Stub n={`07 ${person}`} />;
export const ConfirmPaper = ({ paper }: { paper: string }) => <Stub n={`08 ${paper}`} />;
export const When = () => <Stub n="09 When" />;
export const Building = () => <Stub n="10 Building" />;
export const Hood = ({ id }: { id: string }) => <Stub n={`11 ${id}`} />;
