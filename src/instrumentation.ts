import { registerOTel } from "@vercel/otel";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import type { ReadableSpan, SpanExporter } from "@opentelemetry/sdk-trace-base";
import { ExportResultCode, type ExportResult } from "@opentelemetry/core";
import {
  DatadogLLMObsExporter,
  type LLMObsExporterConfig,
} from "@/lib/dd-llmobs-exporter";

/**
 * Sends every span to multiple exporters in parallel.
 * Used to fan out to OTLP (APM) + LLM Obs API simultaneously.
 */
class CompositeExporter implements SpanExporter {
  constructor(private exporters: SpanExporter[]) {}

  export(spans: ReadableSpan[], cb: (result: ExportResult) => void): void {
    let remaining = this.exporters.length;
    let failed = false;

    const done = (result: ExportResult) => {
      if (result.code !== ExportResultCode.SUCCESS) failed = true;
      remaining--;
      if (remaining === 0) {
        cb({
          code: failed
            ? ExportResultCode.FAILED
            : ExportResultCode.SUCCESS,
        });
      }
    };

    for (const exp of this.exporters) {
      exp.export(spans, done);
    }
  }

  async shutdown(): Promise<void> {
    await Promise.all(this.exporters.map((e) => e.shutdown()));
  }

  async forceFlush(): Promise<void> {
    await Promise.all(
      this.exporters.map((e) => ("forceFlush" in e ? e.forceFlush!() : Promise.resolve()))
    );
  }
}

export function register() {
  const ddApiKey = process.env.DD_API_KEY;
  const ddSite = process.env.DD_SITE ?? "datadoghq.com";
  const serviceName = process.env.DD_SERVICE ?? "frameio-llm-poc";
  const env = process.env.DD_ENV ?? process.env.VERCEL_ENV ?? "development";
  const version = process.env.DD_VERSION ?? "0.1.0";

  if (!ddApiKey) {
    console.warn("[otel] DD_API_KEY not set — traces will not be exported");
    registerOTel({ serviceName });
    return;
  }

  const otlpExporter = new OTLPTraceExporter({
    url: `https://api.${ddSite}/api/intake/otlp/v1/traces`,
    headers: { "dd-api-key": ddApiKey },
  });

  const llmObsConfig: LLMObsExporterConfig = {
    apiKey: ddApiKey,
    site: ddSite,
    mlApp: process.env.DD_LLMOBS_ML_APP ?? serviceName,
    service: serviceName,
    env,
    version,
  };
  const llmObsExporter = new DatadogLLMObsExporter(llmObsConfig);

  registerOTel({
    serviceName,
    traceExporter: new CompositeExporter([otlpExporter, llmObsExporter]),
    attributes: {
      "deployment.environment": env,
      "service.version": version,
    },
  });

  console.log(
    `[otel] Exporting → OTLP (APM) + LLM Obs API | ml_app=${llmObsConfig.mlApp}`
  );
}
