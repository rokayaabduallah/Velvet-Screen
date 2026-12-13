import json
import unittest
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]


class CatalogAssetTests(unittest.TestCase):
    def _load(self, relative_path):
        path = PROJECT_ROOT / relative_path
        return json.loads(path.read_text(encoding="utf-8"))

    def test_every_catalog_poster_exists(self):
        for catalog_path in ("data/catalog.json", "tests/fixtures/catalog.json"):
            catalog = self._load(catalog_path)
            for film in catalog["films"]:
                with self.subTest(catalog=catalog_path, film=film["id"]):
                    poster = film["poster"]
                    self.assertTrue(
                        poster.startswith("/static/assets/images/"), poster
                    )
                    self.assertTrue(
                        (PROJECT_ROOT / poster.lstrip("/")).is_file(),
                        f"Missing poster asset for {film['id']}: {poster}",
                    )

    def test_bookings_reference_known_catalog_films(self):
        pairs = (
            ("data/catalog.json", "data/bookings.json"),
            ("tests/fixtures/catalog.json", "tests/fixtures/bookings.json"),
        )
        for catalog_path, bookings_path in pairs:
            films = {film["id"]: film for film in self._load(catalog_path)["films"]}
            for booking in self._load(bookings_path):
                with self.subTest(bookings=bookings_path, booking=booking.get("id")):
                    film = films.get(booking.get("filmId"))
                    self.assertIsNotNone(
                        film, f"Unknown filmId: {booking.get('filmId')}"
                    )
                    self.assertEqual(booking.get("title"), film["title"])
                    self.assertEqual(booking.get("poster"), film["poster"])


if __name__ == "__main__":
    unittest.main()
