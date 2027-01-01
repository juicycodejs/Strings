/** Null if it's good enough. Length does more than symbols do. */
export function weak(password: string, about: string[]): string | null {
  const plain = password.toLowerCase();
  if (password.length < 12) return "Use at least 12 characters. Three or four random words work well.";
  if (new Set(plain).size < 6 || /^(.{1,4})\1+$/.test(plain)) return "That one repeats itself. Try three or four random words.";
  if (["strings", "password", "qwerty", "123456", ...about.flatMap((a) => a.toLowerCase().split(/[@.\s]+/)).filter((w) => w.length > 3)].some((w) => plain.includes(w))) return "Leave out your name, your email, “Strings” and anything easy to guess.";
  return null;
}
