import { handleChat } from "../server/chat.ts";

/** Vercel function. The same handler runs locally through server/node.ts. */
export const maxDuration = 60;
export const POST = (req: Request) => handleChat(req);
