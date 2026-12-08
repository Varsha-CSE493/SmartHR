/* SmartHR – application shell: routing, sidebar, undo and global state. */
(function () {
  "use strict";

  const HR = window.HR;
  HR.views = HR.views || {};
  HR.state = { bootstrap: null };
  HR.pendingAction = null;

  const viewElement = () => document.getElementById("view");

  function setSidebarMetrics(stats) {
    if (!stats) return;
    const map = {
      sbEmployees: stats.linked_list_nodes,
      sbPayroll: stats.payroll_array,
      sbQueue: stats.queue_size,
      sbStack: stats.stack_depth,
    };
    Object.keys(map).forEach((id) => {
      const node = document.getElementById(id);
      if (node) node.textContent = HR.number(map[id]);
    });
  }

  function setUndoState(undoable) {
    const button = document.getElementById("undoBtn");
    if (!button) return;
    button.disabled = !undoable;
    button.title = undoable ? "Undo the latest supported operation" : "The newest activity cannot be undone";
  }

  async function refreshStructure() {
    try {
      const data = await HR.api("/bootstrap");
      HR.state.bootstrap = data;
      setSidebarMetrics(data.structure_stats);
      setUndoState(data.undoable);
    } catch (error) {
      /* sidebar refresh is non-critical */
    }
  }
  HR.refreshStructure = refreshStructure;

  function setActiveNav(key) {
    document.querySelectorAll(".nav-item").forEach((item) => {
      item.classList.toggle("active", item.dataset.view === key);
    });
  }

  function closeSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("scrim").hidden = true;
  }

  function currentRoute() {
    const hash = window.location.hash.replace(/^#\/?/, "");
    const key = hash.split("?")[0];
    return HR.views[key] ? key : "dashboard";
  }

  async function renderRoute() {
    const key = currentRoute();
    const view = HR.views[key];
    const root = viewElement();
    document.getElementById("pageTitle").textContent = view.title;
    document.getElementById("pageEyebrow").textContent = view.eyebrow;
    document.title = `${view.title} · SmartHR`;
    setActiveNav(key);
    closeSidebar();

    try {
      await view.render(root);
    } catch (error) {
      console.error(error);
      root.innerHTML = `<div class="card" style="margin-top:24px">
        ${HR.emptyState("alert", "This page could not load", error.message || "Unknown error")}
        <div class="row" style="justify-content:center"><button class="btn btn-primary" onclick="location.reload()">Reload</button></div>
      </div>`;
      HR.toast(error.message || "Request failed", "error", "Load error");
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  async function undo() {
    const button = document.getElementById("undoBtn");
    button.disabled = true;
    try {
      const response = await HR.api("/undo", { method: "POST" });
      HR.toast(response.message, "success", "Action undone");
      await refreshStructure();
      await renderRoute();
    } catch (error) {
      HR.toast(error.message, "warn", "Undo unavailable");
      await refreshStructure();
    }
  }

  function boot() {
    HR.hydrateIcons(document);
    const todayLabel = document.getElementById("todayLabel");
    if (todayLabel) todayLabel.textContent = HR.formatDate(HR.todayISO(), "long");

    document.getElementById("undoBtn").addEventListener("click", undo);

    const sidebar = document.getElementById("sidebar");
    const scrim = document.getElementById("scrim");
    document.getElementById("menuToggle").addEventListener("click", () => {
      const open = sidebar.classList.toggle("open");
      scrim.hidden = !open;
    });
    scrim.addEventListener("click", closeSidebar);

    window.addEventListener("hashchange", renderRoute);

    document.addEventListener("keydown", (event) => {
      const isUndo = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z";
      if (!isUndo) return;
      const tag = (event.target.tagName || "").toLowerCase();
      if (["input", "textarea", "select"].includes(tag) || event.target.isContentEditable) return;
      if (document.querySelector(".modal-overlay")) return;
      event.preventDefault();
      undo();
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 860) closeSidebar();
    });

    refreshStructure()
      .then(() => {
        if (!window.location.hash) window.location.hash = "#/dashboard";
        else renderRoute();
      })
      .catch((error) => {
        viewElement().innerHTML = `<div class="card" style="margin-top:24px">${HR.emptyState(
          "alert",
          "SmartHR could not reach its data",
                    error.message
      )}</div>`;
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
