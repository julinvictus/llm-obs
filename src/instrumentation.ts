export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const initializeImportName = "dd-trace/initialize.mjs";
    await import(
      /* webpackIgnore: true */ initializeImportName as "dd-trace/initialize.mjs"
    );
  }
}
