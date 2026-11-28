# Urban Air — AI-Powered Air Quality & Health Advisory

> **Built for Google for Developers PromptWars Virtual — Challenge 06: Urban Air Quality Assistant**
>
> **Live App:** [https://urban-air-three.vercel.app/](https://urban-air-three.vercel.app/)

[![Live on Vercel](https://img.shields.io/badge/Live%20App-Vercel-0B57D0?style=flat-square&logo=vercel)](https://urban-air-three.vercel.app/)
[![React + TypeScript](https://img.shields.io/badge/React%2019-TypeScript-1F1F1F?style=flat-square&logo=react)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![Gemini AI](https://img.shields.io/badge/Powered%20by-Google%20Gemini-4285F4?style=flat-square&logo=google)](https://ai.google.dev/)

**Urban Air** is a personalized air quality and respiratory health assistant that helps individuals, families, and apartment communities (RWAs) navigate severe winter smog and daily urban pollution. It combines **live environmental telemetry**, a **deterministic health policy engine**, and **Google Gemini AI** behind a secure serverless proxy.

---

## Key Features

### 1. Overview — Live Telemetry & Personalized Health Policy
- **Live Station & Weather Data:** Combines real-time [WAQI](https://aqicn.org/) station readings with [Open-Meteo](https://open-meteo.com/) hourly air quality, wind speed (`km/h`), and UV index.
- **Dual AQI Standards:** Instant switching between **US EPA AQI** and **India NAQI (CPCB)** across the hero card, hourly curve, 5-day forecast, and emergency alerts.
- **Deterministic Safety Guardrails (`aqiPolicy.ts`):** Computes mask requirements, outdoor activity limits, ventilation rules, and inhaler precautions deterministically from live AQI + user health sensitivities (*Asthma, COPD, Heart Condition, Pregnancy*) **before** calling Gemini — preventing contradicting or unsafe AI advice.
- **AI Health Suggestions:** Automatically tailored to the user's profession, commute mode, household, air purifier ownership, and live AQI shifts (`±5`).
- **Stale Data Honesty:** Surfaces clear warnings when a monitoring station's reading is older than 3 hours.

### 2. Assistant — Context-Aware Gemini Chat
- **Full Profile + Live Context:** Every chat turn is grounded in the user's profile, active AQI scale, measured pollutants (`PM2.5`, `PM10`, `O₃`, `NO₂`, `SO₂`, `CO`), weather, today's best ventilation window, and nearest hospital.
- **Streaming & Multi-Chat History:** Real-time SSE streaming with persistent multi-thread chat history in `localStorage`, quick prompts, and automatic fallback across Gemini models.

### 3. Forecast — Hourly Trend & Multi-Day Outlook
- **Smart Best Ventilation Window:** Scans today's remaining daytime hours (`6 AM – 8 PM`) to find the lowest-pollution 2–3 hour window (or notifies the user when current air is already cleaner than upcoming hours).
- **5-Day PM2.5 Forecast & WHO Limits:** Projected daily min/avg/max aligned to the active standard (`US EPA AQI` or `India NAQI`) alongside WHO 24-hour safe-limit comparisons for each pollutant.

### 4. Routine & Impact — Challenge 06 Simulator & Community Action
- **Low-Emission Routine Simulator:** Toggle 5 realistic daily swaps (*Commute, Floor Cleaning, Cooking, Exercise Timing, Home Ventilation*) with instant, deterministic calculations:
  - **Personal Protection:** Before vs. After daily inhaled PM2.5 (`µg/day`, `15 m³/day` adult breathing rate) and **90-day cigarette-equivalents avoided** (Berkeley Earth `22 µg/m³ ≈ 1 cigarette/day` baseline).
  - **Community / RWA Scaling (10–500 Families):** Models 90-day CO₂ avoided (`kg`), fine PM2.5 prevented (`kg`), and equivalent diesel cars removed — driven strictly by emission-reducing swaps.
  - **Direct Impact AI Breakdown:** Generates a 3-bullet causal explanation tying exact active swaps, family count, and city AQI to lung health and neighborhood emissions.
- **Personalized Indoor Air Quality (IAQ) Hacks:** Interactive home audit chips (*Gas Stove/Tadka, Drafty Doors, Dry Broom/Jhadu, Incense/Mosquito Coils*) with ₹0 fixes, a DIY MERV-13 + box fan purifier guide (~₹1,500–₹2,000 vs ₹15,000), and smart ventilation rules synced with `profile.hasAirPurifier`.
- **Multilingual Family & RWA Smog Brief:** Generates WhatsApp-ready community updates in **6 languages** (*English, Hindi, Hinglish, Kannada, Telugu, Tamil*) with one-click copy, WhatsApp share, and browser Text-to-Speech playback.

### 5. Hospitals — Emergency Medical Care Finder
- **Interactive Leaflet Map:** Locates nearby hospitals and clinics via [Geoapify](https://www.geoapify.com/) with 3/5/10 km radius filters, category filters, and one-tap Google Maps directions.
- **High-Risk Emergency Banner:** Automatically alerts high-risk users during severe pollution with direct navigation to the nearest hospital.

---

## Architecture & Security

```text
urban-air/
├── api/
│   └── gemini.js              # Vercel serverless proxy (keeps GEMINI_API_KEY private on server)
├── src/
│   ├── components/
│   │   ├── aqi/               # Hero card, AI Advisory, AI Chat, Hourly & 5-day Forecast, Pollutants
│   │   ├── home/              # Main 5-tab dashboard controller
│   │   ├── hospitals/         # Leaflet map & nearby medical facilities
│   │   ├── layout/            # Responsive Material Design 3 header, city switcher & theme toggle
│   │   ├── onboarding/        # 4-step personalization flow + auto live GPS with city search fallback
│   │   ├── profile/           # Account & preference editor modal
│   │   └── routine/           # Routine & Impact simulator, IAQ hacks, multilingual WhatsApp brief
│   ├── services/              # WAQI, Open-Meteo, Geoapify, unified Gemini client, storage repositories
│   ├── utils/
│   │   ├── aqiPolicy.ts       # Single source of truth deterministic AQI & ventilation policy engine
│   │   ├── aqiAdvisory.ts     # US EPA <-> India NAQI conversions & WHO pollutant metadata
│   │   └── routineImpact.ts   # Inhaled PM2.5, Berkeley Earth & RWA community emission formulas
│   └── types/                 # TypeScript interfaces for AQI, profile, and hospitals
└── vercel.json                # SPA rewrite rules preserving /api/* serverless routes
```

- **Server-Side Key Protection:** `GEMINI_API_KEY` is stored exclusively in Vercel environment variables and accessed only by `api/gemini.js`.
- **Proxy Hardening:** Includes per-IP rate limiting (`30 req/min`), `64 KB` payload cap, model allowlist, and automatic transient fallback (`gemini-2.5-flash` → `gemini-2.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-3.5-flash-lite`).
- **Zero Dead Errors:** Every AI surface gracefully degrades to deterministic, profile-aware guidance if live AI is busy or offline.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Leaflet
- **AI:** Google Gemini via `@google/genai` SDK
- **Data & Maps:** WAQI API, Open-Meteo Air Quality & Weather APIs, Geoapify Places & Geocoding APIs
- **Deployment:** Vercel (Static Vite SPA + Node.js Serverless Function)

---

## Local Development

1. **Clone the repository:**
   ```bash
   git clone https://github.com/rthota409-max/urban-air.git
   cd urban-air
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Copy `.env.example` to `.env` and add your keys:
   ```env
   VITE_GEOAPIFY_API_KEY=your_geoapify_api_key
   VITE_GEMINI_API_KEY=your_gemini_api_key
   VITE_WAQI_TOKEN=your_waqi_api_token
   ```
   *(For Vercel production deployment, set `GEMINI_API_KEY` instead of exposing a client key.)*

4. **Run locally:**
   ```bash
   npm run dev
   ```

5. **Build for production:**
   ```bash
   npm run build
   ```
