# AI Restaurant Management System — Architecture Document

## Overview

A production-ready restaurant management system with an AI voice agent that enables customers to place food orders via natural conversation in English, Urdu, or mixed Urdu-English. The system is designed for $0 deployment using free-tier services with no credit card required.

---

## System Components

```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND                                │
│  Next.js + TypeScript + Tailwind CSS                           │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐           │
│  │ Landing Page  │ │ Admin Panel  │ │ Voice Agent  │           │
│  │              │ │ - Dashboard  │ │ - Mic Input   │           │
│  │              │ │ - Menu Mgmt  │ │ - STT         │           │
│  │              │ │ - Orders     │ │ - Chat        │           │
│  │              │ │ - Customers  │ │ - TTS Output  │           │
│  └──────────────┘ └──────────────┘ └──────────────┘           │
│  Deployed: Vercel (Hobby tier, no CC)                          │
└───────────────────────────┬─────────────────────────────────────┘
                            │ REST API (HTTPS)
┌───────────────────────────▼─────────────────────────────────────┐
│                         BACKEND                                  │
│  NestJS + TypeScript + Prisma ORM                               │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌──────────────┐ │
│  │  Auth      │ │ Categories │ │ Menu Items │ │  Orders      │ │
│  │  (JWT)     │ │  CRUD      │ │  CRUD      │ │  CRUD+Stats  │ │
│  └────────────┘ └────────────┘ └────────────┘ └──────────────┘ │
│  ┌────────────┐ ┌────────────────────────────────────────────┐ │
│  │ Customers  │ │         AI Module                           │ │
│  │  CRUD      │ │  ┌─────────────────────────────────────┐   │ │
│  └────────────┘ │  │      Provider Abstractions          │   │ │
│                 │  │  STT ──► LLM ──► TTS Interfaces     │   │ │
│                 │  └──────────┬──────────────────────────┘   │ │
│                 │             │                               │ │
│                 │  ┌──────────▼──────────────────────────┐   │ │
│                 │  │    Concrete Providers               │   │ │
│                 │  │  Groq Whisper │ Groq LLM │ Browser  │   │ │
│                 │  └────────────────────────────────────┘   │ │
│                 └────────────────────────────────────────────┘ │
│  ┌────────────┐ ┌────────────┐                                 │
│  │  Voice     │ │  Swagger   │                                 │
│  │ Controller │ │  /api/docs │                                 │
│  └────────────┘ └────────────┘                                 │
│  Deployed: Render (Free tier, no CC)                            │
└───────────────────────────┬─────────────────────────────────────┘
                            │ Prisma ORM
┌───────────────────────────▼─────────────────────────────────────┐
│                        DATABASE                                  │
│  PostgreSQL (Supabase Free Tier)                                │
│  Tables: users, categories, menu_items, customers,              │
│          orders, order_items                                     │
│  500 MB storage, auto-pause after 1 week idle                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Data Flow

### Admin Dashboard Flow
```
Admin Browser → Login (JWT) → REST API → NestJS Controller
                                           → Service
                                           → Prisma ORM → PostgreSQL
                                           → Response → Admin Browser
```

### AI Voice Ordering Flow
```
Customer Browser
  → Microphone Audio
  → Web Speech API (browser STT, ur-PK) or Audio Upload
  → Backend: /api/voice/transcribe
  → Groq Whisper STT (server-side, language: 'ur')
  → Transcribed Text
  → AI Agent Orchestration
  → Groq LLM with Tool Definitions
  → LLM decides: call get_menu / check_availability / create_order
  → NestJS Service executes the tool (DB is source of truth)
  → Tool result returned to LLM
  → LLM generates natural response (Urdu/English)
  → Response text returned to browser
  → Web Speech API SpeechSynthesis (browser TTS)
  → Customer hears the response
```

### Order Creation Flow (Business Rule Enforcement)
```
AI Agent says: "Customer wants 2 Chicken Biryani, delivery to Gulberg"
  → LLM calls tool: create_order({items: [{menuItemId: "...", qty: 2}], ...})
  → NestJS OrdersService.create():
      1. Looks up MenuItem in DATABASE (price = 350)
      2. Calculates subtotal: 350 × 2 = 700 (from DB, NOT from AI)
      3. Adds delivery fee: 100 (from business rule)
      4. Calculates total: 800
      5. Snapshots price into OrderItem record
      6. Creates Order with generated orderNumber
  → Returns order details to AI Agent
  → AI confirms to customer: "Your order ORD-20260809-0001 total is Rs. 800"
```

**Critical Rule**: Menu prices, availability, delivery fees, order totals, and order IDs ALWAYS come from the database via NestJS services. The LLM NEVER determines these values.

---

## Voice Architecture

### Current (Free Demo)
```
Browser Microphone
  → Web Speech API (SpeechRecognition, lang: 'ur-PK')
  → Text → Backend REST API → Groq LLM → Response Text
  → Web Speech API (SpeechSynthesis) → Speaker

OR (for higher accuracy):

Browser Microphone
  → MediaRecorder (audio/webm)
  → Upload to Backend → Groq Whisper (language: 'ur')
  → Text → Groq LLM → Response Text → Browser TTS
```

### Future (Production with PSTN)
```
Phone/SIP Call
  → Telephony Adapter (Twilio / FreeSWITCH / Vonage)
  → Voice Gateway
  → Same AI Agent (STT → LLM → TTS)
  → Same NestJS Backend
  → Same Restaurant System
  → TTS Audio → Phone

The architecture explicitly separates:
  - Input adapter (browser / phone / WhatsApp)
  - AI agent (provider-agnostic)
  - Business logic (NestJS services)
  - Data (PostgreSQL)
```

---

## AI Provider Abstraction

Three TypeScript interfaces decouple AI functionality:

| Interface | Current Provider | Swap Example |
|:----------|:----------------|:-------------|
| `SpeechToTextProvider` | Groq Whisper (free) | Google Cloud STT, Azure Speech, local Whisper |
| `ConversationalAIProvider` | Groq LLM (free) | OpenAI GPT-4, Anthropic Claude, local Ollama |
| `TextToSpeechProvider` | Browser Web Speech API | Google Cloud TTS, ElevenLabs, Azure TTS |

**To swap a provider**: Change `useClass` in `ai.module.ts`. No business logic changes.

```typescript
// ai.module.ts — swap providers here
{ provide: STT_PROVIDER, useClass: GroqSTTProvider },      // Change this
{ provide: LLM_PROVIDER, useClass: GroqLLMProvider },      // Change this
{ provide: TTS_PROVIDER, useClass: BrowserTTSProvider },   // Change this
```

---

## Deployment Architecture

| Component | Platform | URL Pattern | Cost |
|:----------|:---------|:------------|:-----|
| Frontend | Vercel Hobby | `<project>.vercel.app` | $0, no CC |
| Backend | Render Free | `<project>.onrender.com` | $0, no CC |
| Database | Supabase Free | `db.<ref>.supabase.co` | $0, no CC |
| LLM API | Groq Free | `api.groq.com` | $0, no CC |

### Limitations
- Render free tier: cold starts (~30s after idle)
- Supabase free: auto-pauses after 1 week idle
- Groq free: ~30 RPM, ~14,400 RPD

### Graceful Degradation
- Missing Groq API key → AI endpoints return "service unavailable" message
- Rate limit (429) → User-friendly message, no crash
- DB connection lost → Standard NestJS error handling
- No service auto-upgrades or silent charges

---

## Free-Tier Assumptions

1. **No credit card** required for any service
2. **Groq free tier**: 30 RPM, 14,400 RPD for LLM; 2,000 req/day for Whisper STT
3. **Supabase free tier**: 500 MB storage, 2 projects max, auto-pause after 1 week
4. **Vercel Hobby**: 100 GB bandwidth, personal/non-commercial use
5. **Render free tier**: 750 hours/month, cold starts on idle
6. **Web Speech API**: Free, built into Chrome/Edge, no API key needed

---

## Urdu Support Strategy

### Speech-to-Text
- **Primary**: Groq Whisper Large V3 with `language: 'ur'` parameter
- **Fallback**: Web Speech API `SpeechRecognition` with `lang: 'ur-PK'` (Chrome)
- Whisper handles code-switching (Urdu-English mix) reasonably well

### LLM Conversation
- Groq's Llama 3.3 70B supports multilingual responses including Urdu
- System prompt instructs the agent to respond in the customer's language
- Mixed Urdu-English conversations are supported naturally

### Text-to-Speech
- Web Speech API `SpeechSynthesis` with Urdu voices (available in Chrome/Edge)
- Quality varies by browser and OS voice packs
- Future: server-side TTS (Google/Azure) for production quality

### Database
- `nameUrdu` fields on Category and MenuItem for bilingual display
- Seed data includes both English and Urdu names

---

## PSTN Future Integration

```
Current:
  Browser → [REST API] → AI Agent → NestJS → DB

Future:
  Phone → [Twilio/SIP Adapter] → Voice Gateway → AI Agent → NestJS → DB
           ↑                        ↑
           New component             Same component, different input source

Steps to add PSTN:
1. Create a TelephonyAdapter (Twilio / Vonage / FreeSWITCH)
2. Create a VoiceGateway that receives audio streams
3. Pipe audio to the SAME SpeechToTextProvider
4. Send text to the SAME ConversationalAIProvider
5. Get response from the SAME NestJS services
6. Pipe response to a server-side TextToSpeechProvider
7. Stream audio back through the telephony adapter
```

No changes needed in: Orders, Menu, Customers, Categories, or Auth modules.

---

## Security

- JWT authentication for admin endpoints
- bcrypt password hashing
- Environment variables for all secrets
- `.env.example` with placeholder values
- `.gitignore` excludes `.env` files
- CORS configured for frontend origin only
- Input validation via class-validator on all DTOs
- No hardcoded API keys or credentials
