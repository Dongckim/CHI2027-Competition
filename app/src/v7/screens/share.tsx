// Owner: sharing (17–22). STUB — replaced by the screen implementation.
import type { Arc } from '../../engine';
import { Page, Sheet } from '../shell';
/** 17 share sheet, opening 18 QR and 19 chat preview from inside. */
export const ShareSheet = ({ arc, open, onClose }: { arc: Arc | null; open: boolean; onClose: () => void }) =>
  <Sheet open={open} onClose={onClose} label="Share"><p>{arc?.query}</p></Sheet>;
export const Received = ({ payload }: { payload: string }) => <Page label="Shared question"><p>{payload.slice(0, 10)}</p></Page>;
export const Pick = ({ payload }: { payload: string }) => <Page label="Pick some"><p>{payload.slice(0, 10)}</p></Page>;
export const Yours = ({ payload }: { payload: string }) => <Page label="Make it yours"><p>{payload.slice(0, 10)}</p></Page>;
