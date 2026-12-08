"""JSON persistence layer.

One file per collection so the stored data structures stay easy to inspect:
    data/employees.json  - linked-list contents in traversal order
    data/attendance.json - dynamic array of attendance records
    data/payroll.json    - dynamic array of payroll records
    data/activity.json   - stack contents (oldest first)
    data/queue.json      - pending FIFO attendance entries
"""

from __future__ import annotations

import json
import os
import tempfile
from pathlib import Path


class JsonStore:
    def __init__(self, directory: str | Path):
        self.directory = Path(directory)
        self.directory.mkdir(parents=True, exist_ok=True)

    def path(self, name: str) -> Path:
        return self.directory / f"{name}.json"

    def exists(self, name: str) -> bool:
        return self.path(name).exists()

    def read(self, name: str, default):
        file_path = self.path(name)
        if not file_path.exists():
            return default
        try:
            with file_path.open("r", encoding="utf-8") as handle:
                return json.load(handle)
        except (json.JSONDecodeError, OSError):
            # A corrupt file should never crash the app; keep a .bak copy.
            try:
                file_path.replace(file_path.with_suffix(".json.corrupt"))
            except OSError:
                pass
            return default

    def write(self, name: str, payload) -> None:
        file_path = self.path(name)
        handle = tempfile.NamedTemporaryFile(
            "w", encoding="utf-8", dir=self.directory, delete=False, suffix=".tmp"
        )
        try:
            json.dump(payload, handle, indent=2, ensure_ascii=False)
            handle.flush()
            os.fsync(handle.fileno())
        finally:
            handle.close()
        os.replace(handle.name, file_path)
