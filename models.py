"""Domain models.  Employees are objects inside the linked list; payroll records
are objects inside the dynamic array."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field


@dataclass
class Employee:
    employee_id: str
    name: str
    department: str
    designation: str
    email: str = ""
    phone: str = ""
    join_date: str = ""
    basic_salary: float = 0.0
    status: str = "Active"
    created_at: str = ""

    def to_dict(self) -> dict:
        data = asdict(self)
        data["basic_salary"] = round(float(self.basic_salary), 2)
        return data

    @classmethod
    def from_dict(cls, data: dict) -> "Employee":
        return cls(
            employee_id=str(data.get("employee_id", "")),
            name=str(data.get("name", "")),
            department=str(data.get("department", "")),
            designation=str(data.get("designation", "")),
            email=str(data.get("email") or ""),
            phone=str(data.get("phone") or ""),
            join_date=str(data.get("join_date") or ""),
            basic_salary=float(data.get("basic_salary") or 0),
            status=str(data.get("status") or "Active"),
            created_at=str(data.get("created_at") or ""),
        )


@dataclass
class PayrollRecord:
    record_id: str
    employee_id: str
    employee_name: str
    department: str
    month: str
    basic_salary: float
    working_days: int
    present_days: int
    absent_days: int
    leave_days: int
    daily_salary: float
    deductions: float
    allowances: float
    bonus: float
    net_salary: float
    generated_at: str = ""

    def to_dict(self) -> dict:
        data = asdict(self)
        for key in (
            "basic_salary",
            "daily_salary",
            "deductions",
            "allowances",
            "bonus",
            "net_salary",
        ):
            data[key] = round(float(data[key]), 2)
        return data

    @classmethod
    def from_dict(cls, data: dict) -> "PayrollRecord":
        return cls(
            record_id=str(data.get("record_id", "")),
            employee_id=str(data.get("employee_id", "")),
            employee_name=str(data.get("employee_name", "")),
            department=str(data.get("department", "")),
            month=str(data.get("month", "")),
            basic_salary=float(data.get("basic_salary") or 0),
            working_days=int(data.get("working_days") or 0),
            present_days=int(data.get("present_days") or 0),
            absent_days=int(data.get("absent_days") or 0),
            leave_days=int(data.get("leave_days") or 0),
            daily_salary=float(data.get("daily_salary") or 0),
            deductions=float(data.get("deductions") or 0),
            allowances=float(data.get("allowances") or 0),
            bonus=float(data.get("bonus") or 0),
            net_salary=float(data.get("net_salary") or 0),
            generated_at=str(data.get("generated_at") or ""),
        )
