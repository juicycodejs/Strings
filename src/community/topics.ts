/** What people have been through, so that someone gets a volunteer who knows what it's like. */
export const TOPICS = {
  breakup: "a breakup",
  divorce: "a divorce",
  cheated: "being cheated on",
  work: "losing work",
  family: "family trouble",
  alone: "feeling alone",
} as const;
export type Topic = keyof typeof TOPICS;
export const ALL_TOPICS = Object.keys(TOPICS) as [Topic, ...Topic[]];

/** "a breakup, losing work and feeling alone" */
export const named = (topics: readonly Topic[]): string => {
  const words = topics.map((t) => TOPICS[t]);
  return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
};
