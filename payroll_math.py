"""Payroll arithmetic kept in one place so the UI preview and the stored record
always agree.

Net Salary = Basic Salary + Allowances + Bonus - Deductions
Deduction  = (Basic Salary / Working Days) x Absent Days
Working days = Monday-Friday days in the payroll month.
"""

from __future__ import annotations

from .models import Employee, PayrollRecord
from .utils import money, now_iso, working_days_in_month


def attendance_counts(records) -> dict:
    counts = {"Present": 0, "Absent": 0, "Leave": 0}
    for record in records:
        status = record.get("status")
        if status in counts:
            counts[status] += 1
    return counts


def compute_payroll(
    employee: Employee,
    month: str,
    month_records,
    allowances: float | None = None,
    bonus: float = 0.0,
) -> PayrollRecord:
    working_days = working_days_in_month(month) or 1
    counts = attendance_counts(month_records)
    basic = round(float(employee.basic_salary), 2)
    daily_salary = basic / working_days
    deductions = money(daily_salary * counts["Absent"])

    if allowances is None:
        allowances = round(basic * 0.10, 2)  # default housing + transport allowance
    allowances = money(allowances)
    bonus = money(bonus)

    net_salary = money(basic + allowances + bonus - deductions)
    return PayrollRecord(
        record_id=f"PAY-{month}-{employee.employee_id}",
        employee_id=employee.employee_id,
        employee_name=employee.name,
        department=employee.department,
        month=month,
        basic_salary=basic,
        working_days=working_days,
        present_days=counts["Present"],
        absent_days=counts["Absent"],
        leave_days=counts["Leave"],
        daily_salary=money(daily_salary),
        deductions=deductions,
        allowances=allowances,
        bonus=bonus,
        net_salary=net_salary,
        generated_at=now_iso(),
    )
