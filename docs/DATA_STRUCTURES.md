# Data Structures & Algorithms — Implementation Notes

SmartHR implements each structure from scratch in `smarthr/ds/`. Python's built-in `list` is only used
as raw storage inside the `DynamicArray` (to demonstrate manual capacity management) and inside the
`Stack` (to demonstrate LIFO behaviour) — never as the feature itself.

---

## 1. Singly Linked List — employee records

**File:** `smarthr/ds/linked_list.py`
**Used by:** `HRSystem.employees`, every employee read/write path.

```python
class Node:
    __slots__ = ("data", "next")

class SinglyLinkedList:
    def append(self, data, trace=None):      # walk to the tail, link a new node
    def insert_at(self, index, data, trace=None):
    def delete_by(self, predicate, trace=None):
    def find(self, predicate, trace=None):   # linear search over next pointers
```

Every employee is one `Node`. There is no parallel Python list of employees anywhere in the system.

| Operation | Complexity | Notes |
| --- | --- | --- |
| `append` | O(n) | walks to the tail (no tail pointer by design) |
| `insert_at(0)` | O(1) | relinks the head |
| `insert_at(i)` | O(i) | walks `i-1` nodes, then two pointer writes |
| `delete_by` | O(n) | one comparison per node |
| `find` | O(n) | returns the item, index and comparison count |
| traversal | O(n) | `__iter__` follows `next` |

**Why a linked list here?** Employee records grow and shrink constantly; deletion in the middle of the
directory is a pointer bypass instead of shifting a whole array. The UI reports how many nodes were
visited, which is exactly the cost of the traversal.

---

## 2. Queue (FIFO) — attendance processing

**File:** `smarthr/ds/queue_ds.py`
**Used by:** `HRSystem.pending`, `/api/attendance/queue`, `/api/attendance/process`.

```python
class Queue:
    def enqueue(self, item):   # attach at rear, O(1)
    def dequeue(self):         # detach from front, O(1)
    def peek(self):            # look at the oldest entry
```

Front and rear pointers mean both ends are O(1) — no shifting. Attendance entries are held until the
user processes the queue; the **first submitted entry is the first applied**, which is how a real punch
machine feed behaves.

| Operation | Complexity |
| --- | --- |
| `enqueue` | O(1) |
| `dequeue` | O(1) |
| `peek` | O(1) |
| traversal | O(n) |

---

## 3. Stack (LIFO) — activity history and undo

**File:** `smarthr/ds/stack_ds.py`
**Used by:** `HRSystem.history`, `/api/activities`, `/api/undo`.

```python
class Stack:
    def push(self, item):  # newest on top
    def pop(self):         # remove newest
    def peek(self):        # inspect newest without removing
```

Each activity stores an **inverse operation** (`{"op": "delete_employee", "payload": {...}}`).
Undo pops the newest entry, applies its inverse, then pushes a non-reversible "Action undone" record
so the history stays auditable without allowing an undo-of-undo loop.

| Operation | Complexity |
| --- | --- |
| `push` / `pop` / `peek` | O(1) |

Supported inverses: `delete_employee`, `restore_employee` (with attendance + payroll snapshots),
`restore_employee_snapshot`, `delete_attendance`, `restore_attendance`, `delete_attendance_bulk`,
`restore_attendance_bulk` (re-queues entries), `restore_queue`, `delete_payroll`, `restore_payroll`,
`delete_payroll_batch`, `restore_payroll_batch`.

---

## 4. Dynamic Array — payroll and attendance records

**File:** `smarthr/ds/array_ds.py`
**Used by:** `HRSystem.payroll`, `HRSystem.attendance`.

```python
class DynamicArray:
    def __init__(self, capacity=8):   # fixed block of None slots
    def append(self, value):          # grow (double + copy) when full
    def insert_at(self, index, v):    # shift right from the back
    def remove_at(self, index):       # shift left
```

The class tracks `capacity`, `size` and `growths`, exposing the doubling and copying that a Python
list hides.

| Operation | Complexity |
| --- | --- |
| `__getitem__` / `__setitem__` | O(1) |
| `append` | O(1) amortised (O(n) on a growth step) |
| `insert_at` / `remove_at` | O(n) shifting |
| `find_index` / `remove_where` | O(n) |

---

## 5. Linear Search — employee by ID

**File:** `smarthr/ds/searching.py`

```python
for index, item in enumerate(items):
    comparisons += 1
    if key(item) == target:
        return index, comparisons
```

O(n), average n/2 comparisons, O(1) space. Works on unsorted data — used by the employee lookup that
walks the linked list and by the ID search box.

---

## 6. Binary Search — sorted employee IDs

**File:** `smarthr/ds/searching.py`

```python
while low <= high:
    mid = (low + high) // 2        # discard half the range
    if value == target: return mid
    if value < target: low = mid + 1
    else: high = mid - 1
```

O(log n) time, O(1) space, requires sorted input. SmartHR first sorts IDs with insertion sort, then
binary-searches them; the trace shows `low`, `high` and `mid` for every step.

---

## 7. Bubble Sort — employees by salary

**File:** `smarthr/ds/sorting.py`

Adjacent comparisons with an early exit when a pass makes no swaps.

| Case | Comparisons | Swaps |
| --- | --- | --- |
| Already sorted | O(n) (one pass) | 0 |
| Reverse sorted | O(n²) | O(n²) |
| Random | O(n²) | O(n²) |

Stable, in-place, O(1) extra space. Used for the salary sort and the payroll ranking.

---

## 8. Insertion Sort — employee records by ID

**File:** `smarthr/ds/sorting.py`

Grows a sorted prefix and shifts larger elements right. O(n²) worst case, O(n) for nearly sorted data,
stable and in-place. Used for the ID / name / date sorts and for ordering report rows.

---

## Supporting structures

- **Selection sort** (`selection_sort`) is also implemented and available for comparison.
- **JSON store** (`smarthr/storage.py`) writes atomically (`tempfile` + `os.replace`) so a crash cannot
  leave a half-written data file.
- **Trace instrumentation** — sorting and searching return comparison/swap counts and step snapshots,
  which power the comparison counts shown in the employee and payroll tables.

---

## Complexity cheat sheet

| Structure / algorithm | Time | Space |
| --- | --- | --- |
| Linked list insert at head / tail | O(1) / O(n) | O(n) |
| Linked list delete / search | O(n) | O(1) |
| Queue enqueue / dequeue | O(1) | O(n) |
| Stack push / pop | O(1) | O(n) |
| Dynamic array access / append | O(1) / O(1) amortised | O(n) |
| Linear search | O(n) | O(1) |
| Binary search | O(log n) | O(1) |
| Bubble sort | O(n²) | O(1) |
| Insertion sort | O(n²), O(n) best | O(1) |
| Selection sort | O(n²) | O(1) |
