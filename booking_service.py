import secrets
import time

from json_store import JsonStore

MAX_SEATS_PER_BOOKING = 8


class BookingError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class BookingService:
    def __init__(self, store: JsonStore):
        self.store = store

    def list_bookings(self) -> list:
        with self.store.booking_lock:
            return self.store.load_bookings()

    def get_booking(self, booking_id: str):
        with self.store.booking_lock:
            return self._find_booking(self.store.load_bookings(), booking_id)

    def get_occupied_seats(
        self, film_id: str, date: str, time: str, tier_key: str
    ) -> list:
        with self.store.booking_lock:
            catalog = self.store.load_catalog()
            _, _, tier = self._screening(catalog, film_id, date, time, tier_key)
            bookings = self.store.load_bookings()
            return self._occupied_for(
                tier, bookings, film_id, date, time, tier_key
            )

    def create_booking(self, payload: dict) -> dict:
        if not isinstance(payload, dict):
            raise BookingError("Request body must be a JSON object.")

        with self.store.booking_lock:
            catalog = self.store.load_catalog()
            film_id = payload.get("filmId")
            date = payload.get("date")
            time_value = payload.get("time")
            tier_key = payload.get("tier")

            film, date_entry, tier = self._screening(
                catalog, film_id, date, time_value, tier_key
            )
            discount = self._discount(catalog, payload.get("discountRate", 0))
            glasses = payload.get("glasses", False)
            if not isinstance(glasses, bool):
                raise BookingError("Glasses selection must be true or false.")
            seats = self._seats(payload.get("seats"), tier)
            name, email, phone = self._guest(payload)
            bookings = self.store.load_bookings()
            self._ensure_available(
                film, tier, bookings, film_id, date, time_value, tier_key, seats
            )

            seat_count = len(seats)
            subtotal = seat_count * tier["price"]
            discount_amount = int(subtotal * discount["rate"] + 0.5)
            glasses_total = (
                seat_count * catalog["glasses_price"] if glasses else 0
            )
            total = subtotal - discount_amount + glasses_total + catalog["booking_fee"]

            booking = {
                "id": self._new_booking_id(bookings),
                "filmId": film["id"],
                "title": film["title"],
                "poster": film["poster"],
                "format": film["format"],
                "date": date_entry["label"],
                "dateShort": date_entry["short"],
                "time": time_value,
                "hall": film["hall"] + (" (VIP)" if tier_key == "vip" else ""),
                "tier": tier_key,
                "tierLabel": tier["label"],
                "seats": seats,
                "total": total,
                "discountLabel": discount["label"],
                "glasses": glasses,
                "glassesPairs": seat_count if glasses else 0,
                "name": name,
                "email": email,
                "phone": phone,
                "status": "confirmed",
                "refunded": 0,
                "createdAt": int(time.time() * 1000),
            }

            bookings.insert(0, booking)
            self.store.save_bookings(bookings)
            return booking

    def cancel_booking(self, booking_id: str) -> dict:
        with self.store.booking_lock:
            bookings = self.store.load_bookings()
            booking = self._find_booking(bookings, booking_id)
            if booking is None:
                raise BookingError("Booking not found.", 404)
            if booking.get("status") != "confirmed":
                raise BookingError("Booking is already cancelled.", 409)

            booking["status"] = "cancelled"
            booking["refunded"] = booking.get("total", 0)
            self.store.save_bookings(bookings)
            return booking

    def _screening(self, catalog: dict, film_id, date, time_value, tier_key):
        film = next(
            (item for item in catalog["films"] if item["id"] == film_id), None
        )
        if film is None:
            raise BookingError("Unknown film selection.")

        date_entry = next(
            (item for item in catalog["dates"] if item["label"] == date), None
        )
        if date_entry is None:
            raise BookingError("Unknown date selection.")

        if time_value not in film["times"]:
            raise BookingError("Unknown showtime.")

        if not isinstance(tier_key, str):
            raise BookingError("Unknown seat tier.")
        tier = catalog["tiers"].get(tier_key)
        if tier is None:
            raise BookingError("Unknown seat tier.")

        return film, date_entry, tier

    def _discount(self, catalog: dict, rate) -> dict:
        if isinstance(rate, bool) or not isinstance(rate, (int, float)):
            raise BookingError("Unknown discount selection.")
        discount = next(
            (
                item
                for item in catalog["discounts"]
                if float(item["rate"]) == float(rate)
            ),
            None,
        )
        if discount is None:
            raise BookingError("Unknown discount selection.")
        return discount

    def _seats(self, seats, tier: dict) -> list:
        if not isinstance(seats, list):
            raise BookingError("Seats must be a list.")
        if not seats:
            raise BookingError("Choose at least one seat.")
        if len(seats) > MAX_SEATS_PER_BOOKING:
            raise BookingError("A booking can include at most eight seats.")

        allowed = {
            f"{row}{number}"
            for row in tier["rows"]
            for number in range(1, tier["cols"] + 1)
        }
        for seat in seats:
            if not isinstance(seat, str) or seat not in allowed:
                raise BookingError("One or more seat codes are invalid.")

        unique = set(seats)
        if len(unique) != len(seats):
            raise BookingError("Duplicate seats are not allowed.")

        return sorted(unique, key=self._seat_sort_key)

    def _guest(self, payload: dict):
        guest = payload.get("guest", {})
        if guest is None:
            guest = {}
        if not isinstance(guest, dict):
            raise BookingError("Guest details must be an object.")

        name = self._text(guest.get("name"))
        if not name:
            raise BookingError("Guest name is required.")

        mode = payload.get("mode", "guest")
        if mode not in ("register", "guest"):
            raise BookingError("Unknown checkout mode.")

        email_supplied = "email" in guest
        email = self._text(guest.get("email"))
        if mode == "register" and not email:
            raise BookingError("Guest email is required for registration.")
        if email_supplied and not email:
            raise BookingError("Guest email must be a non-empty string.")

        phone = self._text(guest.get("phone"))
        return name, email, phone

    def _ensure_available(
        self, film, tier, bookings, film_id, date, time_value, tier_key, seats
    ):
        occupied = set(tier.get("occupied", []))
        occupied.update(
            self._booking_seats(bookings, film_id, date, time_value, tier_key)
        )
        conflicts = sorted(set(seats) & occupied, key=self._seat_sort_key)
        if conflicts:
            raise BookingError(
                "Seats are no longer available: " + ", ".join(conflicts) + ".",
                409,
            )

    def _occupied_for(
        self, tier, bookings, film_id, date, time_value, tier_key
    ) -> list:
        occupied = set(tier.get("occupied", []))
        occupied.update(
            self._booking_seats(bookings, film_id, date, time_value, tier_key)
        )
        return sorted(occupied, key=self._seat_sort_key)

    def _booking_seats(self, bookings, film_id, date, time_value, tier_key):
        seats = set()
        for booking in bookings:
            if (
                booking.get("status") == "confirmed"
                and booking.get("filmId") == film_id
                and booking.get("date") == date
                and booking.get("time") == time_value
                and booking.get("tier") == tier_key
            ):
                seats.update(booking.get("seats", []))
        return seats

    def _new_booking_id(self, bookings: list) -> str:
        used = {booking.get("id") for booking in bookings}
        for _ in range(9000):
            candidate = f"VS-{secrets.randbelow(9000) + 1000}"
            if candidate not in used:
                return candidate
        raise BookingError("Unable to allocate a booking ID.", 500)

    def _find_booking(self, bookings: list, booking_id: str):
        return next(
            (booking for booking in bookings if booking.get("id") == booking_id),
            None,
        )

    @staticmethod
    def _text(value) -> str:
        return value.strip() if isinstance(value, str) else ""

    @staticmethod
    def _seat_sort_key(seat: str) -> tuple:
        return (seat[0], int(seat[1:]))
