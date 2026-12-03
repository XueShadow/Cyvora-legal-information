import { expect, test } from "@playwright/test";

test("key product and support routes render", async ({ page }) => {
  const routes = [
    ["/", "Pause before"],
    ["/application", "Cyvora for Android"],
    ["/features/quick-scan", "Quick Scan"],
    ["/download", "Get Cyvora from a verified source."],
    ["/documentation/quick-scan", "Using Quick Scan"],
    ["/faq", "Frequently asked questions"],
    ["/feedback", "Help make Cyvora clearer and better."],
    ["/feedback/privacy", "Feedback Privacy Notice"],
    ["/feedback/confirmation", "No submission confirmation is available."],
    ["/security/report", "Report a security concern privately."],
    ["/security/confirmation", "No submission confirmation is available."],
    ["/legal", "Legal Center"],
    ["/legal/privacy-policy", "Privacy Policy"],
    ["/legal/terms-of-service", "Terms of Service"],
    ["/legal/eula", "End User License Agreement"],
    ["/legal/security-disclaimer", "Security Disclaimer"],
    ["/legal/cookie-policy", "Cookie Policy"],
    ["/legal/acceptable-use", "Acceptable Use"],
    ["/legal/data-retention", "Data Retention"],
    ["/legal/data-deletion", "Data Deletion"],
    ["/legal/third-party-services", "Third-Party Services"],
    ["/legal/children-and-family-privacy", "Children and Family Privacy"],
    ["/legal/security-disclosure", "Security Disclosure"],
  ] as const;

  for (const [path, heading] of routes) {
    const response = await page.request.get(path);
    expect(response?.status(), path).toBe(200);
    const body = await response.text();
    expect(body, path).toContain(heading);
    if (path === "/legal" || path.startsWith("/legal/") || path === "/feedback/privacy") {
      expect(body, path).toContain("Draft — not legally approved.");
      expect(body, path).toContain("No effective date or approved policy version has been assigned.");
    }
    if (path === "/") {
      expect(response.headers()["x-content-type-options"]).toBe("nosniff");
      expect(response.headers()["x-frame-options"]).toBe("DENY");
      expect(response.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(response.headers()["permissions-policy"]).toContain("camera=()");
      expect(response.headers()["cross-origin-resource-policy"]).toBe("same-origin");
      expect(response.headers()["cross-origin-opener-policy"]).toBe("same-origin");
      expect(response.headers()["x-permitted-cross-domain-policies"]).toBe("none");
      expect(response.headers()["content-security-policy-report-only"]).toContain(
        "default-src 'self'",
      );
    }
  }

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Pause before");
});

test("feedback and security reports reach private confirmation pages only after accepted responses", async ({ page }) => {
  const reference = "CVR-0123456789ABCDEF0123456789ABCDEF";
  await page.route("**/api/feedback", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ status: "persisted", delivery: "accepted", reference }),
  }));
  await page.goto("/feedback");
  await page.getByLabel(/What is this about/).selectOption("suggestion");
  await page.getByLabel(/Subject/).fill("A useful improvement");
  await page.getByLabel(/Description/).fill("A useful suggestion with enough detail to meet the required length.");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page).toHaveURL(/\/feedback\/confirmation$/);
  await expect(page.getByText(reference)).toBeVisible();
  await expect(page.getByText(/does not confirm final inbox delivery/)).toBeVisible();

  await page.route("**/api/security-report", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ status: "persisted", delivery: "accepted", reference }),
  }));
  await page.goto("/security/report");
  await page.getByLabel(/Subject/).fill("A private security report");
  await page.getByLabel(/Security report/).fill("A private report with enough non-sensitive detail for initial review.");
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page).toHaveURL(/\/security\/confirmation$/);
  await expect(page.getByText(/No report status or response time/)).toBeVisible();
});

test("live feedback endpoints fail closed without private delivery services", async ({ request, baseURL }) => {
  for (const path of ["/api/feedback", "/api/security-report"]) {
    const response = await request.post(`${baseURL}${path}`, {
      headers: {
        Origin: baseURL!,
        "Content-Type": "application/json",
      },
      data: {
        category: path === "/api/security-report" ? "security_report" : "suggestion",
        subject: "Integration probe",
        description: "A non-sensitive integration probe that must not be delivered.",
      },
    });

    expect(response.status(), path).toBe(503);
    await expect(response.json()).resolves.toHaveProperty("error");
  }
});

test("mobile navigation, search, FAQ filter, and layout work", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toContainText("Feedback");

  await page.goto("/search", { waitUntil: "domcontentloaded" });
  await page.getByRole("searchbox").fill("scan");
  await expect(page.locator(".search-results li").first()).toBeVisible();

  await page.goto("/faq", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Privacy", exact: true }).click();
  await expect(page.locator(".faq-item")).toHaveCount(3);

  for (const path of ["/", "/download", "/documentation/quick-scan", "/faq", "/feedback"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(dimensions.content, path).toBeLessThanOrEqual(dimensions.viewport);
  }

  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(dimensions.content, `home at ${width}px`).toBeLessThanOrEqual(dimensions.viewport);
  }
});
