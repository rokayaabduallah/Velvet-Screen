from pathlib import Path
from typing import Optional

from flask import Flask, jsonify, render_template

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
    app.extensions["cinema_store"] = store

    @app.get("/")
    def index():
        return render_template("index.html")

    @app.get("/api/catalog")
    def api_catalog():
        return jsonify({"catalog": store.load_catalog()})

    @app.get("/api/bookings")
    def api_bookings():
        return jsonify({"bookings": store.load_bookings()})

    @app.errorhandler(JsonDataError)
    def handle_json_data_error(error):
        return jsonify({"error": str(error)}), 500

    return app


app = create_app()


if __name__ == "__main__":
    app.run(debug=True)
