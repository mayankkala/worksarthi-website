/* Work Sarthi — shared site script (menu, contact details, contact form).
   Wrapped in a function so nothing leaks into the job board's globals. */
(function () {
  "use strict";
  var cfg = window.WS_CONFIG || {};

  /* ── Mobile menu ─────────────────────────────── */
  var burger = document.getElementById("wsBurger");
  var nav = document.getElementById("wsNav");
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        nav.classList.remove("open");
        burger.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ── Fill contact details from config.js ─────── */
  function digits(s) { return String(s || "").replace(/[^0-9]/g, ""); }

  var els = document.querySelectorAll("[data-ws]");
  for (var i = 0; i < els.length; i++) {
    var el = els[i];
    var key = el.getAttribute("data-ws");
    var wrap = el.closest("[data-ws-wrap]") || el;
    var val = "";

    if (key === "email") {
      val = cfg.EMAIL || "";
      if (val) { el.textContent = val; el.setAttribute("href", "mailto:" + val); }
    } else if (key === "phone") {
      val = cfg.PHONE || "";
      var tel = cfg.PHONE_TEL || ("+" + digits(cfg.PHONE));
      if (val) { el.textContent = val; el.setAttribute("href", "tel:" + tel.replace(/\s+/g, "")); }
    } else if (key === "whatsapp") {
      val = digits(cfg.WHATSAPP);
      if (val) { el.setAttribute("href", "https://wa.me/" + val); }
    } else if (key === "address") {
      val = cfg.ADDRESS || "";
      if (val) el.textContent = val;
    } else if (key === "map") {
      val = cfg.MAP_LINK || "";
      if (val) el.setAttribute("href", val);
    } else if (key === "hours") {
      val = cfg.HOURS || "";
      if (val) el.textContent = val;
    }
    if (!val) wrap.hidden = true;
  }

  var yr = document.getElementById("wsYear");
  if (yr) yr.textContent = new Date().getFullYear();

  /* ── Contact form ────────────────────────────── */
  var form = document.getElementById("wsContactForm");
  if (!form) return;

  var status = document.getElementById("wsFormStatus");
  var btn = document.getElementById("wsSubmit");
  var whoSel = document.getElementById("cf-who");
  var openedAt = Date.now();

  // /contact/?type=employer  or  ?type=seeker  pre-selects the dropdown
  try {
    var t = new URLSearchParams(window.location.search).get("type");
    if (whoSel && t === "employer") whoSel.value = "Employer (I want to hire)";
    if (whoSel && t === "seeker") whoSel.value = "Job seeker (I want a job)";
  } catch (e) { /* old browser — ignore */ }

  function show(msg, ok) {
    status.hidden = false;
    status.className = "ws-status " + (ok ? "ok" : "err");
    status.textContent = msg;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    status.hidden = true;

    var rec = {
      name: form.elements["name"].value.trim(),
      who: form.elements["who"].value,
      phone: form.elements["phone"].value.trim(),
      email: form.elements["email"].value.trim(),
      company: form.elements["company"].value.trim(),
      message: form.elements["message"].value.trim(),
      website: form.elements["website"].value        // hidden trap field for bots
    };

    if (!rec.name || !rec.message || (!rec.phone && !rec.email)) {
      show("Please add your name, a phone number or email, and a short message.", false);
      return;
    }
    if (!cfg.SCRIPT_URL) {
      show("The form is not connected yet. Please email us instead.", false);
      return;
    }
    // Real people take more than 2 seconds to fill a form
    if (Date.now() - openedAt < 2000) rec.website = "bot";

    btn.disabled = true;
    var oldLabel = btn.textContent;
    btn.textContent = "Sending…";

    fetch(cfg.SCRIPT_URL, {
      method: "POST",
      // text/plain keeps this a "simple" request so the browser does not need a preflight (Apps Script has none)
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "contactEnquiry", record: rec })
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.success) {
          form.reset();
          if (whoSel) whoSel.selectedIndex = 0;
          show("Thank you! We have received your message and will get back to you shortly.", true);
        } else {
          show((d && d.error) || "Something went wrong. Please try again or email us.", false);
        }
      })
      .catch(function () {
        show("Could not send right now. Please try again, or email us directly.", false);
      })
      .then(function () {
        btn.disabled = false;
        btn.textContent = oldLabel;
      });
  });
})();

/* ── v2: press slider + FAQ (About page) ───────── */
(function () {
  "use strict";
  var track = document.getElementById("wsSlider");
  if (track) {
    var dots = document.querySelectorAll(".ws-dot");
    var n = track.children.length, idx = 0, timer = null;
    function go(i) {
      idx = (i + n) % n;
      track.scrollTo({ left: track.clientWidth * idx, behavior: "smooth" });
    }
    function sync() {
      var i = Math.round(track.scrollLeft / Math.max(track.clientWidth, 1));
      idx = Math.max(0, Math.min(n - 1, i));
      for (var d = 0; d < dots.length; d++) dots[d].classList.toggle("active", d === idx);
    }
    track.addEventListener("scroll", function () { window.clearTimeout(timer); timer = window.setTimeout(sync, 80); });
    document.getElementById("wsPrev").addEventListener("click", function () { go(idx - 1); });
    document.getElementById("wsNext").addEventListener("click", function () { go(idx + 1); });
    for (var k = 0; k < dots.length; k++) (function (j) { dots[j].addEventListener("click", function () { go(j); }); })(k);
  }
  var qs = document.querySelectorAll(".ws-faq-q");
  for (var q = 0; q < qs.length; q++) {
    qs[q].addEventListener("click", function () {
      var item = this.parentNode, open = item.classList.toggle("open");
      this.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
})();
