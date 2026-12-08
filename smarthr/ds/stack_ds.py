"""LIFO Stack - powers the activity history and the Undo feature."""

from __future__ import annotations

from typing import Any, Iterator, Optional


class Stack:
    """Array-backed Last-In-First-Out stack.

    push / pop / peek are O(1) amortised.  ``items[0]`` is the oldest entry and
    ``items[-1]`` the newest, so the newest operation is always the one undone.
    """

    def __init__(self, limit: int = 400) -> None:
        self.items: list = []
        self.limit = limit

    def __len__(self) -> int:
        return len(self.items)

    def is_empty(self) -> bool:
        return not self.items

    def push(self, item: Any) -> None:
        self.items.append(item)
        if len(self.items) > self.limit:
            # Drop the oldest entries; the stack only needs recent history.
            del self.items[0 : len(self.items) - self.limit]

    def pop(self) -> Any:
        if not self.items:
            raise IndexError("pop: stack is empty")
        return self.items.pop()

    def peek(self) -> Optional[Any]:
        if not self.items:
            return None
        return self.items[-1]

    def __iter__(self) -> Iterator[Any]:
        return iter(self.items)

    def newest_first(self, limit: Optional[int] = None) -> list:
        data = list(reversed(self.items))
        return data if limit is None else data[:limit]

    def to_list(self) -> list:
        return list(self.items)

    def clear(self) -> None:
        self.items.clear()
