import { freshSave, parseSave, type Save } from './game';
type SDK = { IN_PLAYABLES_ENV: boolean; game: { firstFrameReady(): void; gameReady(): void; loadData(): Promise<string>; saveData(data: string): Promise<void> }; system: { isAudioEnabled(): boolean; onAudioEnabledChange(cb: (enabled: boolean) => void): void; onPause(cb: () => void): void; onResume(cb: () => void): void } };
declare global { interface Window { ytgame?: SDK } }
const sdk = window.ytgame?.IN_PLAYABLES_ENV ? window.ytgame : undefined;
let loaded = false;
let chain = Promise.resolve();
const key = 'frontline-rush-v1';
export const platform = {
  cloud: !!sdk,
  firstFrame() { sdk?.game.firstFrameReady(); },
  ready() { sdk?.game.gameReady(); },
  audioEnabled() { return sdk ? sdk.system.isAudioEnabled() : true; },
  callbacks(pause: () => void, resume: () => void, audio: (enabled: boolean) => void) { sdk?.system.onPause(pause); sdk?.system.onResume(resume); sdk?.system.onAudioEnabledChange(audio); },
  async load(): Promise<Save> {
    const raw = sdk ? await sdk.game.loadData() : localStorage.getItem(key);
    const save = raw ? parseSave(raw) : freshSave(); loaded = true; return save;
  },
  save(save: Save) {
    if (!loaded) return Promise.reject(new Error('Caricamento non completato'));
    const data = JSON.stringify(save);
    const task = chain.then(async () => { if (sdk) await sdk.game.saveData(data); else localStorage.setItem(key, data); });
    chain = task.catch(() => {}); return task;
  }
};
