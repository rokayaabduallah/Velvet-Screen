/* ============================================================
   VELVET SCREEN — Unified cinema reservation template
   Front-end only: state, routing, booking flow, localStorage.
   ============================================================ */
(function () {
  "use strict";

  /* ---------- Data ---------- */
  var DATES = [
    { label: "Thu Dec 10", short: "THU DEC 10" },
    { label: "Fri Dec 11", short: "FRI DEC 11" },
    { label: "Sat Dec 12", short: "SAT DEC 12" },
    { label: "Sun Dec 13", short: "SUN DEC 13" }
  ];

  var FILMS = [
    {
      id: "dune-echoes",
      row: "now",
      title: "Dune: Echoes",
      director: "Denis Villeneuve",
      runtime: "155 MIN",
      rating: "9.1",
      format: "IMAX",
      hall: "Hall 2",
      price: 210,
      poster: "/static/assets/images/poster-dune-echoes.jpeg",
      times: ["16:30", "19:30", "22:15"],
      desc: "An exiled navigator journeys across the glowing amber dunes of the southern hemisphere to uncover an ancient acoustic vault before the twin suns eclipse."
    },
    {
      id: "velvet-noir",
      row: "now",
      title: "Velvet Noir",
      director: "Park Chan-wook",
      runtime: "114 MIN",
      rating: "8.7",
      format: "35MM",
      hall: "Hall 1",
      price: 170,
      poster: "/static/assets/images/poster-velvet-noir.jpg",
      times: ["17:15", "20:00", "22:45"],
      desc: "Under neon-drenched rain in downtown Seoul, a jazz club archivist uncovers a reel of missing 35mm film that implicates the city's most powerful patron."
    },
    {
      id: "neon-drift",
      row: "now",
      title: "Neon Drift: Tokyo",
      director: "Joseph Kosinski",
      runtime: "128 MIN",
      rating: "8.4",
      format: "IMAX",
      hall: "Hall 2",
      price: 210,
      poster: "/static/assets/images/poster-neon-drift.jpg",
      times: ["18:00", "21:15"],
      desc: "An underground street racer takes one final midnight run through Tokyo's subterranean expressways in a prototype electric coupe."
    },
    {
      id: "past-lives",
      row: "now",
      title: "Past Lives",
      director: "Celine Song",
      runtime: "106 MIN",
      rating: "8.9",
      format: "35MM",
      hall: "Hall 1",
      price: 170,
      poster: "/static/assets/images/poster-past-lives.png",
      times: ["17:15", "19:30", "22:00"],
      desc: "Screened from a newly struck 35mm archival print. Nora and Hae Sung, two deeply connected childhood sweethearts, reunite in New York for one fateful week."
    },
    {
      id: "golden-heist",
      row: "now",
      title: "The Golden Heist",
      director: "Steven Soderbergh",
      runtime: "122 MIN",
      rating: "8.2",
      format: "STD",
      hall: "Hall 4",
      price: 150,
      poster: "/static/assets/images/poster-golden-heist.jpg",
      times: ["16:45", "19:15", "21:45"],
      desc: "Set along the 1966 French Riviera, three retired jewel thieves stage one last sunlit caper during the Monte Carlo Grand Prix."
    },
    {
      id: "solaris",
      row: "now",
      title: "Solaris: Restored",
      director: "Andrei Tarkovsky",
      runtime: "167 MIN",
      rating: "9.0",
      format: "IMAX",
      hall: "Hall 2",
      price: 210,
      poster: "/static/assets/images/poster-solaris.jpg",
      times: ["15:30", "20:15"],
      desc: "4K laser restoration presented in our large-format IMAX auditorium with uncompressed 12-channel sound."
    },
    {
      id: "abyssal",
      row: "cult",
      title: "Abyssal Horizon",
      director: "James Cameron",
      runtime: "134 MIN",
      rating: "8.5",
      format: "IMAX",
      hall: "Hall 3",
      price: 210,
      poster: "/static/assets/images/poster-abyssal.jpg",
      times: ["18:30", "21:30"],
      desc: "A deep-sea research crew descends into an uncharted bioluminescent trench and discovers a submerged civilization pulsing with emerald light."
    },
    {
      id: "crimson-opera",
      row: "cult",
      title: "The Crimson Opera",
      director: "Luca Guadagnino",
      runtime: "142 MIN",
      rating: "8.8",
      format: "35MM",
      hall: "Hall 1",
      price: 185,
      poster: "/static/assets/images/poster-crimson-opera.jpg",
      times: ["19:00", "22:15"],
      desc: "Inside a candlelit Milanese opera house, a young soprano discovers that the theatre's cursed final act was written for her voice."
    },
    {
      id: "kyoto",
      row: "cult",
      title: "Midnight in Kyoto",
      director: "Kenji Sato",
      runtime: "118 MIN",
      rating: "8.6",
      format: "STD",
      hall: "Hall 4",
      price: 150,
      poster: "/static/assets/images/poster-midnight-kyoto.jpg",
      times: ["18:15", "21:15"],
      desc: "Japanese with English subtitles. A jazz vinyl collector traces a missing 1968 pressing through rain-soaked Gion."
    },
    {
      id: "brutalist",
      row: "cult",
      title: "The Brutalist",
      director: "Brady Corbet",
      runtime: "215 MIN",
      rating: "8.9",
      format: "35MM",
      hall: "Hall 3",
      price: 185,
      poster: "/static/assets/images/poster-brutalist.png",
      times: ["14:30", "19:00"],
      desc: "Includes a 15-minute intermission. Visionary architect Laszlo Toth rebuilds his life and legacy in postwar America."
    }
  ];

  var TIERS = {
    std: {
      label: "Standard",
      price: 180,
      rows: ["A", "B", "C", "D", "E", "F", "G", "H"],
      cols: 10,
      aisle: 6,
      occupied: { C4: 1, C5: 1, D5: 1, D6: 1, E5: 1, E6: 1, F4: 1, F5: 1 },
      defaultSeats: ["F7", "F8"],
      hallLabel: "STANDARD AUDITORIUM — 80 SEATS",
      legend: "Available (180 EGP)"
    },
    vip: {
      label: "VIP",
      price: 350,
      rows: ["A", "B", "C", "D"],
      cols: 6,
      aisle: 4,
      occupied: { B2: 1, C3: 1, C4: 1 },
      defaultSeats: ["B3", "B4"],
      hallLabel: "VIP BOUTIQUE HALL — 24 LUXURY RECLINERS",
      legend: "Available (350 EGP)"
    }
  };

  var STORAGE_KEY = "velvetScreen.bookings.v1";
  var BOOKING_FEE = 25;
  var GLASSES_PRICE = 35;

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
    return FILMS.filter(function (film) { return film.id === id; })[0] || FILMS[0];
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

  /* ---------- Seed bookings ---------- */
  function seedBookings() {
    return [
      {
        id: "VS-8492",
        filmId: "dune-echoes",
        title: "Dune: Echoes",
        poster: "/static/assets/images/poster-dune-echoes.jpeg",
        format: "IMAX",
        date: "Thu Dec 10",
        dateShort: "THU DEC 10",
        time: "19:30",
        hall: "Hall 2 (VIP)",
        tier: "vip",
        tierLabel: "VIP",
        seats: ["B3", "B4"],
        total: 655,
        discountLabel: "Student (-20%)",
        glasses: true,
        glassesPairs: 2,
        name: "Elena Vance",
        email: "elena.vance@cinema.org",
        phone: "+20 100 234 8910",
        status: "confirmed",
        refunded: 0,
        createdAt: 1765350000000
      },
      {
        id: "VS-8310",
        filmId: "velvet-noir",
        title: "Velvet Noir",
        poster: "/static/assets/images/poster-velvet-noir.jpg",
        format: "35MM",
        date: "Sat Dec 12",
        dateShort: "SAT DEC 12",
        time: "20:00",
        hall: "Hall 1",
        tier: "std",
        tierLabel: "Standard",
        seats: ["D2"],
        total: 180,
        discountLabel: "Standard (0%)",
        glasses: false,
        glassesPairs: 0,
        name: "Elena Vance",
        email: "elena.vance@cinema.org",
        phone: "+20 100 234 8910",
        status: "confirmed",
        refunded: 0,
        createdAt: 1765200000000
      },
      {
        id: "VS-8104",
        filmId: "solaris",
        title: "Solaris: Restored",
        poster: "/static/assets/images/poster-solaris.jpg",
        format: "IMAX",
        date: "Dec 04",
        dateShort: "DEC 04",
        time: "20:15",
        hall: "Hall 2",
        tier: "std",
        tierLabel: "Standard",
        seats: ["D5"],
        total: 210,
        discountLabel: "Standard (0%)",
        glasses: false,
        glassesPairs: 0,
        name: "Elena Vance",
        email: "elena.vance@cinema.org",
        phone: "+20 100 234 8910",
        status: "cancelled",
        refunded: 210,
        createdAt: 1764700000000
      }
    ];
  }

  function loadBookings() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (error) {
      /* localStorage unavailable — fall back to seeds */
    }
    return seedBookings();
  }

  function saveBookings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.bookings));
    } catch (error) {
      /* ignore */
    }
  }

  /* ---------- State ---------- */
  var state = {
    view: "schedule",
    dateIndex: 0,
    format: "ALL",
    query: "",
    filmId: "dune-echoes",
    showtime: "19:30",
    tier: "vip",
    seats: TIERS.vip.defaultSeats.slice(),
    mode: "register",
    account: {
      name: "Elena Vance",
      email: "elena.vance@cinema.org",
      phone: "+20 100 234 8910",
      password: "velvet-screen"
    },
    discountRate: 0.2,
    discountLabel: "Student (-20%)",
    glasses: true,
    payment: "card",
    bookings: loadBookings(),
    activePassId: null,
    bookingQuery: "",
    processing: false
  };

  state.activePassId = (state.bookings.filter(function (b) {
    return b.status === "confirmed";
  })[0] || state.bookings[0] || {}).id || null;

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
      var films = FILMS.filter(function (film) {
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
    if (meta) meta.textContent = DATES[state.dateIndex].short + " • " + state.showtime + " • " + film.format;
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
    $("#modal-date-label").textContent = DATES[state.dateIndex].short;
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

  function startBookingFromModal() {
    if (!modalFilm) return;
    state.filmId = modalFilm.id;
    state.showtime = modalTime;
    state.tier = "vip";
    state.seats = TIERS.vip.defaultSeats.slice();
    closeModal();
    navigate("seats");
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
    var tier = TIERS[state.tier];
    var isVip = state.tier === "vip";
    var grid = $("#seat-grid");
    var html = "";

    tier.rows.forEach(function (row) {
      html += '<div class="seat-row' + (isVip ? "" : " is-std") + '">';
      html += '<span class="row-label" aria-hidden="true">' + row + "</span>";

      for (var seat = 1; seat <= tier.cols; seat++) {
        if (seat === tier.aisle) html += '<span class="aisle" aria-hidden="true"></span>';
        var code = row + seat;
        var occupied = !!tier.occupied[code];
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
    var price = TIERS[state.tier].price;
    var subtotal = count * price;
    var fee = count ? BOOKING_FEE : 0;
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

    $("#ticket-count-label").textContent = count + " × " + TIERS[state.tier].label + " (" + price + " EGP)";
    $("#subtotal-amount").textContent = money(subtotal);
    $("#fee-amount").textContent = money(fee);
    $("#total-amount").textContent = money(total);

    var mobileTitle = $("#mobile-seats-title");
    var mobileTotal = $("#mobile-seats-total");
    if (mobileTitle) mobileTitle.textContent = count ? "Seats: " + seatCodesInline(state.seats) : "No seats selected";
    if (mobileTotal) mobileTotal.textContent = "Total: " + money(total) + " (incl. fee)";
  }

  function renderSeatView() {
    var film = getFilm(state.filmId);
    var tier = TIERS[state.tier];

    $("#seat-film-title").textContent = film.title;
    $("#seat-film-meta").textContent =
      DATES[state.dateIndex].short + " • " + state.showtime + " • " + film.hall.toUpperCase();

    $$(".tier-btn").forEach(function (button) {
      var active = button.getAttribute("data-tier") === state.tier;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    $("#hall-label").textContent = tier.hallLabel;
    $("#legend-available").textContent = tier.legend;

    renderSeatGrid();
    renderSeatSummary();
  }

  function setTier(tierKey) {
    if (!TIERS[tierKey] || state.tier === tierKey) {
      if (state.tier === tierKey) renderSeatView();
      return;
    }
    state.tier = tierKey;
    state.seats = TIERS[tierKey].defaultSeats.slice();
    renderSeatView();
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
    var subtotal = count * TIERS[state.tier].price;
    var discount = Math.round(subtotal * state.discountRate);
    var glasses = state.glasses ? count * GLASSES_PRICE : 0;
    var fee = count ? BOOKING_FEE : 0;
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
    $("#checkout-film-meta").textContent = DATES[state.dateIndex].short + " • " + state.showtime;
    $("#checkout-hall-line").textContent = (state.tier === "vip" ? "VIP " : "") + film.hall.toUpperCase();
    $("#checkout-seats-line").textContent = hasSeats
      ? seatText(state.seats).toUpperCase()
      : "NO SEATS SELECTED";

    $("#checkout-subtotal-label").textContent = totals.count + " × " + TIERS[state.tier].label + " Seats";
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
    $("#glasses-price-label").textContent = state.glasses ? "+" + money(totals.count * GLASSES_PRICE) : "+0 EGP";

    $$("[data-action='confirm-pay']").forEach(function (button) {
      button.disabled = !hasSeats || state.processing;
      button.classList.toggle("is-disabled", !hasSeats);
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

  function createBooking() {
    var film = getFilm(state.filmId);
    var totals = checkoutTotals();
    var seats = sortSeats(state.seats);
    var booking = {
      id: nextTicketId(),
      filmId: film.id,
      title: film.title,
      poster: film.poster,
      format: film.format,
      date: DATES[state.dateIndex].label,
      dateShort: DATES[state.dateIndex].short,
      time: state.showtime,
      hall: film.hall + (state.tier === "vip" ? " (VIP)" : ""),
      tier: state.tier,
      tierLabel: TIERS[state.tier].label,
      seats: seats,
      total: totals.total,
      discountLabel: state.discountLabel,
      glasses: state.glasses,
      glassesPairs: state.glasses ? totals.count : 0,
      name: state.account.name.trim(),
      email: state.account.email.trim(),
      phone: state.account.phone.trim(),
      status: "confirmed",
      refunded: 0,
      createdAt: Date.now()
    };

    state.bookings.unshift(booking);
    saveBookings();
    state.activePassId = booking.id;
    return booking;
  }

  function nextTicketId() {
    var used = {};
    state.bookings.forEach(function (booking) { used[booking.id] = true; });
    var id;
    do {
      id = "VS-" + Math.floor(1000 + Math.random() * 9000);
    } while (used[id]);
    return id;
  }

  function confirmPayment() {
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
    var payButton = $("#confirm-pay-btn");
    var originalLabel = $("#pay-btn-label").textContent;
    $("#pay-btn-label").textContent = "Processing…";
    payButton.disabled = true;

    window.setTimeout(function () {
      var booking = createBooking();
      state.processing = false;
      state.seats = [];
      $("#pay-btn-label").textContent = originalLabel;
      payButton.disabled = false;
      renderTickets();
      toast("Payment confirmed — pass " + booking.id + " is ready.", "success");
      navigate("pass", booking.id);
    }, 700);
  }

  /* ---------- Digital pass ---------- */
  function resolvePassBooking(id) {
    if (id) {
      var match = state.bookings.filter(function (booking) { return booking.id === id; })[0];
      if (match) return match;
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
        ? "This reservation was cancelled. Refund issued to the original payment method."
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
                '<span class="refund-note">100% instant refund up to 2h prior</span>' +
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

  function handleTicketAction(event) {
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

    if (event.target.closest('[data-action="confirm-cancel"]')) {
      booking.status = "cancelled";
      booking.refunded = booking.total;
      saveBookings();
      renderTickets();
      toast("Reservation " + booking.id + " cancelled. " + money(booking.total) + " refunded.", "success");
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

    if (view === "seats") renderSeatView();
    if (view === "checkout") renderCheckout();
    if (view === "pass") renderPass(param);
    if (view === "tickets") renderTickets();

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
        if (modalDate) modalDate.textContent = DATES[state.dateIndex].short;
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
    $("#hero-explore").addEventListener("click", function () { openModal(getFilm("dune-echoes")); });
    $("#hero-card-open").addEventListener("click", function () { openModal(getFilm("dune-echoes")); });
    $("#hero-quick-seats").addEventListener("click", function (event) {
      event.preventDefault();
      state.filmId = "dune-echoes";
      state.showtime = "19:30";
      state.tier = "vip";
      state.seats = TIERS.vip.defaultSeats.slice();
      navigate("seats");
    });
    $("#mobile-schedule-cta").addEventListener("click", function () {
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

    [["name", "#checkout-name"], ["email", "#checkout-email"], ["phone", "#checkout-phone"], ["password", "#checkout-password"]].forEach(function (pair) {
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
  function init() {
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
