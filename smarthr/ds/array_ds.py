"""Dynamic Array - a hand-written growable array for payroll and attendance.

Python lists already exist, so this class exists to *show* the mechanics the
assignment asks about: fixed capacity, manual copying on growth, index based
access, and shifting on insert / remove.
"""

from __future__ import annotations

from typing import Any, Callable, Iterator, Optional


class DynamicArray:
    """A growable array with manual capacity management.

    get / set           O(1)
    append              O(1) amortised
    insert_at / remove  O(n)  (elements shift)
    linear scan         O(n)
    """

    def __init__(self, capacity: int = 8) -> None:
        self._capacity = max(1, capacity)
        self._items: list = [None] * self._capacity
        self._size = 0
        self.growths = 0  # how many times the array had to grow

    # ------------------------------------------------------------- properties
    @property
    def capacity(self) -> int:
        return self._capacity

    def __len__(self) -> int:
        return self._size

    def __iter__(self) -> Iterator[Any]:
        for i in range(self._size):
            yield self._items[i]

    def __getitem__(self, index: int) -> Any:
        if index < 0:
            index += self._size
        if index < 0 or index >= self._size:
            raise IndexError("DynamicArray: index out of range")
        return self._items[index]

    def __setitem__(self, index: int, value: Any) -> None:
        if index < 0 or index >= self._size:
            raise IndexError("DynamicArray: index out of range")
        self._items[index] = value

    def is_empty(self) -> bool:
        return self._size == 0

    def to_list(self) -> list:
        return list(self)

    def load_factor(self) -> float:
        return round(self._size / self._capacity, 3)

    # --------------------------------------------------------------- mutation
    def _grow(self) -> None:
        new_capacity = self._capacity * 2
        new_items = [None] * new_capacity
        for i in range(self._size):  # manual copy - no list slicing shortcuts
            new_items[i] = self._items[i]
        self._items = new_items
        self._capacity = new_capacity
        self.growths += 1

    def append(self, value: Any) -> int:
        if self._size == self._capacity:
            self._grow()
        self._items[self._size] = value
        self._size += 1
        return self._size - 1

    def extend(self, values) -> None:
        for value in values:
            self.append(value)

    def insert_at(self, index: int, value: Any) -> int:
        if index < 0:
            index = 0
        if index > self._size:
            index = self._size
        if self._size == self._capacity:
            self._grow()
        # shift right, from the back, by hand
        for i in range(self._size, index, -1):
            self._items[i] = self._items[i - 1]
        self._items[index] = value
        self._size += 1
        return index

    def remove_at(self, index: int) -> Any:
        if index < 0 or index >= self._size:
            raise IndexError("DynamicArray: remove index out of range")
        removed = self._items[index]
        for i in range(index, self._size - 1):
            self._items[i] = self._items[i + 1]
        self._items[self._size - 1] = None
        self._size -= 1
        return removed

    def remove_where(self, predicate: Callable[[Any], bool]) -> Optional[Any]:
        for i in range(self._size):
            if predicate(self._items[i]):
                return self.remove_at(i)
        return None

    def find_index(self, predicate: Callable[[Any], bool]) -> int:
        for i in range(self._size):
            if predicate(self._items[i]):
                return i
        return -1

    def find(self, predicate: Callable[[Any], bool]) -> Optional[Any]:
        for i in range(self._size):
            if predicate(self._items[i]):
                return self._items[i]
        return None

    def filter(self, predicate: Callable[[Any], bool]) -> list:
        return [item for item in self if predicate(item)]

    def clear(self) -> None:
        self._items = [None] * self._capacity
        self._size = 0
