import copy
import json
import shutil
import tempfile
import unittest
from pathlib import Path

from app import create_app
from json_store import JsonDataError, JsonStore

FIXTURE_DATA_DIR = Path(__file__).resolve().parent / "fixtures"


class JsonStoreTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)
        self.data_dir = Path(self.temp_dir.name)
        shutil.copyfile(FIXTURE_DATA_DIR / "catalog.json", self.data_dir / "catalog.json")
        shutil.copyfile(FIXTURE_DATA_DIR / "bookings.json", self.data_dir / "bookings.json")
        self.store = JsonStore(self.data_dir)
        self.app = create_app(data_dir=self.data_dir)
        self.app.config.update(TESTING=True)
        self.client = self.app.test_client()

    def test_catalog_and_bookings_load_from_json(self):
        catalog = self.store.load_catalog()
        bookings = self.store.load_bookings()

        self.assertEqual(
            [film["id"] for film in catalog["films"]],
            [
                "dune-part-three",
                "avengers-doomsday",
                "the-odyssey",
                "spider-man-brand-new-day",
                "hadoota",
                "sons-of-rizk-3",
                "interstellar",
                "the-dark-knight",
                "asad",
                "obsession",
            ],
        )
        self.assertEqual(len(catalog["dates"]), 4)
        self.assertEqual(len(catalog["tiers"]), 2)
        self.assertEqual(len(catalog["discounts"]), 3)
        self.assertEqual(catalog["booking_fee"], 25)
        self.assertEqual(catalog["glasses_price"], 35)

        self.assertEqual(len(bookings), 3)
        self.assertEqual(bookings[0]["id"], "VS-8492")
        self.assertEqual(bookings[0]["seats"], ["B3", "B4"])

    def test_read_endpoints_return_json_envelopes(self):
        catalog_response = self.client.get("/api/catalog")
        bookings_response = self.client.get("/api/bookings")
        try:
            self.assertEqual(catalog_response.status_code, 200)
            self.assertEqual(bookings_response.status_code, 200)
            self.assertEqual(set(catalog_response.get_json()), {"catalog"})
            self.assertEqual(set(bookings_response.get_json()), {"bookings"})
            self.assertEqual(
                len(catalog_response.get_json()["catalog"]["films"]), 10
            )
            self.assertEqual(len(bookings_response.get_json()["bookings"]), 3)
        finally:
            catalog_response.close()
            bookings_response.close()

    def test_invalid_catalog_returns_clear_error(self):
        (self.data_dir / "catalog.json").write_text("{not json", encoding="utf-8")

        response = self.client.get("/api/catalog")
        try:
            self.assertEqual(response.status_code, 500)
            payload = response.get_json()
            self.assertIn("error", payload)
            self.assertIn("catalog.json", payload["error"])
            self.assertNotIn(str(self.data_dir), payload["error"])
        finally:
            response.close()

    def test_malformed_catalog_shapes_return_json_errors(self):
        catalog_path = self.data_dir / "catalog.json"
        original_catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
        missing_tiers = copy.deepcopy(original_catalog)
        del missing_tiers["tiers"]
        missing_booking_fee = copy.deepcopy(original_catalog)
        del missing_booking_fee["booking_fee"]
        quoted_booking_fee = copy.deepcopy(original_catalog)
        quoted_booking_fee["booking_fee"] = "25"
        malformed_films = copy.deepcopy(original_catalog)
        malformed_films["films"] = {"dune-part-three": original_catalog["films"][0]}
        quoted_tier_price = copy.deepcopy(original_catalog)
        quoted_tier_price["tiers"]["vip"]["price"] = "350"

        booking_payload = {
            "filmId": "dune-part-three",
            "date": "Thu Dec 10",
            "time": "16:30",
            "tier": "vip",
            "seats": ["B3", "B4"],
            "discountRate": 0.2,
            "glasses": True,
            "mode": "register",
            "guest": {"name": "Test Guest", "email": "test@example.com"},
        }
        cases = (
            ("empty catalogue", {}, "GET", "/api/catalog", None),
            ("films must be a list", malformed_films, "GET", "/api/catalog", None),
            (
                "tiers are required",
                missing_tiers,
                "GET",
                "/api/seat-availability",
                None,
            ),
            (
                "booking fee is required",
                missing_booking_fee,
                "POST",
                "/api/bookings",
                booking_payload,
            ),
            (
                "booking fee must be numeric",
                quoted_booking_fee,
                "POST",
                "/api/bookings",
                booking_payload,
            ),
            (
                "tier price must be numeric",
                quoted_tier_price,
                "GET",
                "/api/seat-availability",
                None,
            ),
        )

        for label, catalog, method, endpoint, payload in cases:
            with self.subTest(label=label):
                catalog_path.write_text(
                    json.dumps(catalog), encoding="utf-8"
                )
                if method == "GET" and endpoint == "/api/seat-availability":
                    response = self.client.get(
                        endpoint,
                        query_string={
                            "filmId": "dune-part-three",
                            "date": "Thu Dec 10",
                            "time": "16:30",
                            "tier": "vip",
                        },
                    )
                elif method == "POST":
                    response = self.client.post(endpoint, json=payload)
                else:
                    response = self.client.get(endpoint)
                try:
                    self.assertEqual(response.status_code, 500)
                    self.assertEqual(response.content_type, "application/json")
                    error = response.get_json()["error"]
                    self.assertIn("catalog.json", error)
                    self.assertNotIn(str(self.data_dir), error)
                finally:
                    response.close()

        self.assertEqual(len(json.loads((self.data_dir / "bookings.json").read_text(
            encoding="utf-8"
        ))), 3)

    def test_corrupt_bookings_file_is_not_overwritten(self):
        path = self.data_dir / "bookings.json"
        corrupt_bytes = b'{"broken": '
        path.write_bytes(corrupt_bytes)

        with self.assertRaises(JsonDataError):
            self.store.load_bookings()
        self.assertEqual(path.read_bytes(), corrupt_bytes)

        response = self.client.get("/api/bookings")
        try:
            self.assertEqual(response.status_code, 500)
            self.assertIn("bookings.json", response.get_json()["error"])
        finally:
            response.close()
        self.assertEqual(path.read_bytes(), corrupt_bytes)


if __name__ == "__main__":
    unittest.main()
