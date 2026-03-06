export async function register() {
  const hasApiKey = !!process.env.DD_API_KEY;
  const mlApp = process.env.DD_LLMOBS_ML_APP ?? "(not set)";

  console.log(
    `[instrumentation] LLM Obs → HTTP API (agentless) | ml_app=${mlApp} | api_key=${hasApiKey ? "set" : "MISSING"}`
  );
}
