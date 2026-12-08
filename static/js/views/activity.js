/* SmartHR – activity history and undo (LIFO stack) */
(function () {
  "use strict";

  const { icon, escapeHtml, toast, relativeTime, confirmDialog } = window.HR;

  const STYLE = {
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

  function timeline(activities) {
    if (!activities.length) {
      return window.HR.emptyState("history", "No activity recorded", "Add an employee, mark attendance or run payroll to build the history stack.");
    }
    return `<ul class="timeline">${activities
      .map((activity) => {
        const style = STYLE[activity.type] || { icon: "dot", className: "" };
        return `<li>
          <span class="tl-icon ${style.className}">${icon(style.icon, 15)}</span>
          <div class="tl-body">
            <div class="tl-title">${escapeHtml(activity.title)}
              ${activity.undoable ? '<span class="badge neutral">Undoable</span>' : '<span class="badge unmarked">History</span>'}
            </div>
            <div class="tl-detail">${escapeHtml(activity.detail)}</div>
            <div class="tl-meta"><span>${escapeHtml(relativeTime(activity.timestamp))}</span><span>${escapeHtml(activity.actor || "HR Admin")}</span><span class="mono">${escapeHtml(activity.id)}</span></div>
          </div>
        </li>`;
      })
      .join("")}</ul>`;
  }

  function stackPreview(activities) {
    if (!activities.length) return `<p class="small muted">Stack is empty.</p>`;
    return `<div class="viz-stack">${activities
      .map(
        (activity, index) => `<div class="viz-stack-item ${index === activities.length - 1 ? "top" : ""}">
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(activity.title)}</span>
          ${index === activities.length - 1 ? '<span class="vs-top">top / newest</span>' : `<span class="small muted">${escapeHtml(relativeTime(activity.timestamp))}</span>`}
        </div>`
      )
      .join("")}</div>
    <p class="small muted" style="margin-top:8px">Pop order: newest → oldest. Only reversible operations can be popped.</p>`;
  }

  async function doUndo() {
    try {
      const response = await window.HR.api("/undo", { method: "POST" });
      toast(response.message, "success", "Action undone");
      await window.HR.refreshStructure();
      await window.HR.views.activity.render(document.getElementById("view"));
    } catch (error) {
      toast(error.message, "warn", "Undo unavailable");
    }
  }

  window.HR.views = window.HR.views || {};
  window.HR.views.activity = {
    eyebrow: "Insights",
    title: "Activity & Undo",
    async render(root) {
      root.innerHTML = `<div class="loading-panel"><div class="spinner"></div><p>Loading history…</p></div>`;
      const data = await window.HR.api("/activities?limit=120");
      const recent = data.activities.slice(0, 40);
      const top = data.activities[0];

      root.innerHTML = `
      <div class="grid grid-2-1" style="align-items:start">
        <section class="card">
          <div class="card-head">
            <div>
              <div class="card-title">Operation History</div>
              <div class="card-sub">Every change is pushed onto the history stack, newest first</div>
            </div>
            <span class="pill">${icon("layers", 13)} ${data.depth} entries</span>
          </div>
          ${timeline(recent)}
        </section>

        <div class="stack">
          <section class="card">
            <div class="card-head">
              <div>
                <div class="card-title">Undo Latest Operation</div>
                <div class="card-sub">LIFO — the newest reversible action is popped first</div>
              </div>
            </div>
            <div class="callout ${data.undoable ? "neutral" : "warn"}" style="margin-bottom:12px">
              ${icon(data.undoable ? "info" : "alert", 16)}
              <span>${
                data.undoable
                  ? `Ready to undo: <strong>${escapeHtml(top.detail)}</strong>`
                  : top
                  ? `The newest entry (“${escapeHtml(top.title)}”) has no inverse operation, so Undo is blocked.`
                  : "There is no activity to undo yet."
              }</span>
            </div>
            <button class="btn btn-primary" data-undo ${data.undoable ? "" : "disabled"} style="width:100%">
              ${icon("undo", 15)} Undo last action
            </button>
            <p class="small muted" style="margin-top:10px">Press <span class="mono">Ctrl + Z</span> anywhere in the app for the same action.</p>
          </section>

          <section class="card">
            <div class="card-head">
              <div>
                <div class="card-title">Stack Preview</div>
                <div class="card-sub">Top of stack pops first</div>
              </div>
              <span class="pill">${icon("code", 13)} LIFO</span>
            </div>
            ${stackPreview(data.activities.slice(0, 8).reverse())}
          </section>

          <section class="card">
            <div class="card-head" style="margin-bottom:12px">
              <div><div class="card-title">What Undo restores</div></div>
            </div>
            <div class="stack" style="gap:9px">
              <div class="between small"><span class="muted">Employee added</span><span>removes the node</span></div>
              <div class="between small"><span class="muted">Employee deleted</span><span>restores node + history</span></div>
              <div class="between small"><span class="muted">Employee updated</span><span>restores previous values</span></div>
              <div class="between small"><span class="muted">Attendance / payroll</span><span>reverts the record</span></div>
              <div class="between small"><span class="muted">Queue operations</span><span>restores queue state</span></div>
            </div>
          </section>
        </div>
      </div>`;

      root.querySelector("[data-undo]").addEventListener("click", doUndo);
    },
  };

  window.HR.activityUndo = doUndo;
})();
