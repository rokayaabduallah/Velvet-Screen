import re
import unittest
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
APP_JS = PROJECT_ROOT / "static" / "js" / "app.js"
INDEX_HTML = PROJECT_ROOT / "templates" / "index.html"


class FrontendContractTests(unittest.TestCase):
    def setUp(self):
        self.source = APP_JS.read_text(encoding="utf-8")
        self.html = INDEX_HTML.read_text(encoding="utf-8")

    def test_browser_uses_flask_endpoints(self):
        for endpoint in (
            "/api/catalog",
            "/api/bookings",
            "/api/seat-availability",
            "/api/bookings/",
        ):
            with self.subTest(endpoint=endpoint):
                self.assertIn(endpoint, self.source)
        self.assertIn("requestJSON", self.source)

    def test_browser_has_no_local_storage_or_seed_data(self):
        for removed in (
            "localStorage",
            "seedBookings",
            "loadBookings",
            "saveBookings",
            "velvetScreen.bookings.v1",
            "var FILMS",
            "var DATES",
            "var TIERS",
        ):
            with self.subTest(removed=removed):
                self.assertNotIn(removed, self.source)

    def test_booking_submit_uses_explicit_allowlist(self):
        match = re.search(
            r"function bookingPayload\(\) \{(.*?)\n  \}", self.source, re.DOTALL
        )
        self.assertIsNotNone(match)
        body = match.group(1)

        for field in (
            "filmId",
            "date",
            "time",
            "tier",
            "seats",
            "discountRate",
            "glasses",
            "mode",
            "guest",
        ):
            with self.subTest(field=field):
                self.assertIn(field + ":", body)

        for forbidden in ("password", "card", "expiry", "cvc", "total"):
            with self.subTest(forbidden=forbidden):
                self.assertNotIn(forbidden, body.lower())

    def test_page_has_no_example_password_or_card_values(self):
        for value in (
            'value="velvet-screen"',
            'value="4532 8841 2207 8841"',
            'value="09/28"',
            'value="412"',
        ):
            with self.subTest(value=value):
                self.assertNotIn(value, self.html)

    def test_seat_checkout_waits_for_server_availability(self):
        guard = re.search(
            r"function goToCheckout\(\) \{(.*?)\n  \}", self.source, re.DOTALL
        )
        self.assertIsNotNone(guard)
        self.assertIn("state.seatAvailabilityReady", guard.group(1))
        self.assertRegex(
            self.source,
            r"state\.seatAvailabilityReady\s*=\s*true",
        )
        self.assertRegex(
            self.source,
            r"var canContinue\s*=\s*count\s*>\s*0\s*&&\s*state\.seatAvailabilityReady",
        )
        self.assertIn("button.disabled = !canContinue", self.source)

    def test_date_tabs_are_rendered_from_catalogue(self):
        self.assertIn('id="date-tabs"', self.html)
        self.assertNotIn('class="pill date-tab', self.html)
        self.assertRegex(
            self.source,
            r"(?s)function renderDateTabs\(\).*?state\.dates\.map",
        )

    def test_discount_options_are_rendered_from_catalogue(self):
        self.assertIn('id="discount-options"', self.html)
        self.assertNotIn("data-discount=", self.html)
        self.assertRegex(
            self.source,
            r"(?s)function renderDiscountOptions\(\).*?state\.discounts\.map",
        )


if __name__ == "__main__":
    unittest.main()
