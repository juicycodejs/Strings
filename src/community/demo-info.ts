/** Filled in only in the demo, where the people are made up and anyone can sign in. */
export interface DemoInfo { email: string; code: string; password: string }
export let demo: DemoInfo | null = null;
export const setDemo = (info: DemoInfo): void => { demo = info; };
