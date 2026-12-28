/**
 * Single-page UI for Piso Luna (T-03).
 *
 * Plain ES module, no frameworks and no CDN. Server data is always rendered
 * with textContent/createElement, never with innerHTML.
 */
import {
  amountErrorMessage,
  balanceText as describeBalance,
  formatCents,
  formatDate,
  formatSignedCents,
  parseAmountToCents,
} from "./format.js";

const ANA_NAME = "Ana";
const SUBMIT_LABEL = "Guardar gasto";
const SUBMITTING_LABEL = "Guardando…";

const elements = {
  balanceAmount: document.querySelector("#balance-amount"),
  balanceText: document.querySelector("#balance-text"),
  total: document.querySelector("#balances-total"),
  expensesList: document.querySelector("#expenses"),
  expensesEmpty: document.querySelector("#expenses-empty"),
  form: document.querySelector("#expense-form"),
  amount: document.querySelector("#amount"),
  concept: document.querySelector("#concept"),
  payer: document.querySelector("#payer"),
  amountError: document.querySelector("#amount-error"),
  conceptError: document.querySelector("#concept-error"),
  payerError: document.querySelector("#payer-error"),
  formError: document.querySelector("#form-error"),
  formStatus: document.querySelector("#form-status"),
  submit: document.querySelector("#submit"),
  loadError: document.querySelector("#load-error"),
  loadErrorText: document.querySelector("#load-error-text"),
  retry: document.querySelector("#retry"),
};

const fields = [
  { input: elements.amount, error: elements.amountError },
  { input: elements.concept, error: elements.conceptError },
  { input: elements.payer, error: elements.payerError },
];

let members = [];
let submitting = false;

function todayIsoDate() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

async function fetchJson(url, init) {
  const response = await fetch(url, {
    ...init,
    headers: {
      accept: "application/json",
      ...(init && init.body ? { "content-type": "application/json" } : {}),
      ...(init && init.headers ? init.headers : {}),
    },
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

/* ---------------------------------------------------------------- rendering */

function renderMembers(list) {
  members = list;
  const select = elements.payer;
  select.replaceChildren();
  select.disabled = false;

  if (list.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "No hay miembros";
    select.append(option);
    select.disabled = true;
    return;
  }

  const ordered = [...list].sort((a, b) => a.position - b.position);
  const defaultMember = ordered.find((member) => member.name === ANA_NAME) ?? ordered[0];

  for (const member of ordered) {
    const option = document.createElement("option");
    option.value = String(member.id);
    option.textContent = member.name;
    if (member.id === defaultMember.id) {
      option.defaultSelected = true;
    }
    select.append(option);
  }
  select.value = String(defaultMember.id);
}

function renderExpenses(expenses) {
  const list = elements.expensesList;
  list.replaceChildren();

  if (expenses.length === 0) {
    elements.expensesEmpty.textContent = "Todavía no hay gastos. Añade el primero.";
    elements.expensesEmpty.hidden = false;
    list.hidden = true;
    return;
  }

  elements.expensesEmpty.hidden = true;
  list.hidden = false;
  const today = todayIsoDate();

  for (const expense of expenses) {
    const item = document.createElement("li");
    item.className = "expense";

    const main = document.createElement("div");
    main.className = "expense-main";

    const concept = document.createElement("p");
    concept.className = "expense-concept";
    concept.textContent = expense.concept;

    const meta = document.createElement("p");
    meta.className = "expense-meta";
    const payer = expense.payerName ?? "—";
    meta.textContent = `${formatDate(expense.spentOn, today)} · pagó ${payer}`;

    const amount = document.createElement("p");
    amount.className = "expense-amount";
    amount.textContent = formatCents(expense.amountCents);

    main.append(concept, meta);
    item.append(main, amount);
    list.append(item);
  }
}

function renderBalances(balances) {
  const list = Array.isArray(balances.members) ? balances.members : [];
  const ana = list.find((member) => member.name === ANA_NAME) ?? list[0];

  if (!ana) {
    elements.balanceAmount.textContent = "—";
    elements.balanceText.textContent = "";
  } else {
    const netCents = Number(ana.netCents);
    elements.balanceAmount.textContent = formatSignedCents(netCents);
    elements.balanceText.textContent = describeBalance(netCents);
    elements.balanceAmount.dataset.state =
      netCents > 0 ? "positive" : netCents < 0 ? "negative" : "zero";
  }

  const totalNetCents = Number(balances.totalNetCents);
  elements.total.textContent = formatCents(Number.isFinite(totalNetCents) ? totalNetCents : 0);
}

/* ------------------------------------------------- loading and error helpers */

function showLoading() {
  elements.balanceAmount.textContent = "Cargando…";
  elements.balanceAmount.removeAttribute("data-state");
  elements.balanceText.textContent = "";
  elements.total.textContent = "Cargando…";
  elements.expensesEmpty.textContent = "Cargando…";
  elements.expensesEmpty.hidden = false;
  elements.expensesList.hidden = true;
  elements.expensesList.replaceChildren();
  elements.payer.disabled = true;
}

function showLoadError(message) {
  elements.loadErrorText.textContent = message;
  elements.loadError.hidden = message.length === 0;
}

function clearFieldError(input, errorNode) {
  errorNode.textContent = "";
  errorNode.hidden = true;
  input.removeAttribute("aria-invalid");
}

function clearAllFieldErrors() {
  for (const field of fields) {
    clearFieldError(field.input, field.error);
  }
  elements.formError.textContent = "";
  elements.formError.hidden = true;
}

function showFieldError(input, errorNode, message) {
  errorNode.textContent = message;
  errorNode.hidden = false;
  input.setAttribute("aria-invalid", "true");
}

function showFormError(message) {
  elements.formError.textContent = message;
  elements.formError.hidden = false;
}

function showSuccess(message) {
  elements.formStatus.textContent = message;
}

/* ---------------------------------------------------------------- data flow */

async function loadAll() {
  showLoadError("");
  showLoading();

  try {
    const [membersData, expensesData, balancesData] = await Promise.all([
      fetchJson("/api/members"),
      fetchJson("/api/expenses"),
      fetchJson("/api/balances"),
    ]);
    renderMembers(Array.isArray(membersData.members) ? membersData.members : []);
    renderExpenses(Array.isArray(expensesData.expenses) ? expensesData.expenses : []);
    renderBalances(balancesData);
  } catch {
    showLoadError("No hemos podido cargar los datos. Comprueba tu conexión e inténtalo de nuevo.");
    elements.balanceAmount.textContent = "—";
    elements.balanceText.textContent = "";
    elements.total.textContent = "—";
    elements.expensesEmpty.textContent = "No se pudieron cargar los gastos.";
    elements.expensesEmpty.hidden = false;
    elements.expensesList.hidden = true;
  }
}

async function refreshExpensesAndBalances() {
  const [expensesData, balancesData] = await Promise.all([
    fetchJson("/api/expenses"),
    fetchJson("/api/balances"),
  ]);
  renderExpenses(Array.isArray(expensesData.expenses) ? expensesData.expenses : []);
  renderBalances(balancesData);
}

/* --------------------------------------------------------------- form logic */

function readForm() {
  return {
    amountCents: parseAmountToCents(elements.amount.value),
    concept: elements.concept.value.trim(),
    payerId: Number.parseInt(elements.payer.value, 10),
  };
}

function validateForm(values) {
  clearAllFieldErrors();
  let firstInvalid = null;

  const amountError = amountErrorMessage(elements.amount.value);
  if (values.amountCents === null || amountError.length > 0) {
    showFieldError(
      elements.amount,
      elements.amountError,
      amountError || "El importe debe ser mayor que 0,00 €.",
    );
    firstInvalid ??= elements.amount;
  }

  if (values.concept.length === 0) {
    showFieldError(elements.concept, elements.conceptError, "Escribe un concepto.");
    firstInvalid ??= elements.concept;
  } else if (values.concept.length > 80) {
    showFieldError(
      elements.concept,
      elements.conceptError,
      "El concepto no puede pasar de 80 caracteres.",
    );
    firstInvalid ??= elements.concept;
  }

  const payerExists = members.some((member) => member.id === values.payerId);
  if (!payerExists) {
    showFieldError(elements.payer, elements.payerError, "Elige quién pagó el gasto.");
    firstInvalid ??= elements.payer;
  }

  if (firstInvalid !== null) {
    firstInvalid.focus();
    return false;
  }
  return true;
}

function applyServerErrors(serverFields, message) {
  clearAllFieldErrors();
  let firstInvalid = null;

  const known = [
    { name: "amount", input: elements.amount, error: elements.amountError },
    { name: "concept", input: elements.concept, error: elements.conceptError },
    { name: "payerId", input: elements.payer, error: elements.payerError },
  ];

  for (const field of known) {
    const fieldMessage = serverFields[field.name];
    if (typeof fieldMessage === "string" && fieldMessage.length > 0) {
      showFieldError(field.input, field.error, fieldMessage);
      firstInvalid ??= field.input;
    }
  }

  if (firstInvalid !== null) {
    firstInvalid.focus();
    return;
  }
  showFormError(message || "Revisa los campos marcados.");
}

async function handleSubmit(event) {
  event.preventDefault();
  if (submitting) {
    return;
  }

  clearAllFieldErrors();
  elements.formStatus.textContent = "";

  const values = readForm();
  if (!validateForm(values)) {
    return;
  }

  submitting = true;
  elements.form.setAttribute("aria-busy", "true");
  elements.submit.disabled = true;
  elements.submit.textContent = SUBMITTING_LABEL;

  try {
    const response = await fetch("/api/expenses", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        concept: values.concept,
        amount: values.amountCents,
        payerId: values.payerId,
      }),
    });
    const data = await response.json().catch(() => null);

    if (response.status === 201) {
      elements.form.reset();
      clearAllFieldErrors();
      showSuccess("Gasto añadido");
      try {
        await refreshExpensesAndBalances();
      } catch {
        showLoadError(
          "El gasto se guardó, pero no hemos podido actualizar la lista. Recarga la página.",
        );
      }
      return;
    }

    if (response.status === 400) {
      if (data && data.fields && typeof data.fields === "object") {
        applyServerErrors(data.fields, data.message);
      } else {
        showFormError("Revisa los campos marcados.");
      }
      return;
    }

    throw new Error(`HTTP ${response.status}`);
  } catch {
    showFormError(
      "No hemos podido guardar el gasto. Comprueba tu conexión e inténtalo de nuevo.",
    );
  } finally {
    submitting = false;
    elements.form.removeAttribute("aria-busy");
    elements.submit.disabled = false;
    elements.submit.textContent = SUBMIT_LABEL;
  }
}

/* -------------------------------------------------------------- bootstrapping */

for (const field of fields) {
  const clear = () => {
    clearFieldError(field.input, field.error);
    elements.formError.hidden = true;
    elements.formError.textContent = "";
  };
  field.input.addEventListener("input", clear);
  field.input.addEventListener("change", clear);
}

elements.form.addEventListener("submit", (event) => {
  void handleSubmit(event);
});

elements.retry.addEventListener("click", () => {
  void loadAll();
});

void loadAll();
