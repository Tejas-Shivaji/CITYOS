import { test, expect } from "@playwright/test";

test("CITYOS complete digital twin end-to-end verification", async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      // Ignore WebGL software fallback notice or benign ws disconnect during teardown
      if (!text.includes("WebSocket")) {
        consoleErrors.push(text);
      }
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  // 1. Landing Page + Preview + Enter Control Centre
  await page.goto("/");
  await expect(page.getByText(/Understand\. Simulate\./i)).toBeVisible();
  await expect(page.getByTestId("simulated-badge").first()).toBeVisible();
  await page.getByTestId("landing-enter-cta").click();

  // 2. Command Centre + Start Simulation + Step
  await expect(page.getByTestId("command-centre-page")).toBeVisible();
  await expect(page.getByTestId("sim-step-count")).toBeVisible();
  const initialStep = parseInt((await page.getByTestId("sim-step-count").textContent()) || "0", 10);
  await page.getByTestId("btn-sim-start").click();
  await expect(page.getByTestId("btn-sim-pause")).toBeVisible({ timeout: 10000 });
  await page.getByTestId("btn-sim-step").click();
  await expect
    .poll(async () => parseInt((await page.getByTestId("sim-step-count").textContent()) || "0", 10), {
      timeout: 15000,
    })
    .toBeGreaterThan(initialStep);
  await page.getByTestId("btn-sim-pause").click();

  // 3. Interactive 3D Map + Layer Toggles + Road Selection
  await page.goto("/app/map");
  await expect(page.getByTestId("interactive-map-page")).toBeVisible();
  await expect(page.locator("canvas, [data-testid='tactical-city-viewport']").first()).toBeVisible();
  await page.getByTestId("layer-toggle-electricity").click();
  await page.getByTestId("layer-toggle-water").click();
  await page.getByTestId("quick-select-road").selectOption("R23");
  await expect(page.getByTestId("object-inspector-panel")).toBeVisible();

  // 4. Traffic Operations: Close Road R23 + Verify Rerouting & Before/After Comparison
  await page.goto("/app/traffic");
  await expect(page.getByTestId("traffic-operations-page")).toBeVisible();
  await page.getByTestId("traffic-road-select").selectOption("R23");
  await page.getByTestId("btn-close-and-compare").click();
  await expect(page.getByTestId("closure-comparison-results")).toBeVisible({ timeout: 20000 });
  await expect(page.getByText(/Alternate detour corridors available/i)).toBeVisible();

  // 5. Cut-edge R34 check: must report NO alternate path
  await page.getByTestId("traffic-road-select").selectOption("R34");
  await page.getByTestId("btn-run-closure-comparison").click();
  await expect(page.getByText(/NO alternate path/i).first()).toBeVisible({ timeout: 20000 });

  // 6. Electricity & Water Monitoring views
  await page.goto("/app/electricity");
  await expect(page.getByTestId("electricity-page")).toBeVisible();
  await page.goto("/app/water");
  await expect(page.getByTestId("water-page")).toBeVisible();

  // 7. Create an Incident & verify persistence in list
  await page.goto("/app/incidents");
  await page.getByTestId("incident-category-select").selectOption("pipeline_failure");
  await page.getByTestId("incident-description-input").fill("E2E verified pipeline rupture on P04.");
  await page.getByTestId("btn-create-incident").click();
  await expect(page.getByTestId("incident-list")).toContainText("E2E verified pipeline rupture on P04.");

  // 8. Scenario Studio & Scenario Comparison
  await page.goto("/app/scenarios");
  await expect(page.getByTestId("scenario-studio-page")).toBeVisible();
  await page.goto("/app/compare");
  await page.getByTestId("btn-compare-scenarios").click();
  await expect(page.getByTestId("scenario-comparison-results")).toBeVisible({ timeout: 20000 });

  // 9. AI City Analyst, Analytics & Settings
  await page.goto("/app/analyst");
  await page.getByTestId("btn-ai-analyze").click();
  await expect(page.getByTestId("ai-analysis-output")).toBeVisible({ timeout: 15000 });

  await page.goto("/app/analytics");
  await expect(page.getByTestId("analytics-traffic-panel")).toBeVisible();

  await page.goto("/app/settings");
  await expect(page.getByTestId("settings-page")).toBeVisible();

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
