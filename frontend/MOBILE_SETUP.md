# Android and iOS app setup

The React storefront is configured for Capacitor packaging. Build the web app first, then create the native platform projects.

From the `frontend` directory:

```bash
npm install @capacitor/core @capacitor/android @capacitor/ios
npm install -D @capacitor/cli
npx cap add android
npx cap add ios
npm run build
npx cap sync
npx cap open android
# On macOS, for iOS:
npx cap open ios
```

The native projects are generated locally and should be committed after platform-specific app identifiers, signing, icons, splash screens, and store metadata are configured. iOS builds require macOS and Xcode. Do not put production API secrets in the frontend; configure the deployed API URL using `VITE_API_URL`.
