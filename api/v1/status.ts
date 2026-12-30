import { phoneOptions, phoneStatus } from "../../server/phones.ts";

/** Whether the phone apps may use Twine right now. */
export const GET = phoneStatus;
export const OPTIONS = phoneOptions;
