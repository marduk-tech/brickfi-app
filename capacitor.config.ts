/// <reference types="node" />
// Excluded from tsconfig.json (Next build), so Node types are referenced here
import type { CapacitorConfig } from "@capacitor/cli";

// The app is SSR/dynamic (Next server, middleware, dynamic routes), so the native
// shell loads the hosted site instead of a static export. src/middleware.ts keeps
// the WebView confined to /app based on the appended user agent below.
// Production by default (the app opens on https://www.brickfi.in/app); for a
// staging build: CAP_SERVER_URL=https://app-staging.brickfi.in npm run android:sync
const APP_URL = process.env.CAP_SERVER_URL || "https://www.brickfi.in";

// Brand navy - matches the site's theme-color and the in-app browser toolbar
const BRAND_COLOR = "#2E3E4E";
const SPLASH_BACKGROUND = "#FFFFFF";

const config: CapacitorConfig = {
  appId: "in.brickfi.app",
  appName: "Brickfi",
  // Local shell assets only (offline/error page); the app itself is remote
  webDir: "native-shell",
  appendUserAgent: "BrickfiApp",
  server: {
    url: `${APP_URL}/app`,
    cleartext: false,
    // Hosts allowed to load inside the WebView; anything else opens externally
    allowNavigation: ["brickfi.in", "*.brickfi.in"],
    // Shown when the hosted app can't be reached (no network, server down)
    errorPath: "offline.html",
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: SPLASH_BACKGROUND,
      showSpinner: false,
    },
    // Android 15+ draws edge to edge: the WebView is padded clear of the
    // system bars (the site's last viewport tag has no viewport-fit=cover) and
    // the strips behind them show the window background (styles.xml)
    SystemBars: {
      style: "DARK", // light icons, for the navy bars
    },
    // Android 14 and older
    StatusBar: {
      overlaysWebView: false,
      style: "DARK", // light text, for a dark background
      backgroundColor: BRAND_COLOR,
    },
  },
};

export default config;
