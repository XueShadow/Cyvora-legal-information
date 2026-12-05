export const PRODUCTION_DATABASE_HOST: string;
export const PRODUCTION_DATABASE_PROJECT_REF: string;
export const APPROVED_DATABASE_PORT: number;
export const APPROVED_DATABASE_NAME: string;

export type DeploymentEnvironmentResult =
  | { state: "local" | "production" | "staging" }
  | { state: "invalid" };

export type EmailDeliveryPolicyResult =
  | { state: "allowed"; mode: "local" | "production" }
  | { state: "blocked"; mode: "staging" | "invalid" };

export function resolveDeploymentEnvironment(
  environment: Record<string, string | undefined>,
): DeploymentEnvironmentResult;

export function resolveEmailDeliveryPolicy(
  environment: Record<string, string | undefined>,
): EmailDeliveryPolicyResult;