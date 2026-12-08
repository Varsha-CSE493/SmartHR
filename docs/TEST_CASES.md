# Test Cases

Automated: `py -3 -m unittest discover -s tests -t . -v` → **45 tests, OK**.

## Data structure unit tests

| # | Structure | Input | Expected output |
| --- | --- | --- | --- |
| 1 | Linked list | append 10, 20, 30 | traversal `[10, 20, 30]`, size 3 |
| 2 | Linked list | find 20 | found at index 1 in 2 comparisons |
| 3 | Linked list | insert "C" at index 2 of `[A, B, D]` | `[A, B, C, D]` |
| 4 | Linked list | delete "B" from `[A, B, C, D]` | `[A, C, D]`, 2 comparisons |
| 5 | Linked list | delete missing value | `None`, index `-1`, list unchanged |
| 6 | Queue | enqueue first, second, third | dequeue order first → second, peek third |
| 7 | Queue | dequeue from empty queue | `IndexError` |
| 8 | Stack | push a, b, c | peek c, pop c then b |
| 9 | Stack | push 0–4 with limit 3 | contents `[2, 3, 4]` |
| 10 | Dynamic array | append 5 items starting capacity 2 | size 5, capacity 8, 2 growths |
| 11 | Dynamic array | insert "b" at 1 of `[a, c, d]` | `[a, b, c, d]`, remove_at(2) → "c" |
| 12 | Dynamic array | `remove_where(id == 2)` | removed `{"id": 2}`, size 1 |
| 13 | Bubble sort | salaries 500, 900, 700 descending | `900, 700, 500`, comparisons > 0 |
| 14 | Bubble sort | already ascending | 0 swaps, 1 pass |
| 15 | Insertion sort | IDs C, A, B | `A, B, C` |
| 16 | Linear search | EMP002 in `[EMP001, EMP002, EMP003]` | index 1, 2 comparisons |
| 17 | Linear search | EMP999 in one-item list | not found, 1 comparison |
| 18 | Binary search | EMP010 in EMP001–EMP012 | found, ≤ 4 comparisons |

## Application / API tests

| # | Scenario | Input | Expected |
| --- | --- | --- | --- |
| 19 | Seed data | first launch | 12 employees, `employees.json` written |
| 20 | Persistence | add EMP900, reload `HRSystem` | EMP900 still present |
| 21 | Payroll persistence | generate slip, reload | payroll array non-empty |
| 22 | Duplicate ID | add EMP001 twice | `DomainError` "already exists" |
| 23 | Salary validation | basic_salary = -5 | `ValidationError` on `basic_salary` |
| 24 | Name validation | name = "X" | `ValidationError` |
| 25 | Update + delete | change designation, delete EMP002 | designation saved, lookup 404 |
| 26 | Immutable ID | update EMP002 → EMP777 | `DomainError` |
| 27 | Attendance mark | EMP001 Present on 2026-01-05 | roster shows Present |
| 28 | Future attendance | date 2999-01-01 | `ValidationError` |
| 29 | FIFO queue | queue 3 entries, process | applied EMP001 → EMP002 → EMP003, queue empty |
| 30 | Empty queue | process with nothing queued | `DomainError` |
| 31 | Attendance % | 2 present, 1 absent, 1 leave | 50.0%, total 4 |
| 32 | Net salary formula | preview for EMP001 | `deductions = basic/working_days × absent`, `net = basic + allowances + bonus − deductions` |
| 33 | Slip uniqueness | generate same employee/month twice | one record, updated allowances |
| 34 | Batch payroll | generate for 12 active employees | count 12 |
| 35 | Ranking | bubble sort by net | salaries descending |
| 36 | Negative bonus | bonus = -10 | `ValidationError` |
| 37 | Undo add | add EMP950 then undo | EMP950 absent |
| 38 | Undo delete | delete EMP001 then undo | attendance and payroll counts restored |
| 39 | Undo update | change designation then undo | original designation restored |
| 40 | Undo attendance | mark then undo | status "Unmarked" |
| 41 | Dashboard API | GET `/api/dashboard` | 12 employees, 6 payroll trend points |
| 42 | Employee API cycle | create → duplicate → update → delete | 201 → 409 → 200 → 200 → 404 |
| 43 | Validation API | salary 0 | 422 with `fields.basic_salary` |
| 44 | Attendance API | mark, queue 2, process | 200, queue length 2, processed 2 |
| 45 | Payroll API | generate-all then GET | 12 slips, totals > 0, ranking uses Bubble Sort |
| 46 | CSV export | `type=employees` | `text/csv`, header + 12 rows |

## Manual UI checks

| # | Screen | Steps | Expected |
| --- | --- | --- | --- |
| 1 | Dashboard | open app | KPIs populated, charts render, recent activity listed |
| 2 | Employees | add with duplicate ID | inline field error + error toast, no new row |
| 3 | Employees | sort by salary | rows ordered highest → lowest, footer shows Bubble Sort comparisons |
| 4 | Employees | delete a row, then Undo | row returns with attendance and payroll history |
| 5 | Attendance | mark Present / Absent / Leave | badge and summary strip update, toast confirms |
| 6 | Attendance | queue unmarked → process | queue strip drains front-to-back, records applied |
| 7 | Payroll | Run payroll for all | slips appear, totals recalculate |
| 8 | Payroll | open a salary slip | breakdown matches formula, CSV download works |
| 9 | Reports | export each CSV | file downloads with correct filename |
| 10 | Any screen | Ctrl + Z | latest supported operation is reverted |
| 11 | Restart | stop and start the server | all changes still present |
