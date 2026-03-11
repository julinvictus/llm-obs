export const dynamic = "force-dynamic";

export async function GET() {
  const ddSite = process.env.DD_SITE ?? "datadoghq.com";

  const env = {
    NEXT_RUNTIME: process.env.NEXT_RUNTIME ?? "(not set)",
    DD_API_KEY: process.env.DD_API_KEY ? "set (redacted)" : "NOT SET",
    DD_SITE: ddSite,
    DD_SERVICE: process.env.DD_SERVICE ?? "(not set)",
    DD_ENV: process.env.DD_ENV ?? "(not set)",
    DD_VERSION: process.env.DD_VERSION ?? "(not set)",
    OPENAI_API_KEY: process.env.OPENAI_API_KEY ? "set (redacted)" : "NOT SET",
    VERCEL_ENV: process.env.VERCEL_ENV ?? "(not set)",
    VERCEL_REGION: process.env.VERCEL_REGION ?? "(not set)",
    NODE_VERSION: process.version,
  };

  return Response.json(
    {
      approach:
        "OTel SDK (protobuf) → OTLP with dd-otlp-source=llmobs → Datadog LLM Obs",
      docs: "https://docs.datadoghq.com/llm_observability/instrumentation/otel_instrumentation/",
      // endpoint: `https://api.${ddSite}/api/intake/otlp/v1/traces`,
      endpoint: `https://api.${ddSite}/api/intake/llm-obs/v1/trace/spans`,
      headers: ["dd-api-key", "dd-otlp-source=llmobs"],
      env,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
