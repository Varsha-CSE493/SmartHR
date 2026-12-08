"""Singly Linked List - the storage structure for employee records.

Every employee record lives inside a ``Node``.  There is no Python ``list``
holding the employees anywhere in the system: insertion, deletion, traversal
and searching are all implemented by walking ``next`` pointers by hand.
"""

from __future__ import annotations

from typing import Any, Callable, Iterator, Optional


class Node:
    """A single node of the singly linked list."""

    __slots__ = ("data", "next")

    def __init__(self, data: Any) -> None:
        self.data = data
        self.next: Optional["Node"] = None

    def __repr__(self) -> str:  # pragma: no cover - debug helper
        return f"Node({self.data!r})"


class SinglyLinkedList:
    """Minimal, hand-written singly linked list.

    Time complexity
    ---------------
    append            O(n)
    insert_at(0)      O(1)
    insert_at(i)      O(i)
    delete_at(i)      O(i)
    find(predicate)   O(n)
    traversal         O(n)
    """

    def __init__(self) -> None:
        self.head: Optional[Node] = None
        self._size = 0

    # ------------------------------------------------------------------ basics
    def __len__(self) -> int:
        return self._size

    def __iter__(self) -> Iterator[Any]:
        current = self.head
        while current is not None:
            yield current.data
            current = current.next

    def is_empty(self) -> bool:
        return self.head is None

    def to_list(self) -> list:
        """Return a plain snapshot of the contents (used for JSON output)."""
        return list(self)

    def clear(self) -> None:
        self.head = None
        self._size = 0

    # --------------------------------------------------------------- insertion
    def append(self, data: Any, trace: Optional[list] = None) -> int:
        """Insert at the tail.  Returns the index of the new node."""
        node = Node(data)
        if self.head is None:
            self.head = node
        else:
            current = self.head
            while current.next is not None:
                current = current.next
                if trace is not None:
                    trace.append(current.data)
            current.next = node
        self._size += 1
        return self._size - 1

    def prepend(self, data: Any) -> int:
        node = Node(data)
        node.next = self.head
        self.head = node
        self._size += 1
        return 0

    def insert_at(self, index: int, data: Any, trace: Optional[list] = None) -> int:
        """Insert ``data`` so that it ends up at ``index``.

        ``trace`` collects every node visited while walking to the position so
        a caller can replay the pointer work.
        """
        if index < 0:
            index = 0
        if index >= self._size:
            return self.append(data, trace)

        node = Node(data)
        if index == 0:
            node.next = self.head
            self.head = node
            self._size += 1
            return 0

        previous = self.head
        for _ in range(index - 1):
            if trace is not None:
                trace.append(previous.data)
            previous = previous.next
        node.next = previous.next
        previous.next = node
        self._size += 1
        return index

    # ---------------------------------------------------------------- deletion
    def delete_at(self, index: int) -> Any:
        if index < 0 or index >= self._size:
            raise IndexError("delete_at: index out of range")
        if index == 0:
            removed = self.head
            self.head = self.head.next
            self._size -= 1
            return removed.data

        previous = self.head
        for _ in range(index - 1):
            previous = previous.next
        removed = previous.next
        previous.next = removed.next
        self._size -= 1
        return removed.data

    def delete_by(self, predicate: Callable[[Any], bool], trace: Optional[list] = None):
        """Delete the first node matching ``predicate``.

        Returns ``(removed_data, index, comparisons)``; ``removed_data`` is
        ``None`` when nothing matched.
        """
        previous = None
        current = self.head
        index = 0
        comparisons = 0
        while current is not None:
            comparisons += 1
            if trace is not None:
                trace.append(current.data)
            if predicate(current.data):
                if previous is None:
                    self.head = current.next
                else:
                    previous.next = current.next
                self._size -= 1
                return current.data, index, comparisons
            previous = current
            current = current.next
            index += 1
        return None, -1, comparisons

    # --------------------------------------------------------------- searching
    def find(self, predicate: Callable[[Any], bool], trace: Optional[list] = None):
        """Linear search over the chain.

        Returns ``(data, index, comparisons)``.  This is the linear search the
        assignment asks for: one comparison per node, in order.
        """
        current = self.head
        index = 0
        comparisons = 0
        while current is not None:
            comparisons += 1
            if trace is not None:
                trace.append({"index": index, "value": current.data})
            if predicate(current.data):
                return current.data, index, comparisons
            current = current.next
            index += 1
        return None, -1, comparisons

    def get(self, index: int) -> Any:
        if index < 0 or index >= self._size:
            raise IndexError("get: index out of range")
        current = self.head
        for _ in range(index):
            current = current.next
        return current.data

    def replace_at(self, index: int, data: Any) -> Any:
        if index < 0 or index >= self._size:
            raise IndexError("replace_at: index out of range")
        current = self.head
        for _ in range(index):
            current = current.next
        previous = current.data
        current.data = data
        return previous

    def map(self, fn: Callable[[Any], Any]) -> list:
        return [fn(item) for item in self]
