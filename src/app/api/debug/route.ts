export const dynamic = "force-dynamic";

export async function GET() {
  const env = {
    NEXT_RUNTIME: process.env.NEXT_RUNTIME ?? "(not set)",
    DD_API_KEY: process.env.DD_API_KEY ? "set (redacted)" : "NOT SET",
    DD_SITE: process.env.DD_SITE ?? "(not set)",
    DD_SERVICE: process.env.DD_SERVICE ?? "(not set)",
    DD_ENV: process.env.DD_ENV ?? "(not set)",
    DD_LLMOBS_ENABLED: process.env.DD_LLMOBS_ENABLED ?? "NOT SET",
    DD_LLMOBS_AGENTLESS_ENABLED:
      process.env.DD_LLMOBS_AGENTLESS_ENABLED ?? "NOT SET",
    DD_LLMOBS_ML_APP: process.env.DD_LLMOBS_ML_APP ?? "NOT SET",
    DD_TRACE_ENABLED: process.env.DD_TRACE_ENABLED ?? "(not set, defaults to true)",
    DD_TRACE_DEBUG: process.env.DD_TRACE_DEBUG ?? "(not set)",
    OPENAI_API_KEY: process.env.OPENAI_API_KEY ? "set (redacted)" : "NOT SET",
    VERCEL_ENV: process.env.VERCEL_ENV ?? "(not set)",
    VERCEL_REGION: process.env.VERCEL_REGION ?? "(not set)",
    NODE_VERSION: process.version,
  };

  let ddTraceStatus = "not loaded";
  try {
    const tracer = (await import(/* webpackIgnore: true */ "dd-trace" as string))
      .default;
    if (tracer?._tracer) {
      ddTraceStatus = "loaded and active";
    } else {
      ddTraceStatus = "loaded but tracer may not be initialized";
    }
  } catch (e) {
    ddTraceStatus = `failed to import: ${e instanceof Error ? e.message : String(e)}`;
  }

  return Response.json(
    { ddTraceStatus, env, timestamp: new Date().toISOString() },
    { status: 200 }
  );
}
