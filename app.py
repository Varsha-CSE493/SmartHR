"""SmartHR – Employee Payroll & Attendance Management System.

Run with:
    python app.py            # http://127.0.0.1:5000
    python app.py --port 8000
"""

from __future__ import annotations

import argparse
from pathlib import Path

from flask import Flask, jsonify, render_template, request

from smarthr.api import create_api
from smarthr.hr_system import HRSystem
from smarthr.validation import DomainError, ValidationError

BASE_DIR = Path(__file__).resolve().parent


def create_app(data_dir: str | Path | None = None) -> Flask:
    app = Flask(__name__, static_folder="static", template_folder="templates")
    app.json.sort_keys = False

    data_path = Path(data_dir) if data_dir else BASE_DIR / "data"
    system = HRSystem(data_path)
    app.extensions["smarthr"] = system
    app.register_blueprint(create_api(system, data_path / "exports"))

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.errorhandler(ValidationError)
    def handle_validation(error: ValidationError):
        return jsonify({"message": error.message, "fields": error.fields}), 422

    @app.errorhandler(DomainError)
    def handle_domain(error: DomainError):
        return jsonify({"message": error.message or str(error)}), error.status_code

    @app.errorhandler(404)
    def handle_not_found(error):
        if request.path.startswith("/api/"):
            return jsonify({"message": "Resource not found."}), 404
        return render_template("index.html")

    @app.errorhandler(405)
    def handle_method(error):
        return jsonify({"message": "Method not allowed for this endpoint."}), 405

    @app.errorhandler(Exception)
    def handle_unexpected(error):
        if app.config.get("TESTING"):
            raise error
        return jsonify({"message": f"Unexpected server error: {error}"}), 500

    return app


def main() -> None:
    parser = argparse.ArgumentParser(description="SmartHR web application")
    parser.add_argument("--port", type=int, default=5000, help="Port to listen on (default 5000)")
    parser.add_argument("--host", default="127.0.0.1", help="Bind address (default 127.0.0.1)")
    parser.add_argument("--data-dir", default=None, help="Directory used for JSON storage")
    args = parser.parse_args()

    app = create_app(args.data_dir)
    print("=" * 62)
    print("  SmartHR – Employee Payroll & Attendance Management System")
    print(f"  Dashboard: http://{args.host}:{args.port}")
    print(f"  Data dir : {Path(args.data_dir) if args.data_dir else BASE_DIR / 'data'}")
    print("=" * 62)
    app.run(host=args.host, port=args.port, debug=False, threaded=True)


app = create_app()

if __name__ == "__main__":
    main()
