"""SmartHR core service.

This is the only place that touches the data structures directly:
    SinglyLinkedList  -> employees
    DynamicArray      -> attendance records, payroll records
    Queue             -> pending attendance entries (FIFO)
    Stack             -> activity history (LIFO / undo)
"""

from __future__ import annotations

import uuid
from pathlib import Path

from .ds.array_ds import DynamicArray
from .ds.linked_list import SinglyLinkedList
from .ds.queue_ds import Queue
from .ds.sorting import bubble_sort, insertion_sort
from .ds.stack_ds import Stack
from .models import Employee, PayrollRecord
from .payroll_math import attendance_counts, compute_payroll
from .seed import DEPARTMENTS, build_seed_dataset
from .storage import JsonStore
from .utils import (
    money,
    month_bounds,
    month_label,
    now_iso,
    parse_date,
    recent_months,
    today,
    today_str,
    working_days_in_month,
)
from .validation import (
    DomainError,
    ValidationError,
    validate_amount,
    validate_attendance,
    validate_employee,
    validate_month,
)

SORT_KEYS = {
    "id": lambda row: row["employee_id"],
    "name": lambda row: row["name"].lower(),
    "salary": lambda row: row["basic_salary"],
    "department": lambda row: row["department"].lower(),
    "join_date": lambda row: row["join_date"],
}


class HRSystem:
    def __init__(self, data_dir: str | Path):
        self.store = JsonStore(data_dir)
        self.employees = SinglyLinkedList()
        self.attendance = DynamicArray()
        self.payroll = DynamicArray()
        self.history = Stack(limit=300)
        self.pending = Queue()
        self._load()

    # ------------------------------------------------------------------ setup
    def _load(self) -> None:
        if not self.store.exists("employees"):
            self._seed_from_demo_data()
            return

        employees = self.store.read("employees", {"employees": []})
        for row in employees.get("employees", []):
            self.employees.append(Employee.from_dict(row))

        attendance = self.store.read("attendance", {"records": []})
        for row in attendance.get("records", []):
            self.attendance.append(row)

        payroll = self.store.read("payroll", {"records": []})
        for row in payroll.get("records", []):
            self.payroll.append(PayrollRecord.from_dict(row))

        activities = self.store.read("activity", {"activities": []})
        for row in activities.get("activities", []):
            self.history.push(row)

        queue = self.store.read("queue", {"entries": []})
        for row in queue.get("entries", []):
            self.pending.enqueue(row)

    def _seed_from_demo_data(self) -> None:
        data = build_seed_dataset()
        for row in data["employees"]:
            self.employees.append(Employee.from_dict(row))
        for row in data["attendance"]:
            self.attendance.append(row)
        for row in data["payroll"]:
            self.payroll.append(PayrollRecord.from_dict(row))
        for row in data["activities"]:
            self.history.push(row)
        self._persist_all()

    def _persist_all(self) -> None:
        self.store.write("employees", {"employees": [e.to_dict() for e in self.employees]})
        self.store.write("attendance", {"records": self.attendance.to_list()})
        self.store.write("payroll", {"records": [r.to_dict() for r in self.payroll]})
        self.store.write("activity", {"activities": self.history.to_list()})
        self.store.write("queue", {"entries": self.pending.to_list()})

    # ------------------------------------------------------------------ utils
    @property
    def departments(self) -> list[str]:
        seen = []
        for employee in self.employees:
            if employee.department not in seen:
                seen.append(employee.department)
        for name in DEPARTMENTS:
            if name not in seen:
                seen.append(name)
        return sorted(seen)

    def employee_records(self) -> list[dict]:
        return [employee.to_dict() for employee in self.employees]

    def payroll_records(self, month: str | None = None) -> list[dict]:
        rows = [record.to_dict() for record in self.payroll]
        if month:
            rows = [row for row in rows if row["month"] == month]
        return rows

    def attendance_records(self, month: str | None = None) -> list[dict]:
        rows = self.attendance.to_list()
        if month:
            rows = [row for row in rows if row["date"].startswith(month)]
        return rows

    def require_employee(self, employee_id: str):
        target = str(employee_id or "").strip().upper()
        employee, index, comparisons = self.employees.find(
            lambda emp: emp.employee_id == target
        )
        if employee is None:
            raise DomainError(f"No employee found with ID “{target}”.", 404)
        return employee, index, comparisons

    def _activity(self, kind: str, title: str, detail: str, undo: dict | None = None) -> dict:
        entry = {
            "id": f"ACT-{uuid.uuid4().hex[:8].upper()}",
            "type": kind,
            "title": title,
            "detail": detail,
            "timestamp": now_iso(),
            "undoable": bool(undo),
            "undo": undo,
            "actor": "HR Admin",
        }
        self.history.push(entry)
        return entry

    # -------------------------------------------------------------- employees
    def list_employees(
        self,
        search: str = "",
        sort: str = "id",
        direction: str = "asc",
        department: str = "All",
    ) -> dict:
        records = [employee.to_dict() for employee in self.employees]
        total = len(records)
        comparisons = total  # one visit per node while traversing the list

        needle = (search or "").strip().lower()
        if needle:
            matches = []
            for record in records:
                haystack = (
                    record["employee_id"],
                    record["name"],
                    record["department"],
                    record["designation"],
                )
                if any(needle in value.lower() for value in haystack):
                    matches.append(record)
            records = matches

        if department and department.lower() not in ("all", ""):
            records = [row for row in records if row["department"] == department]

        sort_key = sort if sort in SORT_KEYS else "id"
        descending = direction == "desc"
        key = SORT_KEYS[sort_key]
        if sort_key in ("salary", "join_date"):
            result = bubble_sort(records, key=key, descending=descending)
            algorithm = "Bubble Sort"
            swaps = result["swaps"]
        else:
            result = insertion_sort(records, key=key, descending=descending)
            algorithm = "Insertion Sort"
            swaps = result["shifts"]

        return {
            "employees": result["items"],
            "total": total,
            "matched": len(records),
            "search_comparisons": comparisons,
            "sort": {
                "key": sort_key,
                "direction": direction if direction in ("asc", "desc") else "asc",
                "algorithm": algorithm,
                "comparisons": result["comparisons"],
                "moves": swaps,
            },
            "departments": self.departments,
        }

    def get_employee(self, employee_id: str) -> dict:
        employee, index, comparisons = self.require_employee(employee_id)
        records = [row for row in self.attendance if row["employee_id"] == employee.employee_id]
        records_sorted = insertion_sort(records, key=lambda r: r["date"], descending=True)["items"]
        payroll_rows = insertion_sort(
            [r.to_dict() for r in self.payroll if r.employee_id == employee.employee_id],
            key=lambda r: r["month"],
            descending=True,
        )["items"]
        stats = self._attendance_stats(records)
        return {
            "employee": employee.to_dict(),
            "linked_list_index": index,
            "search_comparisons": comparisons,
            "attendance": {
                "records": records_sorted,
                "stats": stats,
            },
            "payroll": payroll_rows,
        }

    def add_employee(self, payload: dict) -> dict:
        data = validate_employee(payload)
        existing, _, _ = self.employees.find(
            lambda emp: emp.employee_id == data["employee_id"]
        )
        if existing is not None:
            raise DomainError(
                f"Employee ID “{data['employee_id']}” already exists for {existing.name}.",
                409,
            )
        data["created_at"] = now_iso()
        employee = Employee(**data)
        index = self.employees.append(employee)
        self._activity(
            "employee_added",
            "Employee added",
            f"{employee.employee_id} · {employee.name} joined {employee.department} as {employee.designation}",
            {"op": "delete_employee", "payload": {"employee_id": employee.employee_id}},
        )
        self._persist_all()
        return {"employee": employee.to_dict(), "index": index, "message": f"{employee.name} was added to the employee linked list."}

    def update_employee(self, employee_id: str, payload: dict) -> dict:
        employee, index, _ = self.require_employee(employee_id)
        changes = validate_employee(payload, partial=True)

        new_id = changes.get("employee_id")
        if new_id and new_id != employee.employee_id:
            raise DomainError("Employee ID is the record key and cannot be changed after creation.")

        previous = employee.to_dict()
        changed_fields = []
        for field, value in changes.items():
            if getattr(employee, field) != value:
                setattr(employee, field, value)
                changed_fields.append(field)
        if not changed_fields:
            raise DomainError("No changes were detected.", 400)

        self._activity(
            "employee_updated",
            "Employee updated",
            f"{employee.employee_id} · {employee.name} — updated {', '.join(changed_fields)}",
            {"op": "restore_employee_snapshot", "payload": {"employee": previous}},
        )
        self._persist_all()
        return {"employee": employee.to_dict(), "changed": changed_fields, "message": f"{employee.name}'s record was updated."}

    def delete_employee(self, employee_id: str) -> dict:
        employee, index, _ = self.require_employee(employee_id)

        removed_attendance = []
        for i in range(len(self.attendance) - 1, -1, -1):
            if self.attendance[i]["employee_id"] == employee.employee_id:
                removed_attendance.append(self.attendance.remove_at(i))
        removed_attendance.reverse()

        removed_payroll = []
        for i in range(len(self.payroll) - 1, -1, -1):
            if self.payroll[i].employee_id == employee.employee_id:
                removed_payroll.append(self.payroll.remove_at(i).to_dict())
        removed_payroll.reverse()

        self.employees.delete_at(index)
        self._activity(
            "employee_deleted",
            "Employee deleted",
            f"{employee.employee_id} · {employee.name} removed with {len(removed_attendance)} attendance and {len(removed_payroll)} payroll record(s)",
            {
                "op": "restore_employee",
                "payload": {
                    "employee": employee.to_dict(),
                    "index": index,
                    "attendance": removed_attendance,
                    "payroll": removed_payroll,
                },
            },
        )
        self._persist_all()
        return {
            "message": f"{employee.name} was removed. Use Undo to restore the record.",
            "removed": employee.to_dict(),
            "attendance_removed": len(removed_attendance),
            "payroll_removed": len(removed_payroll),
        }

    # ------------------------------------------------------------- attendance
    def _attendance_index(self, employee_id: str, date: str) -> int:
        return self.attendance.find_index(
            lambda row: row["employee_id"] == employee_id and row["date"] == date
        )

    def _upsert_attendance(self, record: dict) -> None:
        index = self._attendance_index(record["employee_id"], record["date"])
        if index >= 0:
            self.attendance[index] = record
        else:
            self.attendance.append(record)

    def mark_attendance(self, payload: dict, log: bool = True, persist: bool = True) -> dict:
        data = validate_attendance(payload)
        employee, _, _ = self.require_employee(data["employee_id"])
        index = self._attendance_index(data["employee_id"], data["date"])
        previous = dict(self.attendance[index]) if index >= 0 else None
        record = {
            "employee_id": data["employee_id"],
            "date": data["date"],
            "status": data["status"],
            "marked_at": now_iso(),
        }
        if index >= 0:
            self.attendance[index] = record
        else:
            self.attendance.append(record)

        if log:
            if previous is None:
                undo = {
                    "op": "delete_attendance",
                    "payload": {"employee_id": data["employee_id"], "date": data["date"]},
                }
                verb = "marked"
            else:
                undo = {"op": "restore_attendance", "payload": {"record": previous}}
                verb = "changed to"
            self._activity(
                "attendance_marked",
                "Attendance updated",
                f"{employee.name} {verb} {record['status']} on {record['date']}",
                undo,
            )
        if persist:
            self._persist_all()
        return {"record": record, "employee": employee.to_dict(), "previous": previous}

    def attendance_day(self, date_str: str | None = None) -> dict:
        target = date_str or today_str()
        try:
            parse_date(target)
        except (ValueError, TypeError):
            raise ValidationError("Date must be in YYYY-MM-DD format.")

        rows = []
        summary = {"Present": 0, "Absent": 0, "Leave": 0, "Unmarked": 0}
        for employee in self.employees:
            record = None
            for item in self.attendance:
                if item["employee_id"] == employee.employee_id and item["date"] == target:
                    record = item
                    break
            status = record["status"] if record else "Unmarked"
            summary[status] = summary.get(status, 0) + 1
            rows.append(
                {
                    "employee_id": employee.employee_id,
                    "name": employee.name,
                    "department": employee.department,
                    "designation": employee.designation,
                    "status": status,
                    "marked_at": record["marked_at"] if record else None,
                }
            )

        records = [row for row in self.attendance if row["date"] == target]
        return {
            "date": target,
            "employees": rows,
            "summary": summary,
            "total": len(rows),
            "marked": len(records),
            "rate": round(summary["Present"] / len(rows) * 100, 1) if rows else 0.0,
            "queue": self.pending.to_list(),
            "queue_processed": self.pending.processed,
        }

    def _attendance_stats(self, records) -> dict:
        counts = attendance_counts(records)
        total = counts["Present"] + counts["Absent"] + counts["Leave"]
        percentage = round(counts["Present"] / total * 100, 1) if total else 0.0
        return {
            "present": counts["Present"],
            "absent": counts["Absent"],
            "leave": counts["Leave"],
            "total": total,
            "percentage": percentage,
        }

    def attendance_month(self, month: str | None = None) -> dict:
        month = validate_month(month)
        rows = []
        totals = {"Present": 0, "Absent": 0, "Leave": 0}
        for employee in self.employees:
            personal = [
                row
                for row in self.attendance
                if row["employee_id"] == employee.employee_id and row["date"].startswith(month)
            ]
            stats = self._attendance_stats(personal)
            for key in totals:
                totals[key] += stats[key.lower()]
            rows.append(
                {
                    "employee_id": employee.employee_id,
                    "name": employee.name,
                    "department": employee.department,
                    **stats,
                }
            )

        sorted_rows = insertion_sort(rows, key=lambda r: r["name"].lower())["items"]

        daily = []
        first, last = month_bounds(month)
        end = min(last, today())
        cursor = first
        from datetime import timedelta

        while cursor <= end:
            if cursor.weekday() < 5:
                day_rows = [row for row in self.attendance if row["date"] == cursor.isoformat()]
                counts = attendance_counts(day_rows)
                daily.append(
                    {
                        "date": cursor.isoformat(),
                        "label": cursor.strftime("%d %b"),
                        "present": counts["Present"],
                        "absent": counts["Absent"],
                        "leave": counts["Leave"],
                    }
                )
            cursor += timedelta(days=1)

        marked_total = sum(totals.values())
        return {
            "month": month,
            "label": month_label(month),
            "working_days": working_days_in_month(month),
            "rows": sorted_rows,
            "totals": {
                **totals,
                "percentage": round(totals["Present"] / marked_total * 100, 1) if marked_total else 0.0,
                "marked": marked_total,
            },
            "daily": daily,
        }

    def enqueue_attendance(self, entries, date_str: str | None = None) -> dict:
        date_value = date_str or today_str()
        if not isinstance(entries, list) or not entries:
            raise ValidationError("Add at least one attendance entry to the queue.")

        previous_queue = self.pending.to_list()
        queued = []
        for entry in entries:
            payload = {
                "employee_id": entry.get("employee_id"),
                "date": entry.get("date") or date_value,
                "status": entry.get("status"),
            }
            data = validate_attendance(payload)
            employee, _, _ = self.require_employee(data["employee_id"])
            item = {
                "employee_id": data["employee_id"],
                "name": employee.name,
                "date": data["date"],
                "status": data["status"],
                "queued_at": now_iso(),
            }
            self.pending.enqueue(item)
            queued.append(item)

        self._activity(
            "attendance_queued",
            "Attendance queued",
            f"{len(queued)} entr{'y' if len(queued) == 1 else 'ies'} waiting in the FIFO queue",
            {"op": "restore_queue", "payload": {"entries": previous_queue}},
        )
        self._persist_all()
        return {
            "queued": queued,
            "queue": self.pending.to_list(),
            "message": f"{len(queued)} entr{'y' if len(queued) == 1 else 'ies'} added to the attendance queue.",
        }

    def process_attendance_queue(self) -> dict:
        if self.pending.is_empty():
            raise DomainError("The attendance queue is empty — add entries before processing.")

        processed = []
        changes = []
        while not self.pending.is_empty():
            entry = self.pending.dequeue()
            index = self._attendance_index(entry["employee_id"], entry["date"])
            previous = dict(self.attendance[index]) if index >= 0 else None
            record = {
                "employee_id": entry["employee_id"],
                "date": entry["date"],
                "status": entry["status"],
                "marked_at": now_iso(),
            }
            if index >= 0:
                self.attendance[index] = record
            else:
                self.attendance.append(record)
            processed.append({**entry, "applied": True})
            changes.append(
                {
                    "employee_id": entry["employee_id"],
                    "date": entry["date"],
                    "previous": previous,
                }
            )

        self._activity(
            "attendance_processed",
            "Attendance queue processed",
            f"{len(processed)} entr{'y' if len(processed) == 1 else 'ies'} applied in FIFO order",
            {
                "op": "restore_attendance_bulk",
                "payload": {"changes": changes, "requeue": processed},
            },
        )
        self._persist_all()
        return {
            "processed": processed,
            "count": len(processed),
            "queue": self.pending.to_list(),
            "message": f"{len(processed)} attendance entr{'y' if len(processed) == 1 else 'ies'} processed from the queue.",
        }

    def clear_queue(self) -> dict:
        if self.pending.is_empty():
            raise DomainError("The attendance queue is already empty.")
        previous = self.pending.to_list()
        self.pending.clear()
        self._activity(
            "queue_cleared",
            "Queue cleared",
            f"{len(previous)} pending entr{'y' if len(previous) == 1 else 'ies'} discarded",
            {"op": "restore_queue", "payload": {"entries": previous}},
        )
        self._persist_all()
        return {"message": "Pending attendance queue cleared.", "queue": []}

    # ---------------------------------------------------------------- payroll
    def payroll_months(self) -> list[str]:
        months = []
        for record in self.payroll:
            if record.month not in months:
                months.append(record.month)
        current = today().strftime("%Y-%m")
        if current not in months:
            months.append(current)
        return sorted(months, reverse=True)

    def latest_payroll_month(self) -> str:
        months = sorted({record.month for record in self.payroll}, reverse=True)
        return months[0] if months else today().strftime("%Y-%m")

    def payroll_month(self, month: str | None = None) -> dict:
        month = validate_month(month)
        rows = self.payroll_records(month)
        rows = insertion_sort(rows, key=lambda r: r["employee_name"].lower())["items"]
        total_net = money(sum(row["net_salary"] for row in rows))
        total_gross = money(sum(row["basic_salary"] + row["allowances"] + row["bonus"] for row in rows))
        total_deductions = money(sum(row["deductions"] for row in rows))
        return {
            "month": month,
            "label": month_label(month),
            "records": rows,
            "count": len(rows),
            "totals": {
                "net": total_net,
                "gross": total_gross,
                "deductions": total_deductions,
                "average": money(total_net / len(rows)) if rows else 0.0,
            },
            "months": self.payroll_months(),
            "employee_count": len(self.employees),
            "working_days": working_days_in_month(month),
        }

    def payroll_preview(self, employee_id: str, month: str | None = None) -> dict:
        employee, _, _ = self.require_employee(employee_id)
        month = validate_month(month)
        personal = [
            row
            for row in self.attendance
            if row["employee_id"] == employee.employee_id and row["date"].startswith(month)
        ]
        record = compute_payroll(employee, month, personal)
        return record.to_dict()

    def generate_payroll(self, payload: dict) -> dict:
        employee, _, _ = self.require_employee(payload.get("employee_id"))
        month = validate_month(payload.get("month"))
        allowances = validate_amount(payload.get("allowances", round(employee.basic_salary * 0.10, 2)), "Allowances")
        bonus = validate_amount(payload.get("bonus", 0), "Bonus")

        personal = [
            row
            for row in self.attendance
            if row["employee_id"] == employee.employee_id and row["date"].startswith(month)
        ]
        record = compute_payroll(employee, month, personal, allowances=allowances, bonus=bonus)

        existing_index = self.payroll.find_index(lambda item: item.record_id == record.record_id)
        previous = None
        if existing_index >= 0:
            previous = self.payroll[existing_index].to_dict()
            self.payroll[existing_index] = record
            undo = {"op": "restore_payroll", "payload": {"record": previous}}
            verb = "regenerated"
        else:
            self.payroll.append(record)
            undo = {"op": "delete_payroll", "payload": {"record_id": record.record_id}}
            verb = "generated"

        self._activity(
            "payroll_generated",
            "Payroll generated",
            f"{record.employee_name} · {month_label(month)} salary slip {verb} ({record.net_salary:,.2f})",
            undo,
        )
        self._persist_all()
        return {
            "record": record.to_dict(),
            "message": f"Salary slip for {record.employee_name} ({month_label(month)}) {verb}.",
        }

    def generate_payroll_batch(self, payload: dict) -> dict:
        month = validate_month(payload.get("month"))
        rate = payload.get("allowance_rate", 10)
        try:
            rate = float(rate)
        except (TypeError, ValueError):
            raise ValidationError("Allowance rate must be a number.")
        if rate < 0 or rate > 100:
            raise ValidationError("Allowance rate must be between 0 and 100 percent.")
        bonus = validate_amount(payload.get("bonus", 0), "Bonus")

        before = [record.to_dict() for record in self.payroll if record.month == month]
        after_ids = []
        generated = []
        for employee in self.employees:
            if employee.status != "Active":
                continue
            personal = [
                row
                for row in self.attendance
                if row["employee_id"] == employee.employee_id and row["date"].startswith(month)
            ]
            allowances = round(employee.basic_salary * rate / 100, 2)
            record = compute_payroll(employee, month, personal, allowances=allowances, bonus=bonus)
            existing_index = self.payroll.find_index(
                lambda item, rid=record.record_id: item.record_id == rid
            )
            if existing_index >= 0:
                self.payroll[existing_index] = record
            else:
                self.payroll.append(record)
            after_ids.append(record.record_id)
            generated.append(record.to_dict())

        if not generated:
            raise DomainError("There are no active employees to run payroll for.")

        self._activity(
            "payroll_generated",
            "Payroll generated",
            f"{len(generated)} salary slips generated for {month_label(month)}",
            {
                "op": "restore_payroll_batch",
                "payload": {"before": before, "after_ids": after_ids},
            },
        )
        self._persist_all()
        return {
            "records": generated,
            "count": len(generated),
            "month": month,
            "message": f"{len(generated)} salary slips generated for {month_label(month)}.",
        }

    def payroll_ranking(self, month: str | None = None) -> dict:
        month = validate_month(month)
        rows = self.payroll_records(month)
        if not rows:
            return {"records": [], "month": month, "label": month_label(month), "comparisons": 0, "swaps": 0}
        result = bubble_sort(rows, key=lambda row: row["net_salary"], descending=True)
        return {
            "records": result["items"],
            "month": month,
            "label": month_label(month),
            "algorithm": "Bubble Sort",
            "comparisons": result["comparisons"],
            "swaps": result["swaps"],
        }

    # --------------------------------------------------------------- activity
    def activities(self, limit: int | None = 40) -> list[dict]:
        return self.history.newest_first(limit)

    def undo_last(self) -> dict:
        top = self.history.peek()
        if top is None:
            raise DomainError("There is no activity to undo yet.")
        if not top.get("undoable") or not top.get("undo"):
            raise DomainError(f"“{top['title']}” cannot be undone. Only the most recent supported operation can be undone.")
        entry = self.history.pop()
        self._apply_undo(entry["undo"])
        self._activity("undo", "Action undone", f"Reverted: {entry['title']} — {entry['detail']}", None)
        self._persist_all()
        return {
            "undone": entry,
            "message": f"Undid “{entry['title']}”",
            "activities": self.activities(40),
        }

    def _apply_undo(self, undo: dict) -> None:
        op = undo.get("op")
        payload = undo.get("payload") or {}

        if op == "delete_employee":
            self.delete_employee_quiet(payload["employee_id"])
        elif op == "restore_employee":
            snapshot = Employee.from_dict(payload["employee"])
            index = int(payload.get("index", len(self.employees)))
            self.employees.insert_at(min(index, len(self.employees)), snapshot)
            for row in payload.get("attendance", []):
                self._upsert_attendance(row)
            for row in payload.get("payroll", []):
                self._upsert_payroll(PayrollRecord.from_dict(row))
        elif op == "restore_employee_snapshot":
            snapshot = Employee.from_dict(payload["employee"])
            _, index, _ = self.require_employee(snapshot.employee_id)
            self.employees.replace_at(index, snapshot)
        elif op == "delete_attendance":
            target = (payload["employee_id"], payload["date"])
            self.attendance.remove_where(
                lambda row: (row["employee_id"], row["date"]) == target
            )
        elif op == "restore_attendance":
            self._upsert_attendance(payload["record"])
        elif op == "delete_attendance_bulk":
            targets = {(row["employee_id"], row["date"]) for row in payload.get("records", [])}
            for employee_id, date in targets:
                self.attendance.remove_where(
                    lambda row, eid=employee_id, d=date: row["employee_id"] == eid and row["date"] == d
                )
        elif op == "restore_attendance_bulk":
            for change in payload.get("changes", []):
                if change.get("previous") is None:
                    target = (change["employee_id"], change["date"])
                    self.attendance.remove_where(
                        lambda row, t=target: (row["employee_id"], row["date"]) == t
                    )
                else:
                    self._upsert_attendance(change["previous"])
            for entry in payload.get("requeue", []):
                self.pending.enqueue(entry)
        elif op == "restore_queue":
            self.pending.clear()
            for entry in payload.get("entries", []):
                self.pending.enqueue(entry)
        elif op == "delete_payroll":
            self.payroll.remove_where(lambda record: record.record_id == payload["record_id"])
        elif op == "restore_payroll":
            self._upsert_payroll(PayrollRecord.from_dict(payload["record"]))
        elif op == "delete_payroll_batch":
            ids = set(payload.get("record_ids", []))
            for record_id in ids:
                self.payroll.remove_where(lambda record, rid=record_id: record.record_id == rid)
        elif op == "restore_payroll_batch":
            for record_id in payload.get("after_ids", []):
                self.payroll.remove_where(lambda record, rid=record_id: record.record_id == rid)
            for row in payload.get("before", []):
                self._upsert_payroll(PayrollRecord.from_dict(row))
        else:
            raise DomainError("This operation cannot be undone.")

    def delete_employee_quiet(self, employee_id: str) -> None:
        employee, index, _ = self.require_employee(employee_id)
        for i in range(len(self.attendance) - 1, -1, -1):
            if self.attendance[i]["employee_id"] == employee.employee_id:
                self.attendance.remove_at(i)
        for i in range(len(self.payroll) - 1, -1, -1):
            if self.payroll[i].employee_id == employee.employee_id:
                self.payroll.remove_at(i)
        self.employees.delete_at(index)

    def _upsert_payroll(self, record: PayrollRecord) -> None:
        index = self.payroll.find_index(lambda item: item.record_id == record.record_id)
        if index >= 0:
            self.payroll[index] = record
        else:
            self.payroll.append(record)

    # --------------------------------------------------------------- overview
    def dashboard(self) -> dict:
        employees = self.employee_records()
        total = len(employees)
        active = [row for row in employees if row["status"] == "Active"]
        date_today = today_str()
        today_records = [row for row in self.attendance if row["date"] == date_today]
        counts = attendance_counts(today_records)
        marked = sum(counts.values())
        attendance_rate = round(counts["Present"] / marked * 100, 1) if marked else 0.0

        payroll_month = self.latest_payroll_month()
        payroll_rows = self.payroll_records(payroll_month)
        monthly_payroll = money(sum(row["net_salary"] for row in payroll_rows))
        if not payroll_rows:
            monthly_payroll = money(sum(row["basic_salary"] for row in active))

        # 6 month payroll trend
        months = recent_months(6)
        trend = []
        for month in months:
            rows = self.payroll_records(month)
            trend.append(
                {
                    "month": month,
                    "label": month_label(month).split(" ")[0],
                    "total": money(sum(row["net_salary"] for row in rows)),
                    "count": len(rows),
                }
            )

        # last 7 calendar days attendance series
        from datetime import timedelta

        attendance_series = []
        for offset in range(6, -1, -1):
            day = today() - timedelta(days=offset)
            rows = [row for row in self.attendance if row["date"] == day.isoformat()]
            day_counts = attendance_counts(rows)
            attendance_series.append(
                {
                    "date": day.isoformat(),
                    "label": day.strftime("%a"),
                    "present": day_counts["Present"],
                    "absent": day_counts["Absent"],
                    "leave": day_counts["Leave"],
                }
            )

        # department split
        departments = []
        for name in self.departments:
            members = [row for row in employees if row["department"] == name]
            if not members:
                continue
            departments.append(
                {
                    "name": name,
                    "count": len(members),
                    "payroll": money(sum(row["basic_salary"] for row in members)),
                }
            )
        departments = insertion_sort(departments, key=lambda row: row["count"], descending=True)["items"]

        # low attendance (current month)
        month = today().strftime("%Y-%m")
        low_attendance = []
        for employee in employees:
            personal = [
                row
                for row in self.attendance
                if row["employee_id"] == employee["employee_id"] and row["date"].startswith(month)
            ]
            stats = self._attendance_stats(personal)
            if stats["total"] and stats["percentage"] < 80:
                low_attendance.append(
                    {
                        "employee_id": employee["employee_id"],
                        "name": employee["name"],
                        "department": employee["department"],
                        "percentage": stats["percentage"],
                        "absent": stats["absent"],
                    }
                )
        low_attendance = insertion_sort(low_attendance, key=lambda row: row["percentage"])["items"][:5]

        return {
            "today": date_today,
            "kpis": {
                "total_employees": total,
                "active_employees": len(active),
                "present_today": counts["Present"],
                "absent_today": counts["Absent"],
                "leave_today": counts["Leave"],
                "unmarked_today": max(0, total - marked),
                "monthly_payroll": monthly_payroll,
                "payroll_month": payroll_month,
                "payroll_month_label": month_label(payroll_month),
                "attendance_percentage": attendance_rate,
                "average_salary": money(sum(row["basic_salary"] for row in employees) / total) if total else 0.0,
                "departments": len(departments),
                "queue_size": len(self.pending),
            },
            "payroll_trend": trend,
            "attendance_series": attendance_series,
            "departments": departments,
            "recent_activities": self.activities(7),
            "low_attendance": low_attendance,
            "pending_queue": self.pending.to_list(),
            "structure_stats": {
                "linked_list_nodes": len(self.employees),
                "attendance_array": len(self.attendance),
                "attendance_capacity": self.attendance.capacity,
                "payroll_array": len(self.payroll),
                "payroll_capacity": self.payroll.capacity,
                "stack_depth": len(self.history),
                "queue_size": len(self.pending),
            },
            "undoable": bool(self.history.peek() and self.history.peek().get("undoable")),
        }
