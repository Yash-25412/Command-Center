# The phone app and widget

A small Android app (Java, no libraries) for Yash's Nothing Phone 1. It holds Command Center
full screen, and one home-screen widget with a **Cockpit / Athlete** switch.

- **Data:** the site's `/api/widget` (`src/lib/cc/widget.ts`). Rows, wording, order and the buttons on a
  task come from there, so most changes need only a push to `main`, not a new install.
- **Sign-in:** made inside the app with the normal email link. The widget sends the same cookies, so
  `ALLOWED_EMAILS` and the database rules apply unchanged. No key is stored in the app.
- **The pasted link:** the app passes the link's own token to `/auth/callback?token_hash=`, which works anywhere, once.
  The browser's `?code=` way only works where the link was asked for, so don't open the raw link in the app.
- **Ticks:** saved on the phone first (`Store`), shown at once, then sent (`Net`). Each has a key made
  on the phone, so a resend never counts twice. With no connection they wait and go later (`SyncJob`).
- **Look:** Nothing style: the phone's theme colours (`system_neutral2_*`, as Nothing's own icons), red only for late or wrong, dot-matrix numbers. Widgets can't load fonts, so `Dots` draws the
  numbers in Doto (open licence, `DOTO-LICENSE.txt`).

## Build
Needs JDK 17+, the Android SDK (platform 35) and `local.properties` with `sdk.dir`.
The **signing key is not in this public repo.** Yash holds `command-center-signing-key.zip`. Unpack it
outside the repo and write `android/signing.properties` (ignored by git): `store=<path to keystore>` and
`password=<...>`. An update signed with another key won't install over the old app. Raise `versionCode` each time.

    gradle :app:assembleRelease

## Check
`Look.java` draws every size to PNG and runs tick / offline / resend / undo against a local copy of the
site: `gradle :app:testDebugUnitTest -Dcc.site=http://localhost:3300 "-Dcc.cookie=<session cookie>"`.
Without those two settings only the sign-in link test runs. Use fresh data for each run.
