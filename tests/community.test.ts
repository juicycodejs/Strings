import { memory } from "../server/community/store.ts";
import { suite } from "./community/suite.ts";

suite("the community, in memory", async () => memory());
