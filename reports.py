"""Report aggregates and CSV exports."""

from __future__ import annotations

import csv
import io
from pathlib import Path

from .ds.sorting import insertion_sort
from .utils import month_label, money, today, working_days_in_month


def _attendance_for_month(system, employee_id: str, month: str) -> dict:
    personal = [
        row
        for row in system.attendance
        if row["employee_id"] == employee_id and row["date"].startswith(month)
    ]
    return system._attendance_stats(personal)


def build_report_summary(system) -> dict:
    employees = system.employee_records()
    month = today().strftime("%Y-%m")
    payroll_month = system.latest_payroll_month()
    payroll_rows = system.payroll_records(payroll_month)

    paid = {row["employee_id"]: row for row in payroll_rows}
    if payroll_rows:
        highest = insertion_sort(
            payroll_rows, key=lambda row: row["net_salary"], descending=True
        )["items"][0]
        lowest = insertion_sort(
            payroll_rows, key=lambda row: row["net_salary"], descending=True
        )["items"][-1]
        highest_paid = {
            "employee_id": highest["employee_id"],
            "name": highest["employee_name"],
            "department": highest["department"],
            "amount": highest["net_salary"],
            "month": payroll_month,
            "basis": "net_salary",
        }
        lowest_paid = {
            "employee_id": lowest["employee_id"],
            "name": lowest["employee_name"],
            "department": lowest["department"],
            "amount": lowest["net_salary"],
            "month": payroll_month,
            "basis": "net_salary",
        }
    else:
        ranked = insertion_sort(
            employees, key=lambda row: row["basic_salary"], descending=True
        )["items"]
        highest_paid = {
            "employee_id": ranked[0]["employee_id"],
            "name": ranked[0]["name"],
            "department": ranked[0]["department"],
            "amount": ranked[0]["basic_salary"],
            "month": None,
            "basis": "basic_salary",
        }
        lowest_paid = {
            "employee_id": ranked[-1]["employee_id"],
            "name": ranked[-1]["name"],
            "department": ranked[-1]["department"],
            "amount": ranked[-1]["basic_salary"],
            "month": None,
            "basis": "basic_salary",
        }

    # attendance summary for the current month
    month_rows = system.attendance_records(month)
    month_totals = {"Present": 0, "Absent": 0, "Leave": 0}
    for row in month_rows:
        if row["status"] in month_totals:
            month_totals[row["status"]] += 1
    marked = sum(month_totals.values())

    # per-employee attendance for the current month
    directory = []
    for employee in employees:
        stats = _attendance_for_month(system, employee["employee_id"], month)
        pay = paid.get(employee["employee_id"])
        directory.append(
            {
                "employee_id": employee["employee_id"],
                "name": employee["name"],
                "department": employee["department"],
                "designation": employee["designation"],
                "basic_salary": employee["basic_salary"],
                "status": employee["status"],
                "attendance_percentage": stats["percentage"],
                "present": stats["present"],
                "absent": stats["absent"],
                "leave": stats["leave"],
                "net_salary": pay["net_salary"] if pay else None,
            }
        )
    directory = insertion_sort(directory, key=lambda row: row["name"].lower())["items"]
    low_attendance = insertion_sort(
        [row for row in directory if row["present"] + row["absent"] + row["leave"] and row["attendance_percentage"] < 80],
        key=lambda row: row["attendance_percentage"],
    )["items"]

    # department roll-up
    department_summary = []
    for name in system.departments:
        members = [row for row in employees if row["department"] == name]
        if not members:
            continue
        percentages = [row["attendance_percentage"] for row in directory if row["department"] == name]
        payroll_total = sum(
            paid[row["employee_id"]]["net_salary"]
            for row in members
            if row["employee_id"] in paid
        )
        if not payroll_total:
            payroll_total = sum(row["basic_salary"] for row in members)
        department_summary.append(
            {
                "department": name,
                "headcount": len(members),
                "payroll": money(payroll_total),
                "average_attendance": round(sum(percentages) / len(percentages), 1) if percentages else 0.0,
                "average_salary": money(sum(row["basic_salary"] for row in members) / len(members)),
            }
        )
    department_summary = insertion_sort(
        department_summary, key=lambda row: row["headcount"], descending=True
    )["items"]

    return {
        "generated_at": today().isoformat(),
        "headcount": len(employees),
        "departments": department_summary,
        "highest_paid": highest_paid,
        "lowest_paid": lowest_paid,
        "low_attendance": low_attendance,
        "directory": directory,
        "attendance": {
            "month": month,
            "label": month_label(month),
            "working_days": working_days_in_month(month),
            **month_totals,
            "marked": marked,
            "percentage": round(month_totals["Present"] / marked * 100, 1) if marked else 0.0,
        },
        "payroll": {
            "month": payroll_month,
            "label": month_label(payroll_month),
            "count": len(payroll_rows),
            "total_net": money(sum(row["net_salary"] for row in payroll_rows)),
            "total_deductions": money(sum(row["deductions"] for row in payroll_rows)),
            "total_allowances": money(sum(row["allowances"] for row in payroll_rows)),
            "average_net": money(
                sum(row["net_salary"] for row in payroll_rows) / len(payroll_rows)
            )
            if payroll_rows
            else 0.0,
        },
    }


def _csv(header: list[str], rows: list[list]) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(header)
    writer.writerows(rows)
    return buffer.getvalue()


def export_report(system, kind: str, month: str | None, export_dir: str | Path) -> dict:
    """Build a CSV report, save a copy under data/exports and return its text."""
    month = month or today().strftime("%Y-%m")
    export_path = Path(export_dir)
    export_path.mkdir(parents=True, exist_ok=True)

    if kind == "employees":
        header = ["Employee ID", "Name", "Department", "Designation", "Email", "Phone", "Join Date", "Basic Salary", "Status"]
        rows = [
            [
                row["employee_id"],
                row["name"],
                row["department"],
                row["designation"],
                row["email"],
                row["phone"],
                row["join_date"],
                row["basic_salary"],
                row["status"],
            ]
            for row in system.employee_records()
        ]
        filename = "employee_directory.csv"
    elif kind == "attendance":
        report = system.attendance_month(month)
        header = ["Employee ID", "Name", "Department", "Present", "Absent", "Leave", "Marked Days", "Attendance %"]
        rows = [
            [
                row["employee_id"],
                row["name"],
                row["department"],
                row["present"],
                row["absent"],
                row["leave"],
                row["total"],
                row["percentage"],
            ]
            for row in report["rows"]
        ]
        filename = f"attendance_{month}.csv"
    elif kind == "payroll":
        report = system.payroll_month(month)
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
        ]
        rows = [
            [
                row["record_id"],
                row["employee_id"],
                row["employee_name"],
                row["department"],
                row["month"],
                row["basic_salary"],
                row["working_days"],
                row["present_days"],
                row["absent_days"],
                row["leave_days"],
                row["daily_salary"],
                row["allowances"],
                row["bonus"],
                row["deductions"],
                row["net_salary"],
                row["generated_at"],
            ]
            for row in report["records"]
        ]
        filename = f"payroll_{month}.csv"
    else:
        raise ValueError("Unknown report type. Use employees, attendance or payroll.")

    content = _csv(header, rows)
    (export_path / filename).write_text(content, encoding="utf-8")
    return {
        "filename": filename,
        "content": content,
        "rows": len(rows),
        "path": str(export_path / filename),
    }
