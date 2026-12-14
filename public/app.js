const state = { token: localStorage.getItem("sbcms-token"), tables: [], staff: [], sessions: [] };
const $ = (selector) => document.querySelector(selector);

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  })[character]);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "AFN" }).format(Number(value || 0));
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : "-";
}

function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.classList.add("show");
  setTimeout(() => element.classList.remove("show"), 2600);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...options.headers,
    },
  });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({ error: "Invalid server response." }));
  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem("sbcms-token");
      state.token = null;
      showLogin();
    }
    throw new Error(data.error || "Request failed.");
  }
  return data;
}

function showLogin() {
  $("#login-view").classList.remove("hidden");
  $("#app-view").classList.add("hidden");
}

function showApp() {
  $("#login-view").classList.add("hidden");
  $("#app-view").classList.remove("hidden");
}

function switchView(name) {
  document.querySelectorAll(".view-section").forEach((section) => section.classList.add("hidden"));
  $(`#${name}-section`).classList.remove("hidden");
  document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.view === name));
  $("#page-title").textContent = name.charAt(0).toUpperCase() + name.slice(1);
}

function renderTables() {
  const card = (table) => `
    <article class="table-card">
      <div><h4>${escapeHtml(table.tableName)}</h4><p>Table ${escapeHtml(table.tableNumber)} · ${escapeHtml(table.tableType)}</p></div>
      <span class="status ${table.status.toLowerCase()}">${escapeHtml(table.status.replaceAll("_", " "))}</span>
      <p>${formatCurrency(table.hourlyRate)} / hour</p>
      ${table.status === "AVAILABLE" && table.isActive ? `<button class="table-action" data-start="${escapeHtml(table.id)}" data-rate="${escapeHtml(table.hourlyRate)}">Start session</button>` : ""}
    </article>`;
  $("#tables-grid").innerHTML = state.tables.map(card).join("") || "<p>No tables have been added.</p>";
  $("#dashboard-tables").innerHTML = state.tables.map(card).join("") || "<p>No tables have been added.</p>";
}

function renderStaff() {
  $("#staff-body").innerHTML = state.staff.map((staff) => `
    <tr><td>${escapeHtml(staff.staffCode)}</td><td>${escapeHtml(staff.fullName)}</td><td>${escapeHtml(staff.phone)}</td>
    <td>${escapeHtml(staff.role)}</td><td>${escapeHtml(staff.shift)}</td><td>${escapeHtml(staff.status)}</td></tr>
  `).join("") || '<tr><td colspan="6">No staff have been added.</td></tr>';
}

function renderSessions() {
  $("#sessions-body").innerHTML = state.sessions.map((session) => `
    <tr><td>${escapeHtml(session.table?.tableName || "-")}</td><td>${escapeHtml(session.staff?.fullName || "-")}</td>
    <td>${escapeHtml(formatDate(session.startAt))}</td><td>${escapeHtml(session.status)}</td>
    <td>${session.durationMinutes ? `${session.durationMinutes} min` : "-"}</td>
    <td>${session.totalAmount ? formatCurrency(session.totalAmount) : "-"}</td>
    <td>${session.status === "ACTIVE" ? `<button class="table-action" data-close="${escapeHtml(session.id)}">Close</button>` : "-"}</td></tr>
  `).join("") || '<tr><td colspan="7">No sessions have been recorded.</td></tr>';
}

function populateSessionOptions() {
  $("#session-table").innerHTML = state.tables
    .filter((table) => table.isActive && table.status === "AVAILABLE")
    .map((table) => `<option value="${escapeHtml(table.id)}">${escapeHtml(table.tableName)} (${formatCurrency(table.hourlyRate)}/h)</option>`)
    .join("");
  $("#session-staff").innerHTML = state.staff
    .filter((staff) => staff.status === "ACTIVE")
    .map((staff) => `<option value="${escapeHtml(staff.id)}">${escapeHtml(staff.fullName)} (${escapeHtml(staff.staffCode)})</option>`)
    .join("");
}

async function loadData() {
  try {
    const [dashboard, tables, staff, sessions] = await Promise.all([
      api("/api/dashboard"),
      api("/api/tables"),
      api("/api/staff"),
      api("/api/sessions"),
    ]);
    state.tables = tables.tables;
    state.staff = staff.staff;
    state.sessions = sessions.sessions;
    const summary = dashboard.summary;
    $("#stat-total").textContent = summary.totalTables;
    $("#stat-available").textContent = summary.availableTables;
    $("#stat-occupied").textContent = summary.occupiedTables;
    $("#stat-staff").textContent = summary.activeStaff;
    $("#stat-sessions").textContent = summary.activeSessions;
    $("#stat-revenue").textContent = formatCurrency(summary.todayRevenue);
    renderTables();
    renderStaff();
    renderSessions();
    populateSessionOptions();
  } catch (error) {
    toast(error.message);
  }
}

async function login(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const errorElement = $("#login-error");
  errorElement.textContent = "";
  try {
    const data = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username: form.username.value, password: form.password.value }),
    });
    state.token = data.token;
    localStorage.setItem("sbcms-token", state.token);
    showApp();
    await loadData();
  } catch (error) {
    errorElement.textContent = error.message;
  }
}

async function submitTable(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await api("/api/tables", {
      method: "POST",
      body: JSON.stringify({
        tableNumber: Number(form.tableNumber.value),
        tableName: form.tableName.value,
        tableType: form.tableType.value,
        hourlyRate: Number(form.hourlyRate.value),
      }),
    });
    form.reset();
    $("#table-dialog").close();
    toast("Table created.");
    await loadData();
  } catch (error) {
    toast(error.message);
  }
}

async function submitStaff(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await api("/api/staff", {
      method: "POST",
      body: JSON.stringify({
        staffCode: form.staffCode.value,
        fullName: form.fullName.value,
        phone: form.phone.value,
        email: form.email.value,
        role: form.role.value,
        shift: form.shift.value,
      }),
    });
    form.reset();
    $("#staff-dialog").close();
    toast("Staff member created.");
    await loadData();
  } catch (error) {
    toast(error.message);
  }
}

async function submitSession(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await api("/api/sessions", {
      method: "POST",
      body: JSON.stringify({
        tableId: form.tableId.value,
        staffId: form.staffId.value,
        hourlyRate: Number(form.hourlyRate.value),
        notes: form.notes.value,
      }),
    });
    form.reset();
    $("#session-dialog").close();
    toast("Session started.");
    await loadData();
  } catch (error) {
    toast(error.message);
  }
}

async function closeSession(id) {
  try {
    await api(`/api/sessions/${id}/close`, { method: "PATCH", body: "{}" });
    toast("Session closed.");
    await loadData();
  } catch (error) {
    toast(error.message);
  }
}

document.addEventListener("click", (event) => {
  const nav = event.target.closest(".nav-link");
  if (nav) switchView(nav.dataset.view);
  const start = event.target.closest("[data-start]");
  if (start) {
    populateSessionOptions();
    $("#session-table").value = start.dataset.start;
    $("#session-rate").value = start.dataset.rate;
    $("#session-dialog").showModal();
  }
  const close = event.target.closest("[data-close]");
  if (close) closeSession(close.dataset.close);
});

$("#login-form").addEventListener("submit", login);
$("#table-form").addEventListener("submit", submitTable);
$("#staff-form").addEventListener("submit", submitStaff);
$("#session-form").addEventListener("submit", submitSession);
$("#open-table-dialog").addEventListener("click", () => $("#table-dialog").showModal());
$("#open-staff-dialog").addEventListener("click", () => $("#staff-dialog").showModal());
$("#open-session-dialog").addEventListener("click", () => {
  populateSessionOptions();
  $("#session-dialog").showModal();
});
document.querySelectorAll(".close-dialog").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
$("#refresh-button").addEventListener("click", loadData);
$("#logout-button").addEventListener("click", () => {
  localStorage.removeItem("sbcms-token");
  state.token = null;
  showLogin();
});

async function initialize() {
  if (!state.token) return showLogin();
  try {
    await api("/api/auth/me");
    showApp();
    await loadData();
  } catch {
    localStorage.removeItem("sbcms-token");
    state.token = null;
    showLogin();
  }
}

initialize();
