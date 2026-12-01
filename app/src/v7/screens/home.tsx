// Owner: home and mixes (12–15, 23, 24, 29, 35, 37). STUB — replaced by the screen implementation.
import { Page } from '../shell';
export const Home = () => <Page label="Home" tabs="home"><p>Home</p></Page>;
export const AllTalks = ({ id }: { id: string }) => <Page label="All talks"><p>{id}</p></Page>;
export const MixView = ({ id, mix }: { id: string; mix: string }) => <Page label="Mix"><p>{id} {mix}</p></Page>;
