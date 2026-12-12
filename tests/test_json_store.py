import shutil
import tempfile
import unittest
from pathlib import Path

from app import create_app
from json_store import JsonDataError, JsonStore

PROJECT_ROOT = Path(__file__).resolve().parents[1]
SOURCE_DATA_DIR = PROJECT_ROOT / "data"


class JsonStoreTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)
        self.data_dir = Path(self.temp_dir.name)
        shutil.copyfile(SOURCE_DATA_DIR / "catalog.json", self.data_dir / "catalog.json")
        shutil.copyfile(SOURCE_DATA_DIR / "bookings.json", self.data_dir / "bookings.json")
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
                "dune-echoes",
                "velvet-noir",
                "neon-drift",
                "past-lives",
                "golden-heist",
                "solaris",
                "abyssal",
                "crimson-opera",
                "kyoto",
                "brutalist",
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
