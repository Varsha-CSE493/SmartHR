/* SmartHR – shared utilities, icons, API client, toasts and modals. */
(function () {
  "use strict";

  const ICONS = {
    grid: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    calendar: '<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10.5h18"/>',
    wallet: '<rect x="2.5" y="5.5" width="19" height="14" rx="3"/><path d="M2.5 10.5h19"/><circle cx="17" cy="15.5" r="1.2"/>',
    chart: '<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6" rx="1"/><rect x="12" y="8" width="3" height="10" rx="1"/><rect x="17" y="5" width="3" height="13" rx="1"/>',
    history: '<path d="M3 12a9 9 0 1 0 3.2-6.9"/><path d="M3 4.5v4.8h4.8"/><path d="M12 8v4.3l3 1.8"/>',
    branch: '<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><circle cx="18" cy="12" r="2.6"/><path d="M6 8.6v6.8"/><path d="M8.6 6h4.4a2.5 2.5 0 0 1 2.5 2.5v.9"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-3.7-3.7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6"/><path d="M10 11v6M14 11v6"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    check: '<path d="m5 13 4 4L19 7"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-5M12 8h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    play: '<path d="M6 4.5v15l14-7.5Z"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
    refresh: '<path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1"/><path d="M20.5 4v5h-5"/>',
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/>',
    arrowRight: '<path d="M4 12h16"/><path d="m14 6 6 6-6 6"/>',
    arrowLeft: '<path d="M20 12H4"/><path d="m10 18-6-6 6-6"/>',
    trendUp: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    trendDown: '<path d="m3 7 6 6 4-4 8 8"/><path d="M15 17h6v-6"/>',
    dollar: '<path d="M12 2v20"/><path d="M17 6.5c-1.2-2-9.8-2.4-9.8 1.7 0 4.4 9.8 2.4 9.8 6.9 0 4-8.8 3.7-10 1.5"/>',
    userPlus: '<path d="M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
    userMinus: '<path d="M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><path d="M22 11h-6"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>',
    sort: '<path d="M7 4v16"/><path d="m3 8 4-4 4 4"/><path d="M17 20V4"/><path d="m13 16 4 4 4-4"/>',
    layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    zap: '<path d="M13 2 4 14h6l-1 8 9-12h-6Z"/>',
    code: '<path d="m8 6-6 6 6 6"/><path d="m16 6 6 6-6 6"/>',
    usersRound: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    downloadCloud: '<path d="M12 13v8"/><path d="m8 17 4 4 4-4"/><path d="M20 16.5A4.5 4.5 0 0 0 17.5 8h-1.3A7 7 0 1 0 4 14.9"/>',
    file: '<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h5"/><path d="M9 13h6M9 17h6"/>',
    shield: '<path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M5 21a7 7 0 0 1 14 0"/>',
    mail: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3 7 9 6 9-6"/>',
    phone: '<path d="M6.5 3h3l1.5 4.5-2 1.5a11 11 0 0 0 5 5l1.5-2 4.5 1.5v3a2.5 2.5 0 0 1-2.7 2.5A17 17 0 0 1 4 6.7 2.5 2.5 0 0 1 6.5 3Z"/>',
    briefcase: '<rect x="2.5" y="7.5" width="19" height="12" rx="2.5"/><path d="M9 7.5V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2.5"/><path d="M2.5 12.5h19"/>',
    circle: '<circle cx="12" cy="12" r="9"/>',
    dot: '<circle cx="12" cy="12" r="3"/>',
    pauseCircle: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
    alertCircle: '<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    pie: '<path d="M12 2a10 10 0 1 0 10 10h-10Z"/><path d="M14 2.5A10 10 0 0 1 21.5 10H14Z"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M8 21v-7h8v7"/><path d="M8 3v5h7"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>',
  };

  function icon(name, size) {
    const path = ICONS[name] || ICONS.circle;
    const s = size || 18;
    return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }

  function hydrateIcons(root) {
    (root || document).querySelectorAll("[data-icon]").forEach((node) => {
      if (node.dataset.hydrated === "1") return;
      node.innerHTML = icon(node.dataset.icon, Number(node.dataset.iconSize) || 18);
      node.dataset.hydrated = "1";
    });
  }

  /* ------------------------------------------------------------------- api */
  async function api(path, options) {
    options = options || {};
    const init = { method: options.method || "GET", headers: {} };
    if (options.body !== undefined) {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(options.body);
    }
    let response;
    try {
      response = await fetch("/api" + path, init);
    } catch (error) {
      throw new Error("Could not reach the server. Is SmartHR still running?");
    }
    let data = null;
    const text = await response.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (error) {
        data = null;
      }
    }
    if (!response.ok) {
      const err = new Error((data && data.message) || `Request failed (${response.status})`);
      err.fields = (data && data.fields) || {};
      err.status = response.status;
      throw err;
    }
    return data;
  }

  /* -------------------------------------------------------------- formatting */
  const moneyFmt = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
  const moneyPreciseFmt = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const numFmt = new Intl.NumberFormat("en-IN");

  function money(value, precise) {
    const n = Number(value) || 0;
    return precise ? moneyPreciseFmt.format(n) : moneyFmt.format(n);
  }

  // Indian short scale: crore (1,00,00,000) and lakh (1,00,000).
  function compactMoney(value) {
    const n = Number(value) || 0;
    const abs = Math.abs(n);
    if (abs >= 10_000_000) return "₹" + (n / 10_000_000).toFixed(abs >= 100_000_000 ? 1 : 2) + "Cr";
    if (abs >= 100_000) return "₹" + (n / 100_000).toFixed(abs >= 1_000_000 ? 1 : 2) + "L";
    if (abs >= 1_000) return "₹" + Math.round(n / 1_000) + "K";
    return "₹" + Math.round(n);
  }

  function compactNumber(value) {
    const n = Number(value) || 0;
    if (Math.abs(n) >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
    if (Math.abs(n) >= 1_000) return Math.round(n / 1_000) + "k";
    return String(Math.round(n));
  }

  function number(value) {
    return numFmt.format(Number(value) || 0);
  }

  function pct(value, digits) {
    const n = Number(value) || 0;
    return n.toFixed(digits === undefined ? 1 : digits) + "%";
  }

  function initials(name) {
    return String(name || "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("");
  }

  function escapeHtml(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function parseDate(value) {
    if (!value) return null;
    const parts = String(value).slice(0, 10).split("-");
    if (parts.length !== 3) return null;
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  function formatDate(value, style) {
    const d = typeof value === "string" ? parseDate(value) : value;
    if (!d || Number.isNaN(d.getTime())) return "—";
    if (style === "long") {
      return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    }
    if (style === "short") return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
    if (style === "month") return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }

  function monthLabel(month) {
    if (!month) return "—";
    const parts = String(month).split("-");
    if (parts.length < 2) return month;
    return `${MONTHS[Number(parts[1]) - 1]} ${parts[0]}`;
  }

  function relativeTime(iso) {
    if (!iso) return "";
    const then = new Date(iso);
    if (Number.isNaN(then.getTime())) return "";
    const diff = Date.now() - then.getTime();
    const minutes = Math.round(diff / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    if (days < 7) return `${days}d ago`;
    return formatDate(then.toISOString().slice(0, 10));
  }

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function currentMonth() {
    return todayISO().slice(0, 7);
  }

  function debounce(fn, wait) {
    let timer = null;
    return function debounced(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), wait || 250);
    };
  }

  function statusBadge(status) {
    const key = String(status || "Unmarked").toLowerCase();
    const cls = ["present", "absent", "leave", "unmarked", "active", "inactive"].includes(key) ? key : "unmarked";
    return `<span class="badge ${cls}">${escapeHtml(status)}</span>`;
  }

  /* ------------------------------------------------------------------ toast */
  function toast(message, type, title) {
    const stack = document.getElementById("toastStack");
    if (!stack) return;
    const kind = type || "success";
    const iconName = kind === "error" ? "alertCircle" : kind === "warn" ? "alert" : "checkCircle";
    const heading = title || (kind === "error" ? "Something went wrong" : kind === "warn" ? "Heads up" : "Success");
    const el = document.createElement("div");
    el.className = `toast ${kind === "warn" ? "warn" : kind}`;
    el.innerHTML = `<span class="toast-icon">${icon(iconName, 13)}</span>
      <div class="toast-body"><strong>${escapeHtml(heading)}</strong>${escapeHtml(message)}</div>`;
    stack.appendChild(el);
    setTimeout(() => {
      el.classList.add("leaving");
      setTimeout(() => el.remove(), 220);
    }, 4200);
  }

  /* ------------------------------------------------------------------ modal */
  function openModal(config) {
    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.innerHTML = `
      <div class="modal ${config.size || ""}" role="dialog" aria-modal="true" aria-label="${escapeHtml(config.title || "Dialog")}">
        <div class="modal-head">
          <div>
            <h2>${escapeHtml(config.title || "")}</h2>
            ${config.subtitle ? `<p>${escapeHtml(config.subtitle)}</p>` : ""}
          </div>
          <button class="icon-btn" data-close aria-label="Close">${icon("x", 16)}</button>
        </div>
        <div class="modal-body">${config.body || ""}</div>
        ${config.footer ? `<div class="modal-foot">${config.footer}</div>` : ""}
      </div>`;
    document.getElementById("modalRoot").appendChild(overlay);
    document.body.style.overflow = "hidden";

    function onKey(event) {
      if (event.key === "Escape") close();
    }

    function close() {
      overlay.remove();
      document.removeEventListener("keydown", onKey);
      if (!document.querySelector(".modal-overlay")) document.body.style.overflow = "";
      if (typeof config.onClose === "function") config.onClose();
    }

    overlay.addEventListener("mousedown", (event) => {
      if (event.target === overlay || event.target.closest("[data-close]")) close();
    });
    document.addEventListener("keydown", onKey);

    return {
      overlay,
      modal: overlay.querySelector(".modal"),
      body: overlay.querySelector(".modal-body"),
      footer: overlay.querySelector(".modal-foot"),
      close,
    };
  }

  function confirmDialog(options) {
    return new Promise((resolve) => {
      let settled = false;
      const dialog = openModal({
        title: options.title || "Are you sure?",
        subtitle: options.subtitle || "",
        size: "sm",
        body: `<p class="small" style="color:var(--text-soft);line-height:1.6">${options.message || ""}</p>`,
        footer: `<button class="btn btn-ghost" data-cancel>Cancel</button>
                 <button class="btn ${options.tone === "danger" ? "btn-danger" : "btn-primary"}" data-confirm>
                   ${escapeHtml(options.confirmLabel || "Confirm")}
                 </button>`,
        onClose: () => {
          if (!settled) resolve(false);
        },
      });
      dialog.footer.querySelector("[data-cancel]").addEventListener("click", () => {
        settled = true;
        dialog.close();
        resolve(false);
      });
      dialog.footer.querySelector("[data-confirm]").addEventListener("click", () => {
        settled = true;
        dialog.close();
        resolve(true);
      });
    });
  }

  /* ---------------------------------------------------------------- helpers */
  function emptyState(iconName, title, message, action) {
    return `<div class="empty">
      <span class="empty-icon">${icon(iconName || "info", 20)}</span>
      <strong>${escapeHtml(title)}</strong>
      <p>${escapeHtml(message || "")}</p>
      ${action || ""}
    </div>`;
  }

  function meter(value, tone) {
    const clamped = Math.max(0, Math.min(100, Number(value) || 0));
    const klass = tone || (clamped >= 90 ? "good" : clamped >= 75 ? "" : clamped >= 60 ? "warn" : "bad");
    return `<div class="meter-wrap"><div class="meter ${klass}"><span style="width:${clamped}%"></span></div>
      <span class="meter-value">${clamped.toFixed(clamped % 1 ? 1 : 0)}%</span></div>`;
  }

  function countUp(element, target, formatter) {
    if (!element) return;
    const end = Number(target) || 0;
    const duration = 620;
    const start = performance.now();
    const format = formatter || number;
    function frame(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      element.textContent = format(end * eased);
      if (progress < 1) requestAnimationFrame(frame);
      else element.textContent = format(end);
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      element.textContent = format(end);
      return;
    }
    requestAnimationFrame(frame);
  }

  function triggerDownload(url) {
    const link = document.createElement("a");
    link.href = url;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  window.HR = {
    icon,
    hydrateIcons,
    api,
    money,
    compactMoney,
    compactNumber,
    number,
    pct,
    initials,
    escapeHtml,
    formatDate,
    monthLabel,
    relativeTime,
    parseDate,
    todayISO,
    currentMonth,
    debounce,
    statusBadge,
    toast,
    openModal,
    confirmDialog,
    emptyState,
    meter,
    countUp,
    triggerDownload,
    MONTHS,
  };

  document.addEventListener("DOMContentLoaded", () => hydrateIcons(document));
  hydrateIcons(document);
})();
