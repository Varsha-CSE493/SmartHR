"""Small date / formatting helpers shared by the services."""

from __future__ import annotations

import calendar
from datetime import date, datetime, timedelta


def today() -> date:
    return date.today()


def today_str() -> str:
    return date.today().isoformat()


def now_iso() -> str:
    return datetime.now().replace(microsecond=0).isoformat()


def parse_date(value: str) -> date:
    return datetime.strptime(value, "%Y-%m-%d").date()


def month_of(day: date) -> str:
    return day.strftime("%Y-%m")


def month_label(month: str) -> str:
    parsed = datetime.strptime(month, "%Y-%m")
    return parsed.strftime("%b %Y")


def month_bounds(month: str) -> tuple[date, date]:
    parsed = datetime.strptime(month, "%Y-%m")
    last_day = calendar.monthrange(parsed.year, parsed.month)[1]
    return parsed.date().replace(day=1), parsed.date().replace(day=last_day)


def working_days_in_month(month: str) -> int:
    """Count Monday-Friday days in the month (the payable working days)."""
    first, last = month_bounds(month)
    count = 0
    cursor = first
    while cursor <= last:
        if cursor.weekday() < 5:
            count += 1
        cursor += timedelta(days=1)
    return count


def weekdays_between(start: date, end: date) -> list[date]:
    days = []
    cursor = start
    while cursor <= end:
        if cursor.weekday() < 5:
            days.append(cursor)
        cursor += timedelta(days=1)
    return days


def recent_months(count: int, end_month: str | None = None) -> list[str]:
    current = datetime.strptime(end_month or month_of(today()), "%Y-%m")
    months = []
    for _ in range(count):
        months.append(current.strftime("%Y-%m"))
        current = (current.replace(day=1) - timedelta(days=1)).replace(day=1)
    return list(reversed(months))


def money(value: float) -> float:
    return round(float(value) + 1e-9, 2)


def format_money(value: float) -> str:
    return f"{value:,.2f}"
