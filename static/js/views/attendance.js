/* SmartHR – attendance management */
(function () {
  "use strict";

  const { icon, escapeHtml, formatDate, toast, statusBadge, initials, meter, monthLabel, triggerDownload } = window.HR;

  const FILTERS = ["All", "Present", "Absent", "Leave", "Unmarked"];

  const state = {
    date: window.HR.todayISO(),
    month: window.HR.currentMonth(),
    day: null,
    monthData: null,
    filter: "All",
  };

  function shell() {
    return `
    <section class="day-hero">
      <div class="day-hero-main">
        <div class="day-hero-eyebrow">${icon("calendar", 14)} <span id="heroDate">${formatDate(state.date, "long")}</span></div>
        <div class="day-hero-row">
          <div>
            <div class="day-hero-value" id="heroRate">—</div>
            <div class="day-hero-label">attendance rate</div>
          </div>
          <div class="day-hero-divider"></div>
          <div class="day-hero-stats" id="heroStats"></div>
        </div>
      </div>
      <div class="day-hero-side">
        <div class="hero-nav">
          <button class="hero-nav-btn" data-day-prev aria-label="Previous day">${icon("left", 15)}</button>
          <input class="hero-date-input" type="date" id="attendanceDate" value="${state.date}" max="${window.HR.todayISO()}" aria-label="Attendance date" />
          <button class="hero-nav-btn" data-day-next aria-label="Next day">${icon("right", 15)}</button>
        </div>
        <div class="hero-actions">
          <button class="btn btn-light btn-sm" data-today>${icon("refresh", 13)} Today</button>
          <button class="btn btn-light btn-sm" data-mark-remaining>${icon("check", 14)} Mark remaining present</button>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-head">
        <div>
          <div class="card-title">Daily Attendance</div>
          <div class="card-sub">Tap a status to record it — each change lands on the undo stack</div>
        </div>
        <div class="card-head-actions">
          <div class="filter-chips" id="dayFilters">
            ${FILTERS.map(
              (name) =>
                `<button class="chip ${name === state.filter ? "active" : ""}" data-filter="${name}">${name}<span>0</span></button>`
            ).join("")}
          </div>
        </div>
      </div>
      <div class="stat-strip" id="daySummary" style="margin-bottom:14px"></div>
      <div class="table-wrap" id="dayTable">
        <div class="loading-panel" style="min-height:180px"><div class="spinner"></div><p>Loading attendance…</p></div>
      </div>
    </section>

    <section class="card" style="margin-top:16px">
      <div class="card-head">
        <div>
          <div class="card-title">Monthly Attendance Report</div>
          <div class="card-sub" id="monthSubtitle">Per-employee present / absent / leave summary</div>
        </div>
        <div class="card-head-actions">
          <input class="input" type="month" id="attendanceMonth" value="${state.month}" style="width:auto" />
          <button class="btn btn-ghost btn-sm" data-export>${icon("download", 14)} Export CSV</button>
        </div>
      </div>
      <div class="stat-strip" id="monthSummary" style="margin-bottom:16px"></div>
      <div class="chart" id="monthChart" style="margin-bottom:16px"></div>
      <div class="table-wrap" id="monthTable"></div>
    </section>`;
  }

  function renderHero(data) {
    document.getElementById("heroDate").textContent = formatDate(state.date, "long");
    document.getElementById("heroRate").textContent = `${data.rate.toFixed(1)}%`;
    document.getElementById("heroStats").innerHTML = `
      <div><strong>${data.summary.Present}</strong><small>Present</small></div>
      <div><strong>${data.summary.Absent}</strong><small>Absent</small></div>
      <div><strong>${data.summary.Leave}</strong><small>On leave</small></div>
      <div><strong>${data.employees.filter((row) => row.status === "Unmarked").length}</strong><small>Unmarked</small></div>`;
  }

  function renderFilters(data) {
    const counts = { All: data.employees.length };
    ["Present", "Absent", "Leave", "Unmarked"].forEach((name) => {
      counts[name] = data.employees.filter((row) => row.status === name).length;
    });
    document.querySelectorAll("#dayFilters .chip").forEach((chip) => {
      const name = chip.dataset.filter;
      chip.classList.toggle("active", name === state.filter);
      chip.querySelector("span").textContent = counts[name];
    });
  }

  function renderDay(data) {
    state.day = data;
    renderHero(data);
    renderFilters(data);

    document.getElementById("daySummary").innerHTML = `
      <div><small>Present</small><strong class="text-success">${data.summary.Present}</strong></div>
      <div><small>Absent</small><strong class="text-danger">${data.summary.Absent}</strong></div>
      <div><small>On leave</small><strong class="text-warning">${data.summary.Leave}</strong></div>
      <div><small>Attendance rate</small><strong>${data.rate.toFixed(1)}%</strong></div>`;

    const host = document.getElementById("dayTable");
    if (!data.employees.length) {
      host.innerHTML = window.HR.emptyState("users", "No employees yet", "Add employees before marking attendance.");
      return;
    }

    const rows = state.filter === "All" ? data.employees : data.employees.filter((row) => row.status === state.filter);

    if (!rows.length) {
      host.innerHTML = window.HR.emptyState(
        "users",
        `No ${state.filter.toLowerCase()} employees`,
        "Pick another filter to see the rest of the team."
      );
      return;
    }

    host.innerHTML = `<table class="data">
      <thead>
        <tr>
          <th style="min-width:200px">Employee</th>
          <th>Department</th>
          <th>Status</th>
          <th style="min-width:230px">Mark attendance</th>
          <th class="num">Marked at</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (row) => `<tr>
          <td>
            <div class="emp-cell">
              <span class="avatar-sm">${escapeHtml(initials(row.name))}</span>
              <div class="emp-meta"><strong>${escapeHtml(row.name)}</strong><small>${escapeHtml(row.employee_id)}</small></div>
            </div>
          </td>
          <td class="muted">${escapeHtml(row.department)}</td>
          <td>${statusBadge(row.status)}</td>
          <td>
            <div class="segmented" data-employee="${escapeHtml(row.employee_id)}">
              ${["Present", "Absent", "Leave"]
                .map(
                  (status) =>
                    `<button data-status="${status}" class="${status.toLowerCase()} ${
                      row.status === status ? "active" : ""
                    }">${status}</button>`
                )
                .join("")}
            </div>
          </td>
          <td class="num muted small">${escapeHtml((row.marked_at || "—").replace("T", " ").slice(0, 16))}</td>
        </tr>`
          )
          .join("")}
      </tbody>
    </table>`;

    host.querySelectorAll(".segmented button").forEach((button) => {
      button.addEventListener("click", async () => {
        const employeeId = button.parentElement.dataset.employee;
        const status = button.dataset.status;
        button.style.opacity = "0.5";
        try {
          await window.HR.api("/attendance/mark", {
            method: "POST",
            body: { employee_id: employeeId, date: state.date, status },
          });
          toast(`${employeeId} marked ${status} for ${formatDate(state.date)}.`, "success", "Attendance saved");
          await refreshDay();
          window.HR.refreshStructure();
        } catch (error) {
          toast(error.message, "error", "Could not mark attendance");
        } finally {
          button.style.opacity = "";
        }
      });
    });
  }

  function renderMonth(data) {
    state.monthData = data;
    document.getElementById("monthSubtitle").textContent = `${data.label} · ${data.working_days} working days · ${data.totals.marked} records marked`;
    document.getElementById("monthSummary").innerHTML = `
      <div><small>Present</small><strong class="text-success">${data.totals.Present}</strong></div>
      <div><small>Absent</small><strong class="text-danger">${data.totals.Absent}</strong></div>
      <div><small>On leave</small><strong class="text-warning">${data.totals.Leave}</strong></div>
      <div><small>Attendance rate</small><strong>${data.totals.percentage.toFixed(1)}%</strong></div>`;

    document.getElementById("monthChart").innerHTML = window.Charts.groupedBarChart({
      data: data.daily,
      labelKey: "label",
      series: [
        { key: "present", label: "Present", color: "#2563eb" },
        { key: "absent", label: "Absent", color: "#dc2626" },
        { key: "leave", label: "Leave", color: "#d97706" },
      ],
      height: 190,
    });

    const host = document.getElementById("monthTable");
    if (!data.rows.length) {
      host.innerHTML = window.HR.emptyState("calendar", "No attendance records", "Mark attendance to populate the monthly report.");
      return;
    }

    host.innerHTML = `<table class="data">
      <thead>
        <tr>
          <th style="min-width:200px">Employee</th>
          <th>Department</th>
          <th class="num">Present</th>
          <th class="num">Absent</th>
          <th class="num">Leave</th>
          <th class="num">Marked</th>
          <th style="min-width:170px">Attendance</th>
        </tr>
      </thead>
      <tbody>
        ${data.rows
          .map(
            (row) => `<tr>
          <td>
            <div class="emp-cell">
              <span class="avatar-sm">${escapeHtml(initials(row.name))}</span>
              <div class="emp-meta"><strong>${escapeHtml(row.name)}</strong><small>${escapeHtml(row.employee_id)}</small></div>
            </div>
          </td>
          <td class="muted">${escapeHtml(row.department)}</td>
          <td class="num text-success">${row.present}</td>
          <td class="num text-danger">${row.absent}</td>
          <td class="num text-warning">${row.leave}</td>
          <td class="num muted">${row.total}</td>
          <td>${meter(row.percentage)}</td>
        </tr>`
          )
          .join("")}
      </tbody>
    </table>`;
  }

  function shiftDay(offset) {
    const parts = state.date.split("-").map(Number);
    const next = new Date(parts[0], parts[1] - 1, parts[2] + offset);
    const iso = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
    if (iso > window.HR.todayISO()) return;
    state.date = iso;
    document.getElementById("attendanceDate").value = iso;
    refreshDay();
  }

  async function refreshDay() {
    const data = await window.HR.api("/attendance?date=" + state.date);
    renderDay(data);
  }

  async function refreshMonth() {
    const data = await window.HR.api("/attendance/month?month=" + state.month);
    renderMonth(data);
  }

  window.HR.views = window.HR.views || {};
  window.HR.views.attendance = {
    eyebrow: "People",
    title: "Attendance",
    async render(root) {
      root.innerHTML = shell();

      document.getElementById("attendanceDate").addEventListener("change", async (event) => {
        if (!event.target.value) return;
        state.date = event.target.value;
        await refreshDay();
      });

      document.getElementById("attendanceMonth").addEventListener("change", async (event) => {
        if (!event.target.value) return;
        state.month = event.target.value;
        await refreshMonth();
      });

      root.querySelector("[data-day-prev]").addEventListener("click", () => shiftDay(-1));
      root.querySelector("[data-day-next]").addEventListener("click", () => shiftDay(1));

      root.querySelector("[data-today]").addEventListener("click", () => {
        state.date = window.HR.todayISO();
        document.getElementById("attendanceDate").value = state.date;
        refreshDay();
      });

      root.querySelectorAll("#dayFilters .chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          state.filter = chip.dataset.filter;
          renderFilters(state.day);
          renderDay(state.day);
        });
      });

      root.querySelector("[data-mark-remaining]").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          const unmarked = (state.day ? state.day.employees : []).filter((row) => row.status === "Unmarked");
          if (!unmarked.length) {
            toast("Every employee already has a status for this date.", "warn", "Nothing to mark");
            return;
          }
          await window.HR.api("/attendance/queue", {
            method: "POST",
            body: {
              date: state.date,
              entries: unmarked.map((row) => ({ employee_id: row.employee_id, status: "Present" })),
            },
          });
          const processed = await window.HR.api("/attendance/process", { method: "POST" });
          toast(`${processed.count} entries processed in FIFO order.`, "success", "Attendance marked");
          await refreshDay();
          window.HR.refreshStructure();
        } catch (error) {
          toast(error.message, "error", "Could not mark attendance");
        } finally {
          button.disabled = false;
        }
      });

      root.querySelector("[data-export]").addEventListener("click", () => {
        triggerDownload(`/api/reports/export?type=attendance&month=${state.month}`);
        toast(`Attendance report for ${monthLabel(state.month)} exported.`, "success", "CSV download started");
      });

      await Promise.all([refreshDay(), refreshMonth()]);
    },
  };
})();
