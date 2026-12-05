import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;

export function loadLocalEnvironment(projectDirectory = process.cwd()) {
  if (process.env.NODE_ENV === "production" || process.env.NODE_ENV === "test") {
    return;
  }

  loadEnvConfig(projectDirectory, true, { info() {}, error() {} });
}
