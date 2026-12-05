import type { CapacitorConfig } from "@capacitor/cli";

// The app loads the live Next.js site (it needs the server: server actions,
// API routes), so the native shell only wraps the deployed URL.
// Override for testing: CAP_SERVER_URL=http://192.168.x.x:3000 npx cap sync
const serverUrl = process.env.CAP_SERVER_URL ?? "https://workhrapp.vercel.app";

const config: CapacitorConfig = {
  appId: "com.tyrespace.hr",
  appName: "Tyre Space HR",
  // Shown only if the site can't be reached.
  webDir: "capacitor-www",
  server: {
    url: serverUrl,
    cleartext: serverUrl.startsWith("http://"),
    errorPath: "index.html",
  },
  ios: {
    contentInset: "never",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 800,
      backgroundColor: "#111111",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#111111",
      overlaysWebView: false,
    },
  },
};

export default config;
