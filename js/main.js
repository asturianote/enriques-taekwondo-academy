(function () {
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
  var setMore = function (open) {
    if (!moreWrap || !moreBtn) return;
    if (!open) cancelMoreClose();
    moreWrap.classList.toggle("is-open", open);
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
        moreBtn.focus();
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
      setMore(moreBtn.getAttribute("aria-expanded") !== "true");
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
      if (!isDesktopNav()) return;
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

  // Contact form: two-step intake, Cloudflare Turnstile, POST /api/contact.
  // No email address or phone number is ever placed in this script.
  var form = document.querySelector("#trial-form");
  if (form) {
    var interestParam = new URLSearchParams(location.search).get("interest");
    var interestHidden = form.querySelector("#f-interest");
    var lookingInput = form.querySelector("#f-looking");
    if (interestParam && interestHidden) {
      var wanted = interestParam.trim().toLowerCase().replace(/[\s_]+/g, "-");
      var aliases = {
        "founding-members": { interest: "Founding Members", looking: "Founding Members info" },
        "founding-member": { interest: "Founding Members", looking: "Founding Members info" },
        "founders": { interest: "Founding Members", looking: "Founding Members info" },
        "both": { interest: "A free intro class and Founding Members", looking: "A free intro class and Founding Members info" },
        "a-free-intro-class": { interest: "A free intro class", looking: "A free intro class" },
        "intro": { interest: "A free intro class", looking: "A free intro class" },
        "birthday-party": { interest: "Birthday Party", looking: "Birthday party info" },
        "birthday-parties": { interest: "Birthday Party", looking: "Birthday party info" },
        "birthday": { interest: "Birthday Party", looking: "Birthday party info" },
        "day-camps": { interest: "Day Camps", looking: "Day camps info" },
        "day-camp": { interest: "Day Camps", looking: "Day camps info" },
        "camps": { interest: "Day Camps", looking: "Day camps info" }
      };
      var mapped = aliases[wanted];
      if (mapped) {
        interestHidden.value = mapped.interest;
        if (lookingInput && !lookingInput.value) lookingInput.value = mapped.looking;
      } else {
        var raw = interestParam.trim().replace(/[-_]+/g, " ");
        raw = raw.charAt(0).toUpperCase() + raw.slice(1);
        interestHidden.value = raw.slice(0, 60);
        if (lookingInput && !lookingInput.value) lookingInput.value = raw.slice(0, 120);
      }
    }

    var host = location.hostname;
    var LIVE = /(^|\.)eclipsetaekwondo\.com$/.test(host);
    var LOCAL = host === "localhost" || host === "127.0.0.1";
    var SITEKEY = LIVE ? "0x4AAAAAAGBa5Rvd1bEqSKXz" : "1x00000000000000000000AA";
    var status = form.querySelector(".form-status");
    var help = form.querySelector(".form-help");
    var btn = form.querySelector("button[type=submit]");
    var label = btn ? btn.innerHTML : "";
    var widgetId = null;
    var turnstileLoaded = false;
    var say = function (msg, kind, asHtml) {
      if (!status) return;
      if (asHtml) status.innerHTML = msg; else status.textContent = msg;
      status.className = "form-status is-visible" + (kind ? " is-" + kind : "");
      status.focus();
    };
    var clearStatus = function () {
      if (!status) return;
      status.textContent = "";
      status.className = "form-status";
    };
    var LIVE_LINK = '<a href="https://eclipsetaekwondo.com/contact">eclipsetaekwondo.com</a>';

    // US phone: 10 digits, area code and exchange cannot start with 0 or 1.
    // Accepts common US punctuation and an optional leading +1.
    var US_PHONE = /^\s*(?:\+?1[-.\s]*)?(?:\(?([2-9]\d{2})\)?[-.\s]*)([2-9]\d{2})[-.\s]*(\d{4})\s*$/;
    var phoneInput = form.querySelector("#f-phone");
    var isValidPhone = function (v) { return US_PHONE.test(String(v || "")); };
    if (phoneInput) {
      phoneInput.addEventListener("input", function () { phoneInput.setCustomValidity(""); });
      phoneInput.addEventListener("blur", function () {
        if (!phoneInput.value.trim()) return;
        if (!isValidPhone(phoneInput.value)) {
          phoneInput.setCustomValidity("Enter a 10-digit US phone number.");
        } else {
          phoneInput.setCustomValidity("");
        }
      });
    }

    var progress = form.querySelector("#form-progress");
    var step1Title = form.querySelector('[data-step="1"] .form-step-title');
    var step2Title = form.querySelector('[data-step="2"] .form-step-title');
    var currentStep = 1;
    var setStep = function (n, moveFocus) {
      currentStep = n;
      form.classList.toggle("is-step-1", n === 1);
      form.classList.toggle("is-step-2", n === 2);
      if (progress) {
        progress.hidden = false;
        progress.textContent = "Step " + n + " of 2";
      }
      if (moveFocus) {
        var heading = n === 1 ? step1Title : step2Title;
        if (heading) heading.focus();
      }
      if (n === 2) renderTurnstile();
    };
    var step1Fields = function () {
      return [
        form.querySelector("#f-name"),
        form.querySelector("#f-looking")
      ].concat(Array.prototype.slice.call(form.querySelectorAll('input[name="group"]')));
    };
    var validateStep1 = function () {
      var ok = true;
      var firstInvalid = null;
      var name = form.querySelector("#f-name");
      var looking = form.querySelector("#f-looking");
      var groupChecked = form.querySelector('input[name="group"]:checked');
      if (name && name.value.trim().length < 2) {
        name.setCustomValidity("Please enter your name.");
        ok = false; firstInvalid = firstInvalid || name;
      } else if (name) name.setCustomValidity("");
      var groupInputs = form.querySelectorAll('input[name="group"]');
      if (!groupChecked && groupInputs[0]) {
        groupInputs[0].setCustomValidity("Please choose who will train.");
        ok = false; firstInvalid = firstInvalid || groupInputs[0];
      } else {
        for (var gi = 0; gi < groupInputs.length; gi++) groupInputs[gi].setCustomValidity("");
      }
      if (looking && looking.value.trim().length < 2) {
        looking.setCustomValidity("Please tell us what you are looking for.");
        ok = false; firstInvalid = firstInvalid || looking;
      } else if (looking) looking.setCustomValidity("");
      if (!ok) {
        say("Please complete this step, then continue.", "error");
        if (firstInvalid) {
          if (typeof firstInvalid.reportValidity === "function") firstInvalid.reportValidity();
          firstInvalid.focus();
        }
      } else {
        clearStatus();
      }
      return ok;
    };

    form.classList.add("has-steps");
    setStep(1, false);
    if (progress) progress.hidden = false;

    form.addEventListener("click", function (e) {
      if (e.target.closest("[data-form-next]")) {
        e.preventDefault();
        if (validateStep1()) setStep(2, true);
      }
      if (e.target.closest("[data-form-back]")) {
        e.preventDefault();
        clearStatus();
        setStep(1, true);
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
        turnstileLoaded = true;
        if (currentStep === 2) renderTurnstile();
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

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.classList.contains("has-steps") && currentStep !== 2) {
        if (validateStep1()) setStep(2, true);
        return;
      }
      if (!validateStep1()) { setStep(1, true); return; }
      if (phoneInput) {
        if (!isValidPhone(phoneInput.value)) {
          phoneInput.setCustomValidity("Enter a 10-digit US phone number.");
          say("Please enter a 10-digit US phone number.", "error");
          phoneInput.reportValidity();
          phoneInput.focus();
          return;
        }
        phoneInput.setCustomValidity("");
      }
      if (!form.checkValidity()) { form.reportValidity(); return; }
      if (!LIVE && !LOCAL) { say("This copy of the site cannot send messages. Please use the form on " + LIVE_LINK + ".", "error", true); return; }
      var data = new FormData(form);
      if (!data.get("cf-turnstile-response")) { say("Please complete the security check above the button, then try again.", "error"); return; }
      btn.disabled = true;
      btn.textContent = "Sending\u2026";
      fetch("/api/contact", { method: "POST", body: data, headers: { Accept: "application/json" } })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (res.ok && res.j.ok) {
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
