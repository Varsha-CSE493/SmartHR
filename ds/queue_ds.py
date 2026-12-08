"""FIFO Queue built on linked nodes - used for attendance entry processing."""

from __future__ import annotations

from typing import Any, Iterator, Optional


class QueueNode:
    __slots__ = ("data", "next")

    def __init__(self, data: Any) -> None:
        self.data = data
        self.next: Optional["QueueNode"] = None


class Queue:
    """First-In-First-Out queue with O(1) enqueue and dequeue.

    Attendance entries are pushed here first and only become official records
    when the queue is processed, which mirrors a real punch-machine feed.
    """

    def __init__(self) -> None:
        self.front: Optional[QueueNode] = None
        self.rear: Optional[QueueNode] = None
        self._size = 0
        self.processed = 0  # total dequeues, for queue metrics

    def __len__(self) -> int:
        return self._size

    def is_empty(self) -> bool:
        return self.front is None

    def enqueue(self, item: Any) -> int:
        node = QueueNode(item)
        if self.rear is None:
            self.front = node
            self.rear = node
        else:
            self.rear.next = node
            self.rear = node
        self._size += 1
        return self._size

    def dequeue(self) -> Any:
        if self.front is None:
            raise IndexError("dequeue: queue is empty")
        node = self.front
        self.front = node.next
        if self.front is None:
            self.rear = None
        self._size -= 1
        self.processed += 1
        return node.data

    def peek(self) -> Any:
        if self.front is None:
            return None
        return self.front.data

    def __iter__(self) -> Iterator[Any]:
        current = self.front
        while current is not None:
            yield current.data
            current = current.next

    def to_list(self) -> list:
        return list(self)

    def clear(self) -> None:
        self.front = None
        self.rear = None
        self._size = 0
