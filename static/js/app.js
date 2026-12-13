/* ============================================================
   VELVET SCREEN — Unified cinema reservation template
   Flask/JSON-backed state, routing, booking flow, and API calls.
   ============================================================ */
(function () {
  "use strict";

  /* ---------- API helpers ---------- */
  async function requestJSON(url, options) {
    var response;
    try {
      response = await fetch(url, options);
    } catch (error) {
      throw new Error("Could not reach the cinema server.");
    }

    var body = null;
    try {
      body = await response.json();
    } catch (error) {
      body = null;
    }

    if (!response.ok) {
      throw new Error(
        (body && body.error) || "Request failed with status " + response.status + "."
      );
    }
    return body || {};
  }

  /* ---------- DOM helpers ---------- */
  function $(sel, root) {
    return (root || document).querySelector(sel);
  }

  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function money(value) {
    return Number(value || 0).toLocaleString("en-US") + " EGP";
  }

  function getFilm(id) {
    return state.films.filter(function (film) { return film.id === id; })[0] || state.films[0];
  }

  function sortSeats(seats) {
    return seats.slice().sort(function (a, b) {
      if (a.charAt(0) !== b.charAt(0)) return a.charCodeAt(0) - b.charCodeAt(0);
      return parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10);
    });
  }

  function seatText(seats) {
    if (!seats.length) return "No seats selected";
    var byRow = {};
    sortSeats(seats).forEach(function (code) {
      var row = code.charAt(0);
      if (!byRow[row]) byRow[row] = [];
      byRow[row].push(code.slice(1));
    });
    return Object.keys(byRow).map(function (row) {
      var nums = byRow[row];
      return "Row " + row + ", Seat" + (nums.length > 1 ? "s " : " ") + nums.join(" & ");
    }).join(" • ");
  }

  function seatCodesInline(seats) {
    return sortSeats(seats).join(", ");
  }

  /* ---------- State ---------- */
  var state = {
    view: "schedule",
    dateIndex: 0,
    format: "ALL",
    query: "",
    filmId: "dune-part-three",
    showtime: "19:30",
    tier: "vip",
    seats: [],
    occupiedSeats: [],
    seatAvailabilityReady: false,
    seatDefaultsPending: true,
    mode: "register",
    account: {
      name: "Elena Vance",
      email: "elena.vance@cinema.org",
      phone: "+20 100 234 8910"
    },
    discountRate: 0,
    discountLabel: "",
    glasses: true,
    payment: "card",
    films: [],
    dates: [],
    tiers: {},
    discounts: [],
    bookingFee: 0,
    glassesPrice: 0,
    bookings: [],
    activePassId: null,
    bookingQuery: "",
    processing: false
  };

  async function loadInitialData() {
    var results = await Promise.all([
      requestJSON("/api/catalog"),
      requestJSON("/api/bookings")
    ]);
    var catalog = results[0].catalog;
    if (
      !catalog ||
      !Array.isArray(catalog.films) ||
      !Array.isArray(catalog.dates) ||
      !catalog.tiers ||
      !Array.isArray(catalog.discounts) ||
      !catalog.discounts.length
    ) {
      throw new Error("The catalogue response is incomplete.");
    }
    if (!catalog.films.length || !catalog.dates.length) {
      throw new Error("The catalogue is empty.");
    }

    state.films = catalog.films;
    state.dates = catalog.dates;
    state.tiers = catalog.tiers;
    state.discounts = catalog.discounts;
    state.bookingFee = Number(catalog.booking_fee) || 0;
    state.glassesPrice = Number(catalog.glasses_price) || 0;
    state.bookings = Array.isArray(results[1].bookings) ? results[1].bookings : [];

    var preferred = getFilm("dune-part-three");
    state.filmId = preferred.id;
    state.showtime =
      preferred.times.indexOf("19:30") !== -1 ? "19:30" : preferred.times[0];
    state.tier = state.tiers.vip ? "vip" : Object.keys(state.tiers)[0];

    var defaultDiscount =
      state.discounts.filter(function (discount) {
        return Math.abs(Number(discount.rate) - 0.2) < 0.0001;
      })[0] || state.discounts[0];
    if (defaultDiscount) {
      state.discountRate = Number(defaultDiscount.rate);
      state.discountLabel = defaultDiscount.label;
    }

    updateActivePass();
  }

  async function refreshBookings() {
    var data = await requestJSON("/api/bookings");
    state.bookings = Array.isArray(data.bookings) ? data.bookings : [];
    updateActivePass();
  }

  function updateActivePass() {
    state.activePassId =
      (state.bookings.filter(function (booking) {
        return booking.status === "confirmed";
      })[0] ||
        state.bookings[0] ||
        {}).id || null;
  }

  /* ---------- Toasts ---------- */
  function toast(message, type) {
    var stack = $("#toast-stack");
    if (!stack) return;
    var el = document.createElement("div");
    el.className = "toast" + (type === "success" ? " is-success" : type === "error" ? " is-error" : "");
    var icon = type === "success" ? "check_circle" : type === "error" ? "error" : "info";
    el.innerHTML = '<span class="icon" aria-hidden="true">' + icon + "</span><span>" + esc(message) + "</span>";
    stack.appendChild(el);
    window.setTimeout(function () {
      el.classList.add("is-leaving");
      window.setTimeout(function () { el.remove(); }, 200);
    }, 3600);
  }

  /* ---------- Schedule ---------- */
  function renderCarousels() {
    var query = state.query.trim().toLowerCase();
    ["now", "cult"].forEach(function (row) {
      var el = $("#carousel-" + row);
      if (!el) return;
      var films = state.films.filter(function (film) {
        var matchesFormat = state.format === "ALL" || film.format === state.format;
        var haystack = (film.title + " " + film.director).toLowerCase();
        var matchesQuery = !query || haystack.indexOf(query) !== -1;
        return film.row === row && matchesFormat && matchesQuery;
      });

      if (!films.length) {
        el.innerHTML = '<p class="carousel-empty">No films match this filter. Try another format or clear your search.</p>';
        return;
      }

      el.innerHTML = films.map(function (film) {
        return (
          '<button type="button" class="movie-card" data-film-id="' + film.id + '" aria-label="View ' + esc(film.title) + ' details and showtimes">' +
            '<span class="poster-wrap">' +
              '<img src="' + film.poster + '" alt="' + esc(film.title) + ' poster" loading="lazy">' +
              '<span class="poster-format">' + esc(film.format) + "</span>" +
            "</span>" +
            '<span class="movie-card-copy">' +
              '<span class="movie-title">' + esc(film.title) + "</span>" +
              '<span class="movie-meta"><span class="text-gold">★ ' + esc(film.rating) + "</span> • " + esc(film.runtime) + "</span>" +
            "</span>" +
          "</button>"
        );
      }).join("");

      $$("[data-film-id]", el).forEach(function (button) {
        button.addEventListener("click", function () {
          openModal(getFilm(button.getAttribute("data-film-id")));
        });
      });
    });
  }

  function renderDateTabs() {
    var tabs = $("#date-tabs");
    tabs.innerHTML = state.dates.map(function (date, index) {
      return (
        '<button type="button" class="pill date-tab' +
          (index === state.dateIndex ? " is-active" : "") +
          '" data-date="' + index + '" role="tab" aria-selected="' +
          (index === state.dateIndex ? "true" : "false") + '">' +
          esc(date.short) +
        "</button>"
      );
    }).join("");
  }

  function renderDiscountOptions() {
    var container = $("#discount-options");
    container.innerHTML = state.discounts.map(function (discount) {
      var rate = Number(discount.rate);
      var label = String(discount.label || "Discount");
      var title = label.replace(/\s*\([^)]*\)\s*$/, "");
      var percent = Math.round(rate * 100);
      var subtitle = rate === 0
        ? "Full fare • 0% off"
        : percent + "% OFF • Demo rate";
      var active = rate === state.discountRate;

      return (
        '<button type="button" class="option-card' +
          (active ? " is-active" : "") +
          '" data-discount="' + esc(rate) + '" data-label="' + esc(label) +
          '" role="radio" aria-checked="' + (active ? "true" : "false") + '">' +
          '<span class="option-title">' + esc(title) + "</span>" +
          '<span class="option-sub">' + esc(subtitle) + "</span>" +
        "</button>"
      );
    }).join("");
  }

  function updateDateTabs() {
    $$(".date-tab").forEach(function (tab) {
      var active = Number(tab.getAttribute("data-date")) === state.dateIndex;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
    updateMobileScheduleBar();
  }

  function updateFormatTabs() {
    $$(".fmt-pill").forEach(function (pill) {
      pill.classList.toggle("is-active", pill.getAttribute("data-format") === state.format);
    });
  }

  function updateMobileScheduleBar() {
    var film = getFilm(state.filmId);
    var title = $("#mobile-film-title");
    var meta = $("#mobile-film-meta");
    if (title) title.textContent = film.title;
    if (meta) meta.textContent = state.dates[state.dateIndex].short + " • " + state.showtime + " • " + film.format;
  }

  /* ---------- Modal ---------- */
  var modalFilm = null;
  var modalTime = null;
  var lastFocused = null;

  function openModal(film) {
    modalFilm = film;
    modalTime = film.times[0];
    lastFocused = document.activeElement;
    state.filmId = film.id;
    state.showtime = modalTime;
    updateMobileScheduleBar();

    $("#modal-poster").src = film.poster;
    $("#modal-poster").alt = film.title + " poster";
    $("#modal-format-badge").textContent = film.format;
    $("#modal-meta-badge").textContent = "★ " + film.rating + " • " + film.runtime;
    $("#modal-title").textContent = film.title;
    $("#modal-director").textContent = "DIR. " + film.director.toUpperCase() + " • " + film.hall.toUpperCase();
    $("#modal-desc").textContent = film.desc;
    $("#modal-date-label").textContent = state.dates[state.dateIndex].short;
    $("#modal-price").textContent = money(film.price);

    renderModalTimes();

    var modal = $("#film-modal");
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    window.setTimeout(function () { $("#modal-close").focus(); }, 60);
  }

  function renderModalTimes() {
    var wrap = $("#modal-times");
    wrap.innerHTML = "";
    if (!modalFilm) return;

    modalFilm.times.forEach(function (time, index) {
      var pill = document.createElement("button");
      pill.type = "button";
      pill.className = "time-pill" + (index === 0 ? " is-active" : "");
      pill.textContent = time + " • " + modalFilm.format;
      pill.setAttribute("aria-pressed", index === 0 ? "true" : "false");
      pill.addEventListener("click", function () {
        modalTime = time;
        state.showtime = time;
        updateMobileScheduleBar();
        $$(".time-pill", wrap).forEach(function (item) {
          item.classList.remove("is-active");
          item.setAttribute("aria-pressed", "false");
        });
        pill.classList.add("is-active");
        pill.setAttribute("aria-pressed", "true");
      });
      wrap.appendChild(pill);
    });
  }

  function closeModal() {
    var modal = $("#film-modal");
    if (!modal.classList.contains("is-open")) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  function beginSeatSelection(filmId, showtime) {
    var film = getFilm(filmId);
    state.filmId = film.id;
    state.showtime = showtime || film.times[0];
    state.tier = state.tiers.vip ? "vip" : Object.keys(state.tiers)[0];
    state.seats = [];
    state.occupiedSeats = [];
    state.seatAvailabilityReady = false;
    state.seatDefaultsPending = true;
    navigate("seats");
  }

  function startBookingFromModal() {
    if (!modalFilm) return;
    closeModal();
    beginSeatSelection(modalFilm.id, modalTime);
  }

  /* ---------- Seats ---------- */
  function seatSvg(backFill, armFill, stroke, label, textFill, isVip) {
    var strokeWidth = isVip ? "1.5" : "1.4";
    return (
      '<svg viewBox="0 0 38 34" aria-hidden="true">' +
        '<rect x="5" y="2" width="28" height="21" rx="6" fill="' + backFill + '" stroke="' + stroke + '" stroke-width="' + strokeWidth + '"></rect>' +
        '<rect x="1.5" y="11" width="5" height="14" rx="2.5" fill="' + armFill + '" stroke="' + stroke + '" stroke-width="1.2"></rect>' +
        '<rect x="31.5" y="11" width="5" height="14" rx="2.5" fill="' + armFill + '" stroke="' + stroke + '" stroke-width="1.2"></rect>' +
        '<rect x="6.5" y="24" width="25" height="6.5" rx="2.5" fill="' + armFill + '" stroke="' + stroke + '" stroke-width="1.2"></rect>' +
        '<text x="19" y="16.5" text-anchor="middle" fill="' + textFill + '" font-family="Red Hat Mono, monospace" font-size="10" font-weight="600">' + label + "</text>" +
      "</svg>"
    );
  }

  function renderSeatGrid() {
    var tier = state.tiers[state.tier];
    var isVip = state.tier === "vip";
    var grid = $("#seat-grid");
    var html = "";

    tier.rows.forEach(function (row) {
      html += '<div class="seat-row' + (isVip ? "" : " is-std") + '">';
      html += '<span class="row-label" aria-hidden="true">' + row + "</span>";

      for (var seat = 1; seat <= tier.cols; seat++) {
        if (seat === tier.aisle) html += '<span class="aisle" aria-hidden="true"></span>';
        var code = row + seat;
        var occupied = state.occupiedSeats.indexOf(code) !== -1;
        var selected = state.seats.indexOf(code) !== -1;
        var label = occupied ? "×" : String(seat);

        html += '<button type="button" class="seat-btn" data-seat="' + code + '"' +
          ' aria-label="Row ' + row + ', seat ' + seat + (occupied ? " — occupied" : selected ? " — selected" : "") + '"' +
          ' aria-pressed="' + (selected ? "true" : "false") + '"' +
          (occupied ? " disabled" : "") + ">";

        if (occupied) {
          html += seatSvg("#1D1B1C", "#151314", "#3D3335", label, "#C9BCBE", isVip);
        } else if (selected) {
          html += seatSvg("#B91C2E", "#93001C", "#FFB3B1", code, "#FFFFFF", isVip);
        } else {
          html += seatSvg("#2C292A", "#211F20", isVip ? "#FEF3C7" : "#AA8987", label, "#F2ECEE", isVip);
        }

        html += "</button>";
      }

      html += '<span class="row-label" aria-hidden="true">' + row + "</span>";
      html += "</div>";
    });

    grid.className = "seat-grid" + (isVip ? "" : " is-std");
    grid.innerHTML = html;
  }

  function renderSeatSummary() {
    var count = state.seats.length;
    var price = state.tiers[state.tier].price;
    var subtotal = count * price;
    var fee = count ? state.bookingFee : 0;
    var total = subtotal + fee;
    var wrap = $("#selected-seats");

    if (!count) {
      wrap.innerHTML = '<p class="empty-note">No seats selected yet. Tap a seat to begin.</p>';
    } else {
      wrap.innerHTML = sortSeats(state.seats).map(function (code) {
        return (
          '<span class="seat-chip">Row ' + code.charAt(0) + " • " + code.slice(1) +
            '<button type="button" data-remove-seat="' + code + '" aria-label="Remove seat ' + code + '">' +
              '<span class="icon" aria-hidden="true">close</span>' +
            "</button>" +
          "</span>"
        );
      }).join("");
    }

    $("#ticket-count-label").textContent = count + " × " + state.tiers[state.tier].label + " (" + price + " EGP)";
    $("#subtotal-amount").textContent = money(subtotal);
    $("#fee-amount").textContent = money(fee);
    $("#total-amount").textContent = money(total);

    var mobileTitle = $("#mobile-seats-title");
    var mobileTotal = $("#mobile-seats-total");
    if (mobileTitle) mobileTitle.textContent = count ? "Seats: " + seatCodesInline(state.seats) : "No seats selected";
    if (mobileTotal) mobileTotal.textContent = "Total: " + money(total) + " (incl. fee)";

    var canContinue = count > 0 && state.seatAvailabilityReady;
    ["#seats-continue", "#seats-continue-mobile"].forEach(function (selector) {
      var button = $(selector);
      if (!button) return;
      button.disabled = !canContinue;
      button.classList.toggle("is-disabled", !canContinue);
    });
  }

  var seatRequestId = 0;

  function allSeats(tier) {
    var seats = [];
    tier.rows.forEach(function (row) {
      for (var number = 1; number <= tier.cols; number++) {
        seats.push(row + number);
      }
    });
    return seats;
  }

  function applyDefaultSeats() {
    var tier = state.tiers[state.tier];
    var occupied = state.occupiedSeats;

    if (!state.seatDefaultsPending) {
      state.seats = state.seats.filter(function (seat) {
        return occupied.indexOf(seat) === -1;
      });
      return;
    }

    var defaults = tier.defaultSeats || [];
    var kept = defaults.filter(function (seat) {
      return occupied.indexOf(seat) === -1;
    });
    var available = allSeats(tier).filter(function (seat) {
      return occupied.indexOf(seat) === -1 && kept.indexOf(seat) === -1;
    });
    var needed = Math.max(0, defaults.length - kept.length);
    state.seats = kept.concat(available.slice(0, needed));
    state.seatDefaultsPending = false;
  }

  function seatAvailabilityUrl() {
    var date = state.dates[state.dateIndex] || state.dates[0];
    return (
      "/api/seat-availability?filmId=" + encodeURIComponent(state.filmId) +
      "&date=" + encodeURIComponent(date.label) +
      "&time=" + encodeURIComponent(state.showtime) +
      "&tier=" + encodeURIComponent(state.tier)
    );
  }

  function renderSeatViewHeader() {
    var film = getFilm(state.filmId);
    var tier = state.tiers[state.tier];
    if (!film || !tier) return;

    $("#seat-film-title").textContent = film.title;
    $("#seat-film-meta").textContent =
      state.dates[state.dateIndex].short + " • " + state.showtime + " • " + film.hall.toUpperCase();

    $$(".tier-btn").forEach(function (button) {
      var active = button.getAttribute("data-tier") === state.tier;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    $("#hall-label").textContent = tier.hallLabel;
    $("#legend-available").textContent = tier.legend;
  }

  function renderSeatView() {
    renderSeatViewHeader();
    renderSeatGrid();
    renderSeatSummary();
  }

  async function loadSeatView() {
    var requestId = ++seatRequestId;
    state.seatAvailabilityReady = false;
    renderSeatViewHeader();

    var grid = $("#seat-grid");
    grid.className = "seat-grid" + (state.tier === "vip" ? "" : " is-std");
    grid.innerHTML = '<p class="empty-note">Loading seat availability…</p>';
    renderSeatSummary();

    try {
      var data = await requestJSON(seatAvailabilityUrl());
      if (requestId !== seatRequestId || state.view !== "seats") return;
      state.occupiedSeats = Array.isArray(data.occupied) ? data.occupied : [];
      applyDefaultSeats();
      state.seatAvailabilityReady = true;
      renderSeatView();
    } catch (error) {
      if (requestId !== seatRequestId || state.view !== "seats") return;
      state.occupiedSeats = [];
      state.seats = [];
      renderSeatViewHeader();
      renderSeatSummary();
      grid.innerHTML =
        '<p class="empty-note">Could not load seat availability. ' +
          '<button type="button" class="btn btn-primary btn-sm" id="retry-seats">Retry</button>' +
        "</p>";
      var retry = $("#retry-seats");
      if (retry) retry.addEventListener("click", loadSeatView);
      toast(error.message, "error");
    }
  }

  function setTier(tierKey) {
    if (!state.tiers[tierKey]) return;
    if (state.tier !== tierKey) {
      state.tier = tierKey;
      state.seats = [];
      state.seatDefaultsPending = true;
    }
    loadSeatView();
  }

  function toggleSeat(code, fromGrid) {
    var index = state.seats.indexOf(code);
    if (index !== -1) {
      state.seats.splice(index, 1);
    } else {
      if (state.seats.length >= 8) {
        toast("You can reserve up to 8 seats per booking.", "error");
        return;
      }
      state.seats.push(code);
    }
    renderSeatGrid();
    renderSeatSummary();
    if (fromGrid) {
      var nextSeat = $('#seat-grid .seat-btn[data-seat="' + code + '"]');
      if (nextSeat) nextSeat.focus();
    }
  }

  function goToCheckout() {
    if (!state.seatAvailabilityReady) {
      toast("Please wait for seat availability before continuing.", "error");
      return;
    }

    if (!state.seats.length) {
      toast("Choose at least one seat before continuing.", "error");
      var card = $(".summary-card");
      if (card) {
        card.classList.remove("shake");
        void card.offsetWidth;
        card.classList.add("shake");
      }
      return;
    }
    navigate("checkout");
  }

  /* ---------- Checkout ---------- */
  function checkoutTotals() {
    var count = state.seats.length;
    var subtotal = count * state.tiers[state.tier].price;
    var discount = Math.round(subtotal * state.discountRate);
    var glasses = state.glasses ? count * state.glassesPrice : 0;
    var fee = count ? state.bookingFee : 0;
    return {
      count: count,
      subtotal: subtotal,
      discount: discount,
      glasses: glasses,
      fee: fee,
      total: subtotal - discount + glasses + fee
    };
  }

  function renderCheckout() {
    var film = getFilm(state.filmId);
    var totals = checkoutTotals();
    var hasSeats = totals.count > 0;

    $("#checkout-poster").src = film.poster;
    $("#checkout-poster").alt = film.title + " poster";
    $("#checkout-film-title").textContent = film.title;
    $("#checkout-film-meta").textContent = state.dates[state.dateIndex].short + " • " + state.showtime;
    $("#checkout-hall-line").textContent = (state.tier === "vip" ? "VIP " : "") + film.hall.toUpperCase();
    $("#checkout-seats-line").textContent = hasSeats
      ? seatText(state.seats).toUpperCase()
      : "NO SEATS SELECTED";

    $("#checkout-subtotal-label").textContent = totals.count + " × " + state.tiers[state.tier].label + " Seats";
    $("#checkout-subtotal").textContent = money(totals.subtotal);

    $("#discount-row").hidden = state.discountRate === 0;
    $("#discount-label").textContent = state.discountLabel;
    $("#discount-amount").textContent = "-" + money(totals.discount);

    $("#glasses-row").hidden = !state.glasses || !hasSeats;
    $("#checkout-glasses-label").textContent = totals.count + " × 3D Glasses";
    $("#checkout-glasses").textContent = money(totals.glasses);

    $("#checkout-total").textContent = money(totals.total);
    $("#mobile-pay-total").textContent = money(totals.total);
    $("#pay-btn-label").textContent = state.payment === "boxoffice"
      ? "Reserve Seats • " + money(totals.total)
      : "Confirm & Pay " + money(totals.total);

    $("#glasses-pairs-label").textContent = String(totals.count);
    $("#glasses-price-label").textContent = state.glasses ? "+" + money(totals.count * state.glassesPrice) : "+0 EGP";

    $$("[data-action='confirm-pay']").forEach(function (button) {
      var disabled = !hasSeats || state.processing || !state.seatAvailabilityReady;
      button.disabled = disabled;
      button.classList.toggle("is-disabled", disabled);
    });

    $$(".segment").forEach(function (segment) {
      var active = segment.getAttribute("data-mode") === state.mode;
      segment.classList.toggle("is-active", active);
      segment.setAttribute("aria-selected", active ? "true" : "false");
    });
    $("#password-field-wrap").hidden = state.mode === "guest";

    $$(".option-card[data-discount]").forEach(function (option) {
      var active = parseFloat(option.getAttribute("data-discount")) === state.discountRate;
      option.classList.toggle("is-active", active);
      option.setAttribute("aria-checked", active ? "true" : "false");
    });

    $$(".pay-option").forEach(function (option) {
      var active = option.getAttribute("data-payment") === state.payment;
      option.classList.toggle("is-active", active);
      option.setAttribute("aria-checked", active ? "true" : "false");
    });

    $("#card-inputs").hidden = state.payment !== "card";
    $("#glasses-toggle").checked = state.glasses;
  }

  function bookingPayload() {
    var email = state.account.email.trim();
    var guest = {
      name: state.account.name.trim(),
      phone: state.account.phone.trim()
    };
    if (email) guest.email = email;

    return {
      filmId: state.filmId,
      date: state.dates[state.dateIndex].label,
      time: state.showtime,
      tier: state.tier,
      seats: sortSeats(state.seats),
      discountRate: state.discountRate,
      glasses: state.glasses,
      mode: state.mode,
      guest: guest
    };
  }

  async function confirmPayment() {
    if (state.processing) return;

    if (!state.seats.length) {
      toast("Your reservation has no seats yet.", "error");
      navigate("seats");
      return;
    }

    if (!state.account.name.trim()) {
      toast("Add a guest name to issue the pass.", "error");
      $("#checkout-name").focus();
      return;
    }

    if (state.mode === "register" && !state.account.email.trim()) {
      toast("Add an email address for your account.", "error");
      $("#checkout-email").focus();
      return;
    }

    state.processing = true;
    var originalLabel = $("#pay-btn-label").textContent;
    $("#pay-btn-label").textContent = "Processing…";
    $$("[data-action='confirm-pay']").forEach(function (button) {
      button.disabled = true;
    });

    try {
      var data = await requestJSON("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bookingPayload())
      });
      var booking = data.booking;
      if (!booking) throw new Error("The server did not return a booking.");

      state.bookings.unshift(booking);
      state.activePassId = booking.id;
      state.seats = [];
      state.seatDefaultsPending = true;
      renderTickets();
      toast("Reservation " + booking.id + " confirmed.", "success");
      navigate("pass", booking.id);
    } catch (error) {
      toast(error.message || "Could not complete the booking.", "error");
    } finally {
      state.processing = false;
      if (originalLabel) $("#pay-btn-label").textContent = originalLabel;
      renderCheckout();
    }
  }

  /* ---------- Digital pass ---------- */
  function resolvePassBooking(id) {
    if (id) {
      return state.bookings.filter(function (booking) { return booking.id === id; })[0] || null;
    }
    if (state.activePassId) {
      var active = state.bookings.filter(function (booking) { return booking.id === state.activePassId; })[0];
      if (active) return active;
    }
    return state.bookings.filter(function (booking) { return booking.status === "confirmed"; })[0] ||
      state.bookings[0] || null;
  }

  function renderPass(id) {
    var booking = resolvePassBooking(id);
    var content = $("#pass-content");
    var empty = $("#pass-empty");

    if (!booking) {
      content.hidden = true;
      empty.hidden = false;
      return;
    }

    content.hidden = false;
    empty.hidden = true;
    state.activePassId = booking.id;

    var film = getFilm(booking.filmId);
    var cancelled = booking.status === "cancelled";
    var statusBadge = $("#pass-status-badge");

    $("#pass-poster").src = booking.poster;
    $("#pass-poster").alt = booking.title + " poster";
    statusBadge.textContent = cancelled ? "CANCELLED" : "CONFIRMED";
    statusBadge.className = "badge " + (cancelled ? "badge-error" : "badge-success");
    $("#pass-tier-badge").textContent = (booking.tier === "vip" ? "VIP LOUNGE" : "STANDARD HALL");
    $("#pass-title").textContent = booking.title;
    $("#pass-meta").textContent =
      booking.format + " • " + booking.hall.toUpperCase() + " • " + (film ? film.runtime : "");
    $("#pass-ticket-id").textContent = "#" + booking.id;
    $("#pass-showtime").textContent = booking.dateShort + " • " + booking.time;
    $("#pass-seats").textContent = seatText(booking.seats);
    $("#pass-guest").textContent = booking.name || "Guest";
    $("#pass-addons").textContent = booking.glasses
      ? (booking.glassesPairs || booking.seats.length) + " × 3D Glasses"
      : "None";
    $("#pass-total").textContent = money(booking.total);
    $("#pass-code").textContent = booking.id + "-" + sortSeats(booking.seats).join("");

    var stubNote = $(".pass-stub-note");
    if (stubNote) {
      stubNote.textContent = cancelled
        ? "This reservation was cancelled. Demo refund recorded for this booking."
        : "Doors open 20 min before showtime. Present QR at " + booking.hall.replace(/\s*\(.*?\)\s*/, "") + ".";
    }

    renderQr(booking);
  }

  function renderQr(booking) {
    var box = $("#qr-box");
    var payload = [
      "VELVET SCREEN",
      booking.id,
      booking.title,
      booking.dateShort + " " + booking.time,
      "Seats: " + seatCodesInline(booking.seats),
      booking.name,
      booking.hall
    ].join("\n");

    if (typeof window.qrcode === "function") {
      try {
        var qr = window.qrcode(0, "M");
        qr.addData(payload);
        qr.make();
        box.innerHTML = qr.createSvgTag(4, 0);
        return;
      } catch (error) {
        /* fall through to decorative code */
      }
    }

    box.innerHTML =
      '<svg viewBox="0 0 120 120" role="img" aria-label="Ticket QR code">' +
        '<rect width="120" height="120" fill="#FFFFFF"></rect>' +
        '<rect x="8" y="8" width="28" height="28" fill="none" stroke="#110F10" stroke-width="4"></rect>' +
        '<rect x="16" y="16" width="12" height="12" fill="#110F10"></rect>' +
        '<rect x="84" y="8" width="28" height="28" fill="none" stroke="#110F10" stroke-width="4"></rect>' +
        '<rect x="92" y="16" width="12" height="12" fill="#110F10"></rect>' +
        '<rect x="8" y="84" width="28" height="28" fill="none" stroke="#110F10" stroke-width="4"></rect>' +
        '<rect x="16" y="92" width="12" height="12" fill="#110F10"></rect>' +
        '<rect x="44" y="8" width="8" height="8" fill="#110F10"></rect>' +
        '<rect x="60" y="8" width="8" height="8" fill="#B91C2E"></rect>' +
        '<rect x="44" y="24" width="16" height="8" fill="#110F10"></rect>' +
        '<rect x="68" y="24" width="8" height="8" fill="#110F10"></rect>' +
        '<rect x="8" y="44" width="8" height="16" fill="#110F10"></rect>' +
        '<rect x="24" y="44" width="12" height="8" fill="#110F10"></rect>' +
        '<rect x="44" y="44" width="16" height="16" fill="#B91C2E"></rect>' +
        '<rect x="68" y="44" width="8" height="8" fill="#110F10"></rect>' +
        '<rect x="84" y="44" width="16" height="8" fill="#110F10"></rect>' +
        '<rect x="104" y="52" width="8" height="16" fill="#110F10"></rect>' +
        '<rect x="24" y="64" width="12" height="12" fill="#110F10"></rect>' +
        '<rect x="44" y="68" width="8" height="8" fill="#110F10"></rect>' +
        '<rect x="64" y="64" width="12" height="12" fill="#110F10"></rect>' +
        '<rect x="84" y="68" width="12" height="8" fill="#110F10"></rect>' +
        '<rect x="44" y="84" width="12" height="8" fill="#110F10"></rect>' +
        '<rect x="68" y="84" width="8" height="16" fill="#110F10"></rect>' +
        '<rect x="84" y="84" width="16" height="8" fill="#B91C2E"></rect>' +
        '<rect x="44" y="100" width="16" height="12" fill="#110F10"></rect>' +
        '<rect x="84" y="100" width="8" height="12" fill="#110F10"></rect>' +
        '<rect x="100" y="96" width="12" height="16" fill="#110F10"></rect>' +
      "</svg>";
  }

  /* ---------- My tickets ---------- */
  function renderTickets() {
    var list = $("#bookings-list");
    if (!list) return;
    var query = state.bookingQuery.trim().toLowerCase();

    var bookings = state.bookings.filter(function (booking) {
      if (!query) return true;
      var haystack = [
        booking.title,
        booking.id,
        booking.phone,
        booking.email,
        booking.date,
        booking.hall
      ].join(" ").toLowerCase();
      return haystack.indexOf(query) !== -1;
    });

    if (!bookings.length) {
      list.innerHTML =
        '<div class="empty-state">' +
          '<span class="icon" aria-hidden="true">receipt_long</span>' +
          "<h3>No bookings found</h3>" +
          "<p>Try a different title, phone number or ticket ID — or book a new screening.</p>" +
          '<a href="#/schedule" class="btn btn-primary btn-sm">Browse the Programme</a>' +
        "</div>";
      return;
    }

    list.innerHTML = bookings.map(function (booking) {
      var cancelled = booking.status === "cancelled";
      var badge = cancelled
        ? '<span class="badge badge-error">Cancelled</span>'
        : '<span class="badge badge-success">Confirmed</span>';

      var refundDetail = cancelled
        ? '<div><span class="detail-label">REFUND</span><span class="detail-value">' + money(booking.refunded) + " returned</span></div>"
        : '<div><span class="detail-label">DISCOUNT TIER</span><span class="detail-value">' + esc(booking.discountLabel) + "</span></div>";

      return (
        '<article class="booking-card' + (cancelled ? " is-cancelled" : "") + '" data-booking-id="' + esc(booking.id) + '">' +
          '<div class="booking-head">' +
            '<div class="booking-film">' +
              '<img class="booking-poster" src="' + esc(booking.poster) + '" alt="' + esc(booking.title) + ' poster" loading="lazy">' +
              "<div>" +
                '<span class="ticket-ref">TICKET #' + esc(booking.id) + " • " + esc(booking.phone || "Guest") + "</span>" +
                '<h2 class="booking-title">' + esc(booking.title) + "</h2>" +
                '<p class="booking-meta">' + esc(booking.dateShort) + " • " + esc(booking.time) + " • " + esc(booking.hall.toUpperCase()) + "</p>" +
              "</div>" +
            "</div>" +
            badge +
          "</div>" +

          '<div class="booking-details">' +
            '<div><span class="detail-label">SEATS</span><span class="detail-value">' + esc(seatText(booking.seats)) + "</span></div>" +
            '<div><span class="detail-label">TOTAL PAID</span><span class="detail-value is-gold">' +
              money(booking.total) + (booking.glasses ? " (incl. 3D)" : "") + "</span></div>" +
            refundDetail +
          "</div>" +

          (cancelled
            ? ""
            : '<div class="booking-actions">' +
                '<div class="booking-action-group">' +
                  '<a href="#/pass/' + esc(booking.id) + '" class="btn btn-primary btn-sm">' +
                    '<span class="icon" aria-hidden="true">qr_code_2</span> View Digital Pass' +
                  "</a>" +
                  '<button type="button" class="btn btn-danger-outline btn-sm" data-action="cancel-request">Cancel Reservation</button>' +
                "</div>" +
                '<span class="refund-note">Demo cancellation records a full refund</span>' +
              "</div>" +
              '<div class="cancel-panel" hidden>' +
                "<p>Release " + esc(seatText(booking.seats)) + " and refund " + money(booking.total) + "?</p>" +
                '<div class="cancel-panel-actions">' +
                  '<button type="button" class="btn-danger-solid" data-action="confirm-cancel">Confirm Cancellation</button>' +
                  '<button type="button" class="btn-keep" data-action="keep-booking">Keep Tickets</button>' +
                "</div>" +
              "</div>") +
        "</article>"
      );
    }).join("");
  }

  async function handleTicketAction(event) {
    var card = event.target.closest("[data-booking-id]");
    if (!card) return;
    var id = card.getAttribute("data-booking-id");
    var booking = state.bookings.filter(function (item) { return item.id === id; })[0];
    if (!booking) return;

    if (event.target.closest('[data-action="cancel-request"]')) {
      var panel = $(".cancel-panel", card);
      if (panel) panel.hidden = false;
      return;
    }

    if (event.target.closest('[data-action="keep-booking"]')) {
      var hiddenPanel = $(".cancel-panel", card);
      if (hiddenPanel) hiddenPanel.hidden = true;
      return;
    }

    var confirmButton = event.target.closest('[data-action="confirm-cancel"]');
    if (confirmButton) {
      if (confirmButton.disabled) return;
      confirmButton.disabled = true;
      confirmButton.textContent = "Cancelling…";
      try {
        var data = await requestJSON(
          "/api/bookings/" + encodeURIComponent(id) + "/cancel",
          { method: "POST" }
        );
        var updated = data.booking;
        if (!updated) throw new Error("The server did not return the cancelled booking.");
        state.bookings = state.bookings.map(function (item) {
          return item.id === updated.id ? updated : item;
        });
        renderTickets();
        toast(
          "Reservation " + updated.id + " cancelled. " +
            money(updated.refunded) + " refunded.",
          "success"
        );
      } catch (error) {
        toast(error.message || "Could not cancel the reservation.", "error");
        confirmButton.disabled = false;
        confirmButton.textContent = "Confirm Cancellation";
      }
    }
  }

  /* ---------- Routing ---------- */
  var VIEW_TITLES = {
    schedule: "Velvet Screen — Cinema, in vivid dark.",
    seats: "Seat Selection — Velvet Screen",
    checkout: "Payment & Register — Velvet Screen",
    pass: "Digital Admission Pass — Velvet Screen",
    tickets: "My Bookings — Velvet Screen"
  };

  function navigate(view, param) {
    var hash = "#/" + view + (param ? "/" + param : "");
    if (window.location.hash === hash) {
      showView(view, param);
    } else {
      window.location.hash = hash;
    }
  }

  function routeFromHash() {
    var raw = window.location.hash.replace(/^#\/?/, "");
    var parts = raw.split("/");
    var view = parts[0] || "schedule";
    var param = parts[1] || null;

    if (["schedule", "seats", "checkout", "pass", "tickets"].indexOf(view) === -1) {
      view = "schedule";
      param = null;
      window.history.replaceState(null, "", "#/schedule");
    }

    showView(view, param);
  }

  function configureTaskHeader(view) {
    var back = $("#task-back");
    var label = $("#task-back-label");
    var steps = $("#task-steps");
    var progress = $("#task-progress");
    var center = $("#task-center");

    steps.hidden = false;
    progress.hidden = false;
    center.hidden = true;

    $$(".step", steps).forEach(function (step) {
      var stepNumber = Number(step.getAttribute("data-step"));
      step.classList.toggle("is-active", (view === "seats" && stepNumber === 2) || (view === "checkout" && stepNumber === 3));
    });

    if (view === "seats") {
      back.setAttribute("href", "#/schedule");
      label.textContent = "Back to Schedule";
      progress.textContent = "STEP 2 OF 3 • SEATS";
    } else if (view === "checkout") {
      back.setAttribute("href", "#/seats");
      label.textContent = "Back to Seats";
      progress.textContent = "STEP 3 OF 3 • PAYMENT";
    } else {
      steps.hidden = true;
      progress.hidden = true;
      center.hidden = false;
      back.setAttribute("href", "#/tickets");
      label.textContent = "Back to My Bookings";
    }
  }

  async function showTicketsView() {
    try {
      await refreshBookings();
    } catch (error) {
      toast(error.message, "error");
    }
    if (state.view === "tickets") renderTickets();
  }

  async function showPassView(id) {
    var known = id && state.bookings.some(function (booking) {
      return booking.id === id;
    });
    if (id && !known) {
      try {
        var data = await requestJSON(
          "/api/bookings/" + encodeURIComponent(id)
        );
        if (data.booking) state.bookings.unshift(data.booking);
      } catch (error) {
        toast(error.message, "error");
      }
    }
    if (state.view === "pass") renderPass(id);
  }

  function showView(view, param) {
    state.view = view;

    $$(".view").forEach(function (section) {
      section.hidden = section.getAttribute("data-view") !== view;
    });

    var isFlow = view === "seats" || view === "checkout" || view === "pass";
    $("#site-header").hidden = isFlow;
    $("#task-header").hidden = !isFlow;

    $$(".nav-link").forEach(function (link) {
      var nav = link.getAttribute("data-nav");
      link.classList.toggle("is-active", nav === view || (view === "checkout" && nav === "register"));
    });

    $("#header-search-wrap").hidden = view === "tickets";
    $("#header-signin").hidden = view === "tickets";
    $("#header-book").hidden = view !== "tickets";

    if (isFlow) configureTaskHeader(view);

    if (view === "seats") loadSeatView();
    if (view === "checkout") renderCheckout();
    if (view === "pass") showPassView(param);
    if (view === "tickets") showTicketsView();

    document.title = VIEW_TITLES[view] || VIEW_TITLES.schedule;
    window.scrollTo(0, 0);

    var heading = $('[data-view="' + view + '"] h1');
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  }

  /* ---------- Events ---------- */
  function bindEvents() {
    /* Schedule filters */
    $$(".date-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        state.dateIndex = Number(tab.getAttribute("data-date"));
        updateDateTabs();
        var modalDate = $("#modal-date-label");
        if (modalDate) modalDate.textContent = state.dates[state.dateIndex].short;
      });
    });

    $$(".fmt-pill").forEach(function (pill) {
      pill.addEventListener("click", function () {
        state.format = pill.getAttribute("data-format");
        updateFormatTabs();
        renderCarousels();
      });
    });

    var filmSearch = $("#film-search");
    if (filmSearch) {
      filmSearch.addEventListener("input", function () {
        state.query = filmSearch.value;
        renderCarousels();
      });
    }

    $$(".carousel-btn").forEach(function (button) {
      button.addEventListener("click", function () {
        var target = document.getElementById(button.getAttribute("data-scroll-target"));
        if (!target) return;
        target.scrollBy({ left: Number(button.getAttribute("data-dir")) * 460, behavior: "smooth" });
      });
    });

    /* Hero */
    $("#hero-explore").addEventListener("click", function () { openModal(getFilm("dune-part-three")); });
    $("#hero-card-open").addEventListener("click", function () { openModal(getFilm("dune-part-three")); });
    $("#hero-quick-seats").addEventListener("click", function (event) {
      event.preventDefault();
      beginSeatSelection("dune-part-three", "19:30");
    });
    $("#mobile-schedule-cta").addEventListener("click", function () {
      if (!state.seats.length) {
        state.seats = [];
        state.occupiedSeats = [];
        state.seatAvailabilityReady = false;
        state.seatDefaultsPending = true;
      }
      navigate("seats");
    });

    /* Modal */
    $("#modal-close").addEventListener("click", closeModal);
    $("#modal-select-seats").addEventListener("click", startBookingFromModal);
    $("#film-modal").addEventListener("click", function (event) {
      if (event.target === this) closeModal();
    });
    document.addEventListener("keydown", function (event) {
      var modal = $("#film-modal");
      if (!modal.classList.contains("is-open")) return;
      if (event.key === "Escape") {
        closeModal();
        return;
      }
      if (event.key === "Tab") {
        var focusable = $$("button, [href], input", modal).filter(function (el) {
          return !el.disabled && el.offsetParent !== null;
        });
        if (!focusable.length) return;
        var first = focusable[0];
        var last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });

    /* Seat tiers + grid delegation */
    $$(".tier-btn").forEach(function (button) {
      button.addEventListener("click", function () { setTier(button.getAttribute("data-tier")); });
    });

    $("#seat-grid").addEventListener("click", function (event) {
      var seat = event.target.closest("[data-seat]");
      if (!seat || seat.disabled) return;
      toggleSeat(seat.getAttribute("data-seat"), true);
    });

    $("#selected-seats").addEventListener("click", function (event) {
      var remove = event.target.closest("[data-remove-seat]");
      if (!remove) return;
      toggleSeat(remove.getAttribute("data-remove-seat"), false);
    });

    $("#seats-continue").addEventListener("click", goToCheckout);
    $("#seats-continue-mobile").addEventListener("click", goToCheckout);

    /* Checkout */
    $$(".segment").forEach(function (segment) {
      segment.addEventListener("click", function () {
        state.mode = segment.getAttribute("data-mode");
        renderCheckout();
      });
    });

    $$(".option-card[data-discount]").forEach(function (option) {
      option.addEventListener("click", function () {
        state.discountRate = parseFloat(option.getAttribute("data-discount"));
        state.discountLabel = option.getAttribute("data-label");
        renderCheckout();
      });
    });

    $("#glasses-toggle").addEventListener("change", function () {
      state.glasses = this.checked;
      renderCheckout();
    });

    $$(".pay-option").forEach(function (option) {
      option.addEventListener("click", function () {
        state.payment = option.getAttribute("data-payment");
        renderCheckout();
      });
    });

    [["name", "#checkout-name"], ["email", "#checkout-email"], ["phone", "#checkout-phone"]].forEach(function (pair) {
      var input = $(pair[1]);
      if (!input) return;
      input.value = state.account[pair[0]];
      input.addEventListener("input", function () {
        state.account[pair[0]] = input.value;
      });
    });

    $$("[data-action='confirm-pay']").forEach(function (button) {
      button.addEventListener("click", confirmPayment);
    });

    /* Digital pass */
    $("#save-pass-btn").addEventListener("click", function () {
      toast("Digital pass saved. Opening print dialog…", "success");
      window.setTimeout(function () { window.print(); }, 250);
    });

    /* My tickets */
    $("#booking-search").addEventListener("input", function () {
      state.bookingQuery = this.value;
      renderTickets();
    });

    $("#bookings-list").addEventListener("click", handleTicketAction);

    /* Hash routing */
    window.addEventListener("hashchange", routeFromHash);
  }

  /* ---------- Init ---------- */
  function showStartupError(error) {
    toast(error.message || "Could not load the cinema programme.", "error");
    ["carousel-now", "carousel-cult"].forEach(function (id) {
      var carousel = document.getElementById(id);
      if (!carousel) return;
      carousel.innerHTML =
        '<p class="carousel-empty">Could not load the programme. ' +
          '<button type="button" class="btn btn-primary btn-sm" data-retry-data>Retry</button>' +
        "</p>";
    });
    $$("[data-retry-data]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.location.reload();
      });
    });
  }

  async function init() {
    try {
      await loadInitialData();
    } catch (error) {
      showStartupError(error);
      return;
    }

    renderDateTabs();
    renderDiscountOptions();
    bindEvents();
    updateDateTabs();
    updateFormatTabs();
    renderCarousels();
    updateMobileScheduleBar();

    if (!window.location.hash) {
      window.history.replaceState(null, "", "#/schedule");
      showView("schedule");
    } else {
      routeFromHash();
    }
  }

  init();
})();
