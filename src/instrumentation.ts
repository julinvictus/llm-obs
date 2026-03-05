import { registerOTel } from "@vercel/otel";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";

export function register() {
  const ddSite = process.env.DD_SITE ?? "datadoghq.com";
  const ddApiKey = process.env.DD_API_KEY;

  if (!ddApiKey) {
    console.warn(
      "DD_API_KEY is not set — OTel traces will not be exported to Datadog."
    );
  }

  const traceExporter = ddApiKey
    ? new OTLPTraceExporter({
        url: `https://api.${ddSite}/api/intake/otlp/v1/traces`,
        headers: {
          "dd-api-key": ddApiKey,
        },
      })
    : undefined;

  registerOTel({
    serviceName: process.env.DD_SERVICE ?? "frameio-llm-poc",
    traceExporter,
    attributes: {
      "deployment.environment": process.env.DD_ENV ?? process.env.VERCEL_ENV ?? "development",
      "service.version": process.env.DD_VERSION ?? "0.1.0",
    },
  });
}
