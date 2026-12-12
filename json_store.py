import json
import os
import tempfile
import threading
from pathlib import Path
from typing import Any


class JsonDataError(Exception):
    """Raised when a JSON data file cannot be read or has the wrong shape."""


class JsonStore:
    def __init__(self, data_dir: Path):
        self.data_dir = Path(data_dir)
        self.booking_lock = threading.RLock()

    def load_catalog(self) -> dict:
        return self._read_json("catalog.json", dict)

    def load_bookings(self) -> list:
        bookings = self._read_json("bookings.json", list)
        if not all(isinstance(booking, dict) for booking in bookings):
            raise JsonDataError("bookings.json must contain a list of objects.")
        return bookings

    def save_bookings(self, bookings: list) -> None:
        if not isinstance(bookings, list) or not all(
            isinstance(booking, dict) for booking in bookings
        ):
            raise JsonDataError("bookings.json must contain a list of objects.")

        path = self.data_dir / "bookings.json"
        temp_path = None
        try:
            with self.booking_lock:
                with tempfile.NamedTemporaryFile(
                    "w",
                    encoding="utf-8",
                    dir=self.data_dir,
                    prefix=".bookings-",
                    suffix=".tmp",
                    delete=False,
                ) as handle:
                    temp_path = Path(handle.name)
                    json.dump(bookings, handle, ensure_ascii=False, indent=2)
                    handle.write("\n")
                    handle.flush()
                    os.fsync(handle.fileno())
                os.replace(temp_path, path)
                temp_path = None
        except (OSError, TypeError) as exc:
            raise JsonDataError("Could not save bookings.json.") from exc
        finally:
            if temp_path is not None:
                try:
                    temp_path.unlink()
                except OSError:
                    pass

    def _read_json(self, filename: str, expected_type: type) -> Any:
        path = self.data_dir / filename
        try:
            raw = path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError) as exc:
            raise JsonDataError(f"Could not read {filename}.") from exc

        try:
            data = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise JsonDataError(
                f"{filename} contains invalid JSON at line {exc.lineno}, "
                f"column {exc.colno}."
            ) from exc

        if not isinstance(data, expected_type):
            raise JsonDataError(f"{filename} has an unexpected structure.")
        return data
