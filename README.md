# FrameIO LLM Observability POC

A production-ready proof-of-concept demonstrating how to instrument an LLM-powered application with **Datadog LLM Observability** using **OpenTelemetry** — deployed on **Vercel** with zero infrastructure dependencies (no Datadog Agent, no OTel Collector).

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [What Appears in Datadog](#what-appears-in-datadog)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Local Development](#local-development)
- [Deploy to Vercel](#deploy-to-vercel)
- [Environment Variables](#environment-variables)
- [Verify It's Working](#verify-its-working)
- [Project Structure](#project-structure)
- [How It Works](#how-it-works)
- [Troubleshooting](#troubleshooting)
- [Reference](#reference)

---

## Overview

This app sends OTel traces with [GenAI semantic conventions (v1.37+)](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-agent-spans/#spans) directly to Datadog's OTLP intake endpoint. The `dd-otlp-source=llmobs` header tells Datadog to route these traces into **LLM Observability** rather than generic APM.

**What this is NOT:**

- Does NOT use `dd-trace` (Datadog's Node.js SDK) — incompatible with Vercel serverless
- Does NOT use a Datadog Agent or OTel Collector — direct OTLP ingest, agentless
- Does NOT use the Vercel AI SDK's `experimental_telemetry` — we create OTel spans manually for full control over the GenAI attributes and events

---

## Architecture

```
┌──────────┐     ┌──────────────────────────────────────────────────────┐
│          │     │  Vercel (Next.js 16)                                 │
│  Browser │────>│                                                      │
│          │     │  POST /api/chat                                      │
└──────────┘     │    │                                                 │
                 │    ├── 1. startGenAISpan()   ← OTel span created    │
                 │    │                                                 │
                 │    ├── 2. streamText()       ← Vercel AI SDK        │
                 │    │       └── OpenAI API (gpt-4o-mini)             │
                 │    │                                                 │
                 │    ├── 3. return streaming response to client        │
                 │    │                                                 │
                 │    └── 4. after() hook                               │
                 │          └── endGenAISpan()  ← span finalized with  │
                 │               • input messages (system + user)       │
                 │               • output text (assistant response)     │
                 │               • token usage (input/output)           │
                 │               • finish reason                        │
                 │                                                      │
                 │  src/instrumentation.ts (runs once on server boot)   │
                 │    └── @vercel/otel + OTLPTraceExporter (protobuf)   │
                 │          │                                           │
                 └──────────┼───────────────────────────────────────────┘
                            │
                            │  OTLP/protobuf
                            │  Headers:
                            │    dd-api-key: <API_KEY>
                            │    dd-otlp-source: llmobs
                            │
                            ▼
                 ┌─────────────────────────┐
                 │  Datadog OTLP Intake     │
                 │  /api/intake/otlp/v1/    │
                 │        traces            │
                 └────────────┬────────────┘
                              │
                              ▼
                 ┌─────────────────────────┐
                 │  Datadog LLM             │
                 │  Observability           │
                 │                          │
                 │  • Traces with I/O       │
                 │  • Token usage metrics   │
                 │  • Model info            │
                 │  • Latency               │
                 └─────────────────────────┘
```

---

## What Appears in Datadog

Each chat message produces an LLM Observability trace containing:

| Data | Source |
|---|---|
| **Input prompts** | System message + all user messages |
| **Output** | Full assistant response text |
| **Input tokens** | From OpenAI usage response |
| **Output tokens** | From OpenAI usage response |
| **Model** | `gpt-4o-mini` (or configured model) |
| **Provider** | `openai` |
| **Latency** | Span duration (start to end) |
| **Status** | `ok` or `error` with error details |

Traces appear in **LLM Observability > Traces** and can be searched by `ml_app:<DD_SERVICE value>`.

---

## Tech Stack

### Application

| Package | Version | Purpose |
|---|---|---|
| `next` | 16.1.6 | App Router, API routes, `after()` hook |
| `ai` | 6.x | `streamText`, `convertToModelMessages` |
| `@ai-sdk/openai` | 3.x | OpenAI provider for Vercel AI SDK |
| `@ai-sdk/react` | 3.x | `useChat` hook (frontend) |
| `tailwindcss` | 4.x | Styling |

### Observability

| Package | Version | Purpose |
|---|---|---|
| `@vercel/otel` | 2.1.1 | Registers OTel SDK in Next.js, handles serverless lifecycle |
| `@opentelemetry/api` | 1.9.x | Creates spans with `gen_ai.*` attributes |
| `@opentelemetry/exporter-trace-otlp-proto` | 0.213.x | Exports traces as protobuf to Datadog OTLP endpoint |

---

## Prerequisites

1. **Node.js 20+**
2. **OpenAI API key** — [Get one here](https://platform.openai.com/api-keys)
3. **Datadog API key** — [Get one here](https://app.datadoghq.com/organization-settings/api-keys)
4. **OTLP Direct Ingest enabled** on your Datadog org — this feature is currently in Preview. If traces don't appear, contact your Datadog Customer Success Manager to enable it.

---

## Local Development

```bash
# 1. Clone and install
git clone <repo-url>
cd frameio-llm-poc
npm install

# 2. Configure environment
cp .env.local.example .env.local
# Edit .env.local with your API keys

# 3. Run
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and send a message.

---

## Deploy to Vercel

### 1. Push to GitHub

```bash
git remote add origin <your-repo-url>
git push -u origin main
```

### 2. Import to Vercel

1. Go to [vercel.com/new](https://vercel.com/new)
2. Import the GitHub repository
3. Add environment variables (see table below)
4. Deploy

### 3. Verify

Send a chat message, wait 3-5 minutes, then check Datadog LLM Observability.

---

## Environment Variables

### Required

| Variable | Description | Example |
|---|---|---|
| `OPENAI_API_KEY` | OpenAI API key | `sk-...` |
| `DD_API_KEY` | Datadog API key | `abc123...` |

### Recommended

| Variable | Description | Default |
|---|---|---|
| `DD_SITE` | Your Datadog site | `datadoghq.com` |
| `DD_SERVICE` | Service name (becomes `ml_app` in LLM Obs) | `frameio-llm-poc` |
| `DD_ENV` | Environment tag | `development` |
| `DD_VERSION` | Version tag | `0.1.0` |

### OTEL (set in Vercel if using env-var-based config)

These are the standard OTel environment variables from the [Datadog OTel LLM Obs docs](https://docs.datadoghq.com/llm_observability/instrumentation/otel_instrumentation/). Our code configures these programmatically in `src/instrumentation.ts`, but they can also be set as environment variables:

| Variable | Description | Value |
|---|---|---|
| `OTEL_EXPORTER_OTLP_TRACES_PROTOCOL` | Export protocol | `http/protobuf` |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | Datadog OTLP endpoint | `https://api.<DD_SITE>/api/intake/otlp/v1/traces` |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | Auth + routing headers | `dd-api-key=<DD_API_KEY>,dd-otlp-source=llmobs` |

### Legacy (can be removed)

These were from earlier iterations and are **not used** by the current code:

| Variable | Notes |
|---|---|
| `DD_LLMOBS_ENABLED` | Only used by `dd-trace` SDK (we don't use it) |
| `DD_LLMOBS_AGENTLESS_ENABLED` | Only used by `dd-trace` SDK (we don't use it) |
| `DD_LLMOBS_ML_APP` | Not needed — `DD_SERVICE` maps to `ml_app` automatically via OTel's `service.name` |

---

## Verify It's Working

### 1. Check the debug endpoint

Hit `GET /api/debug` on your deployment. It returns the current configuration:

```json
{
  "approach": "OTel SDK (protobuf) → OTLP with dd-otlp-source=llmobs → Datadog LLM Obs",
  // "endpoint": "https://api.datadoghq.com/api/intake/otlp/v1/traces",
  "endpoint": "https://api.datadoghq.com/api/intake/llm-obs/v1/trace/spans",
  "headers": ["dd-api-key", "dd-otlp-source=llmobs"],
  "env": {
    "DD_API_KEY": "set (redacted)",
    "DD_SITE": "datadoghq.com",
    "DD_SERVICE": "frameio-llm-poc",
    ...
  }
}
```

### 2. Send a test message

Open the app and type anything (e.g. "Hello").

### 3. Check Datadog

Wait **3-5 minutes** (documented delay for OTel traces), then:

1. Go to **LLM Observability > Traces**
2. Search for `ml_app:frameio-llm-poc` (or your `DD_SERVICE` value)
3. Click a trace to see input prompts, output, token usage, and timing

Also check **APM > Traces** for `service:frameio-llm-poc` — traces appear here immediately and confirm the OTLP pipeline is working.

---

## Project Structure

```
src/
├── instrumentation.ts          # OTel setup (runs once on server boot)
├── lib/
│   └── llm-obs.ts              # GenAI span helpers (startGenAISpan / endGenAISpan)
└── app/
    ├── page.tsx                 # Chat UI (useChat hook)
    ├── layout.tsx               # Root layout
    ├── globals.css              # Tailwind styles
    └── api/
        ├── chat/
        │   └── route.ts         # POST /api/chat — streaming LLM endpoint
        └── debug/
            └── route.ts         # GET /api/debug — config diagnostic endpoint
```

---

## How It Works

### Step 1: OTel SDK Registration (`src/instrumentation.ts`)

When the Next.js server boots, the `register()` function runs once. It calls `@vercel/otel`'s `registerOTel()` with:

- **`serviceName`** — from `DD_SERVICE` env var. This becomes `ml_app` in Datadog LLM Observability.
- **`traceExporter`** — an `OTLPTraceExporter` (protobuf) pointed at `https://api.<DD_SITE>/api/intake/otlp/v1/traces` with two headers:
  - `dd-api-key` — authenticates with Datadog
  - `dd-otlp-source: llmobs` — tells Datadog to route these traces to LLM Observability

`@vercel/otel` handles the serverless-specific lifecycle (span flushing, `waitUntil`, etc.).

### Step 2: Span Creation (`src/lib/llm-obs.ts`)

Two functions following the [Datadog OTel LLM Obs documentation](https://docs.datadoghq.com/llm_observability/instrumentation/otel_instrumentation/) exactly:

**`startGenAISpan()`** creates an OTel span with:
- `gen_ai.provider.name` = `"openai"`
- `gen_ai.request.model` = `"gpt-4o-mini"`
- `gen_ai.operation.name` = `"chat"` (maps to `llm` span kind in Datadog)

**`endGenAISpan()`** finalizes the span with:
- **Input event**: `gen_ai.client.inference.operation.details` with `gen_ai.input.messages` as JSON (using the documented `parts` format)
- **Output event**: `gen_ai.client.inference.operation.details` with `gen_ai.output.messages` as JSON
- **Token usage**: `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`
- **Response metadata**: `gen_ai.response.model`, `gen_ai.response.finish_reasons`

### Step 3: Chat Endpoint (`src/app/api/chat/route.ts`)

1. Receives user messages from the frontend
2. Calls `startGenAISpan()` — creates the OTel span
3. Calls `streamText()` via Vercel AI SDK — streams the OpenAI response to the client
4. Returns the streaming response immediately (low latency for the user)
5. In the `after()` hook (runs after response is sent), awaits the final text, token usage, and finish reason, then calls `endGenAISpan()` to finalize the span

The `after()` hook is key — it ensures the span captures the complete response data without blocking the streaming response to the user. On Vercel, this leverages `waitUntil` to keep the function alive for span export.

---

## Troubleshooting

| Problem | Likely Cause | Fix |
|---|---|---|
| Nothing in LLM Obs or APM | `DD_API_KEY` not set in Vercel | Check Vercel env vars; hit `/api/debug` to confirm |
| Traces in APM but not LLM Obs | Missing `dd-otlp-source=llmobs` header | Verify `OTEL_EXPORTER_OTLP_TRACES_HEADERS` includes it |
| OTLP exports silently fail | OTLP Direct Ingest not enabled for your org | Contact your Datadog CSM — it's currently in Preview |
| LLM Obs shows spans but no I/O | Event format incorrect | Ensure `gen_ai.client.inference.operation.details` events use the `parts` message format |
| 3-5 minute delay | Normal | Documented behavior for OTel → LLM Obs. APM traces appear immediately. |

---

## Reference

- [Datadog: OTel LLM Observability Instrumentation](https://docs.datadoghq.com/llm_observability/instrumentation/otel_instrumentation/) — the primary doc this POC follows
- [OTel GenAI Semantic Conventions v1.37+](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-agent-spans/#spans) — the standard attribute/event schema
- [Datadog: OTLP Intake Endpoint](https://docs.datadoghq.com/opentelemetry/setup/otlp_ingest/) — OTLP direct ingest (Preview)
- [@vercel/otel](https://www.npmjs.com/package/@vercel/otel) — OTel SDK wrapper for Next.js/Vercel
- [Vercel AI SDK](https://sdk.vercel.ai/) — `streamText`, `useChat`
