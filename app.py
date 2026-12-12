from pathlib import Path
from typing import Optional

from flask import Flask, jsonify, render_template, request
from werkzeug.exceptions import HTTPException

from booking_service import BookingError, BookingService
from json_store import JsonDataError, JsonStore

BASE_DIR = Path(__file__).resolve().parent


def create_app(data_dir: Optional[Path] = None) -> Flask:
    app = Flask(
        __name__,
        template_folder=str(BASE_DIR / "templates"),
        static_folder=str(BASE_DIR / "static"),
    )
    app.config["DATA_DIR"] = Path(data_dir) if data_dir is not None else BASE_DIR / "data"
    store = JsonStore(app.config["DATA_DIR"])
    service = BookingService(store)
    app.extensions["cinema_store"] = store
    app.extensions["booking_service"] = service

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.get("/api/catalog")
    def api_catalog():
        return jsonify({"catalog": store.load_catalog()})

    @app.get("/api/bookings")
    def api_bookings():
        return jsonify({"bookings": service.list_bookings()})

    @app.get("/api/bookings/<booking_id>")
    def api_booking(booking_id):
        booking = service.get_booking(booking_id)
        if booking is None:
            raise BookingError("Booking not found.", 404)
        return jsonify({"booking": booking})

    @app.get("/api/seat-availability")
    def api_seat_availability():
        occupied = service.get_occupied_seats(
            request.args.get("filmId"),
            request.args.get("date"),
            request.args.get("time"),
            request.args.get("tier"),
        )
        return jsonify({"occupied": occupied})

    @app.post("/api/bookings")
    def api_create_booking():
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            raise BookingError("Request body must be a JSON object.")
        booking = service.create_booking(payload)
        return jsonify({"booking": booking}), 201

    @app.post("/api/bookings/<booking_id>/cancel")
    def api_cancel_booking(booking_id):
        booking = service.cancel_booking(booking_id)
        return jsonify({"booking": booking})

    @app.errorhandler(BookingError)
    def handle_booking_error(error):
        return jsonify({"error": error.message}), error.status_code

    @app.errorhandler(JsonDataError)
    def handle_json_data_error(error):
        return jsonify({"error": str(error)}), 500

    @app.errorhandler(Exception)
    def handle_unexpected_error(error):
        if isinstance(error, HTTPException):
            return error.get_response()

        app.logger.error(
            "Unhandled request error",
            exc_info=(type(error), error, error.__traceback__),
        )
        if request.path.startswith("/api/"):
            return jsonify({"error": "Internal server error."}), 500
        return "Internal server error.", 500

    return app


app = create_app()


if __name__ == "__main__":
    app.run(debug=True)
