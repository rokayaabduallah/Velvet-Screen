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

    def test_unexpected_api_exception_returns_logged_json_error(self):
        def fail():
            raise RuntimeError("sensitive implementation detail")

        self.app.add_url_rule(
            "/api/test-unexpected-error",
            endpoint="test_unexpected_api_error",
            view_func=fail,
        )

        with self.assertLogs(self.app.logger.name, level="ERROR") as captured:
            response = self.client.get("/api/test-unexpected-error")
        try:
            self.assertEqual(response.status_code, 500)
            self.assertEqual(response.content_type, "application/json")
            self.assertEqual(
                response.get_json(), {"error": "Internal server error."}
            )
            self.assertNotIn("sensitive implementation detail", response.get_data(as_text=True))
        finally:
            response.close()

        self.assertIn("sensitive implementation detail", "\n".join(captured.output))


if __name__ == "__main__":
    unittest.main()
