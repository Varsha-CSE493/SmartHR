"""Linear Search and Binary Search, implemented by hand with instrumentation.

Both functions return a result dictionary containing the found item, the number
of comparisons performed and a step-by-step trace that callers can replay.
"""

from __future__ import annotations

from typing import Any, Callable, Sequence


def linear_search(items: Sequence[Any], target: Any, key: Callable[[Any], Any] = lambda x: x) -> dict:
    """Scan every element from the start.

    Best case O(1), worst case O(n), average O(n).
    """
    comparisons = 0
    trace = []
    for index, item in enumerate(items):
        comparisons += 1
        value = key(item)
        matched = value == target
        trace.append({"index": index, "value": value, "match": matched})
        if matched:
            return {
                "found": True,
                "index": index,
                "item": item,
                "comparisons": comparisons,
                "trace": trace,
            }
    return {
        "found": False,
        "index": -1,
        "item": None,
        "comparisons": comparisons,
        "trace": trace,
    }


def binary_search(sorted_items: Sequence[Any], target: Any, key: Callable[[Any], Any] = lambda x: x) -> dict:
    """Classic halving search over an already sorted sequence.

    O(log n) comparisons, but the input must be sorted first.
    """
    low = 0
    high = len(sorted_items) - 1
    comparisons = 0
    trace = []
    while low <= high:
        mid = (low + high) // 2
        comparisons += 1
        value = key(sorted_items[mid])
        trace.append({"low": low, "high": high, "mid": mid, "value": value})
        if value == target:
            return {
                "found": True,
                "index": mid,
                "item": sorted_items[mid],
                "comparisons": comparisons,
                "trace": trace,
            }
        if value < target:
            low = mid + 1
        else:
            high = mid - 1
    trace.append({"low": low, "high": high, "mid": None, "value": None})
    return {
        "found": False,
        "index": -1,
        "item": None,
        "comparisons": comparisons,
        "trace": trace,
    }
