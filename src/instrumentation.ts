export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    console.log("[instrumentation] Node.js runtime detected, initializing dd-trace...");
    console.log("[instrumentation] DD_LLMOBS_ENABLED:", process.env.DD_LLMOBS_ENABLED);
    console.log("[instrumentation] DD_LLMOBS_AGENTLESS_ENABLED:", process.env.DD_LLMOBS_AGENTLESS_ENABLED);
    console.log("[instrumentation] DD_LLMOBS_ML_APP:", process.env.DD_LLMOBS_ML_APP);
    console.log("[instrumentation] DD_API_KEY:", process.env.DD_API_KEY ? "set" : "NOT SET");
    console.log("[instrumentation] DD_SITE:", process.env.DD_SITE);

    try {
      const initializeImportName = "dd-trace/initialize.mjs";
      await import(
        /* webpackIgnore: true */ initializeImportName as "dd-trace/initialize.mjs"
      );
      console.log("[instrumentation] dd-trace initialized successfully");
    } catch (error) {
      console.error("[instrumentation] dd-trace failed to initialize:", error);
    }
  } else {
    console.log("[instrumentation] Non-nodejs runtime:", process.env.NEXT_RUNTIME);
  }
}
