import { describe, expect, it } from "vitest";
import {
  resolveDeploymentEnvironment,
  resolveEmailDeliveryPolicy,
} from "./deployment-policy.mjs";

describe("deployment environment policy", () => {
  it("accepts local development and test environments", () => {
    expect(resolveDeploymentEnvironment({ NODE_ENV: "development" })).toEqual({
      state: "local",
    });
    expect(resolveDeploymentEnvironment({ NODE_ENV: "test" })).toEqual({
      state: "local",
    });
    expect(resolveEmailDeliveryPolicy({ NODE_ENV: "test" }).state).toBe("allowed");
    expect(resolveDeploymentEnvironment({
      NODE_ENV: "development",
      NOTIFICATION_WORKER_STAGE: "",
      NOTIFICATION_WORKER_NON_DELIVERY: "false",
      NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
    })).toEqual({ state: "local" });
  });

  it("requires explicit production markers", () => {
    expect(resolveDeploymentEnvironment({
      NODE_ENV: "production",
      DEPLOYMENT_ENV: "production",
      NOTIFICATION_WORKER_STAGE: "production",
      NOTIFICATION_WORKER_NON_DELIVERY: "false",
      NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
    })).toEqual({ state: "production" });
    expect(resolveEmailDeliveryPolicy({
      NODE_ENV: "production",
      DEPLOYMENT_ENV: "production",
      NOTIFICATION_WORKER_STAGE: "production",
      NOTIFICATION_WORKER_NON_DELIVERY: "false",
    }).mode).toBe("production");

    expect(resolveDeploymentEnvironment({
      DEPLOYMENT_ENV: "production",
      NOTIFICATION_WORKER_STAGE: "",
      NOTIFICATION_WORKER_NON_DELIVERY: "false",
    }).state).toBe("invalid");
  });

  it("blocks staging email for every staging marker combination", () => {
    const staging = {
      NODE_ENV: "production",
      DEPLOYMENT_ENV: "staging",
      NOTIFICATION_WORKER_STAGE: "staging",
      NOTIFICATION_WORKER_NON_DELIVERY: "true",
      NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
    };
    expect(resolveEmailDeliveryPolicy(staging)).toEqual({
      state: "blocked",
      mode: "staging",
    });
    expect(resolveEmailDeliveryPolicy({
      ...staging,
      NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "true",
    }).state).toBe("blocked");
    expect(resolveEmailDeliveryPolicy({
      ...staging,
      NOTIFICATION_WORKER_NON_DELIVERY: "false",
    }).state).toBe("blocked");
  });

  it("fails closed for missing or contradictory deployment markers", () => {
    expect(resolveDeploymentEnvironment({
      DEPLOYMENT_ENV: "",
      NOTIFICATION_WORKER_STAGE: "staging",
      NODE_ENV: "production",
    }).state).toBe("invalid");
    expect(resolveDeploymentEnvironment({
      NODE_ENV: "development",
      DEPLOYMENT_ENV: "production",
      NOTIFICATION_WORKER_STAGE: "production",
      NOTIFICATION_WORKER_NON_DELIVERY: "false",
      NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
    }).state).toBe("invalid");
    expect(resolveDeploymentEnvironment({
      NODE_ENV: "test",
      DEPLOYMENT_ENV: "staging",
      NOTIFICATION_WORKER_STAGE: "staging",
      NOTIFICATION_WORKER_NON_DELIVERY: "true",
      NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
    }).state).toBe("invalid");
    expect(resolveDeploymentEnvironment({
      DEPLOYMENT_ENV: "staging",
      NOTIFICATION_WORKER_STAGE: "production",
      NOTIFICATION_WORKER_NON_DELIVERY: "true",
      NOTIFICATION_WORKER_ALLOW_STAGING_DELIVERY: "false",
    }).state).toBe("invalid");
  });
});