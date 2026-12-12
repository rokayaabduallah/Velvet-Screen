import unittest

from app import create_app


class FlaskShellTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app()
        self.app.config.update(TESTING=True)
        self.client = self.app.test_client()

    def test_root_renders_all_five_views(self):
        response = self.client.get("/")
        try:
            self.assertEqual(response.status_code, 200)
            for view in ("schedule", "seats", "checkout", "pass", "tickets"):
                self.assertIn(f'data-view="{view}"'.encode(), response.data)
        finally:
            response.close()

    def test_existing_assets_are_served(self):
        for path in (
            "/static/css/styles.css",
            "/static/js/app.js",
            "/static/js/vendor/qrcode.js",
            "/static/assets/images/hero-cinema.jpg",
        ):
            with self.subTest(path=path):
                response = self.client.get(path)
                try:
                    self.assertEqual(response.status_code, 200)
                finally:
                    response.close()


if __name__ == "__main__":
    unittest.main()
