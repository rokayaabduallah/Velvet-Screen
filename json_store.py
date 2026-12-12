import json
import math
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
        catalog = self._read_json("catalog.json", dict)
        self._validate_catalog(catalog)
        return catalog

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

    def _validate_catalog(self, catalog: dict) -> None:
        required_fields = (
            "dates",
            "films",
            "tiers",
            "discounts",
            "booking_fee",
            "glasses_price",
        )
        for field in required_fields:
            if field not in catalog:
                self._catalog_error(field, "is required")

        dates = catalog["dates"]
        self._catalog_require(
            isinstance(dates, list) and bool(dates), "dates", "must be a non-empty list"
        )
        date_labels = set()
        for index, date in enumerate(dates):
            field = f"dates[{index}]"
            self._catalog_require(isinstance(date, dict), field, "must be an object")
            for name in ("label", "short"):
                self._catalog_require(
                    self._nonempty_text(date.get(name)),
                    f"{field}.{name}",
                    "must be a non-empty string",
                )
            if date["label"] in date_labels:
                self._catalog_error(f"{field}.label", "must be unique")
            date_labels.add(date["label"])

        films = catalog["films"]
        self._catalog_require(
            isinstance(films, list) and bool(films), "films", "must be a non-empty list"
        )
        film_ids = set()
        film_text_fields = (
            "id",
            "row",
            "title",
            "director",
            "runtime",
            "rating",
            "format",
            "hall",
            "poster",
            "desc",
        )
        for index, film in enumerate(films):
            field = f"films[{index}]"
            self._catalog_require(isinstance(film, dict), field, "must be an object")
            for name in film_text_fields:
                self._catalog_require(
                    self._nonempty_text(film.get(name)),
                    f"{field}.{name}",
                    "must be a non-empty string",
                )
            if film["row"] not in ("now", "cult"):
                self._catalog_error(f"{field}.row", "must be 'now' or 'cult'")
            if film["id"] in film_ids:
                self._catalog_error(f"{field}.id", "must be unique")
            film_ids.add(film["id"])
            self._catalog_require(
                self._nonnegative_number(film.get("price")),
                f"{field}.price",
                "must be a finite non-negative number",
            )
            times = film.get("times")
            self._catalog_require(
                isinstance(times, list)
                and bool(times)
                and all(self._nonempty_text(time) for time in times),
                f"{field}.times",
                "must be a non-empty list of strings",
            )

        tiers = catalog["tiers"]
        self._catalog_require(
            isinstance(tiers, dict) and bool(tiers), "tiers", "must be a non-empty object"
        )
        tier_fields = (
            "label",
            "price",
            "rows",
            "cols",
            "aisle",
            "occupied",
            "defaultSeats",
            "hallLabel",
            "legend",
        )
        for name, tier in tiers.items():
            field = f"tiers.{name}"
            self._catalog_require(isinstance(tier, dict), field, "must be an object")
            for tier_field in tier_fields:
                if tier_field not in tier:
                    self._catalog_error(f"{field}.{tier_field}", "is required")
            for text_field in ("label", "hallLabel", "legend"):
                self._catalog_require(
                    self._nonempty_text(tier.get(text_field)),
                    f"{field}.{text_field}",
                    "must be a non-empty string",
                )
            self._catalog_require(
                self._nonnegative_number(tier.get("price")),
                f"{field}.price",
                "must be a finite non-negative number",
            )
            self._catalog_require(
                isinstance(tier.get("rows"), list)
                and bool(tier["rows"])
                and all(self._nonempty_text(row) for row in tier["rows"]),
                f"{field}.rows",
                "must be a non-empty list of strings",
            )
            self._catalog_require(
                self._positive_integer(tier.get("cols")),
                f"{field}.cols",
                "must be a positive integer",
            )
            self._catalog_require(
                isinstance(tier.get("aisle"), int)
                and not isinstance(tier["aisle"], bool)
                and 0 < tier["aisle"] <= tier["cols"],
                f"{field}.aisle",
                "must be an integer within the seat columns",
            )
            for seat_field in ("occupied", "defaultSeats"):
                self._catalog_require(
                    isinstance(tier.get(seat_field), list)
                    and all(
                        self._nonempty_text(seat) for seat in tier[seat_field]
                    ),
                    f"{field}.{seat_field}",
                    "must be a list of strings",
                )

        discounts = catalog["discounts"]
        self._catalog_require(
            isinstance(discounts, list) and bool(discounts),
            "discounts",
            "must be a non-empty list",
        )
        for index, discount in enumerate(discounts):
            field = f"discounts[{index}]"
            self._catalog_require(
                isinstance(discount, dict), field, "must be an object"
            )
            rate = discount.get("rate")
            self._catalog_require(
                self._nonnegative_number(rate) and rate <= 1,
                f"{field}.rate",
                "must be a finite number between 0 and 1",
            )
            self._catalog_require(
                self._nonempty_text(discount.get("label")),
                f"{field}.label",
                "must be a non-empty string",
            )

        for field in ("booking_fee", "glasses_price"):
            self._catalog_require(
                self._nonnegative_number(catalog[field]),
                field,
                "must be a finite non-negative number",
            )

    @staticmethod
    def _catalog_require(condition: bool, field: str, requirement: str) -> None:
        if not condition:
            JsonStore._catalog_error(field, requirement)

    @staticmethod
    def _catalog_error(field: str, requirement: str) -> None:
        raise JsonDataError(f"catalog.json field '{field}' {requirement}.")

    @staticmethod
    def _nonempty_text(value: Any) -> bool:
        return isinstance(value, str) and bool(value.strip())

    @staticmethod
    def _nonnegative_number(value: Any) -> bool:
        return (
            not isinstance(value, bool)
            and isinstance(value, (int, float))
            and value >= 0
            and (not isinstance(value, float) or math.isfinite(value))
        )

    @staticmethod
    def _positive_integer(value: Any) -> bool:
        return isinstance(value, int) and not isinstance(value, bool) and value > 0
