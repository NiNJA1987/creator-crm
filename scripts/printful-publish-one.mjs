#!/usr/bin/env node
import { chromium } from 'playwright';
import { execSync } from 'child_process';

const templateId = process.argv[2] || '106766168';
execSync('cp -a /home/ubuntu/.config/google-chrome/. /tmp/chrome-playwright-profile/', { stdio: 'pipe' });
const browser = await chromium.launchPersistentContext('/tmp/chrome-playwright-profile', {
  headless: true,
  args: ['--no-sandbox'],
  viewport: { width: 1400, height: 900 },
});
const page = browser.pages()[0] || (await browser.newPage());
const modal = () => page.locator('.modal.in').last();

await page.goto(`https://www.printful.com/dashboard/product-templates/${templateId}`, {
  waitUntil: 'domcontentloaded',
  timeout: 60000,
});
await page.waitForTimeout(3000);

await page.locator('button:has-text("Add to store"), a:has-text("Add to store")').first().click();
await page.waitForTimeout(3500);

// Details/pricing step
const proceedMockups = modal().locator('button:has-text("Proceed to mockups"), a:has-text("Proceed to mockups")');
if (await proceedMockups.isVisible({ timeout: 8000 }).catch(() => false)) {
  await proceedMockups.click();
  await page.waitForTimeout(3500);
}

// Mockups step - choose basic mockups
const chooseMockups = modal().locator('button:has-text("Choose mockups")');
if (await chooseMockups.isVisible({ timeout: 8000 }).catch(() => false)) {
  await chooseMockups.click();
  await page.waitForTimeout(4000);

  // Select all visible mockup tiles/checkboxes
  await modal().locator('input[type="checkbox"]:visible').evaluateAll((els) => {
    for (const el of els) {
      if (!el.checked) {
        el.click();
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  }).catch(() => {});

  // View angle tabs if present
  for (const view of ['Front', 'Back', 'Left', 'Right', 'Side']) {
    const tab = modal().getByRole('button', { name: view }).or(modal().locator(`[role="tab"]:has-text("${view}")`));
    if (await tab.first().isVisible({ timeout: 500 }).catch(() => false)) {
      await tab.first().click().catch(() => {});
      await page.waitForTimeout(600);
    }
  }

  for (const label of ['Save selection', 'Save', 'Continue', 'Done', 'Apply', 'Confirm']) {
    const btn = modal().locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible({ timeout: 1000 }).catch(() => false)) {
      await btn.click();
      await page.waitForTimeout(2500);
      break;
    }
  }
}

// Advance through remaining wizard steps
for (let i = 0; i < 10; i++) {
  const text = await modal().innerText().catch(() => '');
  console.log(`Wizard step ${i}:`, text.slice(0, 120).replace(/\s+/g, ' '));

  for (const label of ['Proceed', 'Continue', 'Next', 'Publish', 'Add product', 'Submit to store', 'Submit']) {
    const btn = modal().locator(`button:has-text("${label}")`).first();
    if (await btn.isVisible({ timeout: 1000 }).catch(() => false)) {
      if (await btn.isDisabled().catch(() => false)) continue;
      await btn.click();
      await page.waitForTimeout(3500);
      break;
    }
  }

  const pub = page.locator('button:has-text("Publish"), button:has-text("Add product")').first();
  if (await pub.isVisible({ timeout: 1000 }).catch(() => false) && !(await pub.isDisabled().catch(() => true))) {
    await pub.click();
    await page.waitForTimeout(8000);
    console.log('Published via', templateId);
    break;
  }

  if (!(await modal().isVisible({ timeout: 500 }).catch(() => false))) {
    console.log('Modal closed - likely done');
    break;
  }
}

await page.screenshot({ path: `/workspace/scripts/publish-${templateId}.png`, fullPage: true });
await browser.close();
