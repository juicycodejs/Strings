export interface Quiet { id: string; name: string; steps: string[]; after: string }

/**
 * How to stop an ex turning up in each app. Taken from each company's own help
 * pages on 26 December 2026. Apps move things around, so check these every few
 * months: the pages are listed in docs/RESEARCH.md.
 */
export const APPS: Quiet[] = [
  {
    id: "instagram", name: "Instagram",
    steps: ["Open their profile.", "Tap Following, then Mute.", "Turn on Posts, Stories and Notes."],
    after: "You still follow them, and they aren’t told.",
  },
  {
    id: "whatsapp", name: "WhatsApp",
    steps: ["In the Updates tab, press and hold their status, then tap Mute.", "In Chats, swipe left on your chat with them and tap Archive. On Android, press and hold it, then tap the archive button."],
    after: "The chat is kept, and stays out of sight even when they write.",
  },
  {
    id: "facebook", name: "Facebook",
    steps: ["Open their profile.", "Tap Following, then Unfollow."],
    after: "You stay friends, and their posts stop showing up. Take a Break, under Friends on their profile, hides yours from them too.",
  },
  {
    id: "snapchat", name: "Snapchat",
    steps: ["On the Chat screen, press and hold their name.", "Tap Story Settings, then turn on Mute Story."],
    after: "They aren’t told.",
  },
  {
    id: "x", name: "X",
    steps: ["Open their profile.", "Tap the three dots, then Mute."],
    after: "They aren’t told.",
  },
  {
    id: "googlephotos", name: "Google Photos",
    steps: ["Tap your profile picture, then Photos settings.", "Go to Preferences, Memories, then Hide faces.", "Under Blocked, tap Select faces and choose them."],
    after: "They stay out of memories, group photos too. Your photos aren’t deleted.",
  },
  {
    id: "iphonephotos", name: "Photos on iPhone",
    steps: ["Open a photo of them and tap the More button.", "Tap Don’t Feature This Person.", "Choose Never Feature This Person."],
    after: "They stop turning up in memories. Your photos aren’t deleted.",
  },
];
