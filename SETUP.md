# ⚽ WC 2026 Predictions App — Setup Guide

This takes about 15 minutes total. You'll need a free Google account.

---

## STEP 1 — Create a Firebase Project (free)

1. Go to **https://console.firebase.google.com**
2. Click **"Add project"**
3. Name it anything, e.g. `wc2026-predictions`
4. Disable Google Analytics (not needed) → click **Create project**
5. Wait for it to finish, then click **Continue**

---

## STEP 2 — Enable the Realtime Database

1. In the left sidebar, click **Build → Realtime Database**
2. Click **Create Database**
3. Choose a location (any region is fine)
4. Select **"Start in test mode"** → click **Enable**

   > ⚠️ Test mode means anyone with the URL can read/write.
   > This is fine for a short private competition.
   > If you want stricter security, see the note at the bottom.

---

## STEP 3 — Get your Firebase config keys

1. Click the ⚙️ gear icon (top left) → **Project settings**
2. Scroll down to **"Your apps"** → click the **</>** (web) icon
3. Register the app (any nickname, e.g. `wc2026-web`)
4. You'll see a block of code like this:

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "wc2026-predictions.firebaseapp.com",
  databaseURL: "https://wc2026-predictions-default-rtdb.firebaseio.com",
  projectId: "wc2026-predictions",
  storageBucket: "wc2026-predictions.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};
```

5. **Copy all of this** — you'll need it in Step 4.

---

## STEP 4 — Paste your keys into the app

1. Open the file: `src/firebase.js`
2. Replace each `PASTE_YOUR_..._HERE` value with your actual values from Step 3
3. Save the file

---

## STEP 5 — Build the app

You need Node.js installed. If you don't have it:
- Download from **https://nodejs.org** (LTS version)
- Install it, then open a Terminal / Command Prompt

Then in Terminal:

```bash
# Navigate to the project folder
cd wc2026

# Install dependencies (takes ~2 minutes, one-time only)
npm install

# Build the production app
npm run build
```

This creates a **`build/`** folder. That's what you'll deploy.

---

## STEP 6 — Deploy to Netlify (drag & drop, 2 minutes)

1. Go to **https://app.netlify.com** (free account, sign in with Google)
2. On the dashboard, find the **"Deploy manually"** box
3. **Drag the `build` folder** directly onto that box
4. Netlify gives you a live URL instantly, e.g. `https://rainbow-unicorn-abc123.netlify.app`

To get a nicer URL:
- Click **"Site configuration" → "Change site name"**
- Set it to something like `wc2026-sweepstake`

---

## STEP 7 — Share with your group

Send everyone:
- The URL (e.g. `https://wc2026-sweepstake.netlify.app`)
- The join code (default: **`wc2026``)
- The deadline date

You sign in with the **admin code** (default: `admin2026`).

**Important: Change both codes** in Admin → Settings before sharing!

---

## Admin codes (defaults — change these!)

| Code | Default | What it does |
|------|---------|--------------|
| Join code | `wc2026` | What participants use to sign up |
| Admin code | `admin2026` | Gives you admin access |

Change these in the **Admin → Settings** panel after you first sign in.

---

## What happens during the tournament

- Entries automatically lock on the deadline date (or you can force-lock early)
- After each match, sign in as admin → go to **"⚽ Results"** → enter the score → Save
- Leaderboard updates for everyone **instantly** — no refreshing needed
- At the end, Admin → Settings → set Tournament Winner + Golden Boot → 10pt bonuses apply

---

## Optional: Tighter Firebase security

If you want to restrict who can write to the database (recommended for larger groups), go to **Firebase Console → Realtime Database → Rules** and replace with:

```json
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```

This keeps it in test mode but is fine for a private competition run via a shared URL and join code.

---

## Troubleshooting

**"Firebase: Error (app/no-app)"** → Check your `firebase.js` — make sure all values are pasted correctly and the `databaseURL` field is included.

**Blank white screen after deploy** → Make sure you dragged the `build` folder, not the whole `wc2026` folder.

**"Permission denied" errors** → Your Firebase test mode may have expired (it lasts 30 days). Go back to Firebase Console → Realtime Database → Rules and re-publish.
