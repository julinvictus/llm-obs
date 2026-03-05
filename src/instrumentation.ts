export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const initializeImportName = "dd-trace/initialize.mjs";
      await import(
        /* webpackIgnore: true */ initializeImportName as "dd-trace/initialize.mjs"
      );
      console.log("[dd-trace] initialized successfully");
    } catch (error) {
      console.error("[dd-trace] failed to initialize:", error);
    }
  }
}
