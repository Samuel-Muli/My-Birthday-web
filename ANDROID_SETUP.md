# Install Birthday Surprise

## Android Chrome

1. Publish the web app at an HTTPS address. Load that address on the phone while connected. A development computer’s localhost URL points to the phone itself when opened there.
2. Open the sliders button in the app header. Choose **Install app** when the browser offers it. Alternatively, open Chrome’s menu and choose **Install and create shortcut → Install**. Some versions show **Add to Home screen**.
3. Launch the new icon. Verify the name, icon and standalone layout. If the page opens in a regular tab, check whether the browser created a shortcut.
4. In **Settings → Offline access**, wait for the app files, then choose **Save photos, music & video**. Keep this window open until the download finishes. Allow roughly 87 MB plus browser overhead.
5. Turn on airplane mode, close the app, reopen from the icon and play the preview. Test forward, pause, skip, video seeking and replay. Restore connectivity before updating.

The manifest requests standalone display. Installing and saving the optional media are separate steps. See [Chrome’s web app guide](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid).

## iPhone and iPad

Open the hosted app in Safari. Use **Share → Add to Home Screen** and enable **Open as Web App** if offered. Open the saved icon before downloading media, then test a cold start offline in that same app. Storage may differ between Safari and the installed app. See [Apple’s home-screen guide](https://support.apple.com/guide/iphone/iph42ab2f3a7/ios).

## Optional Android APK with Capacitor

This repository contains the static app. To create a native wrapper, install the Node.js, Java, Android SDK and Android Studio versions required by your chosen [Capacitor release](https://capacitorjs.com/docs/getting-started). Keep core, CLI and Android packages on the same major version. The following commands start from the web repository root and create a sibling project.

```sh
mkdir ../birthday-android
node tools/export.mjs ../birthday-android/www
cd ../birthday-android
npm init -y
npm install @capacitor/core @capacitor/android
npm install --save-dev @capacitor/cli
npx cap init "Birthday Surprise" "com.samuel.birthday" --web-dir www
npx cap add android
npx cap sync android
npx cap open android
```

In Android Studio, select a connected test device or an emulator and run the project. To share a debug build for testing, use the APK build action. Check `android/app/build/outputs/apk/debug/` for the generated file. Configure the native launcher icon separately using Android Studio’s Image Asset tool and the supplied 512-pixel icon. Keep the default secure local scheme. The wrapper uses the bundled files and does not need a remote server or a second media download.

On updates, export to a fresh directory, replace the wrapper’s generated `www` contents with the new export and run `npx cap sync android` again. Keep custom native code outside `www`. Test a release build on a physical device before distribution.

## Updating and troubleshooting

- The web app uses `manifest.webmanifest`, the three PNG icons, `sw.js` and the files listed in its shell cache. A 404 or an HTML fallback for a script can prevent installation.
- Increment the worker version for a web release. Reopen online after closing older windows. Save media again after the update.
- The APK and home-screen app have separate storage. A successful browser installation check does not certify a native APK.
- If a phone limits autoplay, use the visible music or film controls. Keep filenames, spaces and capitalization exactly as configured.
