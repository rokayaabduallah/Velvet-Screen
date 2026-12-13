import copy
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from app import create_app

FIXTURE_DATA_DIR = Path(__file__).resolve().parent / "fixtures"


class BookingApiTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)
        self.data_dir = Path(self.temp_dir.name)
        shutil.copyfile(FIXTURE_DATA_DIR / "catalog.json", self.data_dir / "catalog.json")
        shutil.copyfile(FIXTURE_DATA_DIR / "bookings.json", self.data_dir / "bookings.json")
        self.app = create_app(data_dir=self.data_dir)
        self.app.config.update(TESTING=True)
        self.client = self.app.test_client()

    def _payload(self):
        return {
            "filmId": "dune-part-three",
            "date": "Thu Dec 10",
            "time": "16:30",
            "tier": "vip",
            "seats": ["B4", "B3"],
            "discountRate": 0.2,
            "glasses": True,
            "mode": "register",
            "guest": {
                "name": "Test Guest",
                "email": "test@example.com",
                "phone": "+20 100 000 0000",
            },
        }

    def _read_bookings(self):
        return json.loads((self.data_dir / "bookings.json").read_text(encoding="utf-8"))

    def _post_booking(self, payload):
        return self.client.post("/api/bookings", json=payload)

    def test_booking_total_is_calculated_server_side(self):
        payload = self._payload()
        payload.update(
            {
                "total": 1,
                "title": "Forged title",
                "hall": "Forged hall",
                "discountLabel": "Forged discount",
            }
        )

        response = self._post_booking(payload)
        try:
            self.assertEqual(response.status_code, 201)
            booking = response.get_json()["booking"]
        finally:
            response.close()

        self.assertEqual(booking["total"], 655)
        self.assertEqual(booking["title"], "Dune: Part Three")
        self.assertEqual(booking["hall"], "Hall 2 (VIP)")
        self.assertEqual(booking["tierLabel"], "VIP")
        self.assertEqual(booking["discountLabel"], "Student (-20%)")
        self.assertEqual(booking["seats"], ["B3", "B4"])
        self.assertEqual(booking["status"], "confirmed")
        self.assertRegex(booking["id"], r"^VS-\d{4}$")

        stored = self._read_bookings()
        self.assertEqual(stored[0]["id"], booking["id"])
        self.assertEqual(stored[0]["total"], 655)

    def test_invalid_booking_fields_do_not_mutate_store(self):
        original = (self.data_dir / "bookings.json").read_bytes()
        cases = {
            "unknown film": {"filmId": "not-a-film"},
            "unknown date": {"date": "Mon Dec 14"},
            "unknown showtime": {"time": "23:59"},
            "unknown tier": {"tier": "platinum"},
            "unknown discount": {"discountRate": 0.5},
            "empty seats": {"seats": []},
            "too many seats": {
                "seats": ["A1", "A2", "A3", "A4", "A5", "A6", "B1", "B2", "B5"]
            },
            "malformed seat": {"seats": ["Z9"]},
            "missing name": {"guest": {"name": "  ", "email": "test@example.com"}},
            "missing register email": {
                "guest": {"name": "Test Guest", "email": ""}
            },
        }

        for label, overrides in cases.items():
            with self.subTest(label):
                payload = copy.deepcopy(self._payload())
                payload.update(overrides)
                response = self._post_booking(payload)
                try:
                    self.assertEqual(response.status_code, 400)
                    self.assertIn("error", response.get_json())
                finally:
                    response.close()
                self.assertEqual((self.data_dir / "bookings.json").read_bytes(), original)

    def test_non_string_tier_returns_json_400(self):
        original = (self.data_dir / "bookings.json").read_bytes()
        payload = self._payload()
        payload["tier"] = []

        response = self._post_booking(payload)
        try:
            self.assertEqual(response.status_code, 400)
            self.assertEqual(response.content_type, "application/json")
            self.assertIn("error", response.get_json())
        finally:
            response.close()
        self.assertEqual((self.data_dir / "bookings.json").read_bytes(), original)

    def test_supplied_blank_guest_email_is_rejected(self):
        original = (self.data_dir / "bookings.json").read_bytes()
        payload = self._payload()
        payload["mode"] = "guest"
        payload["guest"] = {"name": "Test Guest", "email": "   "}

        response = self._post_booking(payload)
        try:
            self.assertEqual(response.status_code, 400)
            self.assertIn("error", response.get_json())
        finally:
            response.close()
        self.assertEqual((self.data_dir / "bookings.json").read_bytes(), original)

    def test_guest_checkout_may_omit_email(self):
        payload = self._payload()
        payload["mode"] = "guest"
        payload["guest"] = {"name": "Test Guest", "phone": "+20 100 000 0000"}

        response = self._post_booking(payload)
        try:
            self.assertEqual(response.status_code, 201)
            self.assertEqual(response.get_json()["booking"]["email"], "")
        finally:
            response.close()

    def test_unavailable_or_duplicate_seats_do_not_create_booking(self):
        original = (self.data_dir / "bookings.json").read_bytes()

        duplicate = self._payload()
        duplicate["seats"] = ["A1", "A1"]
        response = self._post_booking(duplicate)
        try:
            self.assertEqual(response.status_code, 400)
        finally:
            response.close()
        self.assertEqual((self.data_dir / "bookings.json").read_bytes(), original)

        statically_occupied = self._payload()
        statically_occupied["seats"] = ["B2"]
        response = self._post_booking(statically_occupied)
        try:
            self.assertEqual(response.status_code, 409)
        finally:
            response.close()
        self.assertEqual((self.data_dir / "bookings.json").read_bytes(), original)

        seeded = self._payload()
        seeded.update({"time": "19:30", "seats": ["B3", "B4"]})
        response = self._post_booking(seeded)
        try:
            self.assertEqual(response.status_code, 409)
        finally:
            response.close()
        self.assertEqual((self.data_dir / "bookings.json").read_bytes(), original)

    def test_seeded_dune_seats_are_occupied_only_for_matching_screening(self):
        response = self.client.get(
            "/api/seat-availability",
            query_string={
                "filmId": "dune-part-three",
                "date": "Thu Dec 10",
                "time": "19:30",
                "tier": "vip",
            },
        )
        try:
            self.assertEqual(response.status_code, 200)
            occupied = response.get_json()["occupied"]
        finally:
            response.close()
        self.assertIn("B3", occupied)
        self.assertIn("B4", occupied)
        self.assertIn("B2", occupied)

        response = self.client.get(
            "/api/seat-availability",
            query_string={
                "filmId": "dune-part-three",
                "date": "Thu Dec 10",
                "time": "16:30",
                "tier": "vip",
            },
        )
        try:
            self.assertEqual(response.status_code, 200)
            occupied = response.get_json()["occupied"]
        finally:
            response.close()
        self.assertNotIn("B3", occupied)
        self.assertNotIn("B4", occupied)
        self.assertIn("B2", occupied)

        response = self.client.get(
            "/api/seat-availability",
            query_string={
                "filmId": "avengers-doomsday",
                "date": "Thu Dec 10",
                "time": "20:00",
                "tier": "vip",
            },
        )
        try:
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.get_json()["occupied"], ["B2", "C3", "C4"])
        finally:
            response.close()

        for missing in ("filmId", "date", "time", "tier"):
            with self.subTest(missing=missing):
                query = {
                    "filmId": "dune-part-three",
                    "date": "Thu Dec 10",
                    "time": "16:30",
                    "tier": "vip",
                }
                query.pop(missing)
                response = self.client.get(
                    "/api/seat-availability", query_string=query
                )
                try:
                    self.assertEqual(response.status_code, 400)
                finally:
                    response.close()

    def test_cancel_persists_and_releases_seats(self):
        response = self._post_booking(self._payload())
        try:
            self.assertEqual(response.status_code, 201)
            booking = response.get_json()["booking"]
        finally:
            response.close()

        response = self.client.get(f"/api/bookings/{booking['id']}")
        try:
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.get_json()["booking"]["id"], booking["id"])
        finally:
            response.close()

        response = self.client.post(f"/api/bookings/{booking['id']}/cancel")
        try:
            self.assertEqual(response.status_code, 200)
            cancelled = response.get_json()["booking"]
        finally:
            response.close()
        self.assertEqual(cancelled["status"], "cancelled")
        self.assertEqual(cancelled["refunded"], booking["total"])

        stored = self._read_bookings()
        stored_booking = next(item for item in stored if item["id"] == booking["id"])
        self.assertEqual(stored_booking["status"], "cancelled")
        self.assertEqual(stored_booking["refunded"], booking["total"])

        response = self.client.get(
            "/api/seat-availability",
            query_string={
                "filmId": "dune-part-three",
                "date": "Thu Dec 10",
                "time": "16:30",
                "tier": "vip",
            },
        )
        try:
            self.assertEqual(response.status_code, 200)
            self.assertNotIn("B3", response.get_json()["occupied"])
            self.assertNotIn("B4", response.get_json()["occupied"])
        finally:
            response.close()

        response = self.client.post(f"/api/bookings/{booking['id']}/cancel")
        try:
            self.assertEqual(response.status_code, 409)
        finally:
            response.close()

        response = self.client.post("/api/bookings/VS-0000/cancel")
        try:
            self.assertEqual(response.status_code, 404)
        finally:
            response.close()

        response = self.client.get("/api/bookings/VS-0000")
        try:
            self.assertEqual(response.status_code, 404)
        finally:
            response.close()

    def test_failed_booking_write_preserves_previous_file(self):
        original = (self.data_dir / "bookings.json").read_bytes()

        with patch("json_store.os.replace", side_effect=OSError("disk full")):
            response = self._post_booking(self._payload())
            try:
                self.assertEqual(response.status_code, 500)
                self.assertIn("error", response.get_json())
                self.assertNotIn(str(self.data_dir), response.get_json()["error"])
            finally:
                response.close()

        self.assertEqual((self.data_dir / "bookings.json").read_bytes(), original)
        self.assertFalse(
            any(path.name.endswith(".tmp") for path in self.data_dir.iterdir())
        )

    def test_booking_payload_never_persists_credentials(self):
        payload = self._payload()
        payload.update(
            {
                "password": "super-secret-password",
                "cardNumber": "4111111111111111",
                "expiry": "12/30",
                "cvc": "cvc-secret-555",
            }
        )
        payload["guest"]["password"] = "nested-secret"

        response = self._post_booking(payload)
        try:
            self.assertEqual(response.status_code, 201)
            booking = response.get_json()["booking"]
        finally:
            response.close()

        saved_text = (self.data_dir / "bookings.json").read_text(encoding="utf-8")
        for secret in (
            "super-secret-password",
            "4111111111111111",
            "12/30",
            "cvc-secret-555",
            "nested-secret",
        ):
            with self.subTest(secret=secret):
                self.assertNotIn(secret, saved_text)
        for key in ("password", "cardNumber", "expiry", "cvc"):
            self.assertNotIn(key, booking)


if __name__ == "__main__":
    unittest.main()
