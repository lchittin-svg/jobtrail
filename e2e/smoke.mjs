import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

// Needs the API, the client and a freshly seeded demo account (npm run seed).
const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const SHOTS = new URL('../docs/screenshots', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const log = (...a) => console.log('✓', ...a);
const consoleErrors = [];

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome',
  args: ['--no-sandbox'],
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 820, deviceScaleFactor: 1 });
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
page.on('pageerror', (e) => consoleErrors.push(e.message));
page.on('dialog', (d) => d.accept());

const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
const text = () => page.evaluate(() => document.body.innerText);
const waitText = (t) =>
  page.waitForFunction((t) => document.body.innerText.includes(t), { timeout: 5000 }, t);
const byLabel = async (label) => {
  const id = await page.$$eval(
    'label',
    (ls, label) => ls.find((l) => l.textContent.trim() === label)?.htmlFor,
    label,
  );
  if (!id) throw new Error(`No label ${label}`);
  return `[id="${id}"]`;
};
const clickText = async (selector, t) => {
  const els = await page.$$(selector);
  for (const el of els)
    if ((await el.evaluate((e) => e.textContent.trim())) === t) return el.click();
  throw new Error(`No ${selector} with text ${t}`);
};

// 1. Protected route redirects to login
await page.goto(BASE + '/');
await page.waitForSelector('form');
if (!page.url().endsWith('/login')) throw new Error('not redirected to login');
log('unauthenticated user is redirected to /login');

// 2. Client validation on login
await clickText('button', 'Log in');
await waitText('Enter a valid email address');
log('login shows client-side validation');

// 3. Wrong password -> server error
await page.type(await byLabel('Email'), 'demo@jobtrail.dev');
await page.type(await byLabel('Password'), 'wrongpassword');
await clickText('button', 'Log in');
await waitText('Invalid email or password');
await shot('01-login-error');
log('wrong password shows API error');

// 4. Register new user, duplicate email check first
await page.goto(BASE + '/register');
await page.waitForSelector('form');
await page.type(await byLabel('Name'), 'Sam Taylor');
await page.type(await byLabel('Email'), 'demo@jobtrail.dev');
await page.type(await byLabel('Password'), 'password123');
await clickText('button', 'Sign up');
await waitText('already exists');
log('duplicate email shows conflict error');
const email = `sam${Date.now()}@example.com`;
await page.$eval(await byLabel('Email'), (e) => (e.value = ''));
await page.click(await byLabel('Email'), { clickCount: 3 });
await page.keyboard.press('Backspace');
await page.type(await byLabel('Email'), email);
await clickText('button', 'Sign up');
await waitText("You haven't added any applications yet");
await shot('02-empty-dashboard');
log('registration logs in and shows empty state');

// 5. Add application: validation then success
await clickText('a', 'Add your first application');
await page.waitForSelector('form');
await clickText('button', 'Save application');
await waitText('Company is required');
await page.type(await byLabel('Company *'), 'Acme Corp');
await page.type(await byLabel('Position *'), 'React Developer');
await page.select(await byLabel('Status'), 'applied');
await page.type(await byLabel('Location'), 'Remote');
await page.type(await byLabel('Salary (yearly)'), '55000');
await page.type(await byLabel('Job posting URL'), 'not-a-url');
await clickText('button', 'Save application');
await waitText('Job URL must be a valid URL');
await page.click(await byLabel('Job posting URL'), { clickCount: 3 });
await page.type(await byLabel('Job posting URL'), 'https://example.com/acme');
await page.type(await byLabel('Notes'), 'Applied via LinkedIn.');
await shot('03-add-form');
await clickText('button', 'Save application');
await waitText('Status history');
log('create form validates and saves; redirects to detail page');

// 6. Edit status -> history grows
await clickText('button', 'Edit');
await page.waitForSelector('form');
await page.select(await byLabel('Status'), 'interview');
await clickText('button', 'Save changes');
await waitText('Status history');
const badges = await page.$$eval('.timeline .badge', (b) => b.map((x) => x.textContent));
if (badges.join() !== 'Interview,Applied') throw new Error('history wrong: ' + badges);
await shot('04-detail');
log('editing status appends to history:', badges.join(' ← '));

// 7. Log out, log in as demo
await clickText('button', 'Log out');
await page.waitForSelector('form');
await page.type(await byLabel('Email'), 'demo@jobtrail.dev');
await page.type(await byLabel('Password'), 'password123');
await clickText('button', 'Log in');
await waitText('Interview rate');
await page.waitForSelector('.table');
await shot('05-dashboard');
let rows = await page.$$eval('.table tbody tr', (r) => r.length);
if (rows !== 7) throw new Error('expected 7 rows, got ' + rows);
if ((await text()).includes('Acme Corp')) throw new Error('data leak between users');
log('demo dashboard shows 7 applications and no other user data');

// 8. Filter by stat card + search
await clickText('.stat', '2Interview');
await page.waitForFunction(() => document.querySelectorAll('.table tbody tr').length === 2);
if (!page.url().includes('status=interview')) throw new Error('status not in url');
log('clicking a stat card filters list and updates URL');
await clickText('.stat', '7Total');
await page.type('input[type=search]', 'node');
await page.waitForFunction(() => document.querySelectorAll('.table tbody tr').length === 1);
await shot('06-search');
log('debounced search narrows to 1 result');
await page.reload();
await page.waitForFunction(() => document.querySelectorAll('.table tbody tr').length === 1);
if ((await page.$eval('input[type=search]', (e) => e.value)) !== 'node')
  throw new Error('search not restored');
log('filters survive a page refresh');
await page.click('input[type=search]', { clickCount: 3 });
await page.keyboard.press('Backspace');
await page.type('input[type=search]', 'zzzz');
await waitText('No applications match your filters');
log('no-results state shows');

// 9. Delete
await page.goto(BASE + '/');
await page.waitForSelector('.table');
await clickText('a', 'Greenleaf Energy');
await waitText('Status history');
await clickText('button', 'Delete');
await page.waitForSelector('.table');
await page.waitForFunction(() => !document.body.innerText.includes('Greenleaf'));
rows = await page.$$eval('.table tbody tr', (r) => r.length);
if (rows !== 6) throw new Error('delete failed');
log('delete removes the application');

// 10. Unknown id and unknown route
await page.goto(BASE + '/applications/507f1f77bcf86cd799439011');
await waitText('Application not found');
await page.goto(BASE + '/nope');
await waitText('Page not found');
log('404 states for unknown application and route');

// 11. Expired/invalid token logs out
await page.evaluate(() => localStorage.setItem('jobtrail_token', 'garbage'));
await page.goto(BASE + '/');
await page.waitForFunction(() => location.pathname === '/login');
log('invalid stored token sends user back to login');

// 12. Mobile layout screenshot
await page.type(await byLabel('Email'), 'demo@jobtrail.dev');
await page.type(await byLabel('Password'), 'password123');
await clickText('button', 'Log in');
await page.waitForSelector('.table');
await page.setViewport({ width: 390, height: 844 });
await shot('07-mobile');

const relevant = consoleErrors.filter((e) => !/Failed to load resource/.test(e));
console.log(
  relevant.length ? 'Console errors:\n' + relevant.join('\n') : '✓ no unexpected console errors',
);
await browser.close();
