# The phone apps

Strings for Android 10 or newer, and iPhone with iOS 16.4 or newer. Both are in `/mobile`.

## How it's built

The screens are the web app's own, from `/src`, carried inside each app. Around them is a small native shell, written in Kotlin and in Swift, that does what a web page can't: lock what people write, hide private screens, and hand over a file.

| | |
|---|---|
| `src/lib/native.ts` | The one place a phone app plugs into. In a browser it stays empty, so the web app never changes |
| `mobile/src` | Starting up, saving in the right order, and following the phone's text size, clock and keyboard |
| `mobile/android` | The Android app. `Vault.kt`, `ShellPlugin.kt`, `PrivateWebView.kt`, `Links.kt` and `MainActivity.kt` |
| `mobile/ios` | The iPhone app. The same parts, in Swift |
| `server/phones.ts` | The address the apps use to reach Twine |

**Why not write them again from scratch?** Two rewrites would mean three versions of every sentence in an app where the sentences matter most, and three sets of safety checks to keep in step. The cost is that the screens are web pages inside an app, so they need the hardening below. We use [Capacitor](https://capacitorjs.com/) for the shell, and no other outside code.

**What people notice**

- It opens and works with no internet, apart from Twine
- Their words are locked on the phone, and private screens can't be seen in the app switcher
- On Android, private screens can't be screenshotted. The landing page and Get help can
- Back gestures work the way they do in other apps, and text follows the size set on the phone
- "Get help" stays on the screen while they type
- "Save a backup" lets them choose where the file goes

## Going through the security guide

This is the project's checklist against the *Mobile App Development Standards & Security Guide*. It was written for apps with logins and payments. Strings has no accounts, so some of it has nothing to protect here, and saying so is more honest than ticking it.

We aim for **OWASP MASVS-L1 and MASVS-P** (standard security, and privacy), with some of L2, because of what people write.

### Built and tested

| The guide asks for | What Strings does |
|---|---|
| Clear layers, strict types | The phone's side sits behind one interface. TypeScript, Kotlin and Swift, all strict, with warnings treated as errors |
| Separate environments | On Android, versions for developing, testing and real use have their own IDs, names and signing, and install side by side. On iPhone, developing and real use |
| Versioned API with a schema | `/api/v1`, checked with Zod. Old apps keep working |
| Platform conventions | Room for notches and home bars, back gestures, the phone's own file pickers |
| Offline first, retries with backoff and jitter | Everything but Twine works offline. A dropped message is tried three times, then put back in the box |
| Accessibility | Text up to double size, 48 px targets, contrast checked by a test, TalkBack and VoiceOver labels |
| Keys in hardware, AES-256-GCM, a new nonce every time | `Vault`. The key is in Android Keystore or the iPhone Keychain, and never leaves the phone |
| Nothing secret in the app | The AI's key is only on the server. Checked on every change, in all of the history |
| No sensitive data in backups | Left out of Google and iCloud backups and phone-to-phone transfers |
| Hidden from the app switcher and recordings | On Android, `FLAG_SECURE` hides private screens from both. On iPhone, a cover hides every screen from the app switcher. A recording someone starts themselves would still show it |
| Keyboard and clipboard hygiene | Android keyboards are asked not to learn from what's typed. Copies are marked private, and on iPhone they expire in ten minutes |
| Encrypted connections only | Plain connections are blocked on both |
| Hardened web view | Loads only its own pages, stores nothing, can't read files, refuses injected code, and may only contact its own server |
| Outside links on a list | Calls, texts, `wa.me` and `findahelpline.com`. Everything else goes nowhere |
| Overlay and task hijacking | Taps through another app's window are ignored where one tap could delete everything. No other app can slip a screen into ours |
| Protection from fake accessibility services | On Android 14 and newer, only real ones can read the screen |
| Nothing exposed to other apps | Only the front door, which takes nothing from them |
| Shrinking, scrambled names, no logs, debugging off | In every version but the developers' one. `scripts/inspect-apk.sh` checks the finished file |
| Off switch and oldest allowed version | `STRINGS_TWINE=off` and `STRINGS_OLDEST_APP`. They work within minutes |
| Data export and deletion in the app | Save a backup, and Delete everything, which destroys the key too |
| Lockfiles, parts list, secret and code scans | On every change, and weekly. Every Android package with code in it has to match a recorded fingerprint |
| MobSF on the finished file | 78 out of 100 on 30 December 2026, with no trackers. Its one "high" finding is the throwaway key test versions are signed with |
| Tests on real systems | An Android emulator and an iPhone simulator, on every change |

### Done differently, on purpose

| The guide asks for | What we do, and why |
|---|---|
| Force people to update | An old version loses Twine and is told why. It keeps everything else. Someone might need Get help at 2am, and a locked door saying "Update" would be worse than the old version |
| Ignore covered taps everywhere | Only where one tap can delete everything. Many people dim their phone at night with an app that covers the screen, and Get help must work for them |
| Sentry or Crashlytics, and analytics | None. We tell people there's no tracking. Google Play and App Store Connect already report crashes without extra code, and only from people who agreed to that |
| Block rooted and jailbroken phones | We don't. There's no money or shared secret to protect, and it would shut out people who need help |
| Keys that stop working if a new fingerprint is added | We don't use fingerprints. If we add a lock later, it also has to open with the phone's own PIN, or a new fingerprint would destroy someone's letters |
| Formatters and commit hooks | The checks run on GitHub, on every change. A hook on one computer is easy to skip |
| Change keys regularly | A new key whenever someone deletes everything. Changing one that can't leave the phone protects against very little |

### Not needed while Strings has no accounts

Sign-in standards, tokens, permission checks on the server, fingerprint login, passkeys, protection against password guessing, notification masking (there are no notifications), and SQL injection (there's no database). The community in the web app does have accounts, and [COMMUNITY.md](COMMUNITY.md) checks it against Part 2, sections 1, 3 and 6.

**The phone apps don't show the community yet.** Before they can, they need their sign-in kept in `Vault`, proof that requests come from the real app, and a way to tell a volunteer they're needed when the app is closed.

### Still to do, and what each needs

| | Needs |
|---|---|
| Try both on real phones | A person with each |
| Prove requests come from the real app (Play Integrity, App Attest) | Store accounts. **Do this before Twine is switched on for phones**, or anyone could run up the AI bill |
| Pin the server's certificate | Twine's server to have an address. Always include a spare |
| Rate limits that don't punish people who share a mobile network | A shared store. In India, thousands of phones can share one address |
| A way to report one of Twine's replies | Google Play requires it for AI chat. Twine isn't on yet |
| Staged rollout, 5% to 100% | A store account |
| An outside security test | Money, and a finished version |
| OWASP ZAP | Twine's server to have an address |

## Trying it out

You need Node 24, and Android Studio or a Mac with Xcode.

```bash
npm ci && npm --prefix mobile ci && npm --prefix mobile run sync
```

Then, for Android, with a phone or emulator connected:

```bash
cd mobile/android && ./gradlew installDebug
```

For iPhone, open `mobile/ios/App/App.xcodeproj` in Xcode and press Run.

**Connecting Twine:** put the server's address in `mobile/.env.production` as `STRINGS_SERVER=https://your-server.example`, and build again. Only `https` addresses work. Leave it out and the app says Twine isn't connected.

## Before the stores

- [ ] Everything in [SAFETY.md](SAFETY.md), above all the review by a mental health professional
- [ ] The app ID, `io.github.juicycodejs.strings`, is one you're happy with. It can never be changed after the first upload
- [ ] Accounts: Google Play (one payment) and Apple Developer (yearly)
- [ ] A signing key for Android, made on your own computer and kept somewhere safe. Build with `STRINGS_KEYSTORE`, `STRINGS_KEYSTORE_PASSWORD`, `STRINGS_KEY_ALIAS` and `STRINGS_KEY_PASSWORD` set. Losing it means Play can't update the app, so use Play App Signing
- [ ] A privacy policy at a public address
- [ ] The stores' privacy questions. With Twine off, Strings collects nothing. With Twine on, declare "other user content", used only to make the app work, not linked to anyone, and shared with Anthropic
- [ ] Apple asks apps to [get clear permission](https://developer.apple.com/news/?id=ey6d8onl) before sending personal data to someone else's AI. The app does. Keep it that way
- [ ] Google asks AI chat apps for [a way to report replies](https://support.google.com/googleplay/android-developer/answer/14094294)
- [ ] Release slowly, and watch the stores' crash reports. Keep `mapping.txt` and the iPhone's `dSYM` files from each release, or the reports can't be read

## If something goes wrong

1. **Twine says something harmful, or the AI bill jumps.** Set `STRINGS_TWINE=off` on the server. Twine disappears from every app and the web within minutes, and people are pointed to their own people and helplines.
2. **The AI's key leaks.** Cancel it in the Claude Console and make a new one. The apps don't contain it, so nobody has to update.
3. **An old version is unsafe.** Fix it, release it, then set `STRINGS_OLDEST_APP` to the fixed version. Older ones lose Twine and are told to update.
4. **The Android signing key leaks.** Ask Google to replace the upload key in Play Console. With Play App Signing, people's apps aren't affected.
5. **Something private got out.** Write down what, when and whose. Many countries give you a deadline for telling people and the regulator. In India that's the Data Protection Board, in the UK the ICO, usually within 72 hours. Get advice the same day.
6. Afterwards, write down what happened and add a test that would have caught it.
