# Running the player on a kiosk display

How to turn an Android device into a dedicated player that starts by itself after a reboot or power
cut, using [FreeKiosk](https://freekiosk.app/) in device owner mode.

Tested in December 2026 on a Lenovo ThinkSmart View (LineageOS, Android 8.1, WebView 100) with FreeKiosk
2.2.1-beta.3. Menu names may differ in other versions. FreeKiosk's own
[installation guide](https://freekiosk.app/docs/installation/) is the reference for its side; this page
covers what the player needs on top.

## Before you start

- The player is deployed and reachable from the device (see [deployment](../specs/deployment.md)).
- `adb` is installed on a computer, and USB debugging is enabled on the device and authorized for it.
- With several devices or emulators connected, add `-s <serial>` to every `adb` command. `adb devices -l`
  lists them with their models.

**Choose a PIN you will not lose.** Device owner can only be removed inside FreeKiosk, with the PIN.
Without it, the only way out is a factory reset.

## Setup

1. **Install FreeKiosk from [GitHub](https://github.com/RushB-fr/freekiosk/releases)**, version
   2.2.1-beta.2 or later. Do not open it yet.

   ```
   adb install freekiosk-<version>.apk
   ```

   The Play Store build is signed with a different key. Switching between the two means uninstalling,
   which erases FreeKiosk's settings, so choose before setting the device owner.

2. **Remove all accounts** under Settings → Accounts. Android refuses to set a device owner otherwise.
   You can add them back afterwards.

3. **Set the device owner** and check it:

   ```
   adb shell dpm set-device-owner com.freekiosk/.DeviceAdminReceiver
   adb shell "dumpsys device_policy | grep -A3 'Device Owner'"
   ```

4. **Turn off Android's swipe lock screen** (Screen lock → None, or the command below). It must not have
   a password. FreeKiosk's PIN and lock mode still protect the device.

   ```
   adb shell locksettings set-disabled true
   ```

5. **Open FreeKiosk** and follow its wizard: the player's URL, your PIN, start on boot.

6. **Check these settings.** To get to them, tap 5 times quickly in the same spot and enter the PIN.

   | Setting | Value |
   |---|---|
   | Security → Auto Launch → Launch on Boot | on |
   | Security → Auto Launch → Set FreeKiosk as default launcher | **off** |
   | General → Auto Reload → Always Load from the Network | **off** |

7. **Keep the normal launcher as home app.** If Android asks, pick it (Trebuchet on LineageOS) and
   "Always", not FreeKiosk.

8. **Start the kiosk with Wi-Fi connected** and wait until the catalog shows, so the device has a saved
   copy of the player.

9. **Reboot two or three times** to check that the catalog comes back by itself. Startup problems can
   depend on timing, so one good reboot proves little.

## Why these settings matter

- **FreeKiosk 2.2.1-beta.2 or later:** 2.2.0 got stuck on its boot screen after a reboot. It starts that
  screen twice, and the second start closes the player ([fix](https://github.com/RushB-fr/freekiosk/pull/502)).
- **Normal launcher as home app:** with FreeKiosk as home app, Android and FreeKiosk's start on boot opened
  it at the same moment, and it crashed (`Invalid task, not in foreground`).
- **No swipe lock screen:** after that crash, the lock screen was stuck half closed behind FreeKiosk. Android
  then kept the keyboard invisible, so the PIN could not be entered.
- **Always Load from the Network off:** the page starts a few seconds before Wi-Fi is up, so it has to come
  from the saved copy. The player then shows its loading ring and retries the catalog until the network is
  there. With the setting on, there is no saved copy and FreeKiosk shows its own error screen instead.

## Updating

**The player:** the device can keep using its saved copy after a deployment. With Wi-Fi connected:

1. Turn **Always Load from the Network** on and start the kiosk. Repeat once or twice if the old version
   still shows.
2. Turn it **off** again, start the kiosk and wait for the catalog, so the new version is saved.

**FreeKiosk:** updates keep the settings and device owner, as long as they come from the same source. Use
the update check in its settings, or `adb install -r freekiosk-<version>.apk`. Reboot afterwards to check
that it still starts.

Keep USB debugging on and your computer authorized. In lock mode, FreeKiosk hides new authorization prompts
by default.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Stuck on FreeKiosk's boot screen | See the version and home app above. To recover: `adb shell am start -n com.freekiosk/.MainActivity` |
| PIN screen without a keyboard | The lock screen is stuck. Type the PIN with `adb shell input text <PIN>`, turn the swipe lock screen off and reboot |
| Pulsing ring that does not go away | The player cannot reach the server and keeps retrying, at most 30 s apart. Check Wi-Fi and the server |
| "Could not load the catalog: … HTTP 4xx" | The server rejects the request. Check `config.js`, for example the API key |
| "Could not load the catalog: Failed to fetch" | An old version of the player from the saved copy. See [Updating](#updating) |
| "Loading Error" with a **Reload now** button | FreeKiosk's own screen: the page could not be opened. Reload once Wi-Fi is up, and check that Always Load from the Network is off |
| Screenshots are empty | Lock mode blocks them, also over `adb`. Security → Lock Mode → Allow Screenshots With Hardware Buttons allows them from the next kiosk start |
