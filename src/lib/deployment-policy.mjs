export const PRODUCTION_DATABASE_HOST =
  "aws-1-ap-south-1.pooler.supabase.com";
export const PRODUCTION_DATABASE_PROJECT_REF =
  "srpbpmbnfqkpaqijycqw";
export const APPROVED_DATABASE_PORT = 5432;
export const APPROVED_DATABASE_NAME = "postgres";

function trimmed(environment, name) {
  return environment[name]?.trim() || "";
}

export function resolveDeploymentEnvironment(environment) {
  const deploymentEnvironment = trimmed(environment, "DEPLOYMENT_ENV").toLowerCase();
  const nodeEnvironment = trimmed(environment, "NODE_ENV").toLowerCase();
  const workerStage = trimmed(environment, "NOTIFICATION_WORKER_STAGE").toLowerCase();
  const nonDelivery = trimmed(environment, "NOTIFICATION_WORKER_NON_DELIVERY").toLowerCase();
  const deliveryOverride = trimmed(
    environment,
    "NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY",
  ).toLowerCase();

  const localRuntime =
    deploymentEnvironment === "" &&
    ["", "development", "test"].includes(nodeEnvironment);

  if (localRuntime) {
    if (workerStage ||
        (nonDelivery && nonDelivery !== "false") ||
        (deliveryOverride && deliveryOverride !== "false")) {
      return { state: "invalid" };
    }
    return { state: "local" };
  }

  if (deploymentEnvironment === "production") {
    if (nodeEnvironment !== "production" ||
        workerStage !== "production" ||
        nonDelivery !== "false" ||
        !["", "false"].includes(deliveryOverride) ||
        trimmed(environment, "NOTIFICATION_WORKER_STAGING_DATABASE_HOST") ||
        trimmed(environment, "NOTIFICATION_WORKER_STAGING_DATABASE_PROJECT_REF")) {
      return { state: "invalid" };
    }
    return { state: "production" };
  }

  if (deploymentEnvironment === "staging") {
    if (nodeEnvironment !== "production" ||
        workerStage !== "staging" ||
        nonDelivery !== "true" ||
        deliveryOverride !== "false") {
      return { state: "invalid" };
    }
    return { state: "staging" };
  }

  return { state: "invalid" };
}

export function resolveEmailDeliveryPolicy(environment) {
  const deployment = resolveDeploymentEnvironment(environment);
  if (deployment.state === "local") {
    return { state: "allowed", mode: "local" };
  }
  if (deployment.state === "production") {
    return { state: "allowed", mode: "production" };
  }
  if (deployment.state === "staging") {
    return { state: "blocked", mode: "staging" };
  }
  return { state: "blocked", mode: "invalid" };
}