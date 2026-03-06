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

  const otlpEndpoint = `https://api.${ddSite}/api/intake/otlp/v1/traces`;

  return Response.json(
    {
      approach:
        "@vercel/otel → OTLP HTTP → Datadog (GenAI Semantic Conventions)",
      otlpEndpoint,
      spanAttributes: [
        "gen_ai.system",
        "gen_ai.request.model",
        "gen_ai.operation.name",
        "gen_ai.usage.input_tokens",
        "gen_ai.usage.output_tokens",
        "gen_ai.response.model",
      ],
      env,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
