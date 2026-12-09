import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  const page = await context.newPage();

  const consoleLogs = [];
  page.on('console', msg => consoleLogs.push(`[${msg.type()}] ${msg.text()}`));
  page.on('pageerror', err => consoleLogs.push(`[PAGE_ERROR] ${err.message}`));

  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  // Click on "Курсы" tab in bottom navigation
  await page.click('button:has-text("Курсы")');
  await page.waitForTimeout(600);

  // Check default calculator state: 100 USD -> 303 BYN
  const calcText = await page.textContent('section');
  console.log('Calc header visible:', calcText?.includes('Калькулятор конвертации'));

  // Get converted amount displayed
  const convertedText = await page.evaluate(() => {
    const el = document.querySelector('section');
    return el ? el.innerText : '';
  });
  console.log('--- CONVERTER SECTION TEXT ---');
  console.log(convertedText.slice(0, 500));

  await page.screenshot({ path: '.playwright-cli/mobile-rates-calc.png' });

  // Test clicking preset 50
  await page.click('button:has-text("50")');
  await page.waitForTimeout(300);
  await page.screenshot({ path: '.playwright-cli/mobile-rates-50.png' });

  // Test switching to Crypto tab in calculator
  await page.click('button:has-text("Криптовалюты")');
  await page.waitForTimeout(300);
  await page.screenshot({ path: '.playwright-cli/mobile-rates-crypto-calc.png' });

  // Scroll to cryptocurrency rates section
  await page.evaluate(() => {
    window.scrollBy(0, 600);
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: '.playwright-cli/mobile-rates-crypto-table.png' });

  // Desktop view
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.screenshot({ path: '.playwright-cli/desktop-rates.png' });

  console.log('Console logs count:', consoleLogs.length);
  if (consoleLogs.length > 0) {
    console.log('Console logs:', consoleLogs.slice(0, 10));
  }

  await browser.close();
  console.log('Browser test finished successfully.');
}

main().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
