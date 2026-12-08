/* SmartHR – hand-drawn SVG charts (no external chart library). */
(function () {
  "use strict";

  const { compactNumber, escapeHtml } = window.HR;

  function gridLines(config) {
    const { max, pad, width, height, axisFormat } = config;
    let output = "";
    const ticks = 4;
    for (let i = 0; i <= ticks; i += 1) {
      const value = (max * i) / ticks;
      const y = pad.t + (height - pad.t - pad.b) * (1 - i / ticks);
      output += `<line class="chart-grid" x1="${pad.l}" y1="${y}" x2="${width - pad.r}" y2="${y}"/>`;
      output += `<text class="chart-axis" x="${pad.l - 8}" y="${y + 3.5}" text-anchor="end">${escapeHtml(
        axisFormat(value)
      )}</text>`;
    }
    return output;
  }

  function emptySvg(width, height) {
    return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="No data">
      <text x="${width / 2}" y="${height / 2}" text-anchor="middle" class="chart-axis" style="font-size:11px">
        No data recorded yet
      </text></svg>`;
  }

  function barChart(config) {
    const width = 640;
    const height = config.height || 210;
    const pad = { t: 12, r: 6, b: 26, l: 48 };
    const data = config.data || [];
    const valueKey = config.valueKey || "total";
    const labelKey = config.labelKey || "label";
    const axisFormat = config.axisFormat || compactNumber;
    const valueFormat = config.valueFormat || ((value) => compactNumber(value));

    if (!data.length || data.every((row) => !Number(row[valueKey]))) {
      return emptySvg(width, height);
    }

    const max = Math.max(...data.map((row) => Number(row[valueKey]) || 0)) || 1;
    const innerW = width - pad.l - pad.r;
    const innerH = height - pad.t - pad.b;
    const step = innerW / data.length;
    const barWidth = Math.min(52, step * 0.46);
    const scale = (value) => (Number(value) || 0) / max;

    let bars = "";
    data.forEach((row, index) => {
      const value = Number(row[valueKey]) || 0;
      const h = Math.max(value > 0 ? 3 : 0, innerH * scale(value));
      const x = pad.l + step * index + (step - barWidth) / 2;
      const y = pad.t + innerH - h;
      const isLast = index === data.length - 1;
      bars += `<rect class="chart-bar ${isLast ? "" : "soft"}" x="${x.toFixed(1)}" y="${y.toFixed(
        1
      )}" width="${barWidth.toFixed(1)}" height="${h.toFixed(1)}" rx="5">
        <title>${escapeHtml(row[labelKey])}: ${escapeHtml(valueFormat(value))}</title>
      </rect>`;
      if (isLast && value > 0) {
        bars += `<text class="chart-bar-label" x="${(x + barWidth / 2).toFixed(
          1
        )}" y="${(y - 6).toFixed(1)}" text-anchor="middle">${escapeHtml(valueFormat(value))}</text>`;
      }
      bars += `<text class="chart-axis" x="${(x + barWidth / 2).toFixed(1)}" y="${
        height - 8
      }" text-anchor="middle">${escapeHtml(row[labelKey])}</text>`;
    });

    return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(
      config.title || "Bar chart"
    )}">
      ${gridLines({ max, pad, width, height, axisFormat })}
      ${bars}
    </svg>`;
  }

  function groupedBarChart(config) {
    const width = 640;
    const height = config.height || 230;
    const pad = { t: 14, r: 8, b: 28, l: 34 };
    const data = config.data || [];
    const series = config.series || [];
    const labelKey = config.labelKey || "label";

    if (!data.length) return emptySvg(width, height);

    const totals = data.map((row) =>
      series.reduce((sum, item) => sum + (Number(row[item.key]) || 0), 0)
    );
    const max = Math.max(1, ...totals);
    const innerW = width - pad.l - pad.r;
    const innerH = height - pad.t - pad.b;
    const step = innerW / data.length;
    const groupWidth = Math.min(46, step * 0.62);
    const barWidth = groupWidth / series.length;

    let bars = "";
    data.forEach((row, index) => {
      const groupX = pad.l + step * index + (step - groupWidth) / 2;
      series.forEach((item, sIndex) => {
        const value = Number(row[item.key]) || 0;
        const h = Math.max(value > 0 ? 2 : 0, (value / max) * innerH);
        bars += `<rect x="${(groupX + barWidth * sIndex).toFixed(1)}" y="${(pad.t + innerH - h).toFixed(
          1
        )}" width="${(barWidth - 1.5).toFixed(1)}" height="${h.toFixed(
          1
        )}" rx="2.5" fill="${item.color}">
          <title>${escapeHtml(row[labelKey])} · ${escapeHtml(item.label)}: ${value}</title>
        </rect>`;
      });
      bars += `<text class="chart-axis" x="${(groupX + groupWidth / 2).toFixed(1)}" y="${
        height - 9
      }" text-anchor="middle">${escapeHtml(row[labelKey])}</text>`;
    });

    return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(
      config.title || "Grouped bar chart"
    )}">
      ${gridLines({
        max,
        pad,
        width,
        height,
        axisFormat: config.axisFormat || ((value) => Math.round(value)),
      })}
      ${bars}
    </svg>`;
  }

  function donutChart(config) {
    const size = 168;
    const stroke = 18;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const segments = (config.segments || []).filter((item) => Number(item.value) > 0);
    const total = segments.reduce((sum, item) => sum + Number(item.value), 0);

    if (!total) {
      return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
        <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="#eef2f7" stroke-width="${stroke}"/>
        <text x="${size / 2}" y="${size / 2 + 4}" text-anchor="middle" class="chart-axis">No data</text>
      </svg>`;
    }

    let offset = 0;
    let rings = "";
    segments.forEach((item) => {
      const fraction = Number(item.value) / total;
      const dash = fraction * circumference;
      rings += `<circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none"
        stroke="${item.color}" stroke-width="${stroke}"
        stroke-dasharray="${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}"
        stroke-dashoffset="${(-offset).toFixed(2)}"
        stroke-linecap="butt"
        transform="rotate(-90 ${size / 2} ${size / 2})">
        <title>${escapeHtml(item.label)}: ${item.value}</title>
      </circle>`;
      offset += dash;
    });

    return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${escapeHtml(
      config.title || "Donut chart"
    )}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="none" stroke="#f1f5fb" stroke-width="${stroke}"/>
      ${rings}
      <text x="${size / 2}" y="${size / 2 - 2}" text-anchor="middle" style="font-size:22px;font-weight:700;fill:#0f1b2d;font-family:var(--font)">
        ${escapeHtml(config.centerValue || total)}
      </text>
      <text x="${size / 2}" y="${size / 2 + 16}" text-anchor="middle" style="font-size:9.5px;fill:#6b7a90;letter-spacing:.08em;text-transform:uppercase;font-family:var(--font)">
        ${escapeHtml(config.centerLabel || "total")}
      </text>
    </svg>`;
  }

  function sparkline(values, color) {
    const data = (values || []).map(Number);
    if (data.length < 2) return "";
    const width = 96;
    const height = 28;
    const max = Math.max(...data);
    const min = Math.min(...data);
    const span = max - min || 1;
    const points = data
      .map((value, index) => {
        const x = (index / (data.length - 1)) * width;
        const y = height - ((value - min) / span) * (height - 6) - 3;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
    return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">
      <polyline points="${points}" fill="none" stroke="${color || "#2563eb"}" stroke-width="1.8"
        stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }

  window.Charts = { barChart, groupedBarChart, donutChart, sparkline };
})();
