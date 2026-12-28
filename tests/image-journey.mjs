import assert from "node:assert/strict";
import { chromium } from "playwright";

const [baseURL, phase] = process.argv.slice(2);
const password = process.env.IMAGE_TEST_PASSWORD;
assert.ok(password);

const newPayment = { amount: 25.5, date: "2025-01-02", note: "Candidate payment" };
const priorPayment = { amount: 40.25, date: "2024-01-02", note: "Prior payment" };
const afterBackup = { amount: 12.25, date: "2025-01-03", note: "After backup" };
const schedule = { amount: 50, frequency: "monthly", dayOfMonth: 1 };
const debtFor = (total_amount) => ({ total_amount, start_date: "2025-01-01", currency: "USD", payment_schedule: schedule });
const browser = await chromium.launch();

try {
  async function request(client, method, path, status, data) {
    const response = await client.fetch(path, { method, data, maxRedirects: 0 });
    assert.equal(response.status(), status, `${method} ${path}`);
    return response.json();
  }

  async function login(username, checkWrongPassword = false) {
    const page = await browser.newPage({ baseURL });
    page.setDefaultTimeout(10_000);
    // Wait for the page's first session request: an answer from before the login that arrives after it
    // sends the browser back to /login.
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByLabel("Username").fill(username);
    const passwordField = page.getByLabel("Password");
    const submit = page.getByRole("button", { name: "Sign in", exact: true });

    if (checkWrongPassword) {
      await passwordField.fill(`${password}-wrong`);
      await submit.click();
      await page.getByText("Invalid username or password", { exact: true }).waitFor();
      const session = await request(page.request, "GET", "/api/auth/session", 200);
      assert.equal(session?.user, undefined);
      await request(page.request, "GET", "/api/debt", 401);
    }

    await passwordField.fill(password);
    await submit.click();
    await page.getByRole("button", { name: "Sign out", exact: true }).waitFor();
    const session = await request(page.request, "GET", "/api/auth/session", 200);
    assert.equal(session.user.email, username);
    return page;
  }

  async function verifyLedger(page, debt, payments) {
    const paid = payments.reduce((sum, payment) => sum + payment.amount, 0);
    assert.deepEqual(await request(page.request, "GET", "/api/debt", 200), {
      total: debt.total_amount,
      currency: "USD",
      startDate: debt.start_date ?? null,
      schedule: debt.payment_schedule ?? null,
      paid,
      remaining: debt.total_amount - paid,
      percent: debt.total_amount ? Math.round((paid / debt.total_amount) * 100) : 0,
    });
    const rows = await request(page.request, "GET", "/api/payments", 200);
    assert.deepEqual(rows.map(({ amount, date, note, created_by_name }) =>
      ({ amount, date, note, created_by_name })),
    payments.map((payment) => ({ ...payment, created_by_name: "Synthetic Owner" })));
    return rows;
  }

  async function addPayment(page, payment) {
    const saved = await request(page.request, "POST", "/api/payments", 201, payment);
    assert.ok(saved.id > 0);
    assert.equal(saved.amount, payment.amount);
    assert.equal(saved.note, payment.note);
    return saved;
  }

  if (phase === "fresh") {
    const guest = await browser.newPage({ baseURL });
    await guest.goto("/");
    await guest.waitForURL("**/login");
    for (const path of ["/api/debt", "/api/payments", "/api/notifications"]) {
      await request(guest.request, "GET", path, 401);
    }
    await request(guest.request, "PUT", "/api/debt", 401, debtFor(1));
    await request(guest.request, "POST", "/api/payments", 401, newPayment);

    const owner = await login("shamil", true);
    await verifyLedger(owner, { total_amount: 0 }, []);
    assert.deepEqual(await request(owner.request, "PUT", "/api/debt", 200, debtFor(600)), { ok: true });
    const saved = await addPayment(owner, newPayment);

    const reader = await login("janus");
    await reader.getByText("remaining of $600.00", { exact: false }).waitFor();
    assert.equal(await reader.getByRole("button", { name: "Edit Debt", exact: true }).count(), 0);
    assert.equal(await reader.getByRole("button", { name: "Add Payment", exact: true }).count(), 0);
    await request(reader.request, "PUT", "/api/debt", 403, debtFor(1));
    await request(reader.request, "POST", "/api/payments", 403, afterBackup);
    await request(reader.request, "PUT", "/api/payments", 403, { ...afterBackup, id: saved.id });
    await request(reader.request, "DELETE", `/api/payments?id=${saved.id}`, 403);
    await verifyLedger(reader, debtFor(600), [newPayment]);
  } else if (phase === "upgrade") {
    const owner = await login("shamil");
    await verifyLedger(owner, { total_amount: 500, start_date: "2024-01-01" }, [priorPayment]);
    // This write requires the schema addition and checks that notifications remain user-scoped.
    assert.deepEqual(await request(owner.request, "GET", "/api/notifications", 200), []);
    const reader = await login("janus");
    const message = "Synthetic upgrade notification";
    await request(reader.request, "POST", "/api/notifications", 201, { message });
    assert.deepEqual(await request(reader.request, "GET", "/api/notifications", 200), []);
    const notifications = await request(owner.request, "GET", "/api/notifications", 200);
    assert.deepEqual(notifications.map((notification) => notification.message), [message]);
    await request(owner.request, "PUT", "/api/debt", 200, debtFor(750));
    await addPayment(owner, newPayment);
    await verifyLedger(reader, debtFor(750), [newPayment, priorPayment]);
  } else if (phase === "after-backup") {
    const owner = await login("shamil");
    await verifyLedger(owner, debtFor(750), [newPayment, priorPayment]);
    await addPayment(owner, afterBackup);
    await verifyLedger(owner, debtFor(750), [afterBackup, newPayment, priorPayment]);
  } else if (phase === "restart" || phase === "restore" || phase === "check-source") {
    const reader = await login("janus");
    const payments = phase === "restore"
      ? [newPayment, priorPayment]
      : [afterBackup, newPayment, priorPayment];
    await verifyLedger(reader, debtFor(750), payments);
  } else {
    throw new Error(`Unknown phase: ${phase}`);
  }

  console.log(`Debt Tracker ${phase} passed`);
} finally {
  await browser.close();
}
