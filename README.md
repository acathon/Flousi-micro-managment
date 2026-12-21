# Flousi

**Flousi** is a budget app for Tunisia (Android). You enter your salary and payday, and it tells you each day how much you can spend so the money lasts until the next pay. You can scan supermarket receipts, and it shows the day's supermarket deals from [prefero.tn](https://www.prefero.tn). Home-screen widgets come with the app.

It works on its own: **no account, no server.** Your budget stays on your phone.

![Flousi screens](docs/mockups/phones.png)

## Install it on your phone

1. On your Android phone, open the [latest release](https://github.com/acathon/Flousi-micro-managment/releases/latest).
2. Download the file `Flousi-….apk`.
3. Open it. Android asks to allow installs from your browser: allow it once, then tap **Install**.
4. Add the widgets: long-press the home screen → **Widgets** → **Flousi**.

Android 8 or later.

## What it does

- **A budget for today.** Your salary minus savings and fixed bills, spread over the days until payday. Spend less today and tomorrow gets more.
- **Last 7 days and the salary split** at a glance, plus a warning when your pace won't last until payday.
- **Coach.** A streak of days under budget, a small challenge for today, and plain remarks on your month (payday forecast, biggest category, week-on-week change, bonus savings). These are simple sums done on the phone: no online AI, nothing is sent.
- **Assistant (optional, Gemini).** Paste your own free Gemini API key in the settings and ask questions about your month, your spending or your goals. The phone calls Google directly, with a summary of your numbers (see Privacy). Without a key, nothing changes.
- **Receipts.** Photograph a ticket and the total, store and date are read on the phone. This works for French and English tickets, not Arabic script.
- **Expenses by category**, with a donut chart.
- **Bons plans.** Supermarket catalogues (Aziza, MG, Carrefour, Monoprix, Géant, Biwai…) that are valid today, plus the biggest discounts.
- **French, Arabic (right to left) and English.**

![Android widgets](docs/mockups/widgets.png)

| Widget | Size | Shows |
| --- | --- | --- |
| Aujourd'hui | 2×1 to 4×2 | What's left today, days to payday; Scan and Add buttons from 4×1 |
| Mois | 4×2 | Spending donut and top categories |
| Bons plans | 4×2 | Catalogues ending soonest |
| Épargne | 2×1 | What the plan has put aside |

## How the deals work, with no server

- **Twice a day,** GitHub Actions (free on public repositories) reads prefero.tn and saves the list as [`deals.json`](https://github.com/acathon/Flousi-micro-managment/blob/deals-data/deals.json) on the `deals-data` branch. See [`deals.yml`](.github/workflows/deals.yml).
- **The app reads that file first.** If the file is missing or not from today, the phone reads prefero.tn itself. The code is in [`prefero.ts`](app/src/app/core/prefero.ts).
- The last list is kept on the phone, so deals still show offline.

If GitHub pauses the daily job (it does after 60 days without activity in the repo), the app keeps working on its own. You can switch the job back on under **Actions → Daily deals → Enable workflow**.

prefero.tn's content belongs to prefero.tn. Ask them before publishing Flousi on the Play Store.

## Releases (built by GitHub, no computer needed)

[`android.yml`](.github/workflows/android.yml) tests the app, builds the APK and publishes it as a release. To release a new version from your phone, open the [`VERSION`](VERSION) file on GitHub, tap ✏️, change it (for example to `0.2.0`) and commit. About 10 minutes later, release `v0.2.0` appears with its APK. Publishing a release yourself (**Releases → Draft a new release**) works too. For a test build with no release, use **Actions → Android app → Run workflow**.

### Keep your data across updates (do this once)

Android only installs an update over the app if both are signed with the same key. Until the two secrets below exist, each build is signed with a one-off key. Updating then means uninstalling first, which wipes your budget.

1. Make a key once, on any computer with Java:
   `keytool -genkeypair -keystore flousi.p12 -storetype PKCS12 -alias flousi -keyalg RSA -keysize 2048 -validity 10000`
2. In the repo, go to **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `FLOUSI_KEYSTORE_BASE64`: the output of `base64 -w0 flousi.p12`
   - `FLOUSI_KEYSTORE_PASSWORD`: the password you chose
3. Keep `flousi.p12` and its password somewhere safe. Without them you can never update the app again.

## Build it yourself

You need Node.js 24+, plus Android Studio for the phone build.

```bash
cd app
npm ci
npx ng test --watch=false        # budget maths, receipts, prefero parsing, deals fallback
npx ng serve                     # try it in a browser (camera and scanning need a phone)
npx ng build && npx cap sync android && npx cap open android
npm run deals -- out/deals.json  # what the daily GitHub job runs
```

| Folder | What it is |
| --- | --- |
| `app/` | The app: Angular 22 + Ionic 9 + Capacitor 9 |
| `app/android/…/widget/` | The 4 home-screen widgets (Java) |
| `app/src/app/core/` | Budget maths, receipt reading, prefero.tn reader, storage |
| `docs/mockups/` | Mockup templates: [`phones.html`](docs/mockups/phones.html) frames any screenshots from `docs/screenshots/` in phones; [`widgets.html`](docs/mockups/widgets.html) draws the widgets |
| `docs/brand/` | The brand guidelines, « Pop électrique »: [`README.md`](docs/brand/README.md) (logo, colours, type, shadows, components, tone, Arabic), logo SVGs and the brand board |
| `docs/design/` | The original design canvas (made with Claude), from before the 0.2.0 redesign |
| [Figma file](https://www.figma.com/design/MtQgQNT32t4A5N8zMH54YK) | The widgets as editable components (light and dark), home-screen mockups and the Today screen, in the earlier green look |
| `.github/workflows/` | Daily deals and the Android build |

## Privacy

Flousi has no account, no analytics and no ads. The salary, bills, expenses and receipt photos never leave the phone. The only network requests are for public deals lists, from GitHub and prefero.tn.

One exception, only if you turn it on: the **Gemini assistant**. Your API key is encrypted with the Android Keystore and kept apart from the budget data; it is never put in a URL or a log. With each question the phone sends Google your question, the conversation so far, and a summary of your numbers: salary, savings rate, total bills, spending per category and per day this month, the last 6 months' totals and your goals. Store names, notes, bill names, single expenses and receipt photos are never sent. The assistant screen shows the exact data under "Ce qui part chez Google". On Gemini's free tier, Google may use these exchanges to improve its products. Remove the key in the settings to stop.
