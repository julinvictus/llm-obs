import { registerOTel } from "@vercel/otel";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";

export function register() {
  const ddApiKey = process.env.DD_API_KEY;
  const ddSite = process.env.DD_SITE ?? "datadoghq.com";

  if (!ddApiKey) {
    console.warn("[otel] DD_API_KEY not set — traces will not be exported");
    registerOTel({ serviceName: process.env.DD_SERVICE ?? "frameio-llm-poc" });
    return;
  }

  const traceExporter = new OTLPTraceExporter({
    url: `https://api.${ddSite}/api/intake/otlp/v1/traces`,
    headers: {
      "dd-api-key": ddApiKey,
      "dd-otlp-source": "llmobs",
    },
  });

  registerOTel({
    serviceName: process.env.DD_SERVICE ?? "frameio-llm-poc",
    traceExporter,
    attributes: {
      "deployment.environment":
        process.env.DD_ENV ?? process.env.VERCEL_ENV ?? "development",
      "service.version": process.env.DD_VERSION ?? "0.1.0",
    },
  });

  console.log("[otel] Registered with Datadog OTLP endpoint for LLM Obs");
}
