"""Input validation with clear, field-level error messages."""

from __future__ import annotations

import re
from datetime import date

ID_PATTERN = re.compile(r"^[A-Z0-9][A-Z0-9_-]{1,15}$")
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")
PHONE_PATTERN = re.compile(r"^[0-9+\-()\s]{7,20}$")
NAME_PATTERN = re.compile(r"^[A-Za-z][A-Za-z .'\-]{1,59}$")

ATTENDANCE_STATUSES = ("Present", "Absent", "Leave")
EMPLOYEE_STATUSES = ("Active", "Inactive")
MAX_SALARY = 10_000_000.0


class ValidationError(ValueError):
    """Raised when submitted data fails validation."""

    def __init__(self, message: str, fields: dict | None = None):
        super().__init__(message)
        self.message = message
        self.fields = fields or {}


class DomainError(ValueError):
    """Raised for business-rule failures (duplicates, missing records, ...)."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _require(payload: dict, key: str, label: str) -> str:
    raw = payload.get(key)
    if raw is None:
        return ""
    return str(raw).strip()


def validate_employee(payload: dict, partial: bool = False) -> dict:
    """Validate and normalise an employee payload.

    ``partial=True`` is used for updates: only the supplied fields are checked.
    """
    fields: dict[str, str] = {}
    cleaned: dict = {}

    def has(key: str) -> bool:
        return key in payload and payload.get(key) not in (None, "")

    # ------------------------------------------------------------------- id
    if not partial or has("employee_id"):
        employee_id = _require(payload, "employee_id", "Employee ID").upper()
        if not employee_id:
            fields["employee_id"] = "Employee ID is required."
        elif not ID_PATTERN.match(employee_id):
            fields["employee_id"] = "Use 2-16 characters: letters, numbers, - or _ (e.g. EMP013)."
        else:
            cleaned["employee_id"] = employee_id

    # ----------------------------------------------------------------- name
    if not partial or has("name"):
        name = " ".join(_require(payload, "name", "Name").split())
        if not name:
            fields["name"] = "Full name is required."
        elif not NAME_PATTERN.match(name):
            fields["name"] = "Name must be 2-60 letters (spaces, . ' - allowed)."
        else:
            cleaned["name"] = name

    # ----------------------------------------------------------- department
    if not partial or has("department"):
        department = _require(payload, "department", "Department")
        if not department:
            fields["department"] = "Department is required."
        elif len(department) > 40:
            fields["department"] = "Department must be 40 characters or fewer."
        else:
            cleaned["department"] = department

    # ---------------------------------------------------------- designation
    if not partial or has("designation"):
        designation = _require(payload, "designation", "Designation")
        if not designation:
            fields["designation"] = "Job title is required."
        elif len(designation) > 60:
            fields["designation"] = "Job title must be 60 characters or fewer."
        else:
            cleaned["designation"] = designation

    # ---------------------------------------------------------------- email
    if has("email"):
        email = _require(payload, "email", "Email")
        if not EMAIL_PATTERN.match(email):
            fields["email"] = "Enter a valid email address."
        else:
            cleaned["email"] = email.lower()
    elif not partial:
        cleaned["email"] = ""

    # ---------------------------------------------------------------- phone
    if has("phone"):
        phone = _require(payload, "phone", "Phone")
        if not PHONE_PATTERN.match(phone):
            fields["phone"] = "Phone must be 7-20 digits ( + - ( ) allowed )."
        else:
            cleaned["phone"] = phone
    elif not partial:
        cleaned["phone"] = ""

    # ------------------------------------------------------------ join date
    if has("join_date"):
        join_date = _require(payload, "join_date", "Join date")
        try:
            parsed = date.fromisoformat(join_date)
        except ValueError:
            fields["join_date"] = "Join date must be a valid date (YYYY-MM-DD)."
        else:
            if parsed > date.today():
                fields["join_date"] = "Join date cannot be in the future."
            else:
                cleaned["join_date"] = parsed.isoformat()
    elif not partial:
        cleaned["join_date"] = date.today().isoformat()

    # -------------------------------------------------------------- salary
    if not partial or has("basic_salary"):
        raw_salary = payload.get("basic_salary")
        if raw_salary in (None, ""):
            fields["basic_salary"] = "Basic salary is required."
        else:
            try:
                salary = float(str(raw_salary).replace(",", "").strip())
            except (TypeError, ValueError):
                fields["basic_salary"] = "Basic salary must be a number."
            else:
                if salary != salary or salary in (float("inf"), float("-inf")):
                    fields["basic_salary"] = "Basic salary must be a finite number."
                elif salary <= 0:
                    fields["basic_salary"] = "Basic salary must be greater than 0."
                elif salary > MAX_SALARY:
                    fields["basic_salary"] = "Basic salary must be below 10,000,000."
                else:
                    cleaned["basic_salary"] = round(salary, 2)

    # -------------------------------------------------------------- status
    if has("status"):
        status = _require(payload, "status", "Status").title()
        if status not in EMPLOYEE_STATUSES:
            fields["status"] = "Status must be Active or Inactive."
        else:
            cleaned["status"] = status
    elif not partial:
        cleaned["status"] = "Active"

    if fields:
        first = next(iter(fields.values()))
        raise ValidationError(first, fields)
    return cleaned


def validate_attendance(payload: dict) -> dict:
    fields: dict[str, str] = {}
    employee_id = _require(payload, "employee_id", "Employee").upper()
    if not employee_id:
        fields["employee_id"] = "Select an employee."

    raw_date = _require(payload, "date", "Date")
    if not raw_date:
        fields["date"] = "Attendance date is required."
        parsed_date = None
    else:
        try:
            parsed_date = date.fromisoformat(raw_date)
        except ValueError:
            fields["date"] = "Date must be in YYYY-MM-DD format."
            parsed_date = None
        else:
            if parsed_date > date.today():
                fields["date"] = "Attendance cannot be marked for a future date."

    status = _require(payload, "status", "Status").title()
    if status not in ATTENDANCE_STATUSES:
        fields["status"] = "Status must be Present, Absent or Leave."

    if fields:
        raise ValidationError(next(iter(fields.values())), fields)
    return {"employee_id": employee_id, "date": parsed_date.isoformat(), "status": status}


def validate_month(value: str | None) -> str:
    if not value:
        return date.today().strftime("%Y-%m")
    try:
        parsed = date.fromisoformat(f"{value}-01")
    except ValueError:
        raise ValidationError("Month must use the YYYY-MM format.")
    return parsed.strftime("%Y-%m")


def validate_amount(value, label: str, allow_zero: bool = True, maximum: float = 5_000_000.0) -> float:
    try:
        amount = float(str(value if value not in (None, "") else 0).replace(",", "").strip())
    except (TypeError, ValueError):
        raise ValidationError(f"{label} must be a number.")
    if amount < 0:
        raise ValidationError(f"{label} cannot be negative.")
    if not allow_zero and amount == 0:
        raise ValidationError(f"{label} must be greater than 0.")
    if amount > maximum:
        raise ValidationError(f"{label} is unrealistically high.")
    return round(amount, 2)
