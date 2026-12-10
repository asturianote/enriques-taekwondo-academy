(function () {
  // BOOKING_URLS: Google Calendar appointment booking links, one per age group.
  // There is currently ONE booking page for all groups, so all three keys use it.
  // An empty value keeps that group's times and button hidden. Do not put placeholder URLs here.
  // Question 1 on the contact form decides which group's times are shown:
  //   My child (4-6) -> little-warriors, My child (6-12) -> kids,
  //   My teen / Me (adult) -> teens-adults, Our family / Someone else -> every group.
  var BOOKING_URLS = {
    "little-warriors": "https://calendar.app.google/qV66WvXR5zKGtiyd9",
    "kids": "https://calendar.app.google/qV66WvXR5zKGtiyd9",
    "teens-adults": "https://calendar.app.google/qV66WvXR5zKGtiyd9"
  };
  var BOOKING_GROUP = { "child-4-6": "little-warriors", "child-6-12": "kids", "teen": "teens-adults", "adult": "teens-adults" };
  var applyBooking = function (forValue) {
    var slots = document.querySelectorAll("[data-booking]");
    for (var s = 0; s < slots.length; s++) {
      var items = slots[s].querySelectorAll("[data-booking-group]");
      var link = slots[s].querySelector("[data-booking-link]");
      var only = BOOKING_GROUP[forValue] || "";
      var shown = [];
      var keys = [];
      for (var k = 0; k < items.length; k++) {
        var key = items[k].getAttribute("data-booking-group");
        var has = /^https:\/\//.test(BOOKING_URLS[key] || "");
        if (has) keys.push(key);
        var ok = has && (!only || only === key);
        items[k].hidden = !ok;
        if (ok) shown.push(key);
      }
      // When the visitor's group is unknown (nothing saved, e.g. the thank-you page after a request that
      // skipped question 1), show the times of every group as a reference and only link a shared page.
      if (!only && !forValue) {
        for (var r = 0; r < items.length; r++) items[r].hidden = false;
      }
      var url = "";
      var pool = shown.length ? shown : keys;
      for (var u = 0; u < pool.length; u++) {
        // Groups share one booking page; use it as long as every group points to the same page.
        if (u === 0) url = BOOKING_URLS[pool[u]];
        else if (url !== BOOKING_URLS[pool[u]]) url = "";
      }
      if (link) {
        link.hidden = !url;
        if (url) link.href = url;
      }
      slots[s].hidden = !url;
    }
  };
  var savedFor = "";
  try { savedFor = sessionStorage.getItem("eclipse-for") || ""; } catch (e) {}
  applyBooking(document.querySelector("#trial-form") ? "" : savedFor);

  var toggle = document.querySelector(".menu-toggle");
  var nav = document.querySelector(".nav");
  var moreWrap = document.querySelector(".nav-item.has-sub");
  var moreBtn = document.querySelector(".nav-more-btn");
  var isDesktopNav = function () {
    return window.matchMedia("(min-width: 961px)").matches;
  };
  var moreCloseTimer = null;
  var cancelMoreClose = function () {
    if (moreCloseTimer) {
      clearTimeout(moreCloseTimer);
      moreCloseTimer = null;
    }
  };
  var escaping = false;
  var setMore = function (open) {
    if (!moreWrap || !moreBtn) return;
    if (!open) cancelMoreClose();
    moreWrap.classList.toggle("is-open", open);
    moreWrap.classList.toggle("is-dismissed", !open);
    moreBtn.setAttribute("aria-expanded", open ? "true" : "false");
  };
  var closeMore = function () { setMore(false); };
  var scheduleMoreClose = function () {
    cancelMoreClose();
    moreCloseTimer = setTimeout(function () {
      moreCloseTimer = null;
      setMore(false);
    }, 300);
  };

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      if (!open) closeMore();
    });
    var closeMenu = function () {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open menu");
      closeMore();
    };
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (moreBtn && moreBtn.getAttribute("aria-expanded") === "true") {
        closeMore();
        escaping = true;
        moreBtn.focus();
        escaping = false;
        e.preventDefault();
        return;
      }
      if (nav.classList.contains("is-open")) {
        closeMenu();
        toggle.focus();
      }
    });
    nav.addEventListener("click", function (e) {
      var link = e.target.closest("a");
      if (link && nav.classList.contains("is-open")) closeMenu();
    });
  }

  if (moreWrap && moreBtn) {
    moreBtn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      var isOpen = moreBtn.getAttribute("aria-expanded") === "true";
      // Keyboard Enter/Space on desktop: focus already opened the menu, so keep it open.
      if (e.detail === 0 && isDesktopNav() && isOpen) return;
      setMore(!isOpen);
    });
    moreWrap.addEventListener("mouseenter", function () {
      if (!isDesktopNav()) return;
      cancelMoreClose();
      setMore(true);
    });
    moreWrap.addEventListener("mouseleave", function () {
      if (isDesktopNav()) scheduleMoreClose();
    });
    moreWrap.addEventListener("focusin", function () {
      if (!isDesktopNav() || escaping) return;
      cancelMoreClose();
      setMore(true);
    });
    moreWrap.addEventListener("focusout", function (e) {
      if (isDesktopNav() && !moreWrap.contains(e.relatedTarget)) setMore(false);
    });
    document.addEventListener("click", function (e) {
      if (moreBtn.getAttribute("aria-expanded") === "true" && !moreWrap.contains(e.target)) {
        closeMore();
      }
    });
    window.addEventListener("resize", function () {
      if (!isDesktopNav() && !nav.classList.contains("is-open")) closeMore();
    });
  }

  var yr = document.querySelectorAll("[data-year]");
  for (var i = 0; i < yr.length; i++) yr[i].textContent = new Date().getFullYear();

  // Contact form: one question per screen, Cloudflare Turnstile, POST /api/contact.
  // No email address or phone number is ever placed in this script.
  var form = document.querySelector("#trial-form");
  if (form) {
    var params = new URLSearchParams(location.search);
    var $ = function (sel) { return form.querySelector(sel); };
    var $$ = function (sel) { return Array.prototype.slice.call(form.querySelectorAll(sel)); };

    // Where the visitor came from. Carried silently; nothing about it is shown or pushed in the form.
    var SOURCES = {
      "founding-members": "Founding Members", "founding-member": "Founding Members", "founders": "Founding Members",
      "birthday-party": "Birthday Party", "birthday-parties": "Birthday Party", "birthday": "Birthday Party",
      "day-camps": "Day Camps", "day-camp": "Day Camps", "camps": "Day Camps",
      "a-free-intro-class": "A free intro class", "intro": "A free intro class"
    };
    var sourceKey = (params.get("interest") || "").trim().toLowerCase().replace(/[\s_]+/g, "-");
    var source = SOURCES[sourceKey] || "";
    $("#f-source").value = source;

    // Who it's for: ?for= from the Programs buttons preselects question 1.
    var FOR_ALIASES = {
      "child-4-6": "child-4-6", "little-warriors": "child-4-6", "4-6": "child-4-6",
      "child-6-12": "child-6-12", "kids": "child-6-12", "6-12": "child-6-12",
      "teen": "teen", "teens": "teen", "adult": "adult", "adults": "adult", "family": "family", "other": "other"
    };
    var forParam = FOR_ALIASES[(params.get("for") || "").trim().toLowerCase().replace(/[\s_]+/g, "-")];
    if (forParam) {
      var pre = $('input[name="for"][value="' + forParam + '"]');
      if (pre) pre.checked = true;
    }

    var GROUP_OF = { "child-4-6": "kid", "child-6-12": "kid", "teen": "kid", "adult": "adult", "family": "family", "other": "other" };
    var WHOSE = { "child-4-6": "your child\u2019s", "child-6-12": "your child\u2019s", "teen": "your teen\u2019s", "adult": "your", "family": "your family\u2019s", "other": "their" };
    var GOALS_TITLE = {
      "child-4-6": "What would you love to see grow in your child?", "child-6-12": "What would you love to see grow in your child?",
      "teen": "What would you love to see grow in your teen?", "adult": "What would you like to get out of training?",
      "family": "What would you love to see grow in your family?", "other": "What would you love to see grow?"
    };
    var EXP_TITLE = {
      "child-4-6": "Has your child trained in martial arts before?", "child-6-12": "Has your child trained in martial arts before?",
      "teen": "Has your teen trained in martial arts before?", "adult": "Have you trained in martial arts before?",
      "family": "Has anyone in your family trained in martial arts before?", "other": "Have they trained in martial arts before?"
    };

    // Which questions to ask. Birthday party and day camp links skip questions that would not fit.
    var SKIP = { "Birthday Party": ["goals", "exp", "days"], "Day Camps": ["exp", "days"] };
    var CONTEXT = { "Birthday Party": "Asking about a birthday party? Just a few quick questions.", "Day Camps": "Asking about day camps? Just a few quick questions." };
    var skipKeys = SKIP[source] || [];
    var all = $$(".form-step");
    var steps = all.filter(function (f) { return skipKeys.indexOf(f.getAttribute("data-step")) === -1; });
    all.forEach(function (f) {
      if (steps.indexOf(f) === -1) {
        f.hidden = true;
        Array.prototype.forEach.call(f.querySelectorAll("input,textarea"), function (i) { i.disabled = true; });
      }
    });
    var ctx = $("#form-context");
    if (CONTEXT[source] && ctx) { ctx.textContent = CONTEXT[source]; ctx.hidden = false; }

    var host = location.hostname;
    var LIVE = /(^|\.)eclipsetaekwondo\.com$/.test(host);
    var LOCAL = host === "localhost" || host === "127.0.0.1";
    var SITEKEY = LIVE ? "0x4AAAAAAGBa5Rvd1bEqSKXz" : "1x00000000000000000000AA";
    var status = $(".form-status");
    var help = $(".form-help");
    var btn = $("[data-form-submit]");
    var label = btn ? btn.innerHTML : "";
    var widgetId = null;
    var LIVE_LINK = '<a href="https://eclipsetaekwondo.com/contact">eclipsetaekwondo.com</a>';
    var say = function (msg, kind, asHtml) {
      if (!status) return;
      if (asHtml) status.innerHTML = msg; else status.textContent = msg;
      status.className = "form-status is-visible" + (kind ? " is-" + kind : "");
    };
    var clearStatus = function () {
      if (!status) return;
      status.textContent = "";
      status.className = "form-status";
    };

    // US phone: 10 digits, area code and exchange cannot start with 0 or 1.
    var US_PHONE = /^\s*(?:\+?1[-.\s]*)?(?:\(?([2-9]\d{2})\)?[-.\s]*)([2-9]\d{2})[-.\s]*(\d{4})\s*$/;
    var phoneInput = $("#f-phone");
    var emailInput = $("#f-contact");
    var nameInput = $("#f-name");

    var currentFor = function () { var c = $('input[name="for"]:checked'); return c ? c.value : ""; };

    // Adapt question wording and options to question 1.
    var adapt = function () {
      var f = currentFor();
      var group = GROUP_OF[f] || "other";
      $("#goals-title").textContent = GOALS_TITLE[f] || "What would you love to see grow?";
      $("#exp-title").textContent = EXP_TITLE[f] || "Has anyone trained in martial arts before?";
      $$("#goals-list .choice").forEach(function (lab) {
        var show = f === "" || lab.getAttribute("data-for").split(" ").indexOf(group) !== -1;
        lab.hidden = !show;
        var input = lab.querySelector("input");
        input.disabled = !show;
        if (!show) input.checked = false;
      });
      var goals = $$('input[name="goals"]:checked').map(function (i) { return i.value.toLowerCase(); }).slice(0, 2);
      var title = $("#contact-title");
      var lede = $("#contact-lede");
      if (source === "Birthday Party") title.textContent = "Where should we text you birthday party details?";
      else if (source === "Day Camps") title.textContent = "Where should we text you day camp details?";
      else if (f === "other" || !f) title.textContent = "Where should we text you your free intro class details?";
      else title.textContent = "Where should we text you " + WHOSE[f] + " free intro class details?";
      if (goals.length && !skipKeys.length) lede.textContent = "We\u2019ll plan around what matters most to you: " + goals.join(" and ") + ". We\u2019ll text or call to set it up.";
      else lede.textContent = "We\u2019ll text or call to help set up your class. No spam.";
      applyBooking(f);
    };

    var progressFill = $("#progress-fill");
    var progressLive = $("#progress-live");
    var progress = $("#form-progress");
    var idx = 0;
    var showStep = function (i, moveFocus) {
      idx = i;
      adapt();
      steps.forEach(function (f, n) { f.hidden = n !== i; });
      form.classList.toggle("is-first", i === 0);
      form.classList.toggle("is-last", i === steps.length - 1);
      if (progressFill) progressFill.style.width = Math.round(((i + 1) / steps.length) * 100) + "%";
      if (progressLive) progressLive.textContent = "Question " + (i + 1) + " of " + steps.length;
      if (steps[i].getAttribute("data-step") === "contact") renderTurnstile();
      if (moveFocus) {
        var h = steps[i].querySelector(".form-step-title");
        if (h) h.focus();
      }
    };

    var fail = function (msg, el) {
      say(msg, "error");
      if (el) { if (el.reportValidity) el.reportValidity(); el.focus(); }
      return false;
    };
    var validateStep = function (key) {
      clearStatus();
      if (key === "who" && !currentFor()) return fail("Please choose who this is for.", $('input[name="for"]'));
      if (key === "contact") {
        if (!phoneInput.value.trim() || !US_PHONE.test(phoneInput.value)) { phoneInput.setCustomValidity("Enter a 10-digit US phone number."); phoneInput.reportValidity(); phoneInput.addEventListener("input", function once() { phoneInput.setCustomValidity(""); phoneInput.removeEventListener("input", once); }); return fail("Please enter a 10-digit US phone number.", phoneInput); }
        if (nameInput.value.trim().length < 2) return fail("Please enter your name.", nameInput);
        if (emailInput.value.trim() && !emailInput.checkValidity()) return fail("Please enter a valid email address, or leave it blank.", emailInput);
      }
      return true;
    };

    // "Not sure yet" and the weekdays exclude each other.
    form.addEventListener("change", function (e) {
      var t = e.target;
      if (t.name === "days") {
        var notSure = t.getAttribute("data-exclusive") === "1";
        $$('input[name="days"]').forEach(function (d) {
          if (d === t) return;
          if (notSure && t.checked) d.checked = false;
          if (!notSure && t.checked && d.getAttribute("data-exclusive") === "1") d.checked = false;
        });
      }
      if (t.name === "for" || t.name === "goals") adapt();
    });

    var advanceTimer = null;
    form.addEventListener("click", function (e) {
      var t = e.target;
      if (t.closest("[data-form-next]")) {
        e.preventDefault();
        if (validateStep(steps[idx].getAttribute("data-step"))) showStep(idx + 1, true);
        return;
      }
      if (t.closest("[data-form-back]")) {
        e.preventDefault();
        clearStatus();
        if (idx > 0) showStep(idx - 1, true);
        return;
      }
      // Real taps and mouse clicks on a single-choice question move on by themselves.
      // Keyboard and screen-reader activation (detail 0) uses the Next button instead.
      var key = steps[idx].getAttribute("data-step");
      if (t.tagName === "INPUT" && t.type === "radio" && e.detail > 0 && (key === "who" || key === "exp") && idx < steps.length - 1) {
        clearTimeout(advanceTimer);
        advanceTimer = setTimeout(function () {
          if (steps[idx].getAttribute("data-step") === key && validateStep(key)) showStep(idx + 1, true);
        }, 260);
      }
    });

    function renderTurnstile() {
      if (widgetId !== null || !window.turnstile) return;
      var slot = document.getElementById("turnstile-slot");
      if (!slot) return;
      widgetId = window.turnstile.render("#turnstile-slot", { sitekey: SITEKEY, theme: "dark", action: "contact" });
    }

    if (LIVE || LOCAL) {
      window.onEclipseTurnstile = function () {
        if (steps[idx] && steps[idx].getAttribute("data-step") === "contact") renderTurnstile();
      };
      var ts = document.createElement("script");
      ts.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onEclipseTurnstile";
      ts.async = true; ts.defer = true;
      document.head.appendChild(ts);
    } else {
      var slot = document.getElementById("turnstile-slot");
      if (slot) slot.style.display = "none";
      if (help) help.innerHTML = "To send this form, please use it on " + LIVE_LINK + ".";
    }

    form.classList.add("has-steps");
    if (progress) progress.hidden = false;
    showStep(0, false);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (idx < steps.length - 1) {
        if (validateStep(steps[idx].getAttribute("data-step"))) showStep(idx + 1, true);
        return;
      }
      if (!validateStep("who")) { showStep(steps.indexOf($('[data-step="who"]')), true); return; }
      if (!validateStep("contact")) return;
      if (!LIVE && !LOCAL) { say("This copy of the site cannot send messages. Please use the form on " + LIVE_LINK + ".", "error", true); return; }
      var data = new FormData(form);
      if (!data.get("cf-turnstile-response")) { say("Please complete the security check above the button, then try again.", "error"); return; }
      btn.disabled = true;
      btn.textContent = "Sending\u2026";
      fetch("/api/contact", { method: "POST", body: data, headers: { Accept: "application/json" } })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (res.ok && res.j.ok) {
            try { sessionStorage.setItem("eclipse-for", currentFor()); } catch (err) {}
            window.location.href = "thank-you.html";
            return;
          }
          say((res.j && res.j.error) || "Sorry, something went wrong. Please try again in a few minutes.", "error");
        })
        .catch(function () { say("Sorry, we could not reach the server. Please check your connection and try again.", "error"); })
        .then(function () {
          if (btn) { btn.disabled = false; btn.innerHTML = label; }
          if (window.turnstile && widgetId !== null) window.turnstile.reset(widgetId);
        });
    });
  }
})();
