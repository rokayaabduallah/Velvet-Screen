from pathlib import Path
from typing import Optional

from flask import Flask, render_template

BASE_DIR = Path(__file__).resolve().parent


def create_app(data_dir: Optional[Path] = None) -> Flask:
    app = Flask(
        __name__,
        template_folder=str(BASE_DIR / "templates"),
        static_folder=str(BASE_DIR / "static"),
    )
    app.config["DATA_DIR"] = Path(data_dir) if data_dir is not None else BASE_DIR / "data"

    @app.get("/")
    def index():
        return render_template("index.html")

    return app


app = create_app()


if __name__ == "__main__":
    app.run(debug=True)
