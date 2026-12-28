/**
 * End-to-end smoke for the Piso Luna MVP (backlog T-04).
 *
 * Runs against an already deployed instance (default http://localhost:5001,
 * the Docker staging container) and never starts the app itself: see
 * playwright.config.ts and docs/07-informe-qa.md.
 *
 * IMPORTANT: the suite does NOT clean the database. The app has no delete
 * endpoint (out of scope in docs/04-backlog.md), so the expense posted by
 * test 2 stays in SQLite forever. `mode: "serial"` makes the order explicit
 * and lets each test assert deltas instead of absolute state:
 *
 *   1. "seeded flat, no expenses" is the only test that needs a clean base.
 *      It fails with a reset hint if the volume already holds expenses; in
 *      serial mode that failure skips tests 2 and 3, so a dirty database never
 *      turns into a cascade of misleading errors.
 *   2. "adds 'Compra 30,00 €'" captures the row count *before* posting and
 *      asserts it grew by exactly one, then locates the new row by concept
 *      (the list is newest-first). Its balance assertions (Ana +20,00 € and a
 *      0 total) are the acceptance criterion itself and rely on the clean base
 *      that test 1 guarantees.
 *   3. "rejects an invalid amount" captures the row count before and asserts it
 *      did NOT change, instead of requiring an empty list.
 *
 * When test 1 fails, reset the staging volume and redeploy:
 *
 *   docker compose -p app-staging down -v
 *   node scripts/deploy.mjs staging
 *
 * `retries` is 0 on purpose: re-running a test that already posted an expense
 * would see a dirty database instead of a real failure.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";

const EMPTY_STATE_TEXT = "Todavía no hay gastos. Añade el primero.";
const AMOUNT_ERROR_TEXT = "El importe debe ser mayor que 0,00 €.";
const AMOUNT_FORMAT_ERROR_TEXT = "Introduce un importe válido (por ejemplo, 12,50).";
const AMOUNT_DECIMALS_ERROR_TEXT =
  "Usa como máximo 2 decimales (por ejemplo, 10,50).";
const RESET_HINT =
  "The database must be seeded and empty. Reset it with: " +
  "docker compose -p app-staging down -v && node scripts/deploy.mjs staging";

// Explicit order: test 2 leaves an expense behind and test 1 needs a clean base.
test.describe.configure({ mode: "serial" });

/** Waits until the expenses section stops showing its loading placeholder. */
async function waitForExpensesLoaded(page: Page): Promise<void> {
  await expect
    .poll(
      async () => {
        const rows = await page.locator("#expenses li").count();
        // With rows the placeholder is hidden but keeps "Cargando…" as text,
        // so row count is the only reliable signal on the non-empty branch.
        if (rows > 0) {
          return "rows";
        }
        return ((await page.locator("#expenses-empty").textContent()) ?? "").trim();
      },
      { message: "the expenses section never finished loading" },
    )
    .not.toBe("Cargando…");
}

/** Asserts the list is empty; only the clean-state test may require this. */
async function expectEmptyExpenseList(page: Page): Promise<void> {
  const empty = page.locator("#expenses-empty");
  await expect(empty, RESET_HINT).toBeVisible();
  await expect(empty, RESET_HINT).toHaveText(EMPTY_STATE_TEXT);
  await expect(page.locator("#expenses li"), RESET_HINT).toHaveCount(0);
}

/** Types an expense in the form and submits it. */
async function addExpense(
  page: Page,
  input: { readonly amount: string; readonly concept: string; readonly payer: string },
): Promise<void> {
  await page.locator("#amount").fill(input.amount);
  await page.locator("#concept").fill(input.concept);
  await page.locator("#payer").selectOption({ label: input.payer });
  await page.getByRole("button", { name: "Guardar gasto" }).click();
}

function expenseRows(page: Page): Locator {
  return page.locator("#expenses li");
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: "Piso Luna" })).toBeVisible();
  await expect(page).toHaveTitle(/Piso Luna/);

  // The page boots with three parallel fetches. The payer select starts
  // disabled and is only enabled once members arrive, so it doubles as the
  // "page is ready" signal without fixed waits.
  await expect(page.locator("#payer")).toBeEnabled();
  await expect(page.locator("#balance-amount")).not.toHaveText("Cargando…");
  await expect(page.locator("#balances-total")).not.toHaveText("Cargando…");
  await waitForExpensesLoaded(page);

  // No empty-list guard here on purpose: only the first test needs a clean
  // base (see the file header).
});

test("shows the seeded flat with zero balances and no expenses", async ({ page }) => {
  // The one test that requires an untouched database; fails with RESET_HINT.
  await expectEmptyExpenseList(page);

  await expect(page.locator("#payer option")).toHaveText(["Ana", "Luis", "Bea"]);
  await expect(page.locator("#payer > option:checked")).toHaveText("Ana");

  await expect(page.locator("#balance-amount")).toHaveText("0,00 €");
  await expect(page.locator("#balance-text")).toHaveText("estás en paz");
  await expect(page.locator("#balances-total")).toHaveText("0,00 €");
  await expect(page.locator(".footer")).toContainText("La suma de saldos es 0,00 €");
});

test("adds 'Compra 30,00 €' paid by Ana and updates the balances", async ({ page }) => {
  const rows = expenseRows(page);
  const rowsBefore = await rows.count();

  await addExpense(page, { amount: "30,00", concept: "Compra", payer: "Ana" });

  await expect(page.locator("#form-status")).toHaveText("Gasto añadido");

  // No fixed sleeps: poll until the refreshed list holds exactly one more row.
  await expect.poll(() => rows.count()).toBe(rowsBefore + 1);

  // The list is newest-first, so the row just created is the first "Compra".
  const row = rows.filter({ hasText: "Compra" }).first();
  await expect(row.locator(".expense-concept")).toHaveText("Compra");
  await expect(row.locator(".expense-amount")).toHaveText("30,00 €");
  await expect(row.locator(".expense-meta")).toHaveText(/pagó Ana$/);

  // Ana's card and the footer are rendered from GET /api/balances. Valid only
  // with the clean base asserted by the first test.
  await expect(page.locator("#balance-amount")).toHaveText("+20,00 €");
  await expect(page.locator("#balance-text")).toHaveText("te deben 20,00 €");
  await expect(page.locator("#balances-total")).toHaveText("0,00 €");
  await expect(page.locator(".footer")).toContainText("La suma de saldos es 0,00 €");

  // The page only shows Ana; the API proves Luis and Bea owe 10,00 € each.
  // The 0 total is the invariant that holds with any number of expenses.
  const response = await page.request.get("/api/balances");
  expect(response.status()).toBe(200);

  const body = (await response.json()) as {
    members: { name: string; paidCents: number; owedCents: number; netCents: number }[];
    totalNetCents: number;
  };
  const byName = Object.fromEntries(
    body.members.map((member) => [member.name, member.netCents]),
  );
  expect(byName).toEqual({ Ana: 2000, Luis: -1000, Bea: -1000 });
  expect(body.totalNetCents).toBe(0);
});

test("rejects an invalid amount without sending the form", async ({ page }) => {
  const rows = expenseRows(page);
  const rowsBefore = await rows.count();

  const amount = page.locator("#amount");
  const amountField = page.locator(".field").filter({ has: amount });
  const amountError = amountField.getByRole("alert");

  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/api/expenses")) {
      posts.push(request.url());
    }
  });

  const invalidAmounts: [string, string][] = [
    ["abc", AMOUNT_FORMAT_ERROR_TEXT],
    ["0", AMOUNT_ERROR_TEXT],
    ["10,005", AMOUNT_DECIMALS_ERROR_TEXT],
    ["1.234,56", AMOUNT_FORMAT_ERROR_TEXT],
  ];

  for (const [invalid, expectedError] of invalidAmounts) {
    await addExpense(page, { amount: invalid, concept: "Compra", payer: "Ana" });

    await expect(amountError).toBeVisible();
    await expect(amountError).toHaveText(expectedError);
    await expect(amount).toHaveAttribute("aria-invalid", "true");

    // Nothing was sent and the list is untouched: same row count, not zero.
    await expect(page.locator("#form-status")).toHaveText("");
    await expect(rows).toHaveCount(rowsBefore);
    // Always 0, whatever the number of expenses.
    await expect(page.locator("#balances-total")).toHaveText("0,00 €");
  }

  expect(posts).toHaveLength(0);
});
