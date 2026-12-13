# Velvet Screen — Flask JSON Demo

A local single-page cinema booking demo built with Flask. The schedule, seat
selection, checkout, digital pass, and My Tickets views all run against a
Flask API backed by JSON files. There is no database.

## Requirements

- Python 3.9 or newer
- A modern browser

## Setup

From the project root, create and activate a virtual environment:

```powershell
# Windows PowerShell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

```bash
# macOS / Linux
python3 -m venv .venv
source .venv/bin/activate
```

Install the dependencies:

```bash
python -m pip install -r requirements.txt
```

## Run the demo

```bash
python app.py
```

Open <http://127.0.0.1:5000> in your browser.

The development server enables Flask debug mode. It is intended for local use
only; do not expose it to a network.

## Run the tests

With the virtual environment active:

```bash
python -m unittest discover -s tests -v
```

The tests use canonical seed files from `tests/fixtures/` and temporary data
directories. They do not change the live demo files in `data/`, and continue
to pass after you add bookings or edit the demo catalogue.

## Data files

`data/catalog.json` defines the demo programme: films, screening dates, seat
tiers and statically occupied seats, discount rates, the booking fee, and the
3D-glasses price. Edit it to change what the app displays. Refresh the browser
after changing it.

`data/bookings.json` is the only booking store. It starts with three sample
bookings and receives every new or cancelled booking from the API. Writes are
atomic, so an interrupted save leaves the previous file intact.

To reset the demo, stop the server and restore the sample bookings file from
version control:

```bash
git restore data/bookings.json
```

If this is not a Git checkout, restore `bookings.json` from your own backup
instead. Restart the server after restoring it. The sample Dune: Part Three
booking for Thu Dec 10 at 19:30 holds seats B3 and B4, which appears as
unavailable in that screening.

## Demo limitations

- This is a single-user, local-only demonstration — not a production booking
  system. Do not expose it publicly.
- JSON files are the only persistence. Do not run multiple Flask processes
  against the same data directory: the booking lock is process-local.
- Authentication, account creation, payment, and refunds are simulations. A
  cancellation only updates the booking's status and refunded amount; no money
  moves.
- The checkout includes mock password and card fields for visual fidelity, but
  those values are never sent to the server or written to disk. Never enter
  real credentials.
- Digital passes and QR codes are display-only; there is no ticket scanning or
  validation.
- Because there are no real accounts, anyone using the local app can view and
  cancel all bookings in `data/bookings.json`.
