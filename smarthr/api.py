"""REST API for SmartHR."""

from __future__ import annotations

from pathlib import Path

from flask import Blueprint, Response, jsonify, request

from .hr_system import HRSystem
from .reports import build_report_summary, export_report
from .utils import today_str
from .validation import DomainError


def create_api(system: HRSystem, export_dir: str | Path) -> Blueprint:
    bp = Blueprint("api", __name__, url_prefix="/api")

    # ------------------------------------------------------------- overview
    @bp.get("/health")
    def health():
        return jsonify({"status": "ok", "employees": len(system.employees)})

    @bp.get("/bootstrap")
    def bootstrap():
        overview = system.dashboard()
        return jsonify(
            {
                "today": today_str(),
                "departments": system.departments,
                "months": system.payroll_months(),
                "latest_payroll_month": system.latest_payroll_month(),
                "structure_stats": overview["structure_stats"],
                "undoable": overview["undoable"],
            }
        )

    @bp.get("/dashboard")
    def dashboard():
        return jsonify(system.dashboard())

    # ------------------------------------------------------------ employees
    @bp.get("/employees")
    def list_employees():
        return jsonify(
            system.list_employees(
                search=request.args.get("search", ""),
                sort=request.args.get("sort", "id"),
                direction=request.args.get("direction", "asc"),
                department=request.args.get("department", "All"),
            )
        )

    @bp.post("/employees")
    def add_employee():
        payload = request.get_json(silent=True) or {}
        result = system.add_employee(payload)
        return jsonify(result), 201

    @bp.get("/employees/<employee_id>")
    def get_employee(employee_id):
        return jsonify(system.get_employee(employee_id))

    @bp.put("/employees/<employee_id>")
    def update_employee(employee_id):
        payload = request.get_json(silent=True) or {}
        return jsonify(system.update_employee(employee_id, payload))

    @bp.delete("/employees/<employee_id>")
    def delete_employee(employee_id):
        return jsonify(system.delete_employee(employee_id))

    # ----------------------------------------------------------- attendance
    @bp.get("/attendance")
    def attendance_day():
        return jsonify(system.attendance_day(request.args.get("date")))

    @bp.post("/attendance/mark")
    def mark_attendance():
        payload = request.get_json(silent=True) or {}
        result = system.mark_attendance(payload)
        return jsonify(
            {
                "message": f"{result['employee']['name']} marked {result['record']['status']} for {result['record']['date']}.",
                "record": result["record"],
            }
        )

    @bp.get("/attendance/month")
    def attendance_month():
        return jsonify(system.attendance_month(request.args.get("month")))

    @bp.post("/attendance/queue")
    def queue_attendance():
        payload = request.get_json(silent=True) or {}
        return jsonify(
            system.enqueue_attendance(payload.get("entries") or [], payload.get("date"))
        )

    @bp.post("/attendance/process")
    def process_queue():
        return jsonify(system.process_attendance_queue())

    @bp.delete("/attendance/queue")
    def clear_queue():
        return jsonify(system.clear_queue())

    # -------------------------------------------------------------- payroll
    @bp.get("/payroll")
    def payroll_month():
        return jsonify(system.payroll_month(request.args.get("month")))

    @bp.get("/payroll/preview")
    def payroll_preview():
        return jsonify(
            system.payroll_preview(
                request.args.get("employee_id", ""), request.args.get("month")
            )
        )

    @bp.post("/payroll/generate")
    def generate_payroll():
        return jsonify(system.generate_payroll(request.get_json(silent=True) or {}))

    @bp.post("/payroll/generate-all")
    def generate_payroll_all():
        return jsonify(system.generate_payroll_batch(request.get_json(silent=True) or {}))

    @bp.get("/payroll/ranking")
    def payroll_ranking():
        return jsonify(system.payroll_ranking(request.args.get("month")))

    # ------------------------------------------------------------- activity
    @bp.get("/activities")
    def activities():
        try:
            limit = int(request.args.get("limit", 60))
        except ValueError:
            limit = 60
        return jsonify(
            {
                "activities": system.activities(max(1, min(limit, 300))),
                "depth": len(system.history),
                "undoable": bool(system.history.peek() and system.history.peek().get("undoable")),
            }
        )

    @bp.post("/undo")
    def undo():
        return jsonify(system.undo_last())

    # -------------------------------------------------------------- reports
    @bp.get("/reports/summary")
    def reports_summary():
        return jsonify(build_report_summary(system))

    @bp.get("/reports/export")
    def reports_export():
        kind = request.args.get("type", "employees")
        month = request.args.get("month")
        report = export_report(system, kind, month, export_dir)
        return Response(
            report["content"],
            mimetype="text/csv",
            headers={
                "Content-Disposition": f'attachment; filename="{report["filename"]}"',
                "X-Report-Rows": str(report["rows"]),
            },
        )

    return bp


__all__ = ["create_api", "DomainError"]
