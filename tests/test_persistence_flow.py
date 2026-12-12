import shutil
import tempfile
import unittest
from pathlib import Path

from app import create_app

PROJECT_ROOT = Path(__file__).resolve().parents[1]
SOURCE_DATA_DIR = PROJECT_ROOT / "data"


class PersistenceFlowTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)
        self.data_dir = Path(self.temp_dir.name)
        shutil.copyfile(SOURCE_DATA_DIR / "catalog.json", self.data_dir / "catalog.json")
        shutil.copyfile(
            SOURCE_DATA_DIR / "bookings.json", self.data_dir / "bookings.json"
        )

    def _new_client(self):
        app = create_app(data_dir=self.data_dir)
        app.config.update(TESTING=True)
        return app.test_client()

    def _payload(self):
        return {
            "filmId": "dune-echoes",
            "date": "Thu Dec 10",
            "time": "16:30",
            "tier": "vip",
            "seats": ["B3", "B4"],
            "discountRate": 0.2,
            "glasses": True,
            "mode": "register",
            "guest": {
                "name": "Restart Guest",
                "email": "restart@example.com",
                "phone": "+20 100 000 0000",
            },
        }

    def test_booking_and_cancellation_survive_app_restart(self):
        first_client = self._new_client()
        response = first_client.post("/api/bookings", json=self._payload())
        try:
            self.assertEqual(response.status_code, 201)
            created = response.get_json()["booking"]
        finally:
            response.close()

        self.assertEqual(created["status"], "confirmed")
        self.assertEqual(created["total"], 655)
        self.assertEqual(created["seats"], ["B3", "B4"])

        second_client = self._new_client()
        response = second_client.get(f"/api/bookings/{created['id']}")
        try:
            self.assertEqual(response.status_code, 200)
            reloaded = response.get_json()["booking"]
        finally:
            response.close()

        self.assertEqual(reloaded["id"], created["id"])
        self.assertEqual(reloaded["status"], "confirmed")
        self.assertEqual(reloaded["total"], created["total"])
        self.assertEqual(reloaded["seats"], created["seats"])
        self.assertEqual(reloaded["title"], created["title"])
        self.assertEqual(reloaded["date"], created["date"])
        self.assertEqual(reloaded["time"], created["time"])

        response = second_client.get(
            "/api/seat-availability",
            query_string={
                "filmId": "dune-echoes",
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
        self.assertIn("B3", occupied)
        self.assertIn("B4", occupied)

        response = second_client.post(f"/api/bookings/{created['id']}/cancel")
        try:
            self.assertEqual(response.status_code, 200)
            cancelled = response.get_json()["booking"]
        finally:
            response.close()

        self.assertEqual(cancelled["status"], "cancelled")
        self.assertEqual(cancelled["refunded"], created["total"])

        third_client = self._new_client()
        response = third_client.get(f"/api/bookings/{created['id']}")
        try:
            self.assertEqual(response.status_code, 200)
            after_restart = response.get_json()["booking"]
        finally:
            response.close()

        self.assertEqual(after_restart["status"], "cancelled")
        self.assertEqual(after_restart["refunded"], created["total"])

        response = third_client.get(
            "/api/seat-availability",
            query_string={
                "filmId": "dune-echoes",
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

        response = third_client.get("/api/bookings")
        try:
            self.assertEqual(response.status_code, 200)
            bookings = response.get_json()["bookings"]
        finally:
            response.close()

        persisted = next(
            booking for booking in bookings if booking["id"] == created["id"]
        )
        self.assertEqual(persisted["status"], "cancelled")


if __name__ == "__main__":
    unittest.main()
