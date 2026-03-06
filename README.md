# FrameIO LLM Observability POC

A Next.js chat app instrumented with **Datadog LLM Observability** via **OpenTelemetry**, deployed on **Vercel**. No Datadog Agent, no OTel Collector — pure OTel SDK to Datadog direct ingest.

## Architecture

```
Browser  →  Next.js API Route (/api/chat)
                 │
                 ├── Vercel AI SDK (streamText) → OpenAI (gpt-4o-mini)
                 │
                 ├── OTel GenAI span (gen_ai.* attributes + events)
                 │       created before LLM call, finalized in after() hook
                 │
                 └── @vercel/otel → OTLP (protobuf)
                         │
                         └── Datadog OTLP Intake
                                 headers: dd-api-key, dd-otlp-source=llmobs
                                         │
                                         └── Datadog LLM Observability
```

## What Datadog Sees

Each chat request produces an OTel span with:

- **Input prompts** — system message + user messages (as `gen_ai.client.inference.operation.details` events)
- **Output** — assistant response text
- **Token usage** — input and output token counts
- **Model info** — provider, model name, finish reason
- **Timing** — span duration

These appear in **LLM Observability > Traces** under `ml_app:<DD_SERVICE>`.

## Prerequisites

- Node.js 20+
- [OpenAI API key](https://platform.openai.com/api-keys)
- [Datadog API key](https://app.datadoghq.com/organization-settings/api-keys)
- **OTLP Direct Ingest** enabled on your Datadog org (currently in Preview — contact your Datadog CSM)

## Quick Start

```bash
npm install
cp .env.local.example .env.local
# Fill in your keys in .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and send a message.

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `OPENAI_API_KEY` | Yes | OpenAI API key |
| `DD_API_KEY` | Yes | Datadog API key |
| `DD_SITE` | No | Datadog site (default: `datadoghq.com`) |
| `DD_SERVICE` | No | Service name — becomes `ml_app` in LLM Obs (default: `frameio-llm-poc`) |
| `DD_ENV` | No | Environment tag (default: `development`) |
| `DD_VERSION` | No | Version tag (default: `0.1.0`) |

## Deploy to Vercel

1. Push to GitHub
2. Import at [vercel.com/new](https://vercel.com/new)
3. Add environment variables in Vercel project settings
4. Deploy

## Verify in Datadog

1. Send a chat message in the app
2. Wait 3-5 minutes (documented delay for OTel traces)
3. Go to **LLM Observability > Traces**
4. Search for `ml_app:frameio-llm-poc` (or your `DD_SERVICE` value)

## Key Files

| File | Purpose |
|---|---|
| `src/instrumentation.ts` | Registers OTel with `@vercel/otel`, configures OTLP protobuf exporter with `dd-otlp-source=llmobs` header |
| `src/lib/llm-obs.ts` | `startGenAISpan` / `endGenAISpan` helpers — creates OTel spans with `gen_ai.*` attributes and events |
| `src/app/api/chat/route.ts` | Chat API route — starts span, streams response, finalizes span in `after()` hook |

## How It Works

### 1. OTel registration (`src/instrumentation.ts`)

On server startup, `@vercel/otel` initializes the OTel SDK with a protobuf OTLP exporter pointed at Datadog's intake. The `dd-otlp-source=llmobs` header tells Datadog to route traces to LLM Observability.

### 2. Span creation (`src/lib/llm-obs.ts`)

Follows the [Datadog OTel LLM Obs docs](https://docs.datadoghq.com/llm_observability/instrumentation/otel_instrumentation/) exactly:

- Span attributes: `gen_ai.provider.name`, `gen_ai.request.model`, `gen_ai.operation.name`
- Input/output via `gen_ai.client.inference.operation.details` events with `parts` format
- Token usage: `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`

### 3. Chat route (`src/app/api/chat/route.ts`)

- Starts a GenAI span before calling OpenAI
- Streams the response to the client immediately
- Uses Next.js `after()` hook to finalize the span with actual response data after streaming completes

## Tech Stack

- **Next.js 16** (App Router)
- **Vercel AI SDK 6** (`ai`, `@ai-sdk/openai`)
- **@vercel/otel** — OTel SDK for Next.js/Vercel
- **@opentelemetry/api** — span creation with `gen_ai.*` attributes
- **@opentelemetry/exporter-trace-otlp-proto** — protobuf OTLP export
- **Tailwind CSS 4**

## Reference

- [Datadog OTel LLM Observability Instrumentation](https://docs.datadoghq.com/llm_observability/instrumentation/otel_instrumentation/)
- [OTel GenAI Semantic Conventions v1.37+](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-agent-spans/#spans)
