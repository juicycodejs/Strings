import { phoneChat, phoneOptions } from "../../server/phones.ts";

/** Twine, for the phone apps. */
export const maxDuration = 60;
export const POST = (req: Request) => phoneChat(req);
export const OPTIONS = phoneOptions;
