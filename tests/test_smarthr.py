"""SmartHR test cases.

Run with:
    py -3 -m unittest discover -s tests -t . -v
"""

from __future__ import annotations

import csv
import io
import tempfile
import unittest
from pathlib import Path

from app import create_app
from smarthr.ds.array_ds import DynamicArray
from smarthr.ds.linked_list import SinglyLinkedList
from smarthr.ds.queue_ds import Queue
from smarthr.ds.searching import binary_search, linear_search
from smarthr.ds.sorting import bubble_sort, insertion_sort
from smarthr.ds.stack_ds import Stack
from smarthr.hr_system import HRSystem
from smarthr.utils import working_days_in_month
from smarthr.validation import DomainError, ValidationError


# --------------------------------------------------------------------- structures
class LinkedListTests(unittest.TestCase):
    def test_append_traverse_and_find(self):
        linked = SinglyLinkedList()
        for value in (10, 20, 30):
            linked.append(value)
        self.assertEqual(linked.to_list(), [10, 20, 30])
        self.assertEqual(len(linked), 3)
        item, index, comparisons = linked.find(lambda value: value == 20)
        self.assertEqual((item, index, comparisons), (20, 1, 2))

    def test_insert_and_delete_by_pointer(self):
        linked = SinglyLinkedList()
        for value in ("A", "B", "D"):
            linked.append(value)
        linked.insert_at(2, "C")
        self.assertEqual(linked.to_list(), ["A", "B", "C", "D"])
        removed, index, comparisons = linked.delete_by(lambda value: value == "B")
        self.assertEqual((removed, index, comparisons), ("B", 1, 2))
        self.assertEqual(linked.to_list(), ["A", "C", "D"])
        self.assertEqual(len(linked), 3)

    def test_delete_missing_returns_none(self):
        linked = SinglyLinkedList()
        linked.append("A")
        removed, index, _ = linked.delete_by(lambda value: value == "Z")
        self.assertIsNone(removed)
        self.assertEqual(index, -1)
        self.assertEqual(linked.to_list(), ["A"])


class QueueTests(unittest.TestCase):
    def test_fifo_order(self):
        queue = Queue()
        queue.enqueue("first")
        queue.enqueue("second")
        queue.enqueue("third")
        self.assertEqual(len(queue), 3)
        self.assertEqual(queue.dequeue(), "first")
        self.assertEqual(queue.dequeue(), "second")
        self.assertEqual(queue.peek(), "third")
        self.assertEqual(len(queue), 1)

    def test_dequeue_empty_raises(self):
        queue = Queue()
        with self.assertRaises(IndexError):
            queue.dequeue()


class StackTests(unittest.TestCase):
    def test_lifo_order(self):
        stack = Stack()
        stack.push("a")
        stack.push("b")
        stack.push("c")
        self.assertEqual(stack.peek(), "c")
        self.assertEqual(stack.pop(), "c")
        self.assertEqual(stack.pop(), "b")
        self.assertEqual(len(stack), 1)

    def test_limit_drops_oldest(self):
        stack = Stack(limit=3)
        for value in range(5):
            stack.push(value)
        self.assertEqual(stack.to_list(), [2, 3, 4])


class DynamicArrayTests(unittest.TestCase):
    def test_growth_preserves_values(self):
        array = DynamicArray(capacity=2)
        for value in range(5):
            array.append(value)
        self.assertEqual(array.to_list(), [0, 1, 2, 3, 4])
        self.assertEqual(array.capacity, 8)
        self.assertEqual(array.growths, 2)

    def test_insert_and_remove_shift_elements(self):
        array = DynamicArray(capacity=4)
        array.extend(["a", "c", "d"])
        array.insert_at(1, "b")
        self.assertEqual(array.to_list(), ["a", "b", "c", "d"])
        removed = array.remove_at(2)
        self.assertEqual(removed, "c")
        self.assertEqual(array.to_list(), ["a", "b", "d"])

    def test_remove_where(self):
        array = DynamicArray()
        array.extend([{"id": 1}, {"id": 2}])
        removed = array.remove_where(lambda row: row["id"] == 2)
        self.assertEqual(removed, {"id": 2})
        self.assertEqual(len(array), 1)


class SortingTests(unittest.TestCase):
    def test_bubble_sort_salary_descending(self):
        rows = [
            {"id": "A", "salary": 500},
            {"id": "B", "salary": 900},
            {"id": "C", "salary": 700},
        ]
        result = bubble_sort(rows, key=lambda row: row["salary"], descending=True)
        self.assertEqual([row["id"] for row in result["items"]], ["B", "C", "A"])
        self.assertGreater(result["comparisons"], 0)
        self.assertGreater(result["swaps"], 0)

    def test_insertion_sort_ids_ascending(self):
        rows = [{"id": "C"}, {"id": "A"}, {"id": "B"}]
        result = insertion_sort(rows, key=lambda row: row["id"])
        self.assertEqual([row["id"] for row in result["items"]], ["A", "B", "C"])

    def test_already_sorted_bubble_exits_early(self):
        rows = [{"salary": 1}, {"salary": 2}, {"salary": 3}]
        result = bubble_sort(rows, key=lambda row: row["salary"])
        self.assertEqual(result["swaps"], 0)
        self.assertEqual(result["passes"], 1)


class SearchingTests(unittest.TestCase):
    def test_linear_search_counts_comparisons(self):
        rows = [{"id": "EMP001"}, {"id": "EMP002"}, {"id": "EMP003"}]
        result = linear_search(rows, "EMP002", key=lambda row: row["id"])
        self.assertTrue(result["found"])
        self.assertEqual(result["index"], 1)
        self.assertEqual(result["comparisons"], 2)

    def test_linear_search_missing(self):
        rows = [{"id": "EMP001"}]
        result = linear_search(rows, "EMP999", key=lambda row: row["id"])
        self.assertFalse(result["found"])
        self.assertEqual(result["comparisons"], 1)

    def test_binary_search_sorted_ids(self):
        rows = [{"id": f"EMP{index:03d}"} for index in range(1, 13)]
        result = binary_search(rows, "EMP010", key=lambda row: row["id"])
        self.assertTrue(result["found"])
        self.assertEqual(result["item"]["id"], "EMP010")
        self.assertLessEqual(result["comparisons"], 4)


# --------------------------------------------------------------------- services
class SystemTestCase(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.data_dir = Path(self.temp.name) / "data"
        self.system = HRSystem(self.data_dir)

    def tearDown(self):
        self.temp.cleanup()

    def month_with_attendance(self) -> str:
        dates = [record["date"] for record in self.system.attendance]
        return max(dates)[:7]


class PersistenceTests(SystemTestCase):
    def test_seed_creates_twelve_employees(self):
        self.assertEqual(len(self.system.employees), 12)
        self.assertTrue((self.data_dir / "employees.json").exists())

    def test_changes_survive_restart(self):
        self.system.add_employee(
            {
                "employee_id": "EMP900",
                "name": "Test Person",
                "department": "Engineering",
                "designation": "QA Engineer",
                "basic_salary": 55000,
            }
        )
        reloaded = HRSystem(self.data_dir)
        employee, _, _ = reloaded.employees.find(lambda emp: emp.employee_id == "EMP900")
        self.assertIsNotNone(employee)
        self.assertEqual(employee.name, "Test Person")

    def test_payroll_array_persists(self):
        month = self.month_with_attendance()
        self.system.generate_payroll({"employee_id": "EMP001", "month": month, "bonus": 100})
        reloaded = HRSystem(self.data_dir)
        self.assertGreaterEqual(len(reloaded.payroll), 1)


class EmployeeValidationTests(SystemTestCase):
    def test_duplicate_id_is_rejected(self):
        with self.assertRaises(DomainError) as context:
            self.system.add_employee(
                {
                    "employee_id": "EMP001",
                    "name": "Copy Cat",
                    "department": "Sales",
                    "designation": "Rep",
                    "basic_salary": 1000,
                }
            )
        self.assertIn("already exists", context.exception.message)

    def test_invalid_salary_is_rejected(self):
        with self.assertRaises(ValidationError) as context:
            self.system.add_employee(
                {
                    "employee_id": "EMP901",
                    "name": "Low Pay",
                    "department": "Sales",
                    "designation": "Rep",
                    "basic_salary": -5,
                }
            )
        self.assertIn("basic_salary", context.exception.fields)

    def test_invalid_name_is_rejected(self):
        with self.assertRaises(ValidationError):
            self.system.add_employee(
                {
                    "employee_id": "EMP902",
                    "name": "X",
                    "department": "Sales",
                    "designation": "Rep",
                    "basic_salary": 1000,
                }
            )

    def test_update_and_delete(self):
        self.system.update_employee("EMP002", {"designation": "Lead Engineer"})
        employee, _, _ = self.system.require_employee("EMP002")
        self.assertEqual(employee.designation, "Lead Engineer")

        self.system.delete_employee("EMP002")
        with self.assertRaises(DomainError):
            self.system.require_employee("EMP002")

    def test_cannot_change_employee_id(self):
        with self.assertRaises(DomainError):
            self.system.update_employee("EMP002", {"employee_id": "EMP777"})


class AttendanceTests(SystemTestCase):
    def test_mark_and_read_attendance(self):
        date = "2026-01-05"
        self.system.mark_attendance(
            {"employee_id": "EMP001", "date": date, "status": "Present"}
        )
        day = self.system.attendance_day(date)
        row = next(item for item in day["employees"] if item["employee_id"] == "EMP001")
        self.assertEqual(row["status"], "Present")

    def test_future_date_is_rejected(self):
        with self.assertRaises(ValidationError):
            self.system.mark_attendance(
                {"employee_id": "EMP001", "date": "2999-01-01", "status": "Present"}
            )

    def test_queue_processes_in_fifo_order(self):
        date = "2026-01-06"
        self.system.enqueue_attendance(
            [
                {"employee_id": "EMP001", "status": "Present"},
                {"employee_id": "EMP002", "status": "Absent"},
                {"employee_id": "EMP003", "status": "Leave"},
            ],
            date,
        )
        self.assertEqual(len(self.system.pending), 3)
        result = self.system.process_attendance_queue()
        self.assertEqual(
            [item["employee_id"] for item in result["processed"]],
            ["EMP001", "EMP002", "EMP003"],
        )
        self.assertEqual(len(self.system.pending), 0)

    def test_process_empty_queue_raises(self):
        with self.assertRaises(DomainError):
            self.system.process_attendance_queue()

    def test_attendance_percentage(self):
        stats = self.system._attendance_stats(
            [
                {"status": "Present"},
                {"status": "Present"},
                {"status": "Absent"},
                {"status": "Leave"},
            ]
        )
        self.assertEqual(stats["percentage"], 50.0)
        self.assertEqual(stats["total"], 4)


class PayrollTests(SystemTestCase):
    def test_net_salary_formula(self):
        month = self.month_with_attendance()
        preview = self.system.payroll_preview("EMP001", month)
        working_days = working_days_in_month(month)
        expected_deduction = round(
            preview["basic_salary"] / working_days * preview["absent_days"], 2
        )
        self.assertAlmostEqual(preview["deductions"], expected_deduction, places=2)
        self.assertAlmostEqual(
            preview["net_salary"],
            round(
                preview["basic_salary"]
                + preview["allowances"]
                + preview["bonus"]
                - preview["deductions"],
                2,
            ),
            places=2,
        )

    def test_generate_slip_and_deduplicate_month(self):
        month = self.month_with_attendance()
        self.system.generate_payroll(
            {"employee_id": "EMP003", "month": month, "allowances": 500, "bonus": 250}
        )
        self.system.generate_payroll(
            {"employee_id": "EMP003", "month": month, "allowances": 800, "bonus": 250}
        )
        rows = [row for row in self.system.payroll if row.employee_id == "EMP003" and row.month == month]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0].allowances, 800)

    def test_batch_payroll_and_ranking(self):
        month = self.month_with_attendance()
        result = self.system.generate_payroll_batch({"month": month, "allowance_rate": 10})
        self.assertEqual(result["count"], 12)
        ranking = self.system.payroll_ranking(month)
        salaries = [row["net_salary"] for row in ranking["records"]]
        self.assertEqual(salaries, sorted(salaries, reverse=True))

    def test_negative_bonus_rejected(self):
        with self.assertRaises(ValidationError):
            self.system.generate_payroll(
                {"employee_id": "EMP001", "month": self.month_with_attendance(), "bonus": -10}
            )


class UndoTests(SystemTestCase):
    def test_undo_add_employee(self):
        self.system.add_employee(
            {
                "employee_id": "EMP950",
                "name": "Undo Me",
                "department": "Design",
                "designation": "Intern",
                "basic_salary": 30000,
            }
        )
        self.system.undo_last()
        employee, _, _ = self.system.employees.find(lambda emp: emp.employee_id == "EMP950")
        self.assertIsNone(employee)

    def test_undo_delete_restores_attendance_and_payroll(self):
        before_attendance = len(self.system.attendance)
        before_payroll = len(self.system.payroll)
        self.system.delete_employee("EMP001")
        self.assertLess(len(self.system.attendance), before_attendance)
        self.system.undo_last()
        self.assertEqual(len(self.system.attendance), before_attendance)
        self.assertEqual(len(self.system.payroll), before_payroll)
        employee, _, _ = self.system.require_employee("EMP001")
        self.assertEqual(employee.name, "Aarav Sharma")

    def test_undo_update_restores_previous_value(self):
        self.system.update_employee("EMP004", {"designation": "Chief Finance Officer"})
        self.system.undo_last()
        employee, _, _ = self.system.require_employee("EMP004")
        self.assertEqual(employee.designation, "Finance Manager")

    def test_undo_attendance(self):
        date = "2026-01-07"
        self.system.mark_attendance({"employee_id": "EMP005", "date": date, "status": "Absent"})
        self.system.undo_last()
        day = self.system.attendance_day(date)
        row = next(item for item in day["employees"] if item["employee_id"] == "EMP005")
        self.assertEqual(row["status"], "Unmarked")


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.app = create_app(Path(self.temp.name) / "data")
        self.app.config["TESTING"] = True
        self.client = self.app.test_client()

    def tearDown(self):
        self.temp.cleanup()

    def test_dashboard_payload(self):
        response = self.client.get("/api/dashboard")
        self.assertEqual(response.status_code, 200)
        payload = response.get_json()
        self.assertEqual(payload["kpis"]["total_employees"], 12)
        self.assertEqual(len(payload["payroll_trend"]), 6)

    def test_employee_crud_cycle(self):
        created = self.client.post(
            "/api/employees",
            json={
                "employee_id": "EMP800",
                "name": "Nina Patel",
                "department": "Marketing",
                "designation": "Brand Manager",
                "basic_salary": 72000,
                "email": "nina.patel@smarthr.io",
            },
        )
        self.assertEqual(created.status_code, 201)

        duplicate = self.client.post(
            "/api/employees",
            json={
                "employee_id": "EMP800",
                "name": "Duplicate",
                "department": "Marketing",
                "designation": "Analyst",
                "basic_salary": 50000,
            },
        )
        self.assertEqual(duplicate.status_code, 409)

        updated = self.client.put("/api/employees/EMP800", json={"basic_salary": 75000})
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.get_json()["employee"]["basic_salary"], 75000)

        deleted = self.client.delete("/api/employees/EMP800")
        self.assertEqual(deleted.status_code, 200)
        self.assertEqual(self.client.get("/api/employees/EMP800").status_code, 404)

    def test_validation_returns_field_errors(self):
        response = self.client.post(
            "/api/employees",
            json={
                "employee_id": "EMP801",
                "name": "Valid Name",
                "department": "Sales",
                "designation": "Rep",
                "basic_salary": 0,
            },
        )
        self.assertEqual(response.status_code, 422)
        self.assertIn("basic_salary", response.get_json()["fields"])

    def test_attendance_and_queue_endpoints(self):
        mark = self.client.post(
            "/api/attendance/mark",
            json={"employee_id": "EMP002", "date": "2026-01-08", "status": "Leave"},
        )
        self.assertEqual(mark.status_code, 200)

        queued = self.client.post(
            "/api/attendance/queue",
            json={
                "date": "2026-01-09",
                "entries": [
                    {"employee_id": "EMP001", "status": "Present"},
                    {"employee_id": "EMP002", "status": "Present"},
                ],
            },
        )
        self.assertEqual(queued.status_code, 200)
        self.assertEqual(len(queued.get_json()["queue"]), 2)

        processed = self.client.post("/api/attendance/process")
        self.assertEqual(processed.status_code, 200)
        self.assertEqual(processed.get_json()["count"], 2)

    def test_payroll_endpoints(self):
        month = self.client.get("/api/payroll").get_json()["month"]
        generated = self.client.post(
            "/api/payroll/generate-all", json={"month": month, "allowance_rate": 10, "bonus": 0}
        )
        self.assertEqual(generated.status_code, 200)
        self.assertEqual(generated.get_json()["count"], 12)

        payroll = self.client.get(f"/api/payroll?month={month}").get_json()
        self.assertEqual(payroll["count"], 12)
        self.assertGreater(payroll["totals"]["net"], 0)

        ranking = self.client.get(f"/api/payroll/ranking?month={month}").get_json()
        self.assertEqual(ranking["algorithm"], "Bubble Sort")

    def test_csv_export(self):
        response = self.client.get("/api/reports/export?type=employees")
        self.assertEqual(response.status_code, 200)
        self.assertIn("text/csv", response.headers["Content-Type"])
        rows = list(csv.reader(io.StringIO(response.get_data(as_text=True))))
        self.assertEqual(rows[0][0], "Employee ID")
        self.assertEqual(len(rows), 13)  # header + 12 employees

    def test_undo_endpoint(self):
        self.client.post(
            "/api/employees",
            json={
                "employee_id": "EMP810",
                "name": "Temp Worker",
                "department": "Operations",
                "designation": "Coordinator",
                "basic_salary": 41000,
            },
        )
        undo = self.client.post("/api/undo")
        self.assertEqual(undo.status_code, 200)
        self.assertEqual(self.client.get("/api/employees/EMP810").status_code, 404)

    def test_reports_summary(self):
        payload = self.client.get("/api/reports/summary").get_json()
        self.assertEqual(payload["headcount"], 12)
        self.assertGreater(payload["highest_paid"]["amount"], payload["lowest_paid"]["amount"])
        self.assertEqual(len(payload["directory"]), 12)


if __name__ == "__main__":
    unittest.main(verbosity=2)
