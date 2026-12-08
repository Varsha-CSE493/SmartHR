/* SmartHR – reports, analytics and CSV export */
(function () {
  "use strict";

  const { icon, escapeHtml, money, number, pct, toast, meter, initials, monthLabel, triggerDownload } = window.HR;

  let directory = [];

  function highlightCard(config) {
    return `<article class="kpi">
      <div class="kpi-top"><span class="kpi-icon ${config.tone || ""}">${icon(config.icon, 18)}</span>
        <span class="pill">${escapeHtml(config.tag)}</span>
      </div>
      <div class="kpi-label">${escapeHtml(config.label)}</div>
      <div class="kpi-value" style="font-size:23px">${config.value}</div>
      <div class="kpi-foot">${config.foot}</div>
    </article>`;
  }

  function directoryRows(rows) {
    if (!rows.length) {
      return `<tr><td colspan="8">${window.HR.emptyState("search", "No matching employees", "Try another name, ID or department.")}</td></tr>`;
    }
    return rows
      .map(
        (row) => `<tr>
        <td>
          <div class="emp-cell">
            <span class="avatar-sm">${escapeHtml(initials(row.name))}</span>
            <div class="emp-meta"><strong>${escapeHtml(row.name)}</strong><small>${escapeHtml(row.employee_id)}</small></div>
          </div>
        </td>
        <td class="muted">${escapeHtml(row.department)}</td>
        <td class="muted">${escapeHtml(row.designation)}</td>
        <td class="num">${money(row.basic_salary)}</td>
        <td class="num text-success">${row.present}</td>
        <td class="num text-danger">${row.absent}</td>
        <td style="min-width:150px">${meter(row.attendance_percentage)}</td>
        <td class="num">${row.net_salary !== null ? money(row.net_salary) : "—"}</td>
      </tr>`
      )
      .join("");
  }

  function renderDirectory() {
    const query = (document.getElementById("reportSearch").value || "").trim().toLowerCase();
    const rows = query
      ? directory.filter(
          (row) =>
            row.name.toLowerCase().includes(query) ||
            row.employee_id.toLowerCase().includes(query) ||
            row.department.toLowerCase().includes(query)
        )
      : directory;
    document.getElementById("directoryBody").innerHTML = directoryRows(rows);
    document.getElementById("directoryCount").textContent = `${rows.length} of ${directory.length} employees`;
  }

  window.HR.views = window.HR.views || {};
  window.HR.views.reports = {
    eyebrow: "Insights",
    title: "Reports & Analytics",
    async render(root) {
      root.innerHTML = `<div class="loading-panel"><div class="spinner"></div><p>Building reports…</p></div>`;
      const data = await window.HR.api("/reports/summary");
      directory = data.directory;

      root.innerHTML = `
      <section class="card" style="margin-bottom:16px">
        <div class="card-head" style="margin-bottom:14px">
          <div>
            <div class="card-title">Executive Summary</div>
            <div class="card-sub">Generated ${escapeHtml(data.generated_at)} · ${number(data.headcount)} employees · ${data.departments.length} departments</div>
          </div>
          <div class="card-head-actions">
            <button class="btn btn-ghost btn-sm" data-export="employees">${icon("download", 14)} Employee directory</button>
            <button class="btn btn-ghost btn-sm" data-export="attendance">${icon("download", 14)} Attendance</button>
            <button class="btn btn-ghost btn-sm" data-export="payroll">${icon("download", 14)} Payroll</button>
          </div>
        </div>
        <div class="kpi-grid grid-4 stagger" style="margin-bottom:0">
          ${highlightCard({
            icon: "trendUp",
            tone: "green",
            tag: "Highest paid",
            label: data.highest_paid.name,
            value: money(data.highest_paid.amount),
            foot: `${escapeHtml(data.highest_paid.department)} · ${
              data.highest_paid.month ? escapeHtml(monthLabel(data.highest_paid.month)) + " net" : "basic salary"
            }`,
          })}
          ${highlightCard({
            icon: "trendDown",
            tone: "amber",
            tag: "Lowest paid",
            label: data.lowest_paid.name,
            value: money(data.lowest_paid.amount),
            foot: `${escapeHtml(data.lowest_paid.department)} · ${
              data.lowest_paid.month ? escapeHtml(monthLabel(data.lowest_paid.month)) + " net" : "basic salary"
            }`,
          })}
          ${highlightCard({
            icon: "wallet",
            tag: data.payroll.label,
            label: "Total payroll",
            value: money(data.payroll.total_net),
            foot: `${data.payroll.count} slips · avg ${money(data.payroll.average_net)}`,
          })}
          ${highlightCard({
            icon: "percent",
            tone: "slate",
            tag: data.attendance.label,
            label: "Attendance rate",
            value: pct(data.attendance.percentage),
            foot: `${data.attendance.Present} present · ${data.attendance.Absent} absent · ${data.attendance.Leave} leave`,
          })}
        </div>
      </section>

      <div class="grid grid-2-1" style="margin-bottom:16px;align-items:start">
        <section class="card flush">
          <div class="card-head" style="padding:18px 20px 0;margin-bottom:12px">
            <div>
              <div class="card-title">Employee Directory Report</div>
              <div class="card-sub" id="directoryCount">—</div>
            </div>
            <div class="search-box" style="min-width:200px">
              ${icon("search", 15)}
              <input class="input" id="reportSearch" placeholder="Filter directory…" autocomplete="off" />
            </div>
          </div>
          <div class="table-wrap flush" style="max-height:520px">
            <table class="data">
              <thead>
                <tr>
                  <th style="min-width:190px">Employee</th>
                  <th>Department</th>
                  <th>Designation</th>
                  <th class="num">Basic</th>
                  <th class="num">Present</th>
                  <th class="num">Absent</th>
                  <th>Attendance</th>
                  <th class="num">Net pay</th>
                </tr>
              </thead>
              <tbody id="directoryBody"></tbody>
            </table>
          </div>
        </section>

        <div class="stack">
          <section class="card flush">
            <div class="card-head" style="padding:18px 20px 0;margin-bottom:12px">
              <div>
                <div class="card-title">Department Summary</div>
                <div class="card-sub">Headcount, payroll and attendance</div>
              </div>
            </div>
            <div class="table-wrap flush">
              <table class="data">
                <thead><tr><th>Department</th><th class="num">Team</th><th class="num">Payroll</th><th>Attendance</th></tr></thead>
                <tbody>
                  ${data.departments
                    .map(
                      (row) => `<tr>
                        <td><strong style="font-weight:600">${escapeHtml(row.department)}</strong></td>
                        <td class="num">${row.headcount}</td>
                        <td class="num">${money(row.payroll)}</td>
                        <td style="min-width:130px">${meter(row.average_attendance)}</td>
                      </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </section>

          <section class="card">
            <div class="card-head">
              <div>
                <div class="card-title">Attendance Summary</div>
                <div class="card-sub">${escapeHtml(data.attendance.label)} · ${data.attendance.working_days} working days</div>
              </div>
              <span class="pill">${icon("calendar", 13)} ${number(data.attendance.marked)} marks</span>
            </div>
            <div class="stack" style="gap:11px">
              ${[
                ["Present", data.attendance.Present, "#16a34a"],
                ["Absent", data.attendance.Absent, "#dc2626"],
                ["Leave", data.attendance.Leave, "#d97706"],
              ]
                .map(
                  ([label, value, color]) => `<div class="between" style="font-size:12.5px">
                    <span class="row" style="gap:8px"><span style="width:8px;height:8px;border-radius:3px;background:${color}"></span>${label}</span>
                    <strong style="font-variant-numeric:tabular-nums">${number(value)}</strong>
                  </div>`
                )
                .join("")}
              <div class="divider"></div>
              <div class="between small"><span class="muted">Attendance rate</span><strong>${pct(data.attendance.percentage)}</strong></div>
              <div class="between small"><span class="muted">Deductions this month</span><strong>${money(data.payroll.total_deductions, true)}</strong></div>
            </div>
          </section>
        </div>
      </div>

      <section class="card flush">
        <div class="card-head" style="padding:18px 20px 0;margin-bottom:12px">
          <div>
            <div class="card-title">Employees with Low Attendance</div>
            <div class="card-sub">Below 80% for ${escapeHtml(data.attendance.label)} — payroll deductions apply</div>
          </div>
          <span class="pill">${icon("alert", 13)} ${data.low_attendance.length} flagged</span>
        </div>
        ${
          data.low_attendance.length
            ? `<div class="table-wrap flush"><table class="data">
                <thead><tr><th style="min-width:200px">Employee</th><th>Department</th><th class="num">Present</th><th class="num">Absent</th><th class="num">Leave</th><th style="min-width:170px">Attendance</th></tr></thead>
                <tbody>${data.low_attendance
                  .map(
                    (row) => `<tr>
                      <td><div class="emp-cell"><span class="avatar-sm">${escapeHtml(initials(row.name))}</span>
                        <div class="emp-meta"><strong>${escapeHtml(row.name)}</strong><small>${escapeHtml(row.employee_id)}</small></div></div></td>
                      <td class="muted">${escapeHtml(row.department)}</td>
                      <td class="num text-success">${row.present}</td>
                      <td class="num text-danger">${row.absent}</td>
                      <td class="num text-warning">${row.leave}</td>
                      <td>${meter(row.attendance_percentage)}</td>
                    </tr>`
                  )
                  .join("")}</tbody></table></div>`
            : window.HR.emptyState("checkCircle", "No attendance concerns", "Every employee is at or above the 80% threshold this month.")
        }
      </section>`;

      renderDirectory();
      document.getElementById("reportSearch").addEventListener("input", renderDirectory);
      document.querySelectorAll("[data-export]").forEach((button) =>
        button.addEventListener("click", () => {
          const type = button.dataset.export;
          const month = type === "employees" ? "" : `&month=${data.payroll.month || window.HR.currentMonth()}`;
          triggerDownload(`/api/reports/export?type=${type}${month}`);
          toast(`${type.charAt(0).toUpperCase() + type.slice(1)} report exported to CSV.`, "success", "Download started");
        })
      );
    },
  };
})();
