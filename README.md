# FrameIO LLM Observability POC

A Next.js chatbot application instrumented with **Datadog LLM Observability** via **OpenTelemetry**, built with the **Vercel AI SDK** and deployed on **Vercel**.

## Architecture

```
Browser  ──>  Next.js API Route (/api/chat)
                   │
                   ├── Vercel AI SDK (streamText)
                   │       └── experimental_telemetry → OTel spans
                   │
                   ├── @vercel/otel  →  OTLPTraceExporter
                   │                        └── Datadog OTLP Intake API
                   │
                   └── OpenAI (gpt-4o-mini)
```

Each chat request produces OTel traces with:

- **`ai.streamText`** — top-level span for the full streaming call
- **`ai.streamText.doStream`** — provider-level span with `gen_ai.*` semantic conventions
- Prompt messages, response text, token usage, model info, and finish reason attributes

These spans are exported via OTLP HTTP to Datadog's intake endpoint, where they surface in **LLM Observability**.

## Prerequisites

- Node.js 20+
- An [OpenAI API key](https://platform.openai.com/api-keys)
- A [Datadog API key](https://app.datadoghq.com/organization-settings/api-keys) with OTLP traces intake access

> **Note:** Datadog's OTLP traces intake endpoint is currently in **Preview**. Contact your Datadog CSM to enable access. If you don't have access yet, the app still works — traces just won't reach Datadog until the endpoint is enabled for your org.

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy the example file and fill in your keys:

```bash
cp .env.local.example .env.local
```

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | Your OpenAI API key |
| `DD_API_KEY` | Your Datadog API key |
| `DD_SITE` | Datadog site (default: `datadoghq.com`) |
| `DD_SERVICE` | Service name in Datadog (default: `frameio-llm-poc`) |
| `DD_ENV` | Environment tag (default: `development`) |
| `DD_VERSION` | Version tag (default: `0.1.0`) |

### 3. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and start chatting.

## Deploy to Vercel

### 1. Push to GitHub

```bash
git add .
git commit -m "Initial commit"
git remote add origin <your-repo-url>
git push -u origin main
```

### 2. Import to Vercel

1. Go to [vercel.com/new](https://vercel.com/new)
2. Import your GitHub repository
3. Add the environment variables (`OPENAI_API_KEY`, `DD_API_KEY`, `DD_SITE`, `DD_SERVICE`, `DD_ENV`, `DD_VERSION`)
4. Deploy

### 3. Verify in Datadog

1. Open **LLM Observability** in your Datadog account
2. Look for traces from the `frameio-llm-poc` service
3. Each chat interaction should show the full LLM call with input/output, tokens, and timing

## How It Works

### OpenTelemetry Setup (`src/instrumentation.ts`)

The `@vercel/otel` package initializes the OTel SDK on server startup. A custom `OTLPTraceExporter` sends all traces directly to Datadog's OTLP intake endpoint using your API key — no Datadog Agent required.

### Telemetry on AI SDK Calls (`src/app/api/chat/route.ts`)

The `experimental_telemetry` option on `streamText()` enables the Vercel AI SDK's built-in OTel instrumentation:

- `isEnabled: true` — activates span emission
- `recordInputs: true` — captures prompt messages as span attributes
- `recordOutputs: true` — captures generated text as span attributes
- `functionId` — labels the trace for easy filtering
- `metadata` — adds custom key-value pairs to spans

### Span Attributes Sent to Datadog

| Attribute | Description |
|---|---|
| `ai.model.id` | Model identifier (e.g., `gpt-4o-mini`) |
| `ai.model.provider` | Provider name (e.g., `openai`) |
| `ai.prompt.messages` | Input messages (JSON) |
| `ai.response.text` | Generated response text |
| `ai.usage.promptTokens` | Prompt token count |
| `ai.usage.completionTokens` | Completion token count |
| `gen_ai.request.model` | GenAI semantic convention model |
| `gen_ai.response.finish_reasons` | Why generation stopped |
| `gen_ai.usage.input_tokens` | Input tokens (GenAI semconv) |
| `gen_ai.usage.output_tokens` | Output tokens (GenAI semconv) |

## Tech Stack

- **Next.js 16** (App Router)
- **Vercel AI SDK 6** (`ai`, `@ai-sdk/openai`, `@ai-sdk/react`)
- **@vercel/otel** — OpenTelemetry SDK for Vercel
- **@opentelemetry/exporter-trace-otlp-http** — OTLP HTTP exporter
- **Tailwind CSS 4** — Styling
- **Lucide React** — Icons
