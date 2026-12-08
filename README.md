# Scraps

Scraps is a smart pantry management and food waste reduction platform designed for college students. The app helps users track ingredients, discover recipes based on available food, identify expiring items, and coordinate ingredient sharing with roommates and friends to reduce unnecessary grocery waste.

Scraps runs as a Next.js web app ([scraps-one.vercel.app](https://scraps-one.vercel.app)) and a native iOS app built with React Native (Expo). Both use the same Supabase backend.

## Features

* **AI-Assisted Photo Scanner:** Snap a photo of your fridge, pantry, or grocery cart to automatically detect ingredients, quantities, and estimated grocery costs using Gemini Vision AI.
* **Expiration-Aware Tracking:** Estimated shelf life for each item, with the pantry sorted by what expires first and an "Expiring soon" filter.
* **Pantry-Based Recipe Recommendations:** Recipes ranked by how much of each one you already have, favoring ingredients that expire soon. Save recipes and mark them as cooked.
* **Food Sharing With Friends:** Add friends by handle, post extra items, and request what friends have posted. The owner accepts or declines each request.
* **Supabase Authentication & Persistence:** Secure user profiles and pantries, protected by PostgreSQL Row Level Security.
* **Guest Mode:** Try the pantry without an account. Items are saved on the device only.
* **iOS App:** Native React Native (Expo) app with the same features, in `mobile/`.

---

## Tech Stack

### Frontend

* Next.js 16 (App Router)
* React 19
* TypeScript
* Tailwind CSS

### iOS App

* React Native with Expo (Expo Router)
* Uniwind (Tailwind for React Native)

### Backend & Database

* Supabase (PostgreSQL, Authentication, Row Level Security)
* Vercel

### APIs & Services

* Google Gemini 2.5 Flash Vision API (`@google/genai`)
* TheMealDB API

### Testing & CI

* Vitest
* GitHub Actions (tests and a Docker build on every pull request)

---

## Getting Started

Clone the repository:

```bash
git clone https://github.com/lithikanbarasan/scraps.git
cd scraps
```

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Open:

```txt
http://localhost:3000
```

Run the tests:

```bash
npm test
```

To run the iOS app, see [`mobile/README.md`](mobile/README.md).

---

## Environment Variables

Create a `.env.local` file in the project root:

```env
# Google Gemini AI
GEMINI_API_KEY=your_gemini_api_key

# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

---

## Database Setup

Apply every SQL migration in `supabase/migrations` to your Supabase project, in filename order, before starting the app.

---

## Project Structure

```text
scraps/
├── app/
│   ├── api/                   # Ingredient scan (Gemini Vision) and recipe endpoints
│   ├── privacy/ support/      # Legal pages
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── ScrapsApp.tsx          # Signed-in app shell and data loading
│   ├── GuestApp.tsx           # Guest mode (device-only pantry)
│   ├── PantryDashboard.tsx    # Pantry list and expiry filters
│   ├── AddIngredient.tsx      # Manual entry and photo scan review
│   ├── Recipes.tsx            # Recipe ranking, saved and cooked
│   ├── Social.tsx             # Friends, shared items and requests
│   └── Profile.tsx            # Account and profile editing
├── lib/                       # Supabase client, pantry and recipe helpers
├── mobile/                    # iOS app (Expo / React Native)
└── supabase/migrations/       # Database schema and RLS policies
```
