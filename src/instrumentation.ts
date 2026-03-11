import { registerOTel } from "@vercel/otel";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";

export function register() {
  const ddApiKey = process.env.DD_API_KEY;
  const ddSite = process.env.DD_SITE ?? "datadoghq.com";
  const serviceName = process.env.DD_SERVICE ?? "frameio-llm-poc";

  if (!ddApiKey) {
    console.warn("[otel] DD_API_KEY not set — traces will not be exported");
    registerOTel({ serviceName });
    return;
  }

  registerOTel({
    serviceName,
    traceExporter: new OTLPTraceExporter({
      // url: `https://api.${ddSite}/api/intake/otlp/v1/traces`,
      url: `https://api.${ddSite}/api/intake/llm-obs/v1/trace/spans`,
      headers: {
        "dd-api-key": ddApiKey,
        "dd-otlp-source": "llmobs",
      },
    }),
    attributes: {
      "deployment.environment":
        process.env.DD_ENV ?? process.env.VERCEL_ENV ?? "development",
      "service.version": process.env.DD_VERSION ?? "0.1.0",
    },
  });

  console.log(
    `[otel] OTLP (protobuf) → Datadog LLM Obs | service=${serviceName}`
  );
}
