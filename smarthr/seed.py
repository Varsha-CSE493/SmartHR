"""Sample employees, three months of attendance and two months of payroll.

The dataset is generated relative to *today* so the dashboard always has
meaningful numbers, and it is written to data/*.json on first launch.
"""

from __future__ import annotations

import random
from datetime import date, datetime, timedelta

from .models import Employee
from .payroll_math import compute_payroll
from .utils import month_bounds, month_of, now_iso, recent_months, today, weekdays_between

SAMPLE_EMPLOYEES = [
    ("EMP001", "Aarav Sharma", "Engineering", "Senior Software Engineer", "aarav.sharma@smarthr.io", "+1 555 0142", "2019-04-15", 95000.0, 0.04),
    ("EMP002", "Priya Nair", "Engineering", "Frontend Developer", "priya.nair@smarthr.io", "+1 555 0173", "2021-07-01", 72000.0, 0.05),
    ("EMP003", "Daniel Okafor", "Engineering", "DevOps Engineer", "daniel.okafor@smarthr.io", "+1 555 0188", "2020-02-10", 88000.0, 0.04),
    ("EMP004", "Meera Iyer", "Finance", "Finance Manager", "meera.iyer@smarthr.io", "+1 555 0119", "2018-09-03", 105000.0, 0.03),
    ("EMP005", "Lucas Meyer", "Sales", "Account Executive", "lucas.meyer@smarthr.io", "+1 555 0164", "2022-01-17", 64000.0, 0.14),
    ("EMP006", "Sofia Rossi", "Marketing", "Content Strategist", "sofia.rossi@smarthr.io", "+1 555 0121", "2022-06-06", 58000.0, 0.07),
    ("EMP007", "Kenji Tanaka", "Operations", "Operations Lead", "kenji.tanaka@smarthr.io", "+1 555 0195", "2019-11-25", 76000.0, 0.05),
    ("EMP008", "Amara Bello", "Human Resources", "HR Business Partner", "amara.bello@smarthr.io", "+1 555 0136", "2021-03-08", 69000.0, 0.04),
    ("EMP009", "Ethan Brooks", "Customer Support", "Support Specialist", "ethan.brooks@smarthr.io", "+1 555 0157", "2023-02-13", 48000.0, 0.18),
    ("EMP010", "Isabel Garcia", "Design", "Product Designer", "isabel.garcia@smarthr.io", "+1 555 0182", "2021-10-04", 67000.0, 0.06),
    ("EMP011", "Noah Fischer", "Engineering", "Backend Developer", "noah.fischer@smarthr.io", "+1 555 0110", "2020-08-24", 82000.0, 0.05),
    ("EMP012", "Grace Kim", "Finance", "Payroll Analyst", "grace.kim@smarthr.io", "+1 555 0148", "2023-05-22", 61000.0, 0.06),
]

DEPARTMENTS = sorted({row[2] for row in SAMPLE_EMPLOYEES})


def _activity(entry_id, kind, title, detail, timestamp, undo):
    return {
        "id": entry_id,
        "type": kind,
        "title": title,
        "detail": detail,
        "timestamp": timestamp,
        "undoable": bool(undo),
        "undo": undo,
        "actor": "HR Admin",
    }


def build_seed_dataset() -> dict:
    """Return employees, attendance, payroll and activity history for seeding."""
    rng = random.Random(20261208)
    employees = [
        Employee(
            employee_id=eid,
            name=name,
            department=dept,
            designation=title,
            email=email,
            phone=phone,
            join_date=join,
            basic_salary=salary,
            status="Active",
            created_at=f"{join}T09:00:00",
        )
        for eid, name, dept, title, email, phone, join, salary, _ in SAMPLE_EMPLOYEES
    ]
    absence_rate = {row[0]: row[8] for row in SAMPLE_EMPLOYEES}

    current = today()
    months = recent_months(3)  # oldest -> newest
    attendance = []

    for month in months:
        first, last = month_bounds(month)
        end = min(last, current)
        if end < first:
            continue
        for day in weekdays_between(first, end):
            for employee in employees:
                roll = rng.random()
                rate = absence_rate[employee.employee_id]
                if roll < rate:
                    status = "Absent"
                elif roll < rate + 0.05:
                    status = "Leave"
                else:
                    status = "Present"
                attendance.append(
                    {
                        "employee_id": employee.employee_id,
                        "date": day.isoformat(),
                        "status": status,
                        "marked_at": f"{day.isoformat()}T09:{rng.randint(10, 55):02d}:00",
                    }
                )

    payroll = []
    payroll_months = [m for m in months if m != month_of(current)][-2:]
    for month in payroll_months:
        month_records = [r for r in attendance if r["date"].startswith(month)]
        for employee in employees:
            personal = [r for r in month_records if r["employee_id"] == employee.employee_id]
            record = compute_payroll(employee, month, personal, bonus=0.0)
            payroll.append(record.to_dict())

    # ------------------------------------------------------------- activities
    now = datetime.now()
    today_records = [r for r in attendance if r["date"] == current.isoformat()]
    activities = [
        _activity(
            "ACT-SEED-1",
            "employee_added",
            "Employee added",
            "EMP012 · Grace Kim joined Finance as Payroll Analyst",
            (now - timedelta(days=8)).replace(microsecond=0).isoformat(),
            {"op": "delete_employee", "payload": {"employee_id": "EMP012"}},
        ),
        _activity(
            "ACT-SEED-2",
            "payroll_generated",
            "Payroll generated",
            f"{len(employees)} salary slips generated for {payroll_months[0] if payroll_months else months[-1]}",
            (now - timedelta(days=5)).replace(microsecond=0).isoformat(),
            {
                "op": "delete_payroll_batch",
                "payload": {
                    "record_ids": [
                        r["record_id"] for r in payroll if r["month"] == (payroll_months[0] if payroll_months else "")
                    ]
                },
            },
        ),
        _activity(
            "ACT-SEED-3",
            "payroll_generated",
            "Payroll generated",
            f"{len(employees)} salary slips generated for {payroll_months[-1] if payroll_months else months[-1]}",
            (now - timedelta(days=2)).replace(microsecond=0).isoformat(),
            {
                "op": "delete_payroll_batch",
                "payload": {
                    "record_ids": [
                        r["record_id"] for r in payroll if r["month"] == (payroll_months[-1] if payroll_months else "")
                    ]
                },
            },
        ),
        _activity(
            "ACT-SEED-4",
            "attendance_marked",
            "Attendance marked",
            f"{len(today_records)} employees marked for {current.isoformat()}",
            now.replace(hour=9, minute=12, second=0, microsecond=0).isoformat(),
            {
                "op": "delete_attendance_bulk",
                "payload": {
                    "records": [
                        {"employee_id": r["employee_id"], "date": r["date"]} for r in today_records
                    ]
                },
            },
        ),
    ]

    return {
        "employees": [e.to_dict() for e in employees],
        "attendance": attendance,
        "payroll": payroll,
        "activities": activities,
        "queue": [],
        "seeded_at": now_iso(),
    }
