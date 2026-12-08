"""Bubble Sort, Insertion Sort and Selection Sort implemented by hand.

Each function returns the sorted list together with comparison / swap counts and
a trace of the array state so a caller can replay the algorithm.
"""

from __future__ import annotations

from typing import Any, Callable, Optional


def _snapshot(items, key, highlight=None) -> list:
    highlight = highlight or []
    return [
        {"value": key(item), "label": str(key(item)), "active": i in highlight}
        for i, item in enumerate(items)
    ]


def bubble_sort(
    items,
    key: Callable[[Any], Any] = lambda x: x,
    descending: bool = False,
    trace_limit: int = 40,
) -> dict:
    """Repeatedly swap adjacent out-of-order pairs.

    Time O(n^2) comparisons, O(n^2) swaps worst case; best case O(n) when the
    list is already sorted (early exit on a clean pass).  Space O(1).
    """
    arr = list(items)
    n = len(arr)
    comparisons = 0
    swaps = 0
    steps = []
    passes = 0

    for i in range(n - 1):
        swapped = False
        passes += 1
        for j in range(n - 1 - i):
            comparisons += 1
            left, right = key(arr[j]), key(arr[j + 1])
            out_of_order = left < right if descending else left > right
            if out_of_order:
                arr[j], arr[j + 1] = arr[j + 1], arr[j]
                swaps += 1
                swapped = True
            if len(steps) < trace_limit:
                steps.append(
                    {
                        "pass": passes,
                        "compare": [j, j + 1],
                        "swapped": out_of_order,
                        "values": [left, right],
                        "array": _snapshot(arr, key, [j, j + 1]),
                    }
                )
        if not swapped:
            break

    return {
        "items": arr,
        "comparisons": comparisons,
        "swaps": swaps,
        "passes": passes,
        "steps": steps,
        "trace_truncated": comparisons > len(steps),
    }


def insertion_sort(
    items,
    key: Callable[[Any], Any] = lambda x: x,
    descending: bool = False,
    trace_limit: int = 40,
) -> dict:
    """Grow a sorted prefix, shifting larger elements right.

    Time O(n^2) worst case, O(n) on nearly sorted input; space O(1).
    """
    arr = list(items)
    comparisons = 0
    shifts = 0
    steps = []

    for i in range(1, len(arr)):
        current = arr[i]
        current_key = key(current)
        j = i - 1
        while j >= 0:
            comparisons += 1
            move = key(arr[j]) < current_key if descending else key(arr[j]) > current_key
            if not move:
                break
            arr[j + 1] = arr[j]
            shifts += 1
            j -= 1
        arr[j + 1] = current
        if len(steps) < trace_limit:
            steps.append(
                {
                    "pass": i,
                    "inserted": str(current_key),
                    "position": j + 1,
                    "array": _snapshot(arr, key, [j + 1]),
                }
            )

    return {
        "items": arr,
        "comparisons": comparisons,
        "shifts": shifts,
        "passes": len(arr) - 1,
        "steps": steps,
        "trace_truncated": max(0, len(arr) - 1) > len(steps),
    }


def selection_sort(
    items,
    key: Callable[[Any], Any] = lambda x: x,
    descending: bool = False,
    trace_limit: int = 40,
) -> dict:
    """Select the extreme element for each position.  O(n^2) comparisons, O(n) swaps."""
    arr = list(items)
    n = len(arr)
    comparisons = 0
    swaps = 0
    steps = []
    for i in range(n - 1):
        target = i
        for j in range(i + 1, n):
            comparisons += 1
            better = key(arr[j]) > key(arr[target]) if descending else key(arr[j]) < key(arr[target])
            if better:
                target = j
        if target != i:
            arr[i], arr[target] = arr[target], arr[i]
            swaps += 1
        if len(steps) < trace_limit:
            steps.append({"pass": i + 1, "selected": target, "array": _snapshot(arr, key, [i])})
    return {
        "items": arr,
        "comparisons": comparisons,
        "swaps": swaps,
        "passes": max(0, n - 1),
        "steps": steps,
        "trace_truncated": False,
    }
