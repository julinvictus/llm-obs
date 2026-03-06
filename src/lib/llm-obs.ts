import { randomBytes } from "crypto";

interface LLMObsMessage {
  role: string;
  content: string;
}

interface LLMObsSpanOptions {
  name: string;
  modelName: string;
  modelProvider: string;
  input: LLMObsMessage[];
  output: string;
  startTimeMs: number;
  durationMs: number;
  sessionId?: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  error?: { message: string; type: string; stack?: string };
}

/**
 * Sends an LLM span directly to the Datadog LLM Observability intake API.
 * Designed for serverless (Vercel) where dd-trace cannot run.
 *
 * API docs: https://docs.datadoghq.com/llm_observability/instrumentation/api/
 */
export async function sendLLMObsSpan(opts: LLMObsSpanOptions) {
  const ddApiKey = process.env.DD_API_KEY;
  const ddSite = process.env.DD_SITE ?? "datadoghq.com";
  const mlApp = process.env.DD_LLMOBS_ML_APP ?? "frameio-llm-poc";
  const service = process.env.DD_SERVICE ?? "frameio-llm-poc";
  const env =
    process.env.DD_ENV ?? process.env.VERCEL_ENV ?? "development";
  const version = process.env.DD_VERSION ?? "0.1.0";

  if (!ddApiKey) {
    console.warn("[llm-obs] DD_API_KEY not set — skipping span export");
    return;
  }

  const traceId = randomBytes(8).toString("hex");
  const spanId = randomBytes(8).toString("hex");

  const body = {
    data: {
      type: "span",
      attributes: {
        ml_app: mlApp,
        ...(opts.sessionId && { session_id: opts.sessionId }),
        tags: [`service:${service}`, `env:${env}`, `version:${version}`],
        spans: [
          {
            trace_id: traceId,
            span_id: spanId,
            parent_id: "undefined",
            name: opts.name,
            start_ns: opts.startTimeMs * 1_000_000,
            duration: opts.durationMs * 1_000_000,
            status: opts.error ? "error" : "ok",
            meta: {
              kind: "llm" as const,
              model_name: opts.modelName,
              model_provider: opts.modelProvider,
              input: {
                messages: opts.input.map((m) => ({
                  role: m.role,
                  content: m.content,
                })),
              },
              output: {
                messages: [{ role: "assistant", content: opts.output }],
              },
              ...(opts.error && { error: opts.error }),
            },
            ...(opts.usage && {
              metrics: {
                input_tokens: opts.usage.promptTokens,
                output_tokens: opts.usage.completionTokens,
                total_tokens: opts.usage.totalTokens,
              },
            }),
          },
        ],
      },
    },
  };

  const url = `https://api.${ddSite}/api/intake/llm-obs/v1/trace/spans`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "DD-API-KEY": ddApiKey,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error(
        `[llm-obs] Datadog rejected span: ${res.status} ${res.statusText}`,
        text
      );
    }
  } catch (err) {
    console.error("[llm-obs] Network error sending span:", err);
  }
}
