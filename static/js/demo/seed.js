/* SmartHR – domain helpers, validation and sample data for the browser build.
 *
 * The formulas match smarthr/payroll_math.py, smarthr/validation.py and
 * smarthr/seed.py so the static demo and the Flask app calculate the same way.
 */
(function () {
  "use strict";

  const { insertionSort } = window.SmartHRDS;

  /* ------------------------------------------------------------ utilities */
  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function isoDate(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function today() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function todayStr() {
    return isoDate(today());
  }

  function nowIso() {
    const d = new Date();
    const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    return `${isoDate(d)}T${time}`;
  }

  function parseDate(value) {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value).slice(0, 10))) return null;
    const parts = String(value).slice(0, 10).split("-").map(Number);
    const parsed = new Date(parts[0], parts[1] - 1, parts[2]);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function monthOf(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
  }

  const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function monthLabel(month) {
    if (!month) return "—";
    const parts = String(month).split("-");
    if (parts.length < 2) return month;
    return `${MONTH_NAMES[Number(parts[1]) - 1]} ${parts[0]}`;
  }

  function monthBounds(month) {
    const parts = String(month).split("-").map(Number);
    const first = new Date(parts[0], parts[1] - 1, 1);
    const last = new Date(parts[0], parts[1], 0);
    return [first, last];
  }

  function workingDaysInMonth(month) {
    const [first, last] = monthBounds(month);
    let count = 0;
    const cursor = new Date(first);
    while (cursor <= last) {
      if (cursor.getDay() >= 1 && cursor.getDay() <= 5) count += 1;
      cursor.setDate(cursor.getDate() + 1);
    }
    return count;
  }

  function weekdaysBetween(start, end) {
    const days = [];
    const cursor = new Date(start);
    while (cursor <= end) {
      if (cursor.getDay() >= 1 && cursor.getDay() <= 5) days.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
    return days;
  }

  function recentMonths(count, endMonth) {
    const anchor = endMonth || monthOf(today());
    const parts = anchor.split("-").map(Number);
    let year = parts[0];
    let month = parts[1];
    const months = [];
    for (let i = 0; i < count; i += 1) {
      months.push(`${year}-${pad(month)}`);
      month -= 1;
      if (month === 0) {
        month = 12;
        year -= 1;
      }
    }
    return months.reverse();
  }

  function round2(value) {
    return Number((Math.round((Number(value) + Number.EPSILON) * 100) / 100).toFixed(2));
  }

  function money(value) {
    return Number((Number(value) + 1e-9).toFixed(2));
  }

  /* ----------------------------------------------------------- validation */
  class ValidationError extends Error {
    constructor(message, fields) {
      super(message);
      this.name = "ValidationError";
      this.message = message;
      this.fields = fields || {};
      this.status = 422;
    }
  }

  class DomainError extends Error {
    constructor(message, statusCode) {
      super(message);
      this.name = "DomainError";
      this.message = message;
      this.status = statusCode || 400;
    }
  }

  const ID_PATTERN = /^[A-Z0-9][A-Z0-9_-]{1,15}$/;
  const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;
  const PHONE_PATTERN = /^[0-9+\-()\s]{7,20}$/;
  const NAME_PATTERN = /^[A-Za-z][A-Za-z .'-]{1,59}$/;

  const ATTENDANCE_STATUSES = ["Present", "Absent", "Leave"];
  const EMPLOYEE_STATUSES = ["Active", "Inactive"];
  const MAX_SALARY = 10000000;

  function text(payload, key) {
    const raw = payload ? payload[key] : undefined;
    return raw === undefined || raw === null ? "" : String(raw).trim();
  }

  function titleCase(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  }

  function validateEmployee(payload, partial) {
    const fields = {};
    const cleaned = {};
    const body = payload || {};
    const has = (key) => Object.prototype.hasOwnProperty.call(body, key) && body[key] !== null && body[key] !== "";

    if (!partial || has("employee_id")) {
      const employeeId = text(body, "employee_id").toUpperCase();
      if (!employeeId) fields.employee_id = "Employee ID is required.";
      else if (!ID_PATTERN.test(employeeId))
        fields.employee_id = "Use 2-16 characters: letters, numbers, - or _ (e.g. EMP013).";
      else cleaned.employee_id = employeeId;
    }

    if (!partial || has("name")) {
      const name = text(body, "name").split(/\s+/).filter(Boolean).join(" ");
      if (!name) fields.name = "Full name is required.";
      else if (!NAME_PATTERN.test(name)) fields.name = "Name must be 2-60 letters (spaces, . ' - allowed).";
      else cleaned.name = name;
    }

    if (!partial || has("department")) {
      const department = text(body, "department");
      if (!department) fields.department = "Department is required.";
      else if (department.length > 40) fields.department = "Department must be 40 characters or fewer.";
      else cleaned.department = department;
    }

    if (!partial || has("designation")) {
      const designation = text(body, "designation");
      if (!designation) fields.designation = "Job title is required.";
      else if (designation.length > 60) fields.designation = "Job title must be 60 characters or fewer.";
      else cleaned.designation = designation;
    }

    if (has("email")) {
      const email = text(body, "email");
      if (!EMAIL_PATTERN.test(email)) fields.email = "Enter a valid email address.";
      else cleaned.email = email.toLowerCase();
    } else if (!partial) {
      cleaned.email = "";
    }

    if (has("phone")) {
      const phone = text(body, "phone");
      if (!PHONE_PATTERN.test(phone)) fields.phone = "Phone must be 7-20 digits ( + - ( ) allowed ).";
      else cleaned.phone = phone;
    } else if (!partial) {
      cleaned.phone = "";
    }

    if (has("join_date")) {
      const joinDate = text(body, "join_date");
      const parsed = parseDate(joinDate);
      if (!parsed) fields.join_date = "Join date must be a valid date (YYYY-MM-DD).";
      else if (parsed > today()) fields.join_date = "Join date cannot be in the future.";
      else cleaned.join_date = isoDate(parsed);
    } else if (!partial) {
      cleaned.join_date = todayStr();
    }

    if (!partial || has("basic_salary")) {
      const rawSalary = body.basic_salary;
      if (rawSalary === undefined || rawSalary === null || rawSalary === "") {
        fields.basic_salary = "Basic salary is required.";
      } else {
        const salary = Number(String(rawSalary).replace(/,/g, "").trim());
        if (Number.isNaN(salary)) fields.basic_salary = "Basic salary must be a number.";
        else if (!Number.isFinite(salary)) fields.basic_salary = "Basic salary must be a finite number.";
        else if (salary <= 0) fields.basic_salary = "Basic salary must be greater than 0.";
        else if (salary > MAX_SALARY) fields.basic_salary = "Basic salary must be below 10,000,000.";
        else cleaned.basic_salary = round2(salary);
      }
    }

    if (has("status")) {
      const status = titleCase(text(body, "status"));
      if (!EMPLOYEE_STATUSES.includes(status)) fields.status = "Status must be Active or Inactive.";
      else cleaned.status = status;
    } else if (!partial) {
      cleaned.status = "Active";
    }

    const keys = Object.keys(fields);
    if (keys.length) throw new ValidationError(fields[keys[0]], fields);
    return cleaned;
  }

  function validateAttendance(payload) {
    const fields = {};
    const body = payload || {};
    const employeeId = text(body, "employee_id").toUpperCase();
    if (!employeeId) fields.employee_id = "Select an employee.";

    const rawDate = text(body, "date");
    let parsedDate = null;
    if (!rawDate) {
      fields.date = "Attendance date is required.";
    } else {
      parsedDate = parseDate(rawDate);
      if (!parsedDate) fields.date = "Date must be in YYYY-MM-DD format.";
      else if (parsedDate > today()) fields.date = "Attendance cannot be marked for a future date.";
    }

    const status = titleCase(text(body, "status"));
    if (!ATTENDANCE_STATUSES.includes(status)) fields.status = "Status must be Present, Absent or Leave.";

    const keys = Object.keys(fields);
    if (keys.length) throw new ValidationError(fields[keys[0]], fields);
    return { employee_id: employeeId, date: isoDate(parsedDate), status };
  }

  function validateMonth(value) {
    if (!value) return monthOf(today());
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(value))) {
      throw new ValidationError("Month must use the YYYY-MM format.");
    }
    return String(value);
  }

  function validateAmount(value, label, allowZero, maximum) {
    const raw = value === undefined || value === null || value === "" ? 0 : value;
    const amount = Number(String(raw).replace(/,/g, "").trim());
    if (Number.isNaN(amount)) throw new ValidationError(`${label} must be a number.`);
    if (amount < 0) throw new ValidationError(`${label} cannot be negative.`);
    if (allowZero === false && amount === 0) throw new ValidationError(`${label} must be greater than 0.`);
    if (amount > (maximum === undefined ? 5000000 : maximum)) {
      throw new ValidationError(`${label} is unrealistically high.`);
    }
    return round2(amount);
  }

  /* --------------------------------------------------------- payroll math */
  function attendanceCounts(records) {
    const counts = { Present: 0, Absent: 0, Leave: 0 };
    records.forEach((record) => {
      if (Object.prototype.hasOwnProperty.call(counts, record.status)) counts[record.status] += 1;
    });
    return counts;
  }

  function computePayroll(employee, month, monthRecords, allowances, bonus) {
    const workingDays = workingDaysInMonth(month) || 1;
    const counts = attendanceCounts(monthRecords || []);
    const basic = round2(employee.basic_salary);
    const dailySalary = basic / workingDays;
    const deductions = money(dailySalary * counts.Absent);

    let allowance = allowances;
    if (allowance === undefined || allowance === null) allowance = round2(basic * 0.1);
    allowance = money(allowance);
    const bonusValue = money(bonus || 0);
    const netSalary = money(basic + allowance + bonusValue - deductions);

    return {
      record_id: `PAY-${month}-${employee.employee_id}`,
      employee_id: employee.employee_id,
      employee_name: employee.name,
      department: employee.department,
      month,
      basic_salary: basic,
      working_days: workingDays,
      present_days: counts.Present,
      absent_days: counts.Absent,
      leave_days: counts.Leave,
      daily_salary: money(dailySalary),
      deductions,
      allowances: allowance,
      bonus: bonusValue,
      net_salary: netSalary,
      generated_at: nowIso(),
    };
  }

  /* ---------------------------------------------------------------- seed */
  const SAMPLE_EMPLOYEES = [
    ["EMP001", "Aarav Sharma", "Engineering", "Senior Software Engineer", "aarav.sharma@smarthr.io", "+91 98400 55142", "2019-04-15", 95000, 0.04],
    ["EMP002", "Priya Nair", "Engineering", "Frontend Developer", "priya.nair@smarthr.io", "+91 98400 55173", "2021-07-01", 72000, 0.05],
    ["EMP003", "Daniel Okafor", "Engineering", "DevOps Engineer", "daniel.okafor@smarthr.io", "+91 98400 55188", "2020-02-10", 88000, 0.04],
    ["EMP004", "Meera Iyer", "Finance", "Finance Manager", "meera.iyer@smarthr.io", "+91 98400 55119", "2018-09-03", 105000, 0.03],
    ["EMP005", "Lucas Meyer", "Sales", "Account Executive", "lucas.meyer@smarthr.io", "+91 98400 55164", "2022-01-17", 64000, 0.14],
    ["EMP006", "Sofia Rossi", "Marketing", "Content Strategist", "sofia.rossi@smarthr.io", "+91 98400 55121", "2022-06-06", 58000, 0.07],
    ["EMP007", "Kenji Tanaka", "Operations", "Operations Lead", "kenji.tanaka@smarthr.io", "+91 98400 55195", "2019-11-25", 76000, 0.05],
    ["EMP008", "Amara Bello", "Human Resources", "HR Business Partner", "amara.bello@smarthr.io", "+91 98400 55136", "2021-03-08", 69000, 0.04],
    ["EMP009", "Ethan Brooks", "Customer Support", "Support Specialist", "ethan.brooks@smarthr.io", "+91 98400 55157", "2023-02-13", 48000, 0.18],
    ["EMP010", "Isabel Garcia", "Design", "Product Designer", "isabel.garcia@smarthr.io", "+91 98400 55182", "2021-10-04", 67000, 0.06],
    ["EMP011", "Noah Fischer", "Engineering", "Backend Developer", "noah.fischer@smarthr.io", "+91 98400 55110", "2020-08-24", 82000, 0.05],
    ["EMP012", "Grace Kim", "Finance", "Payroll Analyst", "grace.kim@smarthr.io", "+91 98400 55148", "2023-05-22", 61000, 0.06],
  ];

  const DEPARTMENTS = Array.from(new Set(SAMPLE_EMPLOYEES.map((row) => row[2]))).sort();

  /* Deterministic pseudo-random source so the demo data is stable per seed. */
  function makeRandom(seed) {
    let state = seed >>> 0;
    return function random() {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function seedActivity(id, type, title, detail, timestamp, undo) {
    return {
      id,
      type,
      title,
      detail,
      timestamp,
      undoable: Boolean(undo),
      undo,
      actor: "HR Admin",
    };
  }

  function isoFromDaysAgo(days) {
    const when = new Date(Date.now() - days * 86400000);
    const time = `${pad(when.getHours())}:${pad(when.getMinutes())}:${pad(when.getSeconds())}`;
    return `${isoDate(when)}T${time}`;
  }

  function buildSeedDataset() {
    const random = makeRandom(20261208);
    const employees = SAMPLE_EMPLOYEES.map((row) => ({
      employee_id: row[0],
      name: row[1],
      department: row[2],
      designation: row[3],
      email: row[4],
      phone: row[5],
      join_date: row[6],
      basic_salary: Number(row[7]),
      status: "Active",
      created_at: `${row[6]}T09:00:00`,
    }));
    const absenceRate = {};
    SAMPLE_EMPLOYEES.forEach((row) => {
      absenceRate[row[0]] = row[8];
    });

    const current = today();
    const months = recentMonths(3);
    const attendance = [];

    months.forEach((month) => {
      const [first, last] = monthBounds(month);
      const end = last < current ? last : current;
      if (end < first) return;
      weekdaysBetween(first, end).forEach((day) => {
        const date = isoDate(day);
        employees.forEach((employee) => {
          const roll = random();
          const rate = absenceRate[employee.employee_id];
          let status = "Present";
          if (roll < rate) status = "Absent";
          else if (roll < rate + 0.05) status = "Leave";
          attendance.push({
            employee_id: employee.employee_id,
            date,
            status,
            marked_at: `${date}T09:${pad(10 + Math.floor(random() * 46))}:00`,
          });
        });
      });
    });

    const payroll = [];
    const payrollMonths = months.filter((month) => month !== monthOf(current)).slice(-2);
    payrollMonths.forEach((month) => {
      const monthRecords = attendance.filter((row) => row.date.startsWith(month));
      employees.forEach((employee) => {
        const personal = monthRecords.filter((row) => row.employee_id === employee.employee_id);
        payroll.push(computePayroll(employee, month, personal, null, 0));
      });
    });

    const todayRecords = attendance.filter((row) => row.date === isoDate(current));
    const activities = [
      seedActivity("ACT-SEED-1", "employee_added", "Employee added", "EMP012 · Grace Kim joined Finance as Payroll Analyst", isoFromDaysAgo(8), {
        op: "delete_employee",
        payload: { employee_id: "EMP012" },
      }),
      seedActivity(
        "ACT-SEED-2",
        "payroll_generated",
        "Payroll generated",
        `${employees.length} salary slips generated for ${payrollMonths[0] || months[months.length - 1]}`,
        isoFromDaysAgo(5),
        {
          op: "delete_payroll_batch",
          payload: {
            record_ids: payroll.filter((row) => row.month === (payrollMonths[0] || "")).map((row) => row.record_id),
          },
        }
      ),
      seedActivity(
        "ACT-SEED-3",
        "payroll_generated",
        "Payroll generated",
        `${employees.length} salary slips generated for ${payrollMonths[payrollMonths.length - 1] || months[months.length - 1]}`,
        isoFromDaysAgo(2),
        {
          op: "delete_payroll_batch",
          payload: {
            record_ids: payroll
              .filter((row) => row.month === (payrollMonths[payrollMonths.length - 1] || ""))
              .map((row) => row.record_id),
          },
        }
      ),
      seedActivity(
        "ACT-SEED-4",
        "attendance_marked",
        "Attendance marked",
        `${todayRecords.length} employees marked for ${isoDate(current)}`,
        `${isoDate(current)}T09:12:00`,
        {
          op: "delete_attendance_bulk",
          payload: {
            records: todayRecords.map((row) => ({ employee_id: row.employee_id, date: row.date })),
          },
        }
      ),
    ];

    return { employees, attendance, payroll, activities, queue: [], seeded_at: nowIso() };
  }

  window.SmartHRSeed = {
    isoDate,
    today,
    todayStr,
    nowIso,
    parseDate,
    monthOf,
    monthLabel,
    monthBounds,
    workingDaysInMonth,
    recentMonths,
    round2,
    money,
    ValidationError,
    DomainError,
    validateEmployee,
    validateAttendance,
    validateMonth,
    validateAmount,
    attendanceCounts,
    computePayroll,
    buildSeedDataset,
    DEPARTMENTS,
    insertionSort,
  };
})();
