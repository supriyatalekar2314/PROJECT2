import { expect, test } from '@playwright/test';

test.describe('BriefReady E2E', () => {
  test('landing page loads with interactive Evidence Lock bakery preview', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Clarity Before Code/i })).toBeVisible();
    await expect(page.getByText('No Quote, No Claim.').first()).toBeVisible();
    await expect(page.getByText('bakery-demo.briefready')).toBeVisible();

    // Clicking a missing field switches proof box to "To be confirmed"
    await page.getByRole('button', { name: /Budget Range/i }).click();
    await expect(page.getByText(/No quote found in source/i)).toBeVisible();
  });

  test('full 6-step Bakery Demo workflow, Client Reply Loop, Undo, Edit, and Dashboard persistence', async ({
    page,
  }) => {
    await page.goto('/workspace?demo=bakery');
    await expect(page.getByRole('heading', { name: /1\. Paste the raw client message/i })).toBeVisible();

    // Step 1 -> Step 2 -> Step 3
    await page.getByRole('button', { name: /Analyse & Lock Evidence/i }).click();
    await expect(page.getByRole('heading', { name: /Evidence Lock Field Ledger/i })).toBeVisible({
      timeout: 15000,
    });

    // Confirm evidence-backed facts and TBC items
    await expect(page.getByText('Menu page and online ordering').first()).toBeVisible();
    await expect(page.getByText('Staff self-service price updates').first()).toBeVisible();
    await expect(page.getByText('To be confirmed').first()).toBeVisible();
    await expect(page.getByText('Detected Vague Language')).toBeVisible();

    // Open Evidence Lock modal proof
    await page.getByRole('button', { name: /SRC-0.*menu page and online ordering/i }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText('Exact Match')).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();

    // Step 4: Review & Client Reply Loop
    await page.getByRole('button', { name: /Continue to Review/i }).click();
    await expect(page.getByText('Client Reply Loop')).toBeVisible();

    // Load sample reply and merge
    await page.getByRole('button', { name: /Load sample reply/i }).click();
    await page.getByRole('button', { name: /Merge Client Reply & Update Score/i }).click();
    await expect(page.getByText(/\$6,000-\$8,000/i).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Client Reply #1/i).first()).toBeVisible();

    // Undo works cleanly
    await page.getByRole('button', { name: /Undo Last Change/i }).click();
    await expect(page.getByText(/Reverted to snapshot/i)).toBeVisible();

    // Step 5: Edit Brief
    await page.getByRole('button', { name: /5\s*Edit/i }).click();
    await expect(page.getByRole('heading', { name: /5\. Edit Brief/i })).toBeVisible();

    // Step 6: Ask & Exports
    await page.getByRole('button', { name: /Review Client Questions & Export/i }).click();
    await expect(page.getByRole('heading', { name: /6\. Prioritised Client Questions/i })).toBeVisible();
    await expect(page.getByText(/\/ 7 included/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Export Markdown/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Export PDF/i })).toBeVisible();

    // Dashboard shows saved local draft
    await page.getByRole('link', { name: 'Dashboard' }).first().click();
    await expect(page.getByRole('heading', { name: /Brief Dashboard/i })).toBeVisible();
    await expect(page.getByText(/Bakery Website/i).first()).toBeVisible();
  });

  test('API routes enforce Zod validation and return deterministic rule-only results', async ({
    request,
  }) => {
    const health = await request.get('/api/health');
    expect(health.ok()).toBe(true);
    const healthJson = await health.json();
    expect(healthJson.status).toBe('ok');

    const bad = await request.post('/api/analyse', {
      data: { sourceText: 'hi', projectType: 'website' },
    });
    expect(bad.status()).toBe(400);

    const good = await request.post('/api/analyse', {
      data: {
        sourceText:
          "Hi! We need a modern website for our bakery ASAP. It should have a menu page and online ordering. We'll send photos next week. Keep it simple so our staff can update prices.",
        projectType: 'website',
        preferAi: false,
      },
    });
    expect(good.ok()).toBe(true);
    const body = await good.json();
    expect(body.mode).toBe('rule_only');
    expect(body.questions.length).toBeLessThanOrEqual(7);
  });
});
