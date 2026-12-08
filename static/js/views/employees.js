/* SmartHR – employee directory (singly linked list) */
(function () {
  "use strict";

  const { icon, escapeHtml, money, statusBadge, toast, openModal, confirmDialog, initials, formatDate, meter } = window.HR;

  const state = {
    search: "",
    sort: "id",
    direction: "asc",
    department: "All",
    rows: [],
    meta: null,
  };

  function toolbar(departments) {
    return `
    <section class="card" style="margin-bottom:16px">
      <div class="card-head" style="margin-bottom:14px">
        <div>
          <div class="card-title">Employee Directory</div>
          <div class="card-sub">Records stored in a singly linked list — search, sort and edit in place</div>
        </div>
        <button class="btn btn-primary" data-add>${icon("plus", 15)} Add Employee</button>
      </div>
      <div class="toolbar">
        <div class="search-box grow" style="max-width:320px">
          ${icon("search", 15)}
          <input class="input" id="empSearch" placeholder="Search by ID, name, department…" value="${escapeHtml(state.search)}" autocomplete="off" />
        </div>
        <select class="select" id="empDepartment" aria-label="Filter by department">
          <option value="All">All departments</option>
          ${departments
            .map((name) => `<option value="${escapeHtml(name)}" ${state.department === name ? "selected" : ""}>${escapeHtml(name)}</option>`)
            .join("")}
        </select>
        <select class="select" id="empSort" aria-label="Sort employees">
          <option value="id" ${state.sort === "id" ? "selected" : ""}>Sort by ID (Insertion)</option>
          <option value="name" ${state.sort === "name" ? "selected" : ""}>Sort by Name (Insertion)</option>
          <option value="salary" ${state.sort === "salary" ? "selected" : ""}>Sort by Salary (Bubble)</option>
          <option value="department" ${state.sort === "department" ? "selected" : ""}>Sort by Department</option>
          <option value="join_date" ${state.sort === "join_date" ? "selected" : ""}>Sort by Join Date</option>
        </select>
        <button class="btn btn-ghost" id="empDirection" title="Toggle sort direction">
          ${icon("sort", 15)} <span>${state.direction === "asc" ? "Ascending" : "Descending"}</span>
        </button>
      </div>
    </section>
    <section class="card flush">
      <div class="table-wrap flush" id="employeeTable">
        <div class="loading-panel" style="min-height:240px"><div class="spinner"></div><p>Loading employees…</p></div>
      </div>
      <div class="between" style="padding:12px 16px;border-top:1px solid var(--border);background:var(--surface-soft)">
        <span class="small muted" id="employeeMeta">—</span>
        <span class="pill" id="employeeAlgo">${icon("code", 13)} —</span>
      </div>
    </section>`;
  }

  function rowsMarkup(data) {
    if (!data.employees.length) {
      return window.HR.emptyState(
        "users",
        "No employees match your filters",
        "Try a different search term, or add a new employee record.",
        `<button class="btn btn-primary btn-sm" data-add style="margin-top:6px">${icon("plus", 13)} Add employee</button>`
      );
    }
    return `<table class="data">
      <thead>
        <tr>
          <th style="min-width:230px">Employee</th>
          <th>Employee ID</th>
          <th>Department</th>
          <th>Designation</th>
          <th class="num">Basic Salary</th>
          <th>Status</th>
          <th class="num" style="width:132px">Actions</th>
        </tr>
      </thead>
      <tbody>
        ${data.employees
          .map(
            (row) => `<tr>
          <td>
            <div class="emp-cell">
              <span class="avatar-sm">${escapeHtml(initials(row.name))}</span>
              <div class="emp-meta">
                <strong>${escapeHtml(row.name)}</strong>
                <small>${escapeHtml(row.email || "No email on file")}</small>
              </div>
            </div>
          </td>
          <td><span class="mono-id">${escapeHtml(row.employee_id)}</span></td>
          <td>${escapeHtml(row.department)}</td>
          <td class="muted">${escapeHtml(row.designation)}</td>
          <td class="num" style="font-variant-numeric:tabular-nums">${money(row.basic_salary)}</td>
          <td>${statusBadge(row.status)}</td>
          <td>
            <div class="table-actions">
              <button class="icon-btn" data-view="${escapeHtml(row.employee_id)}" title="View profile">${icon("eye", 15)}</button>
              <button class="icon-btn" data-edit="${escapeHtml(row.employee_id)}" title="Edit employee">${icon("edit", 15)}</button>
              <button class="icon-btn danger" data-delete="${escapeHtml(row.employee_id)}" title="Delete employee">${icon("trash", 15)}</button>
            </div>
          </td>
        </tr>`
          )
          .join("")}
      </tbody>
    </table>`;
  }

  function renderTable(root, data) {
    const host = document.getElementById("employeeTable");
    host.innerHTML = rowsMarkup(data);
    state.rows = data.employees;
    state.meta = data;

    const meta = document.getElementById("employeeMeta");
    meta.textContent = `${data.matched} of ${data.total} employees · sorted by ${data.sort.key} ${
      data.sort.direction === "asc" ? "ascending" : "descending"
    } with ${data.sort.algorithm}`;
    document.getElementById("employeeAlgo").innerHTML = `${icon(
      "code",
      13
    )} ${data.sort.algorithm} · ${data.sort.comparisons} comparisons · ${data.sort.moves} moves`;

    host.querySelectorAll("[data-view]").forEach((button) =>
      button.addEventListener("click", () => openProfile(button.dataset.view))
    );
    host.querySelectorAll("[data-edit]").forEach((button) =>
      button.addEventListener("click", () => {
        const employee = state.rows.find((row) => row.employee_id === button.dataset.edit);
        if (employee) openForm(employee);
      })
    );
    host.querySelectorAll("[data-delete]").forEach((button) =>
      button.addEventListener("click", () => removeEmployee(button.dataset.delete))
    );
    host.querySelectorAll("[data-add]").forEach((button) => button.addEventListener("click", () => openForm()));
    root.dataset.loaded = "1";
  }

  async function load(root) {
    const query = new URLSearchParams({
      search: state.search,
      sort: state.sort,
      direction: state.direction,
      department: state.department,
    });
    const data = await window.HR.api("/employees?" + query.toString());
    renderTable(root, data);
  }

  function field(config) {
    return `<div class="field">
      <label for="${config.id}">${escapeHtml(config.label)}</label>
      ${config.control}
      <span class="error-text" data-error="${config.name}"></span>
    </div>`;
  }

  function openForm(employee) {
    const editing = Boolean(employee);
    const departments = (window.HR.state.bootstrap && window.HR.state.bootstrap.departments) || [];
    const value = (key, fallback) => escapeHtml(employee ? employee[key] : fallback || "");
    const isActive = employee ? employee.status === "Active" : true;

    const dialog = openModal({
      title: editing ? "Edit employee" : "Add new employee",
      subtitle: editing ? `${employee.employee_id} · ${employee.name}` : "The record is appended to the employee linked list",
      size: "lg",
      body: `<form id="employeeForm" class="form-grid" novalidate>
        ${field({
          id: "f-id",
          name: "employee_id",
          label: "Employee ID *",
          control: `<input class="input" id="f-id" name="employee_id" value="${value("employee_id")}" placeholder="EMP013" ${editing ? "readonly style=\"background:var(--surface-soft)\"" : ""} autocomplete="off" />`,
        })}
        ${field({
          id: "f-name",
          name: "name",
          label: "Full name *",
          control: `<input class="input" id="f-name" name="name" value="${value("name")}" placeholder="Aisha Khan" autocomplete="off" />`,
        })}
        ${field({
          id: "f-dept",
          name: "department",
          label: "Department *",
          control: `<input class="input" id="f-dept" name="department" list="departmentOptions" value="${value("department")}" placeholder="Engineering" />
            <datalist id="departmentOptions">${departments.map((name) => `<option value="${escapeHtml(name)}"></option>`).join("")}</datalist>`,
        })}
        ${field({
          id: "f-title",
          name: "designation",
          label: "Designation *",
          control: `<input class="input" id="f-title" name="designation" value="${value("designation")}" placeholder="Software Engineer" />`,
        })}
        ${field({
          id: "f-email",
          name: "email",
          label: "Email",
          control: `<input class="input" id="f-email" name="email" type="email" value="${value("email")}" placeholder="aisha.khan@smarthr.io" />`,
        })}
        ${field({
          id: "f-phone",
          name: "phone",
          label: "Phone",
          control: `<input class="input" id="f-phone" name="phone" value="${value("phone")}" placeholder="+1 555 0100" />`,
        })}
        ${field({
          id: "f-join",
          name: "join_date",
          label: "Join date",
          control: `<input class="input" id="f-join" name="join_date" type="date" value="${value("join_date", window.HR.todayISO())}" />`,
        })}
        ${field({
          id: "f-salary",
          name: "basic_salary",
          label: "Basic salary (₹ / month) *",
          control: `<input class="input" id="f-salary" name="basic_salary" inputmode="decimal" value="${value("basic_salary")}" placeholder="65000" />`,
        })}
        ${field({
          id: "f-status",
          name: "status",
          label: "Status",
          control: `<select class="select" id="f-status" name="status">
            <option value="Active" ${isActive ? "selected" : ""}>Active</option>
            <option value="Inactive" ${!isActive ? "selected" : ""}>Inactive</option>
          </select>`,
        })}
        <div class="field">
          <label>&nbsp;</label>
          <div class="callout neutral" style="font-size:11.5px">${icon("info", 15)} IDs must be unique and 2–16 characters.</div>
        </div>
      </form>`,
      footer: `<button class="btn btn-ghost" data-close>Cancel</button>
        <button class="btn btn-primary" data-save>${icon("save", 15)} ${editing ? "Save changes" : "Create employee"}</button>`,
      onClose: () => {
        if (window.HR.pendingAction === "add-employee") window.HR.pendingAction = null;
      },
    });

    const form = dialog.body.querySelector("#employeeForm");

    function clearErrors() {
      form.querySelectorAll(".error-text").forEach((node) => (node.textContent = ""));
      form.querySelectorAll(".input, .select").forEach((node) => node.classList.remove("invalid"));
    }

    async function submit() {
      clearErrors();
      const payload = Object.fromEntries(new FormData(form).entries());
      payload.basic_salary = String(payload.basic_salary || "").replace(/,/g, "").trim();
      const saveButton = dialog.footer.querySelector("[data-save]");
      saveButton.disabled = true;
      const original = saveButton.innerHTML;
      saveButton.innerHTML = `<span class="spinner" style="width:13px;height:13px;border-width:2px"></span> Saving…`;
      try {
        if (editing) {
          const response = await window.HR.api(`/employees/${encodeURIComponent(employee.employee_id)}`, {
            method: "PUT",
            body: payload,
          });
          toast(response.message, "success", "Employee updated");
        } else {
          const response = await window.HR.api("/employees", { method: "POST", body: payload });
          toast(response.message, "success", "Employee added");
        }
        dialog.close();
        await load(document.getElementById("view"));
        window.HR.refreshStructure();
      } catch (error) {
        const fields = error.fields || {};
        Object.keys(fields).forEach((key) => {
          const errorNode = form.querySelector(`[data-error="${key}"]`);
          if (errorNode) errorNode.textContent = fields[key];
          const input = form.querySelector(`[name="${key}"]`);
          if (input) input.classList.add("invalid");
        });
        toast(error.message, "error", "Could not save employee");
      } finally {
        saveButton.disabled = false;
        saveButton.innerHTML = original;
      }
    }

    dialog.footer.querySelector("[data-save]").addEventListener("click", submit);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submit();
    });
    form.addEventListener("input", (event) => {
      const input = event.target;
      if (input.classList) input.classList.remove("invalid");
      const errorNode = form.querySelector(`[data-error="${input.name}"]`);
      if (errorNode) errorNode.textContent = "";
    });
    setTimeout(() => {
      const first = form.querySelector(editing ? "#f-name" : "#f-id");
      if (first) first.focus();
    }, 60);
  }

  async function openProfile(employeeId) {
    const dialog = openModal({
      title: "Employee profile",
      subtitle: `Loading ${employeeId}…`,
      size: "lg",
      body: `<div class="loading-panel" style="min-height:200px"><div class="spinner"></div><p>Fetching record…</p></div>`,
      footer: `<button class="btn btn-ghost" data-close>Close</button>`,
    });

    try {
      const data = await window.HR.api("/employees/" + encodeURIComponent(employeeId));
      const employee = data.employee;
      const stats = data.attendance.stats;
      dialog.modal.querySelector(".modal-head p").textContent = `${employee.employee_id} · ${employee.designation}`;
      dialog.body.innerHTML = `
        <div class="between" style="align-items:flex-start;gap:16px;flex-wrap:wrap">
          <div class="emp-cell">
            <span class="avatar" style="width:46px;height:46px;border-radius:13px;font-size:14px">${escapeHtml(initials(employee.name))}</span>
            <div class="emp-meta">
              <strong style="font-size:15px">${escapeHtml(employee.name)}</strong>
              <small>${escapeHtml(employee.designation)} · ${escapeHtml(employee.department)}</small>
            </div>
          </div>
          <div class="row">${statusBadge(employee.status)}<span class="mono-id">${escapeHtml(employee.employee_id)}</span></div>
        </div>

        <div class="stat-strip">
          <div><small>Basic salary</small><strong>${money(employee.basic_salary)}</strong></div>
          <div><small>Day rate</small><strong>${money(employee.basic_salary / 22, true)}</strong></div>
          <div><small>Attendance</small><strong>${stats.percentage.toFixed(1)}%</strong></div>
          <div><small>Marked days</small><strong>${stats.total}</strong></div>
        </div>

        <div class="grid grid-1-1">
          <div class="stack" style="gap:8px">
            <div class="between small"><span class="muted">Email</span><span>${escapeHtml(employee.email || "—")}</span></div>
            <div class="between small"><span class="muted">Phone</span><span>${escapeHtml(employee.phone || "—")}</span></div>
            <div class="between small"><span class="muted">Joined</span><span>${formatDate(employee.join_date)}</span></div>
          </div>
          <div class="stack" style="gap:8px">
            <div class="between small"><span class="muted">Linked-list node</span><span>#${data.linked_list_index + 1}</span></div>
            <div class="between small"><span class="muted">Linear search</span><span>${data.search_comparisons} comparison(s)</span></div>
            <div class="between small"><span class="muted">Payroll slips</span><span>${data.payroll.length}</span></div>
          </div>
        </div>

        <div class="callout neutral">
          ${icon("branch", 16)}
          <span>Attendance split this period — present ${stats.present}, absent ${stats.absent}, leave ${stats.leave}.</span>
        </div>

        <div>
          <div class="card-title" style="margin-bottom:8px">Attendance history</div>
          ${
            data.attendance.records.length
              ? `<div class="table-wrap"><table class="data">
                  <thead><tr><th>Date</th><th>Status</th><th>Marked at</th></tr></thead>
                  <tbody>${data.attendance.records
                    .slice(0, 10)
                    .map(
                      (record) => `<tr>
                        <td>${formatDate(record.date)}</td>
                        <td>${statusBadge(record.status)}</td>
                        <td class="muted small">${escapeHtml((record.marked_at || "").replace("T", " ").slice(0, 16) || "—")}</td>
                      </tr>`
                    )
                    .join("")}</tbody></table></div>`
              : window.HR.emptyState("calendar", "No attendance yet", "Mark attendance to build this employee's history.")
          }
        </div>

        <div>
          <div class="card-title" style="margin-bottom:8px">Payroll history</div>
          ${
            data.payroll.length
              ? `<div class="table-wrap"><table class="data">
                  <thead><tr><th>Month</th><th class="num">Net salary</th><th class="num">Deductions</th><th class="num">Slip</th></tr></thead>
                  <tbody>${data.payroll
                    .map(
                      (record) => `<tr>
                        <td>${escapeHtml(window.HR.monthLabel(record.month))}</td>
                        <td class="num">${money(record.net_salary, true)}</td>
                        <td class="num muted">${money(record.deductions, true)}</td>
                        <td class="num"><span class="mono-id">${escapeHtml(record.record_id)}</span></td>
                      </tr>`
                    )
                    .join("")}</tbody></table></div>`
              : window.HR.emptyState("wallet", "No salary slips", "Generate payroll to create this employee's first slip.")
          }
        </div>`;
    } catch (error) {
      dialog.body.innerHTML = window.HR.emptyState("alert", "Could not load profile", error.message);
    }
  }

  async function removeEmployee(employeeId) {
    const employee = state.rows.find((row) => row.employee_id === employeeId);
    const confirmed = await confirmDialog({
      title: `Delete ${employee ? employee.name : employeeId}?`,
      message:
        "The linked-list node is removed along with this employee's attendance and payroll history. The action is pushed onto the activity stack, so you can restore it with Undo.",
      confirmLabel: "Delete employee",
      tone: "danger",
    });
    if (!confirmed) return;
    try {
      const response = await window.HR.api(`/employees/${encodeURIComponent(employeeId)}`, { method: "DELETE" });
      toast(response.message, "success", "Employee deleted");
      await load(document.getElementById("view"));
      window.HR.refreshStructure();
    } catch (error) {
      toast(error.message, "error", "Delete failed");
    }
  }

  window.HR.views = window.HR.views || {};
  window.HR.views.employees = {
    eyebrow: "People",
    title: "Employees",
    async render(root) {
      root.innerHTML = toolbar((window.HR.state.bootstrap && window.HR.state.bootstrap.departments) || []);
      await load(root);

      const search = document.getElementById("empSearch");
      search.addEventListener(
        "input",
        window.HR.debounce(() => {
          state.search = search.value.trim();
          load(root);
        }, 220)
      );

      document.getElementById("empDepartment").addEventListener("change", (event) => {
        state.department = event.target.value;
        load(root);
      });
      document.getElementById("empSort").addEventListener("change", (event) => {
        state.sort = event.target.value;
        state.direction = state.sort === "salary" ? "desc" : "asc";
        root.querySelector("#empDirection span").textContent =
          state.direction === "asc" ? "Ascending" : "Descending";
        load(root);
      });
      document.getElementById("empDirection").addEventListener("click", () => {
        state.direction = state.direction === "asc" ? "desc" : "asc";
        root.querySelector("#empDirection span").textContent =
          state.direction === "asc" ? "Ascending" : "Descending";
        load(root);
      });
      root.querySelectorAll("[data-add]").forEach((button) =>
        button.addEventListener("click", () => openForm())
      );

      if (window.HR.pendingAction === "add-employee") {
        window.HR.pendingAction = null;
        openForm();
      }
    },
  };

  window.HR.employeeActions = { openForm };
})();
