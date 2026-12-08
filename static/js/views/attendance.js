/* SmartHR – attendance management (FIFO queue) */
(function () {
  "use strict";

  const { icon, escapeHtml, formatDate, toast, statusBadge, initials, meter, monthLabel, triggerDownload } = window.HR;

  const state = {
    date: window.HR.todayISO(),
    month: window.HR.currentMonth(),
    day: null,
    monthData: null,
  };

  function shell() {
    return `
    <div class="grid grid-2-1" style="margin-bottom:16px;align-items:start">
      <section class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Daily Attendance</div>
            <div class="card-sub">Tap a status to record it — each change lands on the undo stack</div>
          </div>
          <div class="card-head-actions">
            <input class="input" type="date" id="attendanceDate" value="${state.date}" max="${window.HR.todayISO()}" style="width:auto" />
            <button class="btn btn-primary btn-sm" data-mark-remaining>${icon("check", 14)} Mark remaining present</button>
          </div>
        </div>
        <div class="stat-strip" id="daySummary" style="margin-bottom:14px"></div>
        <div class="table-wrap" id="dayTable">
          <div class="loading-panel" style="min-height:180px"><div class="spinner"></div><p>Loading attendance…</p></div>
        </div>
      </section>

      <section class="card">
        <div class="card-head">
          <div>
            <div class="card-title">Attendance Queue</div>
            <div class="card-sub">FIFO — first entry submitted is applied first</div>
          </div>
          <span class="pill" id="queueCount">${icon("layers", 13)} 0 pending</span>
        </div>
        <div id="queuePanel"></div>
        <div class="stack" style="gap:8px;margin-top:14px">
          <button class="btn btn-ghost btn-sm" data-queue-unmarked style="justify-content:flex-start">${icon("plus", 14)} Queue unmarked employees (Present)</button>
          <button class="btn btn-primary btn-sm" data-process-queue style="justify-content:flex-start">${icon("play", 14)} Process queue in FIFO order</button>
          <button class="btn btn-ghost btn-sm" data-clear-queue style="justify-content:flex-start">${icon("trash", 14)} Clear pending queue</button>
        </div>
        <div class="callout neutral" style="margin-top:12px">
          ${icon("info", 16)}
          <span>Entries wait at the rear and are applied from the front — a true queue, not a list.</span>
        </div>
      </section>
    </div>

    <section class="card">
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

  function renderQueue(queue) {
    const count = document.getElementById("queueCount");
    count.innerHTML = `${icon("layers", 13)} ${queue.length} pending`;
    const panel = document.getElementById("queuePanel");
    if (!queue.length) {
      panel.innerHTML = `<div class="empty" style="padding:24px 12px">
        <span class="empty-icon">${icon("layers", 20)}</span>
        <strong>Queue is empty</strong>
        <p>Queue unmarked employees to see FIFO processing in action.</p>
      </div>`;
      return;
    }
    panel.innerHTML = `<div class="queue-strip">
      ${queue
        .map(
          (item, index) => `
        ${index > 0 ? `<span class="queue-arrow">${icon("arrowRight", 16)}</span>` : ""}
        <div class="queue-chip ${index === 0 ? "front" : ""}">
          ${index === 0 ? '<span class="qc-flag">Front</span>' : ""}
          ${index === queue.length - 1 && queue.length > 1 ? '<span class="qc-flag" style="background:#334155">Rear</span>' : ""}
          <div class="qc-id">${escapeHtml(item.employee_id)}</div>
          <div class="qc-name">${escapeHtml(item.name || "")}</div>
          <div class="qc-tag">${escapeHtml(item.status)} · ${escapeHtml(formatDate(item.date, "short"))}</div>
        </div>`
        )
        .join("")}
    </div>`;
  }

  function renderDay(data) {
    state.day = data;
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
        ${data.employees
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

  async function refreshDay() {
    const data = await window.HR.api("/attendance?date=" + state.date);
    renderDay(data);
    renderQueue(data.queue);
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

      root.querySelector("[data-queue-unmarked]").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          const unmarked = (state.day ? state.day.employees : []).filter((row) => row.status === "Unmarked");
          if (!unmarked.length) {
            toast("No unmarked employees left for this date.", "warn", "Queue not changed");
            return;
          }
          const response = await window.HR.api("/attendance/queue", {
            method: "POST",
            body: {
              date: state.date,
              entries: unmarked.map((row) => ({ employee_id: row.employee_id, status: "Present" })),
            },
          });
          toast(response.message, "success", "Added to queue");
          renderQueue(response.queue);
          window.HR.refreshStructure();
        } catch (error) {
          toast(error.message, "error", "Could not queue entries");
        } finally {
          button.disabled = false;
        }
      });

      root.querySelector("[data-process-queue]").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          const response = await window.HR.api("/attendance/process", { method: "POST" });
          toast(
            `${response.count} entr${response.count === 1 ? "y" : "ies"} applied: ${response.processed
              .map((item) => item.employee_id)
              .join(" → ")}`,
            "success",
            "Queue processed"
          );
          await refreshDay();
          window.HR.refreshStructure();
        } catch (error) {
          toast(error.message, "warn", "Queue not processed");
        } finally {
          button.disabled = false;
        }
      });

      root.querySelector("[data-clear-queue]").addEventListener("click", async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          const response = await window.HR.api("/attendance/queue", { method: "DELETE" });
          toast(response.message, "success", "Queue cleared");
          renderQueue(response.queue);
          window.HR.refreshStructure();
        } catch (error) {
          toast(error.message, "warn", "Queue unchanged");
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
