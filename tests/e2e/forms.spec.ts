import { expect, open, sql, test } from './base';
test.beforeEach(() => { sql('DELETE FROM rate_limits'); });
const wait = () => new Promise((r) => setTimeout(r, 3100)); // the forms refuse anything sent within three seconds
const CV = { name: 'cv.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n') };

test('contact: errors, then sent', async ({ page }) => {
  await open(page, '/contact/?subject=Hello%20there');
  const f = page.locator('main form').first();
  await expect(f.locator('[name=subject]')).toHaveValue('Hello there');
  await f.getByRole('button', { name: /send|submit/i }).click();
  await expect(f.locator('[name=name]')).toHaveAttribute('aria-invalid', 'true');
  await expect(f.locator('[name=name]')).toBeFocused();
  await f.locator('[name=name]').fill('E2E Visitor');
  await f.locator('[name=email]').fill('e2e@example.com');
  await f.locator('[name=message]').fill('A message from the browser test.');
  await wait();
  await f.getByRole('button', { name: /send|submit/i }).click();
  await expect(page.locator('main .form-done')).toBeVisible();
  expect(sql("SELECT COUNT(*) FROM enquiries WHERE form='contact' AND email='e2e@example.com' AND page_path='/contact/'")).not.toBe('0');
});
test('pricing on a product page keeps the product', async ({ page }) => {
  await open(page, '/product/hawk-640-50/');
  const f = page.locator('#request-pricing form');
  await f.locator('[name=name]').fill('Pricing Person');
  await f.locator('[name=email]').fill('price@example.com');
  await wait();
  await f.getByRole('button').last().click();
  await expect(page.locator('#request-pricing')).toContainText(/thank/i);
  expect(sql("SELECT product_name FROM enquiries WHERE email='price@example.com' LIMIT 1")).toBe('Hawk 640-50');
});
test('the pricing dialog, opened from the header', async ({ page, isMobile }) => {
  await open(page, '/about-us/');
  await page.locator(isMobile ? '.bar' : '[data-header]').getByText('Request Pricing').first().click();
  const d = page.getByRole('dialog');
  await d.locator('select[name=product] option').nth(5).waitFor({ state: 'attached' });
  await d.locator('[name=product]').selectOption('lrf-1800');
  await d.locator('[name=name]').fill('Dialog Person');
  await d.locator('[name=email]').fill('dialog@example.com');
  await wait();
  await d.locator('button[type=submit]').click();
  await expect(d).toContainText(/thank/i);
  await page.keyboard.press('Escape');
  await expect(d).toBeHidden();
  expect(sql("SELECT product_name FROM enquiries WHERE email='dialog@example.com' LIMIT 1")).toBe('LRF 1800');
});
test('support and careers', async ({ page }) => {
  await open(page, '/support/');
  let f = page.locator('main form').first();
  await f.locator('[name=name]').fill('Support Person');
  await f.locator('[name=email]').fill('support@example.com');
  await f.locator('[name=topic]').first().selectOption('manual');
  await wait();
  await f.locator('button[type=submit]').click();
  await expect(page.locator('main')).toContainText(/thank/i);
  await open(page, '/careers/');
  f = page.locator('main form').first();
  await f.locator('[name=name]').fill('Job Person');
  await f.locator('[name=email]').fill('job@example.com');
  await f.locator('[name=phone]').fill('0888 123 456');
  await f.locator('[name=position]').selectOption('cpp');
  await f.locator('[name=message]').fill('I would like to apply for this job.');
  await wait();
  await f.locator('button[type=submit]').click();
  await expect(f.locator('[name=cv]')).toHaveAttribute('aria-invalid', 'true');
  await f.locator('[name=cv]').setInputFiles(CV);
  await f.locator('button[type=submit]').click();
  await expect(page.locator('main')).toContainText(/thank/i);
  expect(sql("SELECT COUNT(*) FROM enquiry_files f JOIN enquiries e ON e.id=f.enquiry_id WHERE e.email='job@example.com'")).not.toBe('0');
});
test('newsletter', async ({ page }) => {
  await open(page, '/privacy/');
  const f = page.locator('.ftr form');
  await f.locator('[name=email]').fill('news@example.com');
  await wait();
  await f.locator('button').click();
  await expect(f.locator('[name=consent]')).toHaveAttribute('aria-invalid', 'true');
  await f.locator('[name=consent]').check();
  await f.locator('button').click();
  await expect(page.locator('.ftr')).toContainText(/thank/i);
});
test.describe('when sending fails', () => {
  test.use({ allow: [/500|enquiry\.php/] });
  test('the text stays and the phone number is offered', async ({ page }) => {
    await page.route('**/api/enquiry.php', (r) => r.fulfill({ status: 500, body: '{"ok":false}' }));
    await open(page, '/contact/');
    const f = page.locator('main form').first();
    for (const [k, v] of [['name', 'Unlucky'], ['email', 'u@example.com'], ['subject', 'Hi'], ['message', 'This one will fail.']]) await f.locator(`[name=${k}]`).fill(v);
    await wait();
    await f.locator('button[type=submit]').click();
    await expect(f.getByRole('alert').or(f.locator('[aria-live]')).first()).toContainText('602-284-8038');
    await expect(f.locator('[name=message]')).toHaveValue('This one will fail.');
  });
});
