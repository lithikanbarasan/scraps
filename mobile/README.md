# Scraps — iOS app

Native app for Scraps (Expo SDK 58, React Native, Expo Router). It uses the same Supabase project as the website and calls the website's API routes (ingredient scan, recipes) on Vercel.

## Run it on your phone (Expo Go)

Needs Node 22.13+ or 24.3+ (`nvm use` reads `.nvmrc`).

```bash
cd mobile
nvm use
npm install
npx expo start
```

Scan the QR code with the iPhone Camera app; it opens in Expo Go (sign in to Expo Go with the same Expo account as the CLI). Run this from `mobile/`, not the repo root.

### `.env.local` (git-ignored)

```env
EXPO_PUBLIC_SUPABASE_URL=...            # same value as the website's NEXT_PUBLIC_SUPABASE_URL
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...  # same value as NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
EXPO_PUBLIC_API_URL=https://scraps-one.vercel.app
```

## Build for TestFlight / the App Store

Needs an Apple Developer Program membership (yours, or a team you've been added to as App Manager/Admin).

1. Link the project to your Expo account (adds a project ID to `app.json`):

   ```bash
   npx eas-cli@latest init
   ```

2. Cloud builds can't see `.env.local`, so store the Supabase values in Expo once per environment (the publishable key is public by design; row level security protects the data):

   ```bash
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_URL --value <url> --environment production --visibility plaintext
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value <key> --environment production --visibility plaintext
   ```

   `EXPO_PUBLIC_API_URL` is already set in `eas.json`.

3. Build in the cloud (no Xcode needed; signs in to Apple and manages certificates):

   ```bash
   npx eas-cli@latest build --platform ios --profile production
   ```

4. Upload to App Store Connect / TestFlight:

   ```bash
   npx eas-cli@latest submit --platform ios --latest
   ```

Bundle ID: `com.lithika.scraps` (permanent once uploaded). Build numbers increase automatically (`appVersionSource: remote`).

## Code layout

- `src/app/` — routes (`(tabs)/` holds Pantry, Cook, Add, Friends, Profile)
- `src/components/` — screens and UI
- `src/lib/` — Supabase client, auth, pantry, profile, social and recipe logic
- `src/shared/` — files copied from the website; see `src/shared/README.md` and keep them in sync
