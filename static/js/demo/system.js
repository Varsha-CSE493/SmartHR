/* SmartHR – in-browser service layer for the GitHub Pages build.
 *
 * GitHub Pages can only serve static files, so this file re-implements the
 * Flask service (smarthr/hr_system.py + smarthr/reports.py) in JavaScript and
 * answers the same /api/* routes. Every screen keeps calling HR.api(path), so
 * the interface code is identical to the Flask version.
 */
(function () {
  "use strict";

  const {
    SinglyLinkedList,
    DynamicArray,
    Stack,
    Queue,
    bubbleSort,
    insertionSort,
  } = window.SmartHRDS;
  const S = window.SmartHRSeed;

  const STORAGE_KEY = "smarthr.demo.v1";
  const memoryFallback = {};

  const store = {
    read() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch (error) {
        /* storage blocked (private mode / file://) - fall through */
      }
      return memoryFallback[STORAGE_KEY] ? JSON.parse(memoryFallback[STORAGE_KEY]) : null;
    },
    write(payload) {
      const raw = JSON.stringify(payload);
      memoryFallback[STORAGE_KEY] = raw;
      try {
        window.localStorage.setItem(STORAGE_KEY, raw);
      } catch (error) {
        /* keep the in-memory copy only */
      }
    },
  };

  const SORT_KEYS = {
    id: (row) => row.employee_id,
    name: (row) => row.name.toLowerCase(),
    salary: (row) => row.basic_salary,
    department: (row) => row.department.toLowerCase(),
    join_date: (row) => row.join_date,
  };

  function activityId() {
    const hex = Math.floor(Math.random() * 0xffffffff)
      .toString(16)
      .toUpperCase()
      .padStart(8, "0");
    return `ACT-${hex}`;
  }

  class HRSystem {
    constructor() {
      this.employees = new SinglyLinkedList();
      this.attendance = new DynamicArray(8);
      this.payroll = new DynamicArray(8);
      this.history = new Stack(300);
      this.pending = new Queue();
      this.load();
    }

    /* ----------------------------------------------------------- storage */
    load() {
      const saved = store.read();
      if (!saved || !saved.employees) {
        this.seedFromDemoData();
        return;
      }
      saved.employees.forEach((row) => this.employees.append(row));
      (saved.attendance || []).forEach((row) => this.attendance.append(row));
      (saved.payroll || []).forEach((row) => this.payroll.append(row));
      (saved.activity || []).forEach((row) => this.history.push(row));
      (saved.queue || []).forEach((row) => this.pending.enqueue(row));
    }

    seedFromDemoData() {
      const data = S.buildSeedDataset();
      data.employees.forEach((row) => this.employees.append(row));
      data.attendance.forEach((row) => this.attendance.append(row));
      data.payroll.forEach((row) => this.payroll.append(row));
      data.activities.forEach((row) => this.history.push(row));
      this.persistAll();
    }

    persistAll() {
      store.write({
        employees: this.employees.toArray(),
        attendance: this.attendance.toArray(),
        payroll: this.payroll.toArray(),
        activity: this.history.toArray(),
        queue: this.pending.toArray(),
      });
    }

    /* ------------------------------------------------------------- utils */
    get departments() {
      const seen = [];
      this.employees.toArray().forEach((employee) => {
        if (!seen.includes(employee.department)) seen.push(employee.department);
      });
      S.DEPARTMENTS.forEach((name) => {
        if (!seen.includes(name)) seen.push(name);
      });
      return seen.sort();
    }

    employeeRecords() {
      return this.employees.toArray();
    }

    payrollRecords(month) {
      let rows = this.payroll.toArray();
      if (month) rows = rows.filter((row) => row.month === month);
      return rows;
    }

    attendanceRecords(month) {
      let rows = this.attendance.toArray();
      if (month) rows = rows.filter((row) => String(row.date).startsWith(month));
      return rows;
    }

    requireEmployee(employeeId) {
      const target = String(employeeId || "").trim().toUpperCase();
      const found = this.employees.find((employee) => employee.employee_id === target);
      if (!found.data) {
        throw new S.DomainError(`No employee found with ID “${target}”.`, 404);
      }
      return { employee: found.data, index: found.index, comparisons: found.comparisons };
    }

    logActivity(kind, title, detail, undo) {
      const entry = {
        id: activityId(),
        type: kind,
        title,
        detail,
        timestamp: S.nowIso(),
        undoable: Boolean(undo),
        undo: undo || null,
        actor: "HR Admin",
      };
      this.history.push(entry);
      return entry;
    }

    /* --------------------------------------------------------- employees */
    listEmployees(search, sort, direction, department) {
      const records = this.employeeRecords();
      const total = records.length;
      const comparisons = total; // one visit per node while traversing the list
      let rows = records.slice();

      const needle = String(search || "").trim().toLowerCase();
      if (needle) {
        rows = rows.filter((row) =>
          [row.employee_id, row.name, row.department, row.designation].some((value) =>
            String(value || "").toLowerCase().includes(needle)
          )
        );
      }

      const dept = String(department || "All");
      if (dept && dept.toLowerCase() !== "all" && dept !== "") {
        rows = rows.filter((row) => row.department === dept);
      }

      const sortKey = Object.prototype.hasOwnProperty.call(SORT_KEYS, sort) ? sort : "id";
      const descending = direction === "desc";
      const key = SORT_KEYS[sortKey];
      let result;
      let algorithm;
      let moves;
      if (sortKey === "salary" || sortKey === "join_date") {
        result = bubbleSort(rows, key, descending);
        algorithm = "Bubble Sort";
        moves = result.swaps;
      } else {
        result = insertionSort(rows, key, descending);
        algorithm = "Insertion Sort";
        moves = result.shifts;
      }

      return {
        employees: result.items,
        total,
        matched: rows.length,
        search_comparisons: comparisons,
        sort: {
          key: sortKey,
          direction: direction === "desc" ? "desc" : "asc",
          algorithm,
          comparisons: result.comparisons,
          moves,
        },
        departments: this.departments,
      };
    }

    getEmployee(employeeId) {
      const { employee, index, comparisons } = this.requireEmployee(employeeId);
      const records = this.attendance.filter((row) => row.employee_id === employee.employee_id);
      const recordsSorted = insertionSort(records, (row) => row.date, true).items;
      const payrollRows = insertionSort(
        this.payroll.filter((row) => row.employee_id === employee.employee_id),
        (row) => row.month,
        true
      ).items;
      return {
        employee,
        linked_list_index: index,
        search_comparisons: comparisons,
        attendance: { records: recordsSorted, stats: this.attendanceStats(records) },
        payroll: payrollRows,
      };
    }

    addEmployee(payload) {
      const data = S.validateEmployee(payload, false);
      const existing = this.employees.find((employee) => employee.employee_id === data.employee_id);
      if (existing.data) {
        throw new S.DomainError(
          `Employee ID “${data.employee_id}” already exists for ${existing.data.name}.`,
          409
        );
      }
      const employee = Object.assign({}, data, { created_at: S.nowIso() });
      const index = this.employees.append(employee);
      this.logActivity(
        "employee_added",
        "Employee added",
        `${employee.employee_id} · ${employee.name} joined ${employee.department} as ${employee.designation}`,
        { op: "delete_employee", payload: { employee_id: employee.employee_id } }
      );
      this.persistAll();
      return {
        employee,
        index,
        message: `${employee.name} was added to the employee linked list.`,
      };
    }

    updateEmployee(employeeId, payload) {
      const { employee } = this.requireEmployee(employeeId);
      const changes = S.validateEmployee(payload, true);

      if (changes.employee_id && changes.employee_id !== employee.employee_id) {
        throw new S.DomainError("Employee ID is the record key and cannot be changed after creation.");
      }

      const previous = Object.assign({}, employee);
      const changedFields = [];
      Object.keys(changes).forEach((field) => {
        if (employee[field] !== changes[field]) {
          employee[field] = changes[field];
          changedFields.push(field);
        }
      });
      if (!changedFields.length) throw new S.DomainError("No changes were detected.", 400);

      this.logActivity(
        "employee_updated",
        "Employee updated",
        `${employee.employee_id} · ${employee.name} — updated ${changedFields.join(", ")}`,
        { op: "restore_employee_snapshot", payload: { employee: previous } }
      );
      this.persistAll();
      return {
        employee,
        changed: changedFields,
        message: `${employee.name}'s record was updated.`,
      };
    }

    deleteEmployee(employeeId) {
      const { employee, index } = this.requireEmployee(employeeId);

      const removedAttendance = [];
      for (let i = this.attendance.length - 1; i >= 0; i -= 1) {
        if (this.attendance.get(i).employee_id === employee.employee_id) {
          removedAttendance.push(this.attendance.removeAt(i));
        }
      }
      removedAttendance.reverse();

      const removedPayroll = [];
      for (let i = this.payroll.length - 1; i >= 0; i -= 1) {
        if (this.payroll.get(i).employee_id === employee.employee_id) {
          removedPayroll.push(this.payroll.removeAt(i));
        }
      }
      removedPayroll.reverse();

      this.employees.deleteAt(index);
      this.logActivity(
        "employee_deleted",
        "Employee deleted",
        `${employee.employee_id} · ${employee.name} removed with ${removedAttendance.length} attendance and ${removedPayroll.length} payroll record(s)`,
        {
          op: "restore_employee",
          payload: {
            employee,
            index,
            attendance: removedAttendance,
            payroll: removedPayroll,
          },
        }
      );
      this.persistAll();
      return {
        message: `${employee.name} was removed. Use Undo to restore the record.`,
        removed: employee,
        attendance_removed: removedAttendance.length,
        payroll_removed: removedPayroll.length,
      };
    }

    /* -------------------------------------------------------- attendance */
    attendanceIndex(employeeId, date) {
      return this.attendance.findIndex(
        (row) => row.employee_id === employeeId && row.date === date
      );
    }

    upsertAttendance(record) {
      const index = this.attendanceIndex(record.employee_id, record.date);
      if (index >= 0) this.attendance.set(index, record);
      else this.attendance.append(record);
    }

    markAttendance(payload, log, persist) {
      const data = S.validateAttendance(payload);
      const { employee } = this.requireEmployee(data.employee_id);
      const logIt = log !== false;
      const persistIt = persist !== false;
      const index = this.attendanceIndex(data.employee_id, data.date);
      const previous = index >= 0 ? Object.assign({}, this.attendance.get(index)) : null;
      const record = {
        employee_id: data.employee_id,
        date: data.date,
        status: data.status,
        marked_at: S.nowIso(),
      };
      if (index >= 0) this.attendance.set(index, record);
      else this.attendance.append(record);

      if (logIt) {
        let undo;
        let verb;
        if (previous === null) {
          undo = { op: "delete_attendance", payload: { employee_id: data.employee_id, date: data.date } };
          verb = "marked";
        } else {
          undo = { op: "restore_attendance", payload: { record: previous } };
          verb = "changed to";
        }
        this.logActivity(
          "attendance_marked",
          "Attendance updated",
          `${employee.name} ${verb} ${record.status} on ${record.date}`,
          undo
        );
      }
      if (persistIt) this.persistAll();
      return { record, employee, previous };
    }

    attendanceDay(dateStr) {
      const target = dateStr || S.todayStr();
      if (!S.parseDate(target)) throw new S.ValidationError("Date must be in YYYY-MM-DD format.");

      const rows = [];
      const summary = { Present: 0, Absent: 0, Leave: 0, Unmarked: 0 };
      this.employees.toArray().forEach((employee) => {
        let record = null;
        for (let i = 0; i < this.attendance.length; i += 1) {
          const item = this.attendance.get(i);
          if (item.employee_id === employee.employee_id && item.date === target) {
            record = item;
            break;
          }
        }
        const status = record ? record.status : "Unmarked";
        summary[status] = (summary[status] || 0) + 1;
        rows.push({
          employee_id: employee.employee_id,
          name: employee.name,
          department: employee.department,
          designation: employee.designation,
          status,
          marked_at: record ? record.marked_at : null,
        });
      });

      const records = this.attendance.filter((row) => row.date === target);
      return {
        date: target,
        employees: rows,
        summary,
        total: rows.length,
        marked: records.length,
        rate: rows.length ? Math.round((summary.Present / rows.length) * 1000) / 10 : 0,
        queue: this.pending.toArray(),
        queue_processed: this.pending.processed,
      };
    }

    attendanceStats(records) {
      const counts = S.attendanceCounts(records);
      const total = counts.Present + counts.Absent + counts.Leave;
      return {
        present: counts.Present,
        absent: counts.Absent,
        leave: counts.Leave,
        total,
        percentage: total ? Math.round((counts.Present / total) * 1000) / 10 : 0,
      };
    }

    attendanceMonth(month) {
      const target = S.validateMonth(month);
      const rows = [];
      const totals = { Present: 0, Absent: 0, Leave: 0 };
      this.employees.toArray().forEach((employee) => {
        const personal = this.attendance.filter(
          (row) => row.employee_id === employee.employee_id && String(row.date).startsWith(target)
        );
        const stats = this.attendanceStats(personal);
        Object.keys(totals).forEach((key) => {
          totals[key] += stats[key.toLowerCase()];
        });
        rows.push(Object.assign({ employee_id: employee.employee_id, name: employee.name, department: employee.department }, stats));
      });

      const sortedRows = insertionSort(rows, (row) => row.name.toLowerCase(), false).items;

      const daily = [];
      const [first, last] = S.monthBounds(target);
      const current = S.today();
      const end = last < current ? last : current;
      const cursor = new Date(first);
      while (cursor <= end) {
        if (cursor.getDay() >= 1 && cursor.getDay() <= 5) {
          const date = S.isoDate(cursor);
          const counts = S.attendanceCounts(this.attendance.filter((row) => row.date === date));
          daily.push({
            date,
            label: `${String(cursor.getDate()).padStart(2, "0")} ${S.monthLabel(date.slice(0, 7)).split(" ")[0]}`,
            present: counts.Present,
            absent: counts.Absent,
            leave: counts.Leave,
          });
        }
        cursor.setDate(cursor.getDate() + 1);
      }

      const markedTotal = totals.Present + totals.Absent + totals.Leave;
      return {
        month: target,
        label: S.monthLabel(target),
        working_days: S.workingDaysInMonth(target),
        rows: sortedRows,
        totals: Object.assign({}, totals, {
          percentage: markedTotal ? Math.round((totals.Present / markedTotal) * 1000) / 10 : 0,
          marked: markedTotal,
        }),
        daily,
      };
    }

    enqueueAttendance(entries, dateStr) {
      const dateValue = dateStr || S.todayStr();
      if (!Array.isArray(entries) || !entries.length) {
        throw new S.ValidationError("Add at least one attendance entry to the queue.");
      }

      const previousQueue = this.pending.toArray();
      const queued = [];
      entries.forEach((entry) => {
        const data = S.validateAttendance({
          employee_id: entry.employee_id,
          date: entry.date || dateValue,
          status: entry.status,
        });
        const { employee } = this.requireEmployee(data.employee_id);
        const item = {
          employee_id: data.employee_id,
          name: employee.name,
          date: data.date,
          status: data.status,
          queued_at: S.nowIso(),
        };
        this.pending.enqueue(item);
        queued.push(item);
      });

      this.logActivity(
        "attendance_queued",
        "Attendance queued",
        `${queued.length} entr${queued.length === 1 ? "y" : "ies"} waiting in the FIFO queue`,
        { op: "restore_queue", payload: { entries: previousQueue } }
      );
      this.persistAll();
      return {
        queued,
        queue: this.pending.toArray(),
        message: `${queued.length} entr${queued.length === 1 ? "y" : "ies"} added to the attendance queue.`,
      };
    }

    processAttendanceQueue() {
      if (this.pending.isEmpty()) {
        throw new S.DomainError("The attendance queue is empty — add entries before processing.");
      }

      const processed = [];
      const changes = [];
      while (!this.pending.isEmpty()) {
        const entry = this.pending.dequeue();
        const index = this.attendanceIndex(entry.employee_id, entry.date);
        const previous = index >= 0 ? Object.assign({}, this.attendance.get(index)) : null;
        const record = {
          employee_id: entry.employee_id,
          date: entry.date,
          status: entry.status,
          marked_at: S.nowIso(),
        };
        if (index >= 0) this.attendance.set(index, record);
        else this.attendance.append(record);
        processed.push(Object.assign({}, entry, { applied: true }));
        changes.push({ employee_id: entry.employee_id, date: entry.date, previous });
      }

      this.logActivity(
        "attendance_processed",
        "Attendance queue processed",
        `${processed.length} entr${processed.length === 1 ? "y" : "ies"} applied in FIFO order`,
        { op: "restore_attendance_bulk", payload: { changes, requeue: processed } }
      );
      this.persistAll();
      return {
        processed,
        count: processed.length,
        queue: this.pending.toArray(),
        message: `${processed.length} attendance entr${processed.length === 1 ? "y" : "ies"} processed from the queue.`,
      };
    }

    clearQueue() {
      if (this.pending.isEmpty()) throw new S.DomainError("The attendance queue is already empty.");
      const previous = this.pending.toArray();
      this.pending.clear();
      this.logActivity(
        "queue_cleared",
        "Queue cleared",
        `${previous.length} pending entr${previous.length === 1 ? "y" : "ies"} discarded`,
        { op: "restore_queue", payload: { entries: previous } }
      );
      this.persistAll();
      return { message: "Pending attendance queue cleared.", queue: [] };
    }

    /* ----------------------------------------------------------- payroll */
    payrollMonths() {
      const months = [];
      this.payroll.toArray().forEach((record) => {
        if (!months.includes(record.month)) months.push(record.month);
      });
      const current = S.monthOf(S.today());
      if (!months.includes(current)) months.push(current);
      return months.sort().reverse();
    }

    latestPayrollMonth() {
      const months = Array.from(new Set(this.payroll.toArray().map((record) => record.month))).sort().reverse();
      return months.length ? months[0] : S.monthOf(S.today());
    }

    payrollMonth(month) {
      const target = S.validateMonth(month);
      const rows = insertionSort(
        this.payrollRecords(target),
        (row) => row.employee_name.toLowerCase(),
        false
      ).items;
      const totalNet = S.money(rows.reduce((sum, row) => sum + row.net_salary, 0));
      const totalGross = S.money(
        rows.reduce((sum, row) => sum + row.basic_salary + row.allowances + row.bonus, 0)
      );
      const totalDeductions = S.money(rows.reduce((sum, row) => sum + row.deductions, 0));
      return {
        month: target,
        label: S.monthLabel(target),
        records: rows,
        count: rows.length,
        totals: {
          net: totalNet,
          gross: totalGross,
          deductions: totalDeductions,
          average: rows.length ? S.money(totalNet / rows.length) : 0,
        },
        months: this.payrollMonths(),
        employee_count: this.employees.length,
        working_days: S.workingDaysInMonth(target),
      };
    }

    payrollPreview(employeeId, month) {
      const { employee } = this.requireEmployee(employeeId);
      const target = S.validateMonth(month);
      const personal = this.attendance.filter(
        (row) => row.employee_id === employee.employee_id && String(row.date).startsWith(target)
      );
      return S.computePayroll(employee, target, personal, null, 0);
    }

    generatePayroll(payload) {
      const body = payload || {};
      const { employee } = this.requireEmployee(body.employee_id);
      const month = S.validateMonth(body.month);
      const allowances = S.validateAmount(
        body.allowances === undefined ? S.round2(employee.basic_salary * 0.1) : body.allowances,
        "Allowances"
      );
      const bonus = S.validateAmount(body.bonus === undefined ? 0 : body.bonus, "Bonus");

      const personal = this.attendance.filter(
        (row) => row.employee_id === employee.employee_id && String(row.date).startsWith(month)
      );
      const record = S.computePayroll(employee, month, personal, allowances, bonus);

      const existingIndex = this.payroll.findIndex((item) => item.record_id === record.record_id);
      let undo;
      let verb;
      if (existingIndex >= 0) {
        const previous = Object.assign({}, this.payroll.get(existingIndex));
        this.payroll.set(existingIndex, record);
        undo = { op: "restore_payroll", payload: { record: previous } };
        verb = "regenerated";
      } else {
        this.payroll.append(record);
        undo = { op: "delete_payroll", payload: { record_id: record.record_id } };
        verb = "generated";
      }

      this.logActivity(
        "payroll_generated",
        "Payroll generated",
        `${record.employee_name} · ${S.monthLabel(month)} salary slip ${verb} (${record.net_salary.toLocaleString("en-IN")})`,
        undo
      );
      this.persistAll();
      return {
        record,
        message: `Salary slip for ${record.employee_name} (${S.monthLabel(month)}) ${verb}.`,
      };
    }

    generatePayrollBatch(payload) {
      const body = payload || {};
      const month = S.validateMonth(body.month);
      let rate = body.allowance_rate === undefined ? 10 : Number(body.allowance_rate);
      if (Number.isNaN(rate)) throw new S.ValidationError("Allowance rate must be a number.");
      if (rate < 0 || rate > 100) {
        throw new S.ValidationError("Allowance rate must be between 0 and 100 percent.");
      }
      const bonus = S.validateAmount(body.bonus === undefined ? 0 : body.bonus, "Bonus");

      const before = this.payroll.filter((record) => record.month === month).map((record) => Object.assign({}, record));
      const afterIds = [];
      const generated = [];

      this.employees.toArray().forEach((employee) => {
        if (employee.status !== "Active") return;
        const personal = this.attendance.filter(
          (row) => row.employee_id === employee.employee_id && String(row.date).startsWith(month)
        );
        const allowances = S.round2((employee.basic_salary * rate) / 100);
        const record = S.computePayroll(employee, month, personal, allowances, bonus);
        const existingIndex = this.payroll.findIndex((item) => item.record_id === record.record_id);
        if (existingIndex >= 0) this.payroll.set(existingIndex, record);
        else this.payroll.append(record);
        afterIds.push(record.record_id);
        generated.push(record);
      });

      if (!generated.length) throw new S.DomainError("There are no active employees to run payroll for.");

      this.logActivity(
        "payroll_generated",
        "Payroll generated",
        `${generated.length} salary slips generated for ${S.monthLabel(month)}`,
        { op: "restore_payroll_batch", payload: { before, after_ids: afterIds } }
      );
      this.persistAll();
      return {
        records: generated,
        count: generated.length,
        month,
        message: `${generated.length} salary slips generated for ${S.monthLabel(month)}.`,
      };
    }

    payrollRanking(month) {
      const target = S.validateMonth(month);
      const rows = this.payrollRecords(target);
      if (!rows.length) {
        return { records: [], month: target, label: S.monthLabel(target), comparisons: 0, swaps: 0 };
      }
      const result = bubbleSort(rows, (row) => row.net_salary, true);
      return {
        records: result.items,
        month: target,
        label: S.monthLabel(target),
        algorithm: "Bubble Sort",
        comparisons: result.comparisons,
        swaps: result.swaps,
      };
    }

    /* ---------------------------------------------------------- activity */
    activities(limit) {
      return this.history.newestFirst(limit === undefined ? 40 : limit);
    }

    undoLast() {
      const top = this.history.peek();
      if (top === null) throw new S.DomainError("There is no activity to undo yet.");
      if (!top.undoable || !top.undo) {
        throw new S.DomainError(
          `“${top.title}” cannot be undone. Only the most recent supported operation can be undone.`
        );
      }
      const entry = this.history.pop();
      this.applyUndo(entry.undo);
      this.logActivity("undo", "Action undone", `Reverted: ${entry.title} — ${entry.detail}`, null);
      this.persistAll();
      return {
        undone: entry,
        message: `Undid “${entry.title}”`,
        activities: this.activities(40),
      };
    }

    applyUndo(undo) {
      const op = undo.op;
      const payload = undo.payload || {};

      switch (op) {
        case "delete_employee":
          this.deleteEmployeeQuiet(payload.employee_id);
          break;
        case "restore_employee": {
          const snapshot = Object.assign({}, payload.employee);
          const index = Math.min(Number(payload.index) || 0, this.employees.length);
          this.employees.insertAt(index, snapshot);
          (payload.attendance || []).forEach((row) => this.upsertAttendance(row));
          (payload.payroll || []).forEach((row) => this.upsertPayroll(row));
          break;
        }
        case "restore_employee_snapshot": {
          const snapshot = Object.assign({}, payload.employee);
          const found = this.employees.find((employee) => employee.employee_id === snapshot.employee_id);
          if (found.index < 0) throw new S.DomainError("Employee no longer exists.", 404);
          this.employees.replaceAt(found.index, snapshot);
          break;
        }
        case "delete_attendance":
          this.attendance.removeWhere(
            (row) => row.employee_id === payload.employee_id && row.date === payload.date
          );
          break;
        case "restore_attendance":
          this.upsertAttendance(payload.record);
          break;
        case "delete_attendance_bulk": {
          const targets = new Set((payload.records || []).map((row) => `${row.employee_id}|${row.date}`));
          for (let i = this.attendance.length - 1; i >= 0; i -= 1) {
            const row = this.attendance.get(i);
            if (targets.has(`${row.employee_id}|${row.date}`)) this.attendance.removeAt(i);
          }
          break;
        }
        case "restore_attendance_bulk":
          (payload.changes || []).forEach((change) => {
            if (change.previous === null) {
              this.attendance.removeWhere(
                (row) => row.employee_id === change.employee_id && row.date === change.date
              );
            } else {
              this.upsertAttendance(change.previous);
            }
          });
          (payload.requeue || []).forEach((entry) => this.pending.enqueue(entry));
          break;
        case "restore_queue":
          this.pending.clear();
          (payload.entries || []).forEach((entry) => this.pending.enqueue(entry));
          break;
        case "delete_payroll":
          this.payroll.removeWhere((record) => record.record_id === payload.record_id);
          break;
        case "restore_payroll":
          this.upsertPayroll(payload.record);
          break;
        case "delete_payroll_batch": {
          const ids = new Set(payload.record_ids || []);
          for (let i = this.payroll.length - 1; i >= 0; i -= 1) {
            if (ids.has(this.payroll.get(i).record_id)) this.payroll.removeAt(i);
          }
          break;
        }
        case "restore_payroll_batch":
          (payload.after_ids || []).forEach((recordId) => {
            this.payroll.removeWhere((record) => record.record_id === recordId);
          });
          (payload.before || []).forEach((row) => this.upsertPayroll(row));
          break;
        default:
          throw new S.DomainError("This operation cannot be undone.");
      }
    }

    deleteEmployeeQuiet(employeeId) {
      const { employee, index } = this.requireEmployee(employeeId);
      for (let i = this.attendance.length - 1; i >= 0; i -= 1) {
        if (this.attendance.get(i).employee_id === employee.employee_id) this.attendance.removeAt(i);
      }
      for (let i = this.payroll.length - 1; i >= 0; i -= 1) {
        if (this.payroll.get(i).employee_id === employee.employee_id) this.payroll.removeAt(i);
      }
      this.employees.deleteAt(index);
    }

    upsertPayroll(record) {
      const index = this.payroll.findIndex((item) => item.record_id === record.record_id);
      if (index >= 0) this.payroll.set(index, record);
      else this.payroll.append(record);
    }

    /* ---------------------------------------------------------- overview */
    dashboard() {
      const employees = this.employeeRecords();
      const total = employees.length;
      const active = employees.filter((row) => row.status === "Active");
      const dateToday = S.todayStr();
      const todayRecords = this.attendance.filter((row) => row.date === dateToday);
      const counts = S.attendanceCounts(todayRecords);
      const marked = counts.Present + counts.Absent + counts.Leave;
      const attendanceRate = marked ? Math.round((counts.Present / marked) * 1000) / 10 : 0;

      const payrollMonth = this.latestPayrollMonth();
      const payrollRows = this.payrollRecords(payrollMonth);
      let monthlyPayroll = S.money(payrollRows.reduce((sum, row) => sum + row.net_salary, 0));
      if (!payrollRows.length) {
        monthlyPayroll = S.money(active.reduce((sum, row) => sum + row.basic_salary, 0));
      }

      const trend = S.recentMonths(6).map((month) => {
        const rows = this.payrollRecords(month);
        return {
          month,
          label: S.monthLabel(month).split(" ")[0],
          total: S.money(rows.reduce((sum, row) => sum + row.net_salary, 0)),
          count: rows.length,
        };
      });

      const attendanceSeries = [];
      const current = S.today();
      for (let offset = 6; offset >= 0; offset -= 1) {
        const day = new Date(current.getFullYear(), current.getMonth(), current.getDate() - offset);
        const date = S.isoDate(day);
        const dayCounts = S.attendanceCounts(this.attendance.filter((row) => row.date === date));
        attendanceSeries.push({
          date,
          label: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day.getDay()],
          present: dayCounts.Present,
          absent: dayCounts.Absent,
          leave: dayCounts.Leave,
        });
      }

      let departments = [];
      this.departments.forEach((name) => {
        const members = employees.filter((row) => row.department === name);
        if (!members.length) return;
        departments.push({
          name,
          count: members.length,
          payroll: S.money(members.reduce((sum, row) => sum + row.basic_salary, 0)),
        });
      });
      departments = insertionSort(departments, (row) => row.count, true).items;

      const month = S.monthOf(current);
      let lowAttendance = [];
      employees.forEach((employee) => {
        const personal = this.attendance.filter(
          (row) => row.employee_id === employee.employee_id && String(row.date).startsWith(month)
        );
        const stats = this.attendanceStats(personal);
        if (stats.total && stats.percentage < 80) {
          lowAttendance.push({
            employee_id: employee.employee_id,
            name: employee.name,
            department: employee.department,
            percentage: stats.percentage,
            absent: stats.absent,
          });
        }
      });
      lowAttendance = insertionSort(lowAttendance, (row) => row.percentage, false).items.slice(0, 5);

      return {
        today: dateToday,
        kpis: {
          total_employees: total,
          active_employees: active.length,
          present_today: counts.Present,
          absent_today: counts.Absent,
          leave_today: counts.Leave,
          unmarked_today: Math.max(0, total - marked),
          monthly_payroll: monthlyPayroll,
          payroll_month: payrollMonth,
          payroll_month_label: S.monthLabel(payrollMonth),
          attendance_percentage: attendanceRate,
          average_salary: total
            ? S.money(employees.reduce((sum, row) => sum + row.basic_salary, 0) / total)
            : 0,
          departments: departments.length,
          queue_size: this.pending.length,
        },
        payroll_trend: trend,
        attendance_series: attendanceSeries,
        departments,
        recent_activities: this.activities(7),
        low_attendance: lowAttendance,
        pending_queue: this.pending.toArray(),
        structure_stats: {
          linked_list_nodes: this.employees.length,
          attendance_array: this.attendance.length,
          attendance_capacity: this.attendance.capacity,
          payroll_array: this.payroll.length,
          payroll_capacity: this.payroll.capacity,
          stack_depth: this.history.depth,
          queue_size: this.pending.length,
        },
        undoable: Boolean(this.history.peek() && this.history.peek().undoable),
      };
    }
  }

  /* ------------------------------------------------------------- reports */
  function buildReportSummary(system) {
    const employees = system.employeeRecords();
    const month = S.monthOf(S.today());
    const payrollMonth = system.latestPayrollMonth();
    const payrollRows = system.payrollRecords(payrollMonth);

    const paid = {};
    payrollRows.forEach((row) => {
      paid[row.employee_id] = row;
    });

    let highestPaid;
    let lowestPaid;
    if (payrollRows.length) {
      const ranked = insertionSort(payrollRows, (row) => row.net_salary, true).items;
      const highest = ranked[0];
      const lowest = ranked[ranked.length - 1];
      highestPaid = {
        employee_id: highest.employee_id,
        name: highest.employee_name,
        department: highest.department,
        amount: highest.net_salary,
        month: payrollMonth,
        basis: "net_salary",
      };
      lowestPaid = {
        employee_id: lowest.employee_id,
        name: lowest.employee_name,
        department: lowest.department,
        amount: lowest.net_salary,
        month: payrollMonth,
        basis: "net_salary",
      };
    } else {
      const ranked = insertionSort(employees, (row) => row.basic_salary, true).items;
      const highest = ranked[0] || { employee_id: "", name: "—", department: "—", basic_salary: 0 };
      const lowest = ranked[ranked.length - 1] || highest;
      highestPaid = {
        employee_id: highest.employee_id,
        name: highest.name,
        department: highest.department,
        amount: highest.basic_salary,
        month: null,
        basis: "basic_salary",
      };
      lowestPaid = {
        employee_id: lowest.employee_id,
        name: lowest.name,
        department: lowest.department,
        amount: lowest.basic_salary,
        month: null,
        basis: "basic_salary",
      };
    }

    const monthRows = system.attendanceRecords(month);
    const monthTotals = { Present: 0, Absent: 0, Leave: 0 };
    monthRows.forEach((row) => {
      if (Object.prototype.hasOwnProperty.call(monthTotals, row.status)) monthTotals[row.status] += 1;
    });
    const marked = monthTotals.Present + monthTotals.Absent + monthTotals.Leave;

    let directory = employees.map((employee) => {
      const personal = system.attendance.filter(
        (row) => row.employee_id === employee.employee_id && String(row.date).startsWith(month)
      );
      const stats = system.attendanceStats(personal);
      const pay = paid[employee.employee_id];
      return {
        employee_id: employee.employee_id,
        name: employee.name,
        department: employee.department,
        designation: employee.designation,
        basic_salary: employee.basic_salary,
        status: employee.status,
        attendance_percentage: stats.percentage,
        present: stats.present,
        absent: stats.absent,
        leave: stats.leave,
        net_salary: pay ? pay.net_salary : null,
      };
    });
    directory = insertionSort(directory, (row) => row.name.toLowerCase(), false).items;

    const lowAttendance = insertionSort(
      directory.filter(
        (row) => row.present + row.absent + row.leave > 0 && row.attendance_percentage < 80
      ),
      (row) => row.attendance_percentage,
      false
    ).items;

    let departmentSummary = [];
    system.departments.forEach((name) => {
      const members = employees.filter((row) => row.department === name);
      if (!members.length) return;
      const percentages = directory
        .filter((row) => row.department === name)
        .map((row) => row.attendance_percentage);
      let payrollTotal = members.reduce(
        (sum, row) => sum + (paid[row.employee_id] ? paid[row.employee_id].net_salary : 0),
        0
      );
      if (!payrollTotal) payrollTotal = members.reduce((sum, row) => sum + row.basic_salary, 0);
      departmentSummary.push({
        department: name,
        headcount: members.length,
        payroll: S.money(payrollTotal),
        average_attendance: percentages.length
          ? Math.round((percentages.reduce((sum, value) => sum + value, 0) / percentages.length) * 10) / 10
          : 0,
        average_salary: S.money(
          members.reduce((sum, row) => sum + row.basic_salary, 0) / members.length
        ),
      });
    });
    departmentSummary = insertionSort(departmentSummary, (row) => row.headcount, true).items;

    const totalNet = S.money(payrollRows.reduce((sum, row) => sum + row.net_salary, 0));
    return {
      generated_at: S.todayStr(),
      headcount: employees.length,
      departments: departmentSummary,
      highest_paid: highestPaid,
      lowest_paid: lowestPaid,
      low_attendance: lowAttendance,
      directory,
      attendance: Object.assign(
        {
          month,
          label: S.monthLabel(month),
          working_days: S.workingDaysInMonth(month),
        },
        monthTotals,
        {
          marked,
          percentage: marked ? Math.round((monthTotals.Present / marked) * 1000) / 10 : 0,
        }
      ),
      payroll: {
        month: payrollMonth,
        label: S.monthLabel(payrollMonth),
        count: payrollRows.length,
        total_net: totalNet,
        total_deductions: S.money(payrollRows.reduce((sum, row) => sum + row.deductions, 0)),
        total_allowances: S.money(payrollRows.reduce((sum, row) => sum + row.allowances, 0)),
        average_net: payrollRows.length ? S.money(totalNet / payrollRows.length) : 0,
      },
    };
  }

  function csvCell(value) {
    const text = value === null || value === undefined ? "" : String(value);
    if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  }

  function toCsv(header, rows) {
    return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
  }

  function exportReport(system, kind, month) {
    const target = month || S.monthOf(S.today());
    let header;
    let rows;
    let filename;

    if (kind === "employees") {
      header = ["Employee ID", "Name", "Department", "Designation", "Email", "Phone", "Join Date", "Basic Salary", "Status"];
      rows = system.employeeRecords().map((row) => [
        row.employee_id,
        row.name,
        row.department,
        row.designation,
        row.email,
        row.phone,
        row.join_date,
        row.basic_salary,
        row.status,
      ]);
      filename = "employee_directory.csv";
    } else if (kind === "attendance") {
      const report = system.attendanceMonth(target);
      header = ["Employee ID", "Name", "Department", "Present", "Absent", "Leave", "Marked Days", "Attendance %"];
      rows = report.rows.map((row) => [
        row.employee_id,
        row.name,
        row.department,
        row.present,
        row.absent,
        row.leave,
        row.total,
        row.percentage,
      ]);
      filename = `attendance_${target}.csv`;
    } else if (kind === "payroll") {
      const report = system.payrollMonth(target);
      header = [
        "Record ID",
        "Employee ID",
        "Name",
        "Department",
        "Month",
        "Basic Salary",
        "Working Days",
        "Present",
        "Absent",
        "Leave",
        "Daily Salary",
        "Allowances",
        "Bonus",
        "Deductions",
        "Net Salary",
        "Generated At",
      ];
      rows = report.records.map((row) => [
        row.record_id,
        row.employee_id,
        row.employee_name,
        row.department,
        row.month,
        row.basic_salary,
        row.working_days,
        row.present_days,
        row.absent_days,
        row.leave_days,
        row.daily_salary,
        row.allowances,
        row.bonus,
        row.deductions,
        row.net_salary,
        row.generated_at,
      ]);
      filename = `payroll_${target}.csv`;
    } else {
      throw new Error("Unknown report type. Use employees, attendance or payroll.");
    }

    return { filename, content: toCsv(header, rows), rows: rows.length };
  }

  /* --------------------------------------------------------------- routing */
  const system = new HRSystem();

  function respond(method, target, payload) {
    const [pathPart, queryPart] = String(target).split("?");
    const segments = pathPart.split("/").filter(Boolean);
    const query = new URLSearchParams(queryPart || "");
    const body = payload || {};

    try {
      const head = segments[0] || "";

      if (head === "health") return { status: 200, json: { status: "ok", employees: system.employees.length } };

      if (head === "bootstrap") {
        const overview = system.dashboard();
        return {
          status: 200,
          json: {
            today: S.todayStr(),
            departments: system.departments,
            months: system.payrollMonths(),
            latest_payroll_month: system.latestPayrollMonth(),
            structure_stats: overview.structure_stats,
            undoable: overview.undoable,
          },
        };
      }

      if (head === "dashboard") return { status: 200, json: system.dashboard() };

      if (head === "employees") {
        if (segments.length === 1) {
          if (method === "POST") return { status: 201, json: system.addEmployee(body) };
          return {
            status: 200,
            json: system.listEmployees(
              query.get("search") || "",
              query.get("sort") || "id",
              query.get("direction") || "asc",
              query.get("department") || "All"
            ),
          };
        }
        const employeeId = decodeURIComponent(segments[1]);
        if (method === "PUT") return { status: 200, json: system.updateEmployee(employeeId, body) };
        if (method === "DELETE") return { status: 200, json: system.deleteEmployee(employeeId) };
        return { status: 200, json: system.getEmployee(employeeId) };
      }

      if (head === "attendance") {
        const action = segments[1] || "";
        if (!action) return { status: 200, json: system.attendanceDay(query.get("date")) };
        if (action === "mark") {
          const result = system.markAttendance(body);
          return {
            status: 200,
            json: {
              message: `${result.employee.name} marked ${result.record.status} for ${result.record.date}.`,
              record: result.record,
            },
          };
        }
        if (action === "month") return { status: 200, json: system.attendanceMonth(query.get("month")) };
        if (action === "queue") {
          if (method === "DELETE") return { status: 200, json: system.clearQueue() };
          return { status: 200, json: system.enqueueAttendance(body.entries || [], body.date) };
        }
        if (action === "process") return { status: 200, json: system.processAttendanceQueue() };
      }

      if (head === "payroll") {
        const action = segments[1] || "";
        if (!action) return { status: 200, json: system.payrollMonth(query.get("month")) };
        if (action === "preview") {
          return {
            status: 200,
            json: system.payrollPreview(query.get("employee_id") || "", query.get("month")),
          };
        }
        if (action === "generate") return { status: 200, json: system.generatePayroll(body) };
        if (action === "generate-all") return { status: 200, json: system.generatePayrollBatch(body) };
        if (action === "ranking") return { status: 200, json: system.payrollRanking(query.get("month")) };
      }

      if (head === "activities") {
        let limit = parseInt(query.get("limit") || "60", 10);
        if (Number.isNaN(limit)) limit = 60;
        const bounded = Math.max(1, Math.min(limit, 300));
        return {
          status: 200,
          json: {
            activities: system.activities(bounded),
            depth: system.history.depth,
            undoable: Boolean(system.history.peek() && system.history.peek().undoable),
          },
        };
      }

      if (head === "undo" && method === "POST") return { status: 200, json: system.undoLast() };

      if (head === "reports") {
        const action = segments[1] || "";
        if (action === "summary") return { status: 200, json: buildReportSummary(system) };
        if (action === "export") {
          const report = exportReport(system, query.get("type") || "employees", query.get("month"));
          return { status: 200, csv: report.content, filename: report.filename, rows: report.rows };
        }
      }

      return { status: 404, json: { message: "Resource not found." } };
    } catch (error) {
      if (error instanceof S.ValidationError) {
        return { status: 422, json: { message: error.message, fields: error.fields } };
      }
      if (error instanceof S.DomainError) {
        return { status: error.status, json: { message: error.message } };
      }
      return { status: 500, json: { message: `Unexpected server error: ${error.message}` } };
    }
  }

  function toResponse(result) {
    if (result.csv !== undefined) {
      return new Response(result.csv, {
        status: result.status,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${result.filename}"`,
          "X-Report-Rows": String(result.rows),
        },
      });
    }
    return new Response(JSON.stringify(result.json), {
      status: result.status,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  /* Intercept every /api/* request so the view code stays untouched. */
  const nativeFetch = typeof window.fetch === "function" ? window.fetch.bind(window) : null;
  window.fetch = function patchedFetch(input, init) {
    const url = typeof input === "string" ? input : (input && input.url) || "";
    const marker = url.indexOf("/api/");
    if (marker >= 0) {
      const target = url.slice(marker + 5);
      const method = String((init && init.method) || "GET").toUpperCase();
      let payload = null;
      if (init && init.body) {
        try {
          payload = JSON.parse(init.body);
        } catch (error) {
          payload = {};
        }
      }
      return Promise.resolve(toResponse(respond(method, target, payload)));
    }
    return nativeFetch
      ? nativeFetch(input, init)
      : Promise.reject(new Error("No network available for this request."));
  };

  /* CSV exports download through the same router instead of an <a href>. */
  if (window.HR) {
    window.HR.triggerDownload = function triggerDownload(url) {
      const marker = String(url).indexOf("/api/");
      if (marker < 0) return;
      const result = respond("GET", String(url).slice(marker + 5), null);
      if (result.csv === undefined) {
        window.HR.toast((result.json && result.json.message) || "Export failed.", "error", "Export failed");
        return;
      }
      const blob = new Blob([result.csv], { type: "text/csv;charset=utf-8" });
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = result.filename;
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 4000);
    };
  }

  window.SmartHRDemo = {
    system,
    respond,
    buildReportSummary,
    exportReport,
    reset() {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch (error) {
        /* ignore */
      }
      delete memoryFallback[STORAGE_KEY];
    },
  };
})();
