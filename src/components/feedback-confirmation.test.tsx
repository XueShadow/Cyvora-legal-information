// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FeedbackConfirmation } from "@/components/feedback-confirmation";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

describe("feedback confirmation", () => {
  it.each(["failed", "not_configured", "unknown"])(
    "does not show a success confirmation when delivery is %s",
    (delivery) => {
      sessionStorage.setItem(
        "cyvora:feedback:reference",
        "CVR-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      );
      sessionStorage.setItem("cyvora:feedback:delivery", delivery);

      render(<FeedbackConfirmation channel="feedback" />);

      expect(screen.queryByRole("heading", {
        name: "Your feedback was accepted for email delivery.",
      })).toBeNull();
      expect(screen.getByRole("heading", {
        name: delivery === "failed"
          ? "Your feedback is stored, but email delivery could not be confirmed."
          : delivery === "not_configured"
            ? "Email delivery is not configured."
            : "Submission status is not confirmed.",
      })).toBeTruthy();
    },
  );
});
