# Dhaaga — Native (true 24/7 location)

This is the version that does what a PWA can’t: report location **even when the app is closed**, on both iPhone and Android. It talks to the *same* backend you already deployed for the PWA (`/api/location`, `/api/buzz`, `/api/state`), so the buzz still works through web push and this adds always-on location.

## What it does

- Background location every ~1 minute / 50 m, running as a foreground service (Android) / background mode (iOS).
- Sends a buzz + pings to the other phone.
- Shows both time-zone clocks and “Ma last seen 3m ago.”

## Why this needs more than the PWA

True background location requires a real installed app with the “Allow all the time” permission. Expo Go can’t run background tasks, so you build a small standalone app once with **EAS Build** (free tier). It’s more setup than the PWA, but it’s a one-time thing.

## Build & install (one time, ~30–40 min)

1. Install tools: `npm install -g eas-cli` and make a free account at expo.dev.
1. In this folder: `npm install`
1. Log in: `eas login`, then `eas build:configure`
1. Build an installable app:
- Android (APK you can sideload): `eas build -p android --profile preview`
- iPhone: `eas build -p ios --profile preview` (needs a free Apple ID; for personal use, a development build is enough)
1. EAS gives you a download link / QR. Install it on your phone and on Ma’s phone.
1. Open it, paste your Render server URL, the same shared code, pick You / Ma, and tap **Start 24/7 connection**. Grant location → choose **Allow all the time**.

## Important: keep your backend’s data

The starter backend stores locations in memory and resets on restart. For a real always-on map you’ll want a tiny database — Supabase free tier is the easiest drop-in (replace the in-memory `locations`/`subs` objects with a Supabase table). Say the word and I’ll wire that in.

## The honest recommendation

This native app is the proper v2. But if you want the 24/7 map *today* with zero build hassle, pair the PWA (for the buzz + warmth) with **Google Maps location sharing** between you and Ma (for the always-on map). Same outcome, no app store, no build pipeline — and you graduate to this native app when you’re ready to make it a real product.