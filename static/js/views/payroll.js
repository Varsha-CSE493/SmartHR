/* SmartHR – payroll management (dynamic array + sorting) */
(function () {
  "use strict";

  const { icon, escapeHtml, money, number, toast, openModal, statusBadge, formatDate, monthLabel, initials, triggerDownload } = window.HR;

  const state = {
    month: window.HR.currentMonth(),
    data: null,
    ranking: null,
    employees: null,
    booted: false,
  };

  function shell() {
    return `
    <section class="card" style="margin-bottom:16px">
      <div class="card-head" style="margin-bottom:0">
        <div>
          <div class="card-title">Payroll Run</div>
          <div class="card-sub" id="payrollSubtitle">Net salary = basic + allowances + bonus − deductions</div>
        </div>
        <div class="card-head-actions">
          <input class="input" type="month" id="payrollMonth" value="${state.month}" style="width:auto" />
          <button class="btn btn-ghost btn-sm" data-generate-one>${icon("plus", 14)} Single slip</button>
          <button class="btn btn-primary btn-sm" data-run-all>${icon("play", 14)} Run payroll for all</button>
          <button class="btn btn-ghost btn-sm" data-export>${icon("download", 14)} Export CSV</button>
        </div>
      </div>
    </section>

    <div class="kpi-grid grid-4" id="payrollTotals"></div>

    <section class="card flush" style="margin-bottom:16px">
      <div class="card-head" style="padding:18px 20px 0;margin-bottom:12px">
        <div>
          <div class="card-title">Salary Slips</div>
          <div class="card-sub" id="slipSubtitle">Stored in a dynamic array of payroll records</div>
        </div>
        <span class="pill" id="arrayPill">${icon("database", 13)} —</span>
      </div>
      <div class="table-wrap flush" id="payrollTable"></div>
    </section>

    <div class="grid grid-2-1">
      <section class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Payroll Distribution</div>
            <div class="card-sub">Net salary per employee, ranked with bubble sort</div>
          </div>
          <span class="pill" id="rankingAlgo">${icon("sort", 13)} Bubble Sort</span>
        </div>
        <div id="rankingList"></div>
      </section>
      <section class="card">
        <div class="card-head">
          <div>
            <div class="card-title">How net salary is calculated</div>
            <div class="card-sub">Every stored slip follows this formula</div>
          </div>
        </div>
        <div class="stack" style="gap:10px">
          <div class="between small"><span class="muted">Basic salary</span><span>Monthly package</span></div>
          <div class="between small"><span class="muted">+ Allowances</span><span>Default 10% of basic</span></div>
          <div class="between small"><span class="muted">+ Bonus</span><span>One-off amount</span></div>
          <div class="between small"><span class="muted">− Deductions</span><span>Daily rate × absent days</span></div>
          <div class="divider"></div>
          <div class="between"><strong style="font-size:12.5px">Daily rate</strong><span class="mono">basic ÷ working days</span></div>
          <div class="callout neutral" style="margin-top:6px">
            ${icon("info", 16)}
            <span>Leave days are paid; only absent days are deducted. Working days count Monday–Friday.</span>
          </div>
        </div>
      </section>
    </div>`;
  }

  function renderTotals(data) {
    const totals = data.totals;
    const cards = [
      { label: "Total net payroll", value: money(totals.net), icon: "wallet", foot: `${data.count} salary slips · ${escapeHtml(data.label)}` },
      { label: "Gross earnings", value: money(totals.gross), icon: "trendUp", foot: "Basic + allowances + bonus" },
      { label: "Deductions", value: money(totals.deductions), icon: "trendDown", foot: "Attendance-based absences" },
      { label: "Average net salary", value: money(totals.average), icon: "dollar", foot: `${data.working_days} working days` },
    ];
    document.getElementById("payrollTotals").innerHTML = cards
      .map(
        (card) => `<article class="kpi">
          <div class="kpi-top"><span class="kpi-icon">${icon(card.icon, 18)}</span></div>
          <div class="kpi-label">${escapeHtml(card.label)}</div>
          <div class="kpi-value" style="font-size:23px">${card.value}</div>
          <div class="kpi-foot">${card.foot}</div>
        </article>`
      )
      .join("");
  }

  function renderTable(data) {
    const host = document.getElementById("payrollTable");
    document.getElementById("slipSubtitle").textContent = `${data.label} · ${data.count} of ${data.employee_count} employees paid`;
    document.getElementById("arrayPill").innerHTML = `${icon("database", 13)} ${data.count} records in array`;

    if (!data.records.length) {
      host.innerHTML = window.HR.emptyState(
        "wallet",
        "No salary slips for " + data.label,
        "Run payroll to calculate net salaries from this month's attendance.",
        `<button class="btn btn-primary btn-sm" data-run-all style="margin-top:6px">${icon("play", 13)} Run payroll</button>`
      );
      host.querySelectorAll("[data-run-all]").forEach((button) =>
        button.addEventListener("click", openRunAll)
      );
      return;
    }

    host.innerHTML = `<table class="data">
      <thead>
        <tr>
          <th style="min-width:210px">Employee</th>
          <th>Department</th>
          <th class="num">Basic</th>
          <th class="num">Days (P/A/L)</th>
          <th class="num">Allowances</th>
          <th class="num">Bonus</th>
          <th class="num">Deductions</th>
          <th class="num">Net salary</th>
          <th class="num" style="width:60px">Slip</th>
        </tr>
      </thead>
      <tbody>
        ${data.records
          .map(
            (row) => `<tr>
          <td>
            <div class="emp-cell">
              <span class="avatar-sm">${escapeHtml(initials(row.employee_name))}</span>
              <div class="emp-meta"><strong>${escapeHtml(row.employee_name)}</strong><small>${escapeHtml(row.employee_id)}</small></div>
            </div>
          </td>
          <td class="muted">${escapeHtml(row.department)}</td>
          <td class="num">${money(row.basic_salary)}</td>
          <td class="num muted">${row.present_days}/${row.absent_days}/${row.leave_days}</td>
          <td class="num">${money(row.allowances)}</td>
          <td class="num">${row.bonus ? money(row.bonus) : "—"}</td>
          <td class="num ${row.deductions ? "text-danger" : "muted"}">${row.deductions ? "−" + money(row.deductions, true) : "—"}</td>
          <td class="num"><strong>${money(row.net_salary, true)}</strong></td>
          <td class="num">
            <button class="icon-btn" data-slip="${escapeHtml(row.record_id)}" title="View salary slip">${icon("file", 15)}</button>
          </td>
        </tr>`
          )
          .join("")}
      </tbody>
    </table>`;

    host.querySelectorAll("[data-slip]").forEach((button) =>
      button.addEventListener("click", () => {
        const record = data.records.find((row) => row.record_id === button.dataset.slip);
        if (record) showSlip(record);
      })
    );
  }

  function renderRanking(ranking) {
    document.getElementById("rankingAlgo").innerHTML = `${icon("sort", 13)} Bubble Sort · ${
      ranking.comparisons || 0
    } comparisons`;
    const host = document.getElementById("rankingList");
    if (!ranking.records.length) {
      host.innerHTML = window.HR.emptyState("chart", "Nothing to rank", "Run payroll to rank employees by net salary.");
      return;
    }
    const max = Math.max(...ranking.records.map((row) => row.net_salary), 1);
    host.innerHTML = `<div class="stack" style="gap:12px">
      ${ranking.records
        .slice(0, 10)
        .map(
          (row, index) => `<div class="between" style="gap:12px">
            <div class="emp-cell" style="min-width:0">
              <span class="avatar-sm" style="background:${index === 0 ? "#e8f0ff" : "#f1f5fb"};color:${
                index === 0 ? "#1d4ed8" : "#64748b"
              }">${index + 1}</span>
              <div class="emp-meta">
                <strong>${escapeHtml(row.employee_name)}</strong>
                <small>${escapeHtml(row.employee_id)} · ${escapeHtml(row.department)}</small>
              </div>
            </div>
            <div style="min-width:170px;flex:0 0 170px">
              <div class="meter"><span style="width:${(row.net_salary / max) * 100}%"></span></div>
            </div>
            <strong style="font-size:12.5px;min-width:88px;text-align:right;font-variant-numeric:tabular-nums">${money(row.net_salary)}</strong>
          </div>`
        )
        .join("")}
    </div>`;
  }

  async function load() {
    const [data, ranking] = await Promise.all([
      window.HR.api("/payroll?month=" + state.month),
      window.HR.api("/payroll/ranking?month=" + state.month),
    ]);
    state.data = data;
    state.ranking = ranking;
    renderTotals(data);
    renderTable(data);
    renderRanking(ranking);
  }

  async function loadEmployees() {
    if (state.employees) return state.employees;
    const data = await window.HR.api("/employees?sort=name&direction=asc");
    state.employees = data.employees;
    return state.employees;
  }

  function showSlip(record) {
    openModal({
      title: "Salary slip",
      subtitle: `${record.record_id} · generated ${record.generated_at ? record.generated_at.replace("T", " ").slice(0, 16) : "—"}`,
      size: "lg",
      body: `<div class="slip">
        <div class="slip-head">
          <div>
            <strong>SmartHR</strong>
            <small>Payslip · ${escapeHtml(monthLabel(record.month))}</small>
          </div>
          <div style="text-align:right">
            <strong>${money(record.net_salary, true)}</strong>
            <small>Net payable</small>
          </div>
        </div>
        <div class="slip-grid">
          <div><small>Employee</small><strong>${escapeHtml(record.employee_name)}</strong></div>
          <div><small>Employee ID</small><strong>${escapeHtml(record.employee_id)}</strong></div>
          <div><small>Department</small><strong>${escapeHtml(record.department)}</strong></div>
          <div><small>Basic salary</small><strong>${money(record.basic_salary, true)}</strong></div>
          <div><small>Working days</small><strong>${record.working_days}</strong></div>
          <div><small>Daily rate</small><strong>${money(record.daily_salary, true)}</strong></div>
          <div><small>Present days</small><strong>${record.present_days}</strong></div>
          <div><small>Absent days</small><strong>${record.absent_days}</strong></div>
          <div><small>Leave days</small><strong>${record.leave_days}</strong></div>
          <div><small>Allowances</small><strong>+ ${money(record.allowances, true)}</strong></div>
          <div><small>Bonus</small><strong>+ ${money(record.bonus, true)}</strong></div>
          <div><small>Deductions</small><strong style="color:var(--danger)">− ${money(record.deductions, true)}</strong></div>
        </div>
        <div class="slip-total">
          <span>Net salary</span>
          <strong>${money(record.net_salary, true)}</strong>
        </div>
      </div>
      <div class="callout neutral">
        ${icon("info", 16)}
        <span>${money(record.basic_salary, true)} basic + ${money(record.allowances, true)} allowances + ${money(
        record.bonus,
        true
      )} bonus − ${money(record.deductions, true)} deductions = ${money(record.net_salary, true)}</span>
      </div>`,
      footer: `<button class="btn btn-ghost" data-close>Close</button>
        <button class="btn btn-primary" data-print>${icon("file", 15)} Download CSV</button>`,
    }).footer.querySelector("[data-print]").addEventListener("click", () => {
      triggerDownload(`/api/reports/export?type=payroll&month=${record.month}`);
      toast(`Payroll CSV for ${monthLabel(record.month)} exported.`, "success", "Download started");
    });
  }

  async function openRunAll() {
    const dialog = openModal({
      title: "Run payroll for all active employees",
      subtitle: `Month: ${monthLabel(state.month)} — recalculates every slip from attendance`,
      body: `<form id="runAllForm" class="form-grid">
        <div class="field">
          <label for="ra-rate">Allowance rate (% of basic)</label>
          <input class="input" id="ra-rate" name="allowance_rate" value="10" inputmode="decimal" />
          <span class="hint">Standard housing + transport allowance</span>
        </div>
        <div class="field">
          <label for="ra-bonus">Bonus per employee (₹)</label>
          <input class="input" id="ra-bonus" name="bonus" value="0" inputmode="decimal" />
          <span class="hint">Festival or performance bonus</span>
        </div>
        <div class="full">
          <div class="callout neutral">
            ${icon("info", 16)}
            <span>Each slip = basic + allowances + bonus − (daily rate × absent days). Existing slips for this month are replaced.</span>
          </div>
        </div>
      </form>`,
      footer: `<button class="btn btn-ghost" data-close>Cancel</button>
        <button class="btn btn-primary" data-confirm>${icon("play", 15)} Generate slips</button>`,
    });

    const button = dialog.footer.querySelector("[data-confirm]");
    button.addEventListener("click", async () => {
      const form = dialog.body.querySelector("#runAllForm");
      const payload = Object.fromEntries(new FormData(form).entries());
      payload.month = state.month;
      button.disabled = true;
      const original = button.innerHTML;
      button.innerHTML = `<span class="spinner" style="width:13px;height:13px;border-width:2px"></span> Generating…`;
      try {
        const response = await window.HR.api("/payroll/generate-all", { method: "POST", body: payload });
        toast(response.message, "success", "Payroll generated");
        dialog.close();
        await load();
        window.HR.refreshStructure();
      } catch (error) {
        toast(error.message, "error", "Payroll failed");
      } finally {
        button.disabled = false;
        button.innerHTML = original;
      }
    });
  }

  async function openSingleSlip() {
    const employees = await loadEmployees();
    if (!employees.length) {
      toast("Add an employee before generating a salary slip.", "warn", "No employees");
      return;
    }
    const dialog = openModal({
      title: "Generate single salary slip",
      subtitle: "Preview recalculates instantly from attendance",
      size: "lg",
      body: `<form id="singleForm" class="form-grid">
        <div class="field full">
          <label for="sf-employee">Employee</label>
          <select class="select" id="sf-employee" name="employee_id">
            ${employees
              .map(
                (row) =>
                  `<option value="${escapeHtml(row.employee_id)}">${escapeHtml(row.employee_id)} · ${escapeHtml(row.name)} — ${escapeHtml(row.department)}</option>`
              )
              .join("")}
          </select>
        </div>
        <div class="field">
          <label for="sf-allowances">Allowances (₹)</label>
          <input class="input" id="sf-allowances" name="allowances" placeholder="Auto: 10% of basic" inputmode="decimal" />
        </div>
        <div class="field">
          <label for="sf-bonus">Bonus (₹)</label>
          <input class="input" id="sf-bonus" name="bonus" value="0" inputmode="decimal" />
        </div>
        <div class="full" id="previewBox"></div>
      </form>`,
      footer: `<button class="btn btn-ghost" data-close>Cancel</button>
        <button class="btn btn-primary" data-confirm>${icon("save", 15)} Generate slip</button>`,
    });

    const form = dialog.body.querySelector("#singleForm");
    const preview = dialog.body.querySelector("#previewBox");

    async function updatePreview() {
      const employeeId = form.querySelector("#sf-employee").value;
      try {
        const record = await window.HR.api(
          `/payroll/preview?employee_id=${encodeURIComponent(employeeId)}&month=${state.month}`
        );
        preview.innerHTML = `<div class="stat-strip" style="grid-template-columns:repeat(4,minmax(0,1fr))">
          <div><small>Basic</small><strong>${money(record.basic_salary)}</strong></div>
          <div><small>Present / absent</small><strong>${record.present_days} / ${record.absent_days}</strong></div>
          <div><small>Deductions</small><strong class="text-danger">−${money(record.deductions, true)}</strong></div>
          <div><small>Net salary</small><strong>${money(record.net_salary, true)}</strong></div>
        </div>`;
      } catch (error) {
        preview.innerHTML = `<div class="callout warn">${icon("alert", 16)}<span>${escapeHtml(error.message)}</span></div>`;
      }
    }

    form.querySelector("#sf-employee").addEventListener("change", updatePreview);
    form.querySelector("#sf-allowances").addEventListener("input", window.HR.debounce(updatePreview, 400));
    form.querySelector("#sf-bonus").addEventListener("input", window.HR.debounce(updatePreview, 400));
    updatePreview();

    const confirm = dialog.footer.querySelector("[data-confirm]");
    confirm.addEventListener("click", async () => {
      const payload = Object.fromEntries(new FormData(form).entries());
      payload.month = state.month;
      if (payload.allowances === "") delete payload.allowances;
      confirm.disabled = true;
      try {
        const response = await window.HR.api("/payroll/generate", { method: "POST", body: payload });
        toast(response.message, "success", "Salary slip saved");
        dialog.close();
        state.employees = null;
        await load();
        window.HR.refreshStructure();
      } catch (error) {
        toast(error.message, "error", "Could not generate slip");
      } finally {
        confirm.disabled = false;
      }
    });
  }

  window.HR.views = window.HR.views || {};
  window.HR.views.payroll = {
    eyebrow: "Finance",
    title: "Payroll",
    async render(root) {
      if (!state.booted) {
        const boot = window.HR.state.bootstrap || {};
        state.month = boot.latest_payroll_month || window.HR.currentMonth();
        state.booted = true;
      }
      root.innerHTML = shell();
      document.getElementById("payrollMonth").addEventListener("change", async (event) => {
        if (!event.target.value) return;
        state.month = event.target.value;
        await load();
      });
      root.querySelectorAll("[data-run-all]").forEach((button) => button.addEventListener("click", openRunAll));
      root.querySelector("[data-generate-one]").addEventListener("click", openSingleSlip);
      root.querySelector("[data-export]").addEventListener("click", () => {
        triggerDownload(`/api/reports/export?type=payroll&month=${state.month}`);
        toast(`Payroll report for ${monthLabel(state.month)} exported.`, "success", "CSV download started");
      });
      await load();
    },
  };
})();
