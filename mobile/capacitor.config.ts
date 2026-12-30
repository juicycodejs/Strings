import type { CapacitorConfig } from "@capacitor/cli";

const night = "#1a2340"; // The first sky of the landing page, so opening the app never flashes white.

const config: CapacitorConfig = {
  // Can't be changed once a version has been uploaded to either store.
  appId: "io.github.juicycodejs.strings",
  appName: "Strings",
  webDir: "www",
  backgroundColor: night,
  zoomEnabled: false, // Text follows the size chosen in the phone's own settings instead.
  includePlugins: [], // The only plugin is Shell, which is part of each app.
  server: { errorPath: "old.html" },
  cordova: { accessOrigins: ["https://localhost"] }, // Unused, but the default is every address there is.
  android: { minWebViewVersion: 111, allowMixedContent: false },
  ios: { contentInset: "never", allowsLinkPreview: false },
  plugins: { SystemBars: { style: "DARK", initialViewportFitValueHint: "cover" } },
};
export default config;
