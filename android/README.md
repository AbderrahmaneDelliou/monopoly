# Lanternport for Android

A small app that shows the live site, https://lanternport.onrender.com, full screen. Players in the app and
in a browser share the same rooms. **An update of the site reaches the app by itself**, so a new APK is needed only when
something in this folder changes.

What the app adds to the page:

- a screen while the free server wakes up, and new attempts when there is no internet
- invite links open the app, and it returns to your room after it was closed
- the invite link can be copied and the game log lands in the downloads folder
- the Back button closes what is open, and otherwise leaves the app without leaving the game
- the screen stays on while you are in a room

No libraries and no tracking. It asks for internet access and vibration, nothing else.

## Build

Needs JDK 17 or newer and the Android SDK (`ANDROID_HOME`).

| Command | What it does |
| --- | --- |
| `./gradlew assembleRelease lintRelease` | The APK to hand out, in `app/build/outputs/apk/release` |
| `./gradlew assembleDebug -PserverUrl=http://localhost:3001` | A test build for your own server, which installs next to the real app. Run `adb reverse tcp:3001 tcp:3001` too |

For every APK that you hand out, raise `versionCode` and `versionName` in `app/build.gradle`. Then copy the signed APK to
`client/public/lanternport.apk`, which is what the site offers for download.

## The signing key

Phones accept an update only when it is signed with the same key as the app they have. **Without the key, every player has to
remove the app and install it again.** The key is not in this repository, which is public, and must never be.

`LANTERNPORT_SIGNING` holds the path of a `signing.properties` with `storeFile`, `storePassword`, `keyAlias` and
`keyPassword`. The key file lies next to it.

Invite links open the app because `client/public/.well-known/assetlinks.json` names the fingerprint of this key.
A new key or another address of the site means changing that file, and the address in `AndroidManifest.xml` and `app/build.gradle`.
