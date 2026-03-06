import type { ReadableSpan, SpanExporter } from "@opentelemetry/sdk-trace-base";
import { ExportResultCode, type ExportResult } from "@opentelemetry/core";

/**
 * Custom OTel SpanExporter that transforms spans carrying GenAI Semantic
 * Convention attributes (gen_ai.*) into the Datadog LLM Observability
 * intake format and POSTs them to the LLM Obs API.
 *
 * This keeps the full OTel pipeline (SDK → SpanProcessor → Exporter)
 * while targeting the correct Datadog product endpoint — the OTLP intake
 * only feeds APM, not LLM Obs.
 *
 * API docs: https://docs.datadoghq.com/llm_observability/instrumentation/api/
 */

export interface LLMObsExporterConfig {
  apiKey: string;
  site?: string;
  mlApp?: string;
  service?: string;
  env?: string;
  version?: string;
}

export class DatadogLLMObsExporter implements SpanExporter {
  private readonly url: string;
  private readonly apiKey: string;
  private readonly mlApp: string;
  private readonly tags: string[];

  constructor(config: LLMObsExporterConfig) {
    const site = config.site ?? "datadoghq.com";
    this.url = `https://api.${site}/api/intake/llm-obs/v1/trace/spans`;
    this.apiKey = config.apiKey;
    this.mlApp = config.mlApp ?? "default";
    this.tags = [
      `service:${config.service ?? "unknown"}`,
      `env:${config.env ?? "development"}`,
      `version:${config.version ?? "0.0.0"}`,
    ];
  }

  export(
    spans: ReadableSpan[],
    resultCallback: (result: ExportResult) => void
  ): void {
    const genAISpans = spans.filter((s) => s.attributes["gen_ai.system"]);

    if (genAISpans.length === 0) {
      resultCallback({ code: ExportResultCode.SUCCESS });
      return;
    }

    const payload = {
      data: {
        type: "span",
        attributes: {
          ml_app: this.mlApp,
          tags: this.tags,
          spans: genAISpans.map((s) => this.mapSpan(s)),
        },
      },
    };

    fetch(this.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "DD-API-KEY": this.apiKey,
      },
      body: JSON.stringify(payload),
    })
      .then((res) => {
        if (!res.ok) {
          res
            .text()
            .then((t) =>
              console.error(`[llm-obs-exporter] ${res.status}: ${t}`)
            )
            .catch(() => {});
          resultCallback({ code: ExportResultCode.FAILED });
        } else {
          resultCallback({ code: ExportResultCode.SUCCESS });
        }
      })
      .catch((err) => {
        console.error("[llm-obs-exporter] Network error:", err);
        resultCallback({ code: ExportResultCode.FAILED });
      });
  }

  shutdown(): Promise<void> {
    return Promise.resolve();
  }

  forceFlush(): Promise<void> {
    return Promise.resolve();
  }

  // ── private ──────────────────────────────────────────────

  private mapSpan(span: ReadableSpan) {
    const a = span.attributes;

    const inputMessages = this.extractInputMessages(span);
    const outputMessages = this.extractOutputMessages(span);

    const startNs = span.startTime[0] * 1e9 + span.startTime[1];
    const endNs = span.endTime[0] * 1e9 + span.endTime[1];

    return {
      trace_id: span.spanContext().traceId,
      span_id: span.spanContext().spanId,
      parent_id: span.parentSpanContext?.spanId ?? "undefined",
      name: span.name,
      start_ns: startNs,
      duration: endNs - startNs,
      status: span.status.code === 2 ? "error" : "ok",
      meta: {
        kind: "llm" as const,
        model_name: String(a["gen_ai.request.model"] ?? ""),
        model_provider: String(a["gen_ai.system"] ?? ""),
        input: { messages: inputMessages },
        output: { messages: outputMessages },
        ...(span.status.code === 2 &&
          span.status.message && {
            error: { message: span.status.message, type: "Error" },
          }),
      },
      metrics: {
        ...(a["gen_ai.usage.input_tokens"] != null && {
          input_tokens: Number(a["gen_ai.usage.input_tokens"]),
        }),
        ...(a["gen_ai.usage.output_tokens"] != null && {
          output_tokens: Number(a["gen_ai.usage.output_tokens"]),
        }),
        ...(a["gen_ai.usage.input_tokens"] != null &&
          a["gen_ai.usage.output_tokens"] != null && {
            total_tokens:
              Number(a["gen_ai.usage.input_tokens"]) +
              Number(a["gen_ai.usage.output_tokens"]),
          }),
      },
    };
  }

  private extractInputMessages(span: ReadableSpan) {
    const msgs: { role: string; content: string }[] = [];
    for (const ev of span.events) {
      if (ev.name === "gen_ai.system.message") {
        msgs.push({
          role: "system",
          content: String(ev.attributes?.["content"] ?? ""),
        });
      } else if (ev.name === "gen_ai.user.message") {
        msgs.push({
          role: "user",
          content: String(ev.attributes?.["content"] ?? ""),
        });
      } else if (ev.name === "gen_ai.assistant.message") {
        msgs.push({
          role: "assistant",
          content: String(ev.attributes?.["content"] ?? ""),
        });
      }
    }
    return msgs;
  }

  private extractOutputMessages(span: ReadableSpan) {
    const msgs: { role: string; content: string }[] = [];
    for (const ev of span.events) {
      if (ev.name === "gen_ai.choice") {
        msgs.push({
          role: String(ev.attributes?.["message.role"] ?? "assistant"),
          content: String(ev.attributes?.["message.content"] ?? ""),
        });
      }
    }
    return msgs;
  }
}
