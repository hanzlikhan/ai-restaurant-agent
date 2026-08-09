# 🍛 Desi Dhaba — AI Restaurant Management System & Voice Agent

A professional, production-quality technical demo for an **AI-Based Restaurant Management System with an AI Voice Agent** supporting natural food ordering in English, Urdu (اردو), and mixed Urdu-English (Roman Urdu / Code-switching).

Built for **$0 deployment using genuine free-tier services with zero credit card requirements**.

---

## 📋 Table of Contents
1. [Project Overview](#1-project-overview)
2. [Business Problem](#2-business-problem)
3. [Key Features](#3-key-features)
4. [System Architecture](#4-system-architecture)
5. [Technology Stack](#5-technology-stack)
6. [AI Architecture & Provider Abstractions](#6-ai-architecture--provider-abstractions)
7. [Voice Architecture](#7-voice-architecture)
8. [Urdu & Code-Switching Strategy](#8-urdu--code-switching-strategy)
9. [Database Design & Price Snapshotting](#9-database-design--price-snapshotting)
10. [API Documentation Inventory](#10-api-documentation-inventory)
11. [Local Setup Guide](#11-local-setup-guide)
12. [Deployment Setup ($0 Free Tiers)](#12-deployment-setup-0-free-tiers)
13. [Environment Variables Reference](#13-environment-variables-reference)
14. [Free-Tier Services Audit](#14-free-tier-services-audit)
15. [Free-Tier Quotas & Protections](#15-free-tier-quotas--protections)
16. [Known Limitations](#16-known-limitations)
17. [Future Telephony & SIP Integration](#17-future-telephony--sip-integration)
18. [Real Phone/SIP Integration Approach](#18-real-phonesip-integration-approach)
19. [Step-by-Step Technical Demo Instructions](#19-step-by-step-technical-demo-instructions)

---

## 1. Project Overview
Desi Dhaba is an end-to-end AI-powered restaurant management SaaS application featuring an interactive **AI Voice Agent Studio**. Customers can place delivery or pickup food orders using natural speech or text in English or Urdu. 

The system authoritatively computes itemized totals, delivery fees, and order numbers directly from a PostgreSQL database, ensuring the LLM never invents prices or availability.

---

## 2. Business Problem
Traditional online food ordering platforms struggle with multilingual customer interactions in regions like Pakistan where code-switching (Urdu-English mix) is prevalent. Moreover, relying on expensive cloud voice infrastructure (like Twilio, paid OpenAI APIs, or dedicated servers) creates high financial overhead. 

This project solves both problems:
1. Native support for Urdu script, Roman Urdu, and English food ordering.
2. A resilient architecture deployable for **$0/month** using free-tier services without credit cards.

---

## 3. Key Features
- **Interactive AI Voice Agent Studio**: Push-to-talk browser microphone recording, live audio visualizer, real-time transcript with automatic Urdu RTL formatting (`dir="rtl"`).
- **Authoritative Pricing Engine**: Prices, stock availability, delivery fees (Rs. 100 for delivery, Rs. 0 for pickup), and order IDs are strictly retrieved from PostgreSQL.
- **Explicit Order Confirmation**: Orders are saved to the database ONLY after explicit user confirmation ("yes", "confirm", "جی بالکل").
- **Admin Dashboard**: Real-time sales metrics, revenue analytics, popular items ranking, order status management (`PENDING` → `COMPLETED`), category & menu CRUD, customer directory.
- **Fail-Safe Quota Protection**: Audio caps (5MB max), transcript caps (1000 chars), tool iteration limit (max 5 loops per turn), and rate-limit error handling.

---

## 4. System Architecture
```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND                                │
│  Next.js 16 (App Router) + TypeScript + Tailwind CSS           │
│  Deployed: Vercel Hobby ($0, No Credit Card)                   │
└───────────────────────────┬─────────────────────────────────────┘
                            │ REST API (JSON / FormData)
┌───────────────────────────▼─────────────────────────────────────┐
│                         BACKEND                                  │
│  NestJS + TypeScript + Prisma ORM                               │
│  Modules: Auth, Categories, MenuItems, Customers, Orders,       │
│           Reports, Health, Ai, Voice                           │
│  Deployed: Render Free Web Service ($0, No Credit Card)        │
└──────────────┬──────────────────────────┬───────────────────────┘
               │ Prisma                   │ Provider Interfaces
┌──────────────▼──────────────┐ ┌─────────▼───────────────────────┐
│          DATABASE           │ │           AI ENGINES            │
│ PostgreSQL (Supabase Free)  │ │ Groq Whisper STT (Free Tier)    │
│ 6 Models with Indexes       │ │ Groq Llama 3.3 70B (Free Tier)  │
│ Deployed: Supabase ($0)     │ │ Web Speech API TTS (Browser)    │
└─────────────────────────────┘ └─────────────────────────────────┘
```

---

## 5. Technology Stack
- **Frontend**: Next.js 16, React 19, TypeScript, Tailwind CSS, MediaRecorder API, Web Speech API.
- **Backend**: NestJS 11, TypeScript, Prisma ORM 6, Swagger OpenAPI, class-validator, bcrypt, JWT.
- **Database**: PostgreSQL (Supabase Free Tier).
- **AI & Speech**: Groq Cloud API (Whisper Large v3 Turbo + Llama 3.3 70B Versatile).

---

## 6. AI Architecture & Provider Abstractions
The AI layer uses provider interfaces to decouple vendor logic from domain services:
- `SpeechToTextProvider`: Converts audio buffer to text (`GroqSTTProvider`).
- `ConversationalAIProvider`: Handles multi-turn tool loops and function execution (`GroqLLMProvider`).
- `TextToSpeechProvider`: Handles text synthesis (`BrowserTTSProvider` / Web Speech API).

To swap AI providers (e.g. to OpenAI or local Ollama), update the dependency injection bindings in `src/ai/ai.module.ts`.

---

## 7. Voice Architecture
```
Browser Microphone
  ↓ MediaRecorder API (audio/webm)
POST /api/voice/session/:id/audio
  ↓ Groq Whisper STT (language: 'ur')
Transcribed Text
  ↓ AgentOrchestratorService (System Prompt + AGENT_TOOLS)
Groq LLM (Llama 3.3 70B) Tool Decision
  ↓ Executes NestJS AiBusinessService (calculate_order / create_order)
PostgreSQL Database Lookup
  ↓ Authoritative Result Returned to LLM
Natural Text Response (English/Urdu)
  ↓ Web Speech API (SpeechSynthesis, lang: 'ur-PK')
Browser Audio Speaker
```

---

## 8. Urdu & Code-Switching Strategy
- **STT**: Groq Whisper handles Urdu script and code-switching ("2 zinger burger and 1 coke").
- **LLM**: System prompt instructs agent to mirror the customer's language.
- **RTL Support**: Frontend automatically applies `dir="rtl"` when Urdu characters (`[\u0600-\u06FF]`) are detected.
- **Database**: `nameUrdu` fields on `Category` and `MenuItem` models store UTF-8 Urdu strings natively.

---

## 9. Database Design & Price Snapshotting
Prisma Schema Models:
1. `User`: Admin credentials with hashed passwords (`ADMIN` / `STAFF`).
2. `Category`: Menu categories with bilingual names (`name`, `nameUrdu`).
3. `MenuItem`: Dishes with price (`Decimal`), availability boolean (`isAvailable`), category relation.
4. `Customer`: Customer profiles indexed by phone number (`phone`).
5. `Order`: Authoritative orders storing `subtotal`, `deliveryFee`, `total`, `orderType` (`DELIVERY`/`PICKUP`), `status`.
6. `OrderItem`: **Price Snapshot Record** storing exact unit price and subtotal at time of order creation.

---

## 10. API Documentation Inventory

| Method | Path | Description | Auth Guard |
| :--- | :--- | :--- | :---: |
| `POST` | `/api/auth/login` | Admin login | Public |
| `GET` | `/api/auth/me` | Fetch admin profile | `JwtAuthGuard` |
| `GET` | `/api/categories` | List categories | Public |
| `GET` | `/api/menu` | List menu items | Public |
| `GET` | `/api/menu/search` | Search items by English/Urdu query | Public |
| `PATCH`| `/api/menu/:id/availability` | Toggle item availability | `JwtAuthGuard` |
| `POST` | `/api/orders/calculate` | Dry-run authoritative total calculation | Public |
| `POST` | `/api/orders` | Create confirmed order in DB | Public |
| `GET` | `/api/orders` | List orders | `JwtAuthGuard` |
| `PATCH`| `/api/orders/:id/status` | Update order status | `JwtAuthGuard` |
| `GET` | `/api/customers` | List customer profiles | `JwtAuthGuard` |
| `GET` | `/api/reports/today` | Today's revenue & order metrics | `JwtAuthGuard` |
| `GET` | `/api/reports/popular-items` | Top ordered dishes ranking | `JwtAuthGuard` |
| `GET` | `/api/reports/daily-totals` | 7-day revenue trend bars | `JwtAuthGuard` |
| `GET` | `/api/health` | System health & DB ping | Public |
| `GET` | `/api/voice/status` | AI provider engine status | Public |
| `POST` | `/api/voice/session/start` | Initialize voice session | Public |
| `POST` | `/api/voice/session/:id/text` | Process text turn | Public |
| `POST` | `/api/voice/session/:id/audio`| Upload audio recording turn | Public |

*Interactive Swagger documentation available at `http://localhost:3000/api/docs`.*

---

## 11. Local Setup Guide

### 1. Prerequisites
- Node.js 18+
- npm
- Free Groq API Key ([console.groq.com](https://console.groq.com))
- Free Supabase PostgreSQL Database ([supabase.com](https://supabase.com))

### 2. Backend Setup
```bash
cd backend
cp .env.example .env     # Fill DATABASE_URL and GROQ_API_KEY
npm install
npx prisma generate
npx prisma db push       # Sync tables
npx prisma db seed       # Seed 15 Pakistani menu items & admin
npm run start:dev
```
Backend runs at `http://localhost:3000`

### 3. Frontend Setup
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```
Frontend runs at `http://localhost:3001`

---

## 12. Deployment Setup ($0 Free Tiers)

1. **Database**: Create free project on Supabase, get connection URI (Port 5432), run `npx prisma db push` and `npx prisma db seed`.
2. **Backend**: Deploy `backend/` directory to Render Free Web Service. Add environment variables (`DATABASE_URL`, `GROQ_API_KEY`, `JWT_SECRET`).
3. **Frontend**: Deploy `frontend/` directory to Vercel Hobby Tier. Set `NEXT_PUBLIC_API_URL` to your Render backend URL.

---

## 13. Environment Variables Reference

### Backend (`backend/.env`)
```env
DATABASE_URL="postgresql://postgres:pass@db.supabase.co:5432/postgres"
DIRECT_URL="postgresql://postgres:pass@db.supabase.co:5432/postgres"
JWT_SECRET="super_secret_jwt_key_restaurant_2026_demo"
JWT_EXPIRES_IN="24h"
GROQ_API_KEY="gsk_YOUR_GROQ_API_KEY"
GROQ_LLM_MODEL="llama-3.3-70b-versatile"
GROQ_STT_MODEL="whisper-large-v3-turbo"
BACKEND_PORT=3000
FRONTEND_URL="http://localhost:3001"
```

### Frontend (`frontend/.env.local`)
```env
NEXT_PUBLIC_API_URL="http://localhost:3000/api"
```

---

## 14. Free-Tier Services Audit

| Service | Provider | Purpose | Free Quota | Card Req.? | Auto-Charge Risk? |
| :--- | :--- | :--- | :--- | :---: | :---: |
| **Frontend** | Vercel Hobby | Next.js Hosting | 100 GB Bandwidth/mo | No | None ($0 fixed) |
| **Backend** | Render Free | NestJS Hosting | 750 hrs/month | No | None ($0 fixed) |
| **Database** | Supabase Free | PostgreSQL DB | 500 MB Storage | No | None (Auto-pauses) |
| **LLM & STT**| Groq Free API | Speech & Chat | ~30 RPM, 14.4k RPD | No | None (Returns 429) |
| **TTS Engine**| Web Speech API | Browser Speech | Unlimited | No | None (Local browser) |

---

## 15. Free-Tier Quotas & Protections
- **Audio File Cap**: Uploads capped at 5 MB max per request.
- **Transcript Cap**: Text turns capped at 1000 characters.
- **Loop Prevention**: Tool iteration loop limited to 5 max steps per turn.
- **Rate Limit Resilience**: HTTP 429 returns user-friendly message ("AI service temporarily at capacity") without server crashes.

---

## 16. Known Limitations
1. **Render Cold Starts**: Render free services spin down after 15 minutes of inactivity (first request after idle takes ~30 seconds).
2. **Browser Voice Dependent**: Web Speech API TTS quality depends on OS voice packs (Chrome/Edge provide best `ur-PK` voices).

---

## 17. Future Telephony & SIP Integration
The system architecture separates the input transport from core agent orchestration.

```
Current ($0 Demo):
  Browser Microphone → REST / MediaRecorder → AgentOrchestrator → NestJS Services → DB

Future Production:
  PSTN Phone Call → Twilio / SIP Gateway → WebSockets / Media Stream → AgentOrchestrator → NestJS Services → DB
```

---

## 18. Real Phone/SIP Integration Approach
To connect real phone numbers in a commercial deployment:
1. Create a `TelephonyAdapter` module (e.g. Twilio Media Streams or FreeSWITCH SIP gateway).
2. Stream incoming G.711 PCM audio over WebSockets to `AgentOrchestratorService`.
3. Process turns through the exact same NestJS services (`OrdersService`, `MenuItemsService`).
4. Synthesize server-side TTS audio (e.g. ElevenLabs or Azure Speech) and stream audio bytes back to the telephony gateway.
*No changes are required in core menu, order, pricing, or database business logic.*

---

## 19. Step-by-Step Technical Demo Instructions

### 1. Admin Dashboard Walkthrough
1. Open `/admin/login` and enter `admin@restaurant.com` / `admin123`.
2. Review revenue metrics, today's order counts, and fulfillment split.
3. Go to **Menu (`/admin/menu`)** and toggle "Chicken Karahi" to **Out of Stock**.

### 2. AI Voice Ordering Walkthrough (`/voice`)
1. Open `/voice` in Chrome/Edge and tap **🎤 Push to Talk**.
2. **Customer Speech**: *"السلام علیکم، مجھے دو چکن بریانی چاہیے"*
3. **Agent Response**: AI Agent queries database, confirms price (Rs. 380 × 2 + Rs. 100 delivery fee = Rs. 860), and asks if it is delivery or pickup.
4. **Customer Speech**: *"یہ ڈیلیوری ہے، میرا نام علی ہے اور فون نمبر 03001234567 ہے"*
5. **Agent Summary & Confirmation**: Agent presents order summary (Rs. 860 total) and asks *"کیا میں آپ کا آرڈر کنفرم کر دوں؟"*
6. **Customer Speech**: *"جی بالکل، کنفرم کر دیں"*
7. **Order Creation**: Agent executes `create_order` tool. Real order `ORD-20260809-0001` is saved to PostgreSQL and displayed on the UI banner.

### 3. Order Verification
1. Return to `/admin/orders`.
2. Verify `ORD-20260809-0001` appears with customer details, itemized receipt, and authoritative total. Change status to `COMPLETED`.
