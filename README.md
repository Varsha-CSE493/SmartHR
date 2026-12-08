# SmartHR — Employee Payroll & Attendance Management System

A premium HR workspace built as a **Data Structures mini project**. Every module is wired to a
hand-written data structure: employees live in a **singly linked list**, attendance flows through a
**FIFO queue**, activity history and undo run on a **LIFO stack**, and payroll slips are stored in a
**dynamic array**. No database hides the mechanics — everything is plain JSON on disk.

![Stack](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=flat-square) ![Stack](https://img.shields.io/badge/Flask-3.x-000000?style=flat-square) ![Tests](https://img.shields.io/badge/tests-45%20passing-16a34a?style=flat-square)

---

## Live demo

**https://varsha-cse493.github.io/SmartHR/** — the interface running on GitHub Pages.

GitHub Pages can only serve static files, so the hosted demo runs the same logic in the browser:
`static/js/demo/ds.js` holds the hand-written linked list, dynamic array, queue and stack,
`static/js/demo/seed.js` mirrors the payroll formula, validation rules and sample dataset, and
`static/js/demo/system.js` re-implements the service layer, answering the same `/api/*` routes and
persisting to `localStorage`. The Flask/Python build in `smarthr/` stays the reference
implementation — run it with `py -3 app.py`.

---

## Highlights

| Area | What it does |
| --- | --- |
| **Dashboard** | KPI cards (headcount, present, absent, monthly payroll, attendance rate), 6-month payroll chart, 7-day attendance chart, department split, live activity feed, low-attendance watchlist |
| **Employees** | Add, edit, delete, search (ID / name / department), filter by department, sort by ID, name, salary, department or join date, profile drawer with attendance and payroll history |
| **Attendance** | Mark Present / Absent / Leave per employee per day, queue entries, process the queue in strict FIFO order, daily summary, monthly per-employee report and daily chart |
| **Payroll** | Generate one slip or all slips, live net-salary preview, attendance-based deductions, salary slip view, ranking by net salary with bubble sort metrics, CSV export |
| **Activity & Undo** | Full operation timeline, stack preview, one-click undo (and `Ctrl + Z`) for every supported operation |
| **Reports** | Executive summary, highest / lowest paid, department roll-up, low-attendance list, and one-click CSV exports |

---

## Quick start

```bash
# 1. (optional) create a virtual environment
py -3 -m venv .venv
.venv\Scripts\activate        # Windows
source .venv/bin/activate     # macOS / Linux

# 2. install the single dependency
py -3 -m pip install -r requirements.txt

# 3. run
py -3 app.py
```

Open **http://127.0.0.1:5000**.

Options: `py -3 app.py --port 8000 --data-dir ./mydata`.

On the first launch SmartHR seeds 12 employees, three months of weekday attendance and two months of
payroll so every screen is populated immediately. Delete `data/*.json` to re-seed.

### Run the tests

```bash
py -3 -m unittest discover -s tests -t . -v
```

45 tests cover every data structure, the payroll formula, validation rules, persistence, undo and all
API endpoints. See [`docs/TEST_CASES.md`](docs/TEST_CASES.md).

---

## Five-minute demo script

1. **Dashboard** — check the KPIs, the payroll trend and the low-attendance watchlist.
2. **Employees** — search `EMP00`, sort by salary (watch the footer switch to *Bubble Sort · comparisons*),
   open a profile, then add a new employee. Try a duplicate ID or a salary of `0` to see validation.
3. **Attendance** — mark a colleague present, then click **Queue unmarked employees** and **Process queue
   in FIFO order**; each entry is applied in arrival order.
4. **Payroll** — open **Run payroll for all**, set a 10% allowance and a bonus, generate, then open a
   salary slip. Switch the month selector to see history.
5. **Activity & Undo** — press **Undo last action** (or `Ctrl + Z`). Deleted employees come back with
   their attendance and payroll history intact.

---

## Folder structure

```text
smarthr-project/
├── app.py                      # Flask app factory + CLI entry point
├── requirements.txt
├── README.md
├── data/                       # JSON persistence (created on first run)
│   ├── employees.json          # linked list contents, traversal order
│   ├── attendance.json         # dynamic array of attendance records
│   ├── payroll.json            # dynamic array of payroll records
│   ├── activity.json           # stack contents, oldest → newest
│   ├── queue.json              # pending FIFO attendance entries
│   └── exports/                # generated CSV reports
├── smarthr/
│   ├── api.py                  # REST blueprint
│   ├── hr_system.py            # service layer wiring all structures together
│   ├── models.py               # Employee / PayrollRecord dataclasses
│   ├── payroll_math.py         # net salary formula (single source of truth)
│   ├── validation.py           # field-level validation + domain errors
│   ├── storage.py              # atomic JSON read/write
│   ├── seed.py                 # sample dataset
│   ├── reports.py              # aggregates + CSV export
│   ├── utils.py                # date/money helpers
│   └── ds/
│       ├── linked_list.py      # SinglyLinkedList + Node
│       ├── queue_ds.py         # Queue (linked nodes)
│       ├── stack_ds.py         # Stack
│       ├── array_ds.py         # DynamicArray
│       ├── searching.py        # linear_search, binary_search
│       └── sorting.py          # bubble_sort, insertion_sort, selection_sort
├── static/
│   ├── css/style.css           # design system
│   └── js/                     # core.js, charts.js, app.js, views/*.js
├── templates/index.html        # application shell
├── tests/test_smarthr.py       # 46 unit + API tests
└── docs/
    ├── DATA_STRUCTURES.md      # structures, algorithms, complexities
    └── TEST_CASES.md           # test cases with expected output
```

---

## Where each data structure is used

| Structure | Implementation | Used for | Key operations |
| --- | --- | --- | --- |
| **Singly Linked List** | `smarthr/ds/linked_list.py` | Employee records | `append`, `insert_at`, `delete_by`, `find` (linear), traversal |
| **Queue (FIFO)** | `smarthr/ds/queue_ds.py` | Pending attendance entries | `enqueue`, `dequeue`, `peek` |
| **Stack (LIFO)** | `smarthr/ds/stack_ds.py` | Activity history + undo | `push`, `pop`, `peek` |
| **Dynamic Array** | `smarthr/ds/array_ds.py` | Attendance and payroll records | `append` (capacity doubling), `insert_at`, `remove_at`, `remove_where` |
| **Linear Search** | `smarthr/ds/searching.py` | Find employee by ID / name | O(n) |
| **Binary Search** | `smarthr/ds/searching.py` | Search sorted employee IDs | O(log n) |
| **Bubble Sort** | `smarthr/ds/sorting.py` | Rank employees by salary / net pay | O(n²) |
| **Insertion Sort** | `smarthr/ds/sorting.py` | Order employee records by ID, name, date | O(n²), O(n) nearly sorted |

Full explanation with code excerpts and complexity analysis: [`docs/DATA_STRUCTURES.md`](docs/DATA_STRUCTURES.md).

---

## Payroll formula

All amounts are displayed in Indian Rupees (₹), with lakh/crore short forms on charts.

```
daily rate   = basic salary ÷ working days (Monday–Friday in the month)
deductions   = daily rate × absent days
allowances   = 10% of basic by default (editable per run)
net salary   = basic salary + allowances + bonus − deductions
```

Leave days are paid; only **Absent** days are deducted. A slip is unique per employee per month
(`PAY-<YYYY-MM>-<EMP-ID>`), so re-running payroll replaces rather than duplicates it.

---

## Persistence

No database is used. `smarthr/storage.py` writes one JSON file per collection using a temp file plus
`os.replace` for crash-safe writes. The files mirror the in-memory structures exactly (linked-list
order, array order, stack order, queue order), so you can open them and see the data structure.

---

## API reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/bootstrap` | Departments, structure stats, undo state |
| GET | `/api/dashboard` | All dashboard figures |
| GET | `/api/employees?search=&sort=&direction=&department=` | Filtered + sorted employee list |
| POST | `/api/employees` | Add employee |
| GET/PUT/DELETE | `/api/employees/<id>` | Profile, update, delete |
| GET | `/api/attendance?date=` | Day roster + queue |
| POST | `/api/attendance/mark` | Mark one employee |
| GET | `/api/attendance/month?month=` | Monthly report |
| POST | `/api/attendance/queue` | Queue entries |
| POST | `/api/attendance/process` | Drain the queue FIFO |
| DELETE | `/api/attendance/queue` | Clear pending entries |
| GET | `/api/payroll?month=` | Slips + totals |
| GET | `/api/payroll/preview?employee_id=&month=` | Live calculation |
| POST | `/api/payroll/generate` / `generate-all` | Create slips |
| GET | `/api/payroll/ranking?month=` | Bubble-sorted ranking |
| GET | `/api/activities?limit=` | History stack |
| POST | `/api/undo` | Undo newest supported operation |
| GET | `/api/reports/summary` | Report aggregates |
| GET | `/api/reports/export?type=employees\|attendance\|payroll&month=` | CSV download |

Errors use meaningful messages: `422` with a `fields` map for validation, `409` for duplicate IDs,
`404` for missing records.

---

## Design notes

- **Why a web interface instead of Tkinter?** The brief allowed either. A browser front end gives a
  sharper, responsive dashboard (KPI cards, real charts, modals, smooth transitions) while the Python
  backend still owns 100% of the logic and the data structures. Nothing is faked in JavaScript: every
  number comes from an API call that runs the real algorithms.
- **No chart library, no CDN.** Charts are generated as inline SVG in `static/js/charts.js`, so the app
  works fully offline.
- **Server-side validation.** The browser validates for speed, but every rule is enforced again in
  `smarthr/validation.py`.
- **Undo scope.** Employee add/update/delete, attendance marking, queue operations and payroll
  generation are reversible; informational entries are not, and the UI explains why Undo is disabled
  instead of failing silently.

## Known limitations

- Single-user application: JSON files have no record locking across concurrent processes.
- Authentication is out of scope for the mini project.
- Payroll uses Monday–Friday as working days; public holidays and overtime are not modelled.

## Sample test output

```text
$ py -3 -m unittest discover -s tests -t . 
Ran 45 tests in 3.212s

OK
```
