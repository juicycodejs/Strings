import { handleCommunity } from "../server/community/index.ts";

/** The volunteer community, on Vercel. The same handler runs locally through server/node.ts. */
const run = (req: Request) => handleCommunity(req, req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown");
export const POST = run;
/** Asked once a day by the job in vercel.json, to delete what's had its time. */
export const GET = run;
