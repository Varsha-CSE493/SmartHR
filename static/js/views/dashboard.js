/* SmartHR – dashboard view */
(function () {
  "use strict";

  const {
    icon,
    escapeHtml,
    money,
    compactMoney,
    number,
    pct,
    formatDate,
    relativeTime,
    statusBadge,
    meter,
  } = window.HR;

  const ACTIVITY_STYLE = {
    employee_added: { icon: "userPlus", className: "added" },
    employee_updated: { icon: "edit", className: "updated" },
    employee_deleted: { icon: "trash", className: "deleted" },
    attendance_marked: { icon: "calendar", className: "attendance" },
    attendance_queued: { icon: "layers", className: "attendance" },
    attendance_processed: { icon: "checkCircle", className: "attendance" },
    queue_cleared: { icon: "x", className: "deleted" },
    payroll_generated: { icon: "dollar", className: "payroll" },
    undo: { icon: "undo", className: "undo" },
  };

  function activityItem(activity) {
    const style = ACTIVITY_STYLE[activity.type] || { icon: "dot", className: "" };
    return `<li>
      <span class="tl-icon ${style.className}">${icon(style.icon, 15)}</span>
      <div class="tl-body">
        <div class="tl-title">${escapeHtml(activity.title)}
          ${activity.undoable ? '<span class="badge neutral">Undoable</span>' : ""}
        </div>
        <div class="tl-detail">${escapeHtml(activity.detail)}</div>
        <div class="tl-meta"><span>${escapeHtml(relativeTime(activity.timestamp))}</span><span>${escapeHtml(activity.actor || "HR Admin")}</span></div>
      </div>
    </li>`;
  }

  function kpiCard(config) {
    return `<article class="kpi">
      <div class="kpi-top">
        <span class="kpi-icon ${config.tone || ""}">${icon(config.icon, 18)}</span>
        ${config.trend || ""}
      </div>
      <div class="kpi-label">${escapeHtml(config.label)}</div>
      <div class="kpi-value" data-count="${config.count}" data-format="${config.format || "number"}">—</div>
      <div class="kpi-foot">${config.foot || ""}</div>
    </article>`;
  }

  function markup(data) {
    const k = data.kpis;
    const markedToday = k.present_today + k.absent_today + k.leave_today;
    const donutSegments = [
      { label: "Present", value: k.present_today, color: "#16a34a" },
      { label: "Absent", value: k.absent_today, color: "#dc2626" },
      { label: "Leave", value: k.leave_today, color: "#d97706" },
      { label: "Unmarked", value: k.unmarked_today, color: "#cbd5e1" },
    ];

    return `
    <section class="kpi-grid stagger" aria-label="Key metrics">
      ${kpiCard({
        icon: "users",
        label: "Total Employees",
        count: k.total_employees,
        foot: `<strong>${k.active_employees}</strong> active · <strong>${k.departments}</strong> departments`,
      })}
      ${kpiCard({
        icon: "checkCircle",
        tone: "green",
        label: "Present Today",
        count: k.present_today,
        foot: `${pct(k.attendance_percentage)} of marked employees`,
      })}
      ${kpiCard({
        icon: "userMinus",
        tone: "red",
        label: "Absent Today",
        count: k.absent_today,
        foot: `<strong>${k.leave_today}</strong> on leave · <strong>${k.unmarked_today}</strong> unmarked`,
      })}
      ${kpiCard({
        icon: "wallet",
        label: "Monthly Payroll",
        count: k.monthly_payroll,
        format: "money",
        foot: `Net salaries · <strong>${escapeHtml(k.payroll_month_label)}</strong>`,
      })}
      ${kpiCard({
        icon: "percent",
        tone: "slate",
        label: "Attendance Rate",
        count: k.attendance_percentage,
        format: "percent",
        foot: `${markedToday} of ${k.total_employees} employees marked today`,
      })}
    </section>

    <div class="grid grid-2-1" style="margin-bottom:16px">
      <section class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Monthly Payroll Overview</div>
            <div class="card-sub">Net salary paid across the last six months</div>
          </div>
          <div class="card-head-actions">
            <span class="pill strong">${icon("database", 13)} ${number(data.structure_stats.payroll_array)} payroll records</span>
            <button class="link-btn" data-nav="payroll">Open payroll →</button>
          </div>
        </div>
        <div class="chart" id="payrollChart"></div>
        <div class="legend">
          <span class="legend-item"><span class="legend-swatch"></span>Current month</span>
          <span class="legend-item"><span class="legend-swatch" style="background:#cfe0fd"></span>Previous months</span>
          <span class="legend-item" style="margin-left:auto">${escapeHtml(k.payroll_month_label)} total · <strong style="color:var(--text)">${money(k.monthly_payroll)}</strong></span>
        </div>
      </section>

      <section class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Attendance Statistics</div>
            <div class="card-sub">${formatDate(data.today, "long")}</div>
          </div>
          <span class="pill">${icon("clock", 13)} Live</span>
        </div>
        <div class="row" style="gap:20px;align-items:center;flex-wrap:nowrap">
          <div id="todayDonut" style="flex:0 0 auto"></div>
          <div class="stack" style="gap:10px;flex:1;min-width:0">
            ${[
              ["Present", k.present_today, "#16a34a"],
              ["Absent", k.absent_today, "#dc2626"],
              ["Leave", k.leave_today, "#d97706"],
              ["Unmarked", k.unmarked_today, "#cbd5e1"],
            ]
              .map(
                ([label, value, color]) => `
              <div class="between" style="font-size:12.5px">
                <span class="row" style="gap:8px">
                  <span style="width:8px;height:8px;border-radius:3px;background:${color}"></span>
                  <span style="color:var(--text-soft)">${label}</span>
                </span>
                <strong style="font-variant-numeric:tabular-nums">${value}</strong>
              </div>`
              )
              .join("")}
            <div class="divider"></div>
            <div class="between small muted">
              <span>Attendance rate</span>
              <strong style="color:var(--text)">${pct(k.attendance_percentage)}</strong>
            </div>
          </div>
        </div>
      </section>
    </div>

    <div class="grid grid-1-1" style="margin-bottom:16px">
      <section class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Attendance Trend</div>
            <div class="card-sub">Daily present / absent / leave split for the last 7 days</div>
          </div>
          <span class="pill">${icon("chart", 13)} 7 days</span>
        </div>
        <div class="chart" id="attendanceChart"></div>
        <div class="legend">
          <span class="legend-item"><span class="legend-swatch green"></span>Present</span>
          <span class="legend-item"><span class="legend-swatch red"></span>Absent</span>
          <span class="legend-item"><span class="legend-swatch amber"></span>Leave</span>
        </div>
      </section>

      <section class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Headcount by Department</div>
            <div class="card-sub">Distribution of active employees</div>
          </div>
          <span class="pill">${icon("briefcase", 13)} ${data.kpis.departments} teams</span>
        </div>
        <div class="dept-list" id="deptList"></div>
      </section>
    </div>

    <div class="grid grid-2-1">
      <section class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Recent Activities</div>
            <div class="card-sub">Newest first — stored on the activity stack</div>
          </div>
          <button class="link-btn" data-nav="activity">View all →</button>
        </div>
        <ul class="timeline" id="activityList"></ul>
      </section>

      <div class="stack">
        <section class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Low Attendance Watchlist</div>
              <div class="card-sub">Below 80% this month</div>
            </div>
            <span class="pill">${icon("alert", 13)} ${data.low_attendance.length}</span>
          </div>
          <div id="lowAttendance"></div>
        </section>

        <section class="card">
          <div class="card-head" style="margin-bottom:12px">
            <div>
              <div class="card-title">Quick Actions</div>
              <div class="card-sub">Jump straight into a workflow</div>
            </div>
          </div>
          <div class="stack" style="gap:8px">
            <button class="btn btn-ghost" data-quick="employee" style="justify-content:flex-start">${icon("userPlus", 15)} Add a new employee</button>
            <button class="btn btn-ghost" data-quick="attendance" style="justify-content:flex-start">${icon("calendar", 15)} Mark today's attendance</button>
            <button class="btn btn-ghost" data-quick="payroll" style="justify-content:flex-start">${icon("wallet", 15)} Run monthly payroll</button>
          </div>
          <div class="callout neutral" style="margin-top:14px">
            ${icon("info", 16)}
            <span>${data.structure_stats.linked_list_nodes} linked-list nodes · ${data.structure_stats.queue_size} queued entries · ${data.structure_stats.stack_depth} stack entries.</span>
          </div>
        </section>
      </div>
    </div>`;
  }

  function bind(root, data) {
    document.getElementById("payrollChart").innerHTML = window.Charts.barChart({
      data: data.payroll_trend,
      valueKey: "total",
      labelKey: "label",
      valueFormat: compactMoney,
      axisFormat: compactMoney,
      height: 218,
      title: "Monthly payroll",
    });

    document.getElementById("attendanceChart").innerHTML = window.Charts.groupedBarChart({
      data: data.attendance_series,
      labelKey: "label",
      series: [
        { key: "present", label: "Present", color: "#2563eb" },
        { key: "absent", label: "Absent", color: "#dc2626" },
        { key: "leave", label: "Leave", color: "#d97706" },
      ],
      height: 224,
    });

    document.getElementById("todayDonut").innerHTML = window.Charts.donutChart({
      segments: [
        { label: "Present", value: data.kpis.present_today, color: "#16a34a" },
        { label: "Absent", value: data.kpis.absent_today, color: "#dc2626" },
        { label: "Leave", value: data.kpis.leave_today, color: "#d97706" },
        { label: "Unmarked", value: data.kpis.unmarked_today, color: "#e2e8f0" },
      ],
      centerValue: data.kpis.total_employees,
      centerLabel: "employees",
    });

    const deptHost = document.getElementById("deptList");
    if (!data.departments.length) {
      deptHost.innerHTML = window.HR.emptyState("briefcase", "No departments yet", "Add an employee to populate this chart.");
    } else {
      const max = Math.max(...data.departments.map((d) => d.count), 1);
      deptHost.innerHTML = data.departments
        .map(
          (dept) => `<div class="dept-row">
            <div class="between">
              <span class="dept-name">${escapeHtml(dept.name)}</span>
              <span class="dept-count">${dept.count} · ${compactMoney(dept.payroll)}</span>
            </div>
            <div class="meter"><span style="width:${(dept.count / max) * 100}%"></span></div>
          </div>`
        )
        .join("");
    }

    const activityHost = document.getElementById("activityList");
    activityHost.innerHTML = data.recent_activities.length
      ? data.recent_activities.map(activityItem).join("")
      : `<li style="padding-left:0">${window.HR.emptyState("history", "No activity yet", "Actions you take will appear here, newest first.")}</li>`;

    const lowHost = document.getElementById("lowAttendance");
    lowHost.innerHTML = data.low_attendance.length
      ? `<div class="stack" style="gap:12px">${data.low_attendance
          .map(
            (row) => `<div class="between" style="gap:12px">
              <div class="emp-cell">
                <span class="avatar-sm">${escapeHtml(window.HR.initials(row.name))}</span>
                <div class="emp-meta">
                  <strong>${escapeHtml(row.name)}</strong>
                  <small>${escapeHtml(row.department)} · ${row.absent} absent</small>
                </div>
              </div>
              <div style="min-width:104px">${meter(row.percentage)}</div>
            </div>`
          )
          .join("")}</div>`
      : window.HR.emptyState("checkCircle", "All clear", "Every employee is above the 80% attendance threshold.");

    root.querySelectorAll("[data-count]").forEach((element) => {
      const value = Number(element.dataset.count) || 0;
      const format = element.dataset.format;
      const formatter =
        format === "money" ? (v) => money(v) : format === "percent" ? (v) => pct(v, 1) : (v) => number(v);
      window.HR.countUp(element, value, formatter);
    });

    root.querySelectorAll("[data-nav]").forEach((button) => {
      button.addEventListener("click", () => {
        window.location.hash = "#/" + button.dataset.nav;
      });
    });

    root.querySelectorAll("[data-quick]").forEach((button) => {
      button.addEventListener("click", () => {
        const target = button.dataset.quick;
        if (target === "employee") {
          window.HR.pendingAction = "add-employee";
          window.location.hash = "#/employees";
        } else {
          window.location.hash = "#/" + target;
        }
      });
    });
  }

  window.HR.views = window.HR.views || {};
  window.HR.views.dashboard = {
    eyebrow: "Overview",
    title: "Dashboard",
    async render(root) {
      root.innerHTML = `<div class="loading-panel"><div class="spinner"></div><p>Loading dashboard…</p></div>`;
      const data = await window.HR.api("/dashboard");
      root.innerHTML = markup(data);
      bind(root, data);
    },
  };
})();
