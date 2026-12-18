/* ==========================================================
   script.js — ใช้ร่วมกันทั้งสองหน้า
   1) หิมะพื้นหลังจาง ๆ
   2) ข้อความ [data-snow]  : จุดหิมะร่วงลงมาประกอบเป็นตัวอักษรเมื่อเลื่อนมาถึง
   3) กล่อง  [data-dots]  : โผล่ขึ้นมาเป็นจุดกลมขยายจนเต็ม
   4) ตรวจสอบฟอร์มติดต่อ (เฉพาะ contact.html)
   5) ไฮไลต์เมนูตามส่วนที่กำลังดู (เฉพาะ index.html)
   ========================================================== */

(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ==========================================================
     1) หิมะพื้นหลัง
     ========================================================== */
  function initSnowfield() {
    var cv = document.createElement("canvas");
    cv.id = "snowfield";
    cv.setAttribute("aria-hidden", "true");
    document.body.insertBefore(cv, document.body.firstChild);

    var ctx = cv.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0, flakes = [];

    function build() {
      W = window.innerWidth; H = window.innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      var count = Math.round(Math.min(90, Math.max(28, W / 16)));
      flakes = [];
      for (var i = 0; i < count; i++) {
        var depth = Math.random();
        flakes.push({
          x: Math.random() * W, y: Math.random() * H,
          r: 0.6 + depth * depth * 2.2,
          v: 10 + depth * 34,            // ความเร็วตก (px/วินาที)
          a: 0.12 + depth * 0.4,
          ph: Math.random() * 6.28, sw: 6 + Math.random() * 16
        });
      }
    }
    build();

    var lastW = W, timer;
    window.addEventListener("resize", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { if (window.innerWidth !== lastW) { lastW = window.innerWidth; build(); } }, 200);
    });

    var last = performance.now();
    function frame(now) {
      var dt = Math.min((now - last) / 1000, 0.05); last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#dff3ff";
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.v * dt;
        if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
        var x = f.x + Math.sin(now * 0.0005 + f.ph) * f.sw;
        ctx.globalAlpha = f.a;
        ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, 6.2832); ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  /* ==========================================================
     2) ข้อความจากจุดหิมะ
     ========================================================== */
  var MAX_PARTICLES = 2200;

  function finish(el) { el.classList.add("snow-done"); }

  // อ่านตำแหน่งตัวอักษรจริงบนหน้าเว็บ แล้ววาดลง canvas ชั่วคราวเพื่อเก็บพิกเซลของตัวอักษร
  function samplePoints(el, rect, w, h) {
    var off = document.createElement("canvas");
    off.width = w; off.height = h;
    var c = off.getContext("2d", { willReadFrequently: true });
    c.fillStyle = "#000";
    c.textBaseline = "alphabetic";

    var seg = (window.Intl && Intl.Segmenter) ? new Intl.Segmenter("th", { granularity: "grapheme" }) : null;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var range = document.createRange();
    var maxFont = 12, node;

    while ((node = walker.nextNode())) {
      if (!node.data.trim()) continue;
      var cs = window.getComputedStyle(node.parentElement);
      var fs = parseFloat(cs.fontSize) || 16;
      if (fs > maxFont) maxFont = fs;
      c.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
      var m = c.measureText("Hg");
      var asc = m.fontBoundingBoxAscent || m.actualBoundingBoxAscent || fs * 0.95;

      var parts = seg
        ? Array.from(seg.segment(node.data), function (s) { return s.segment; })
        : Array.from(node.data);

      var offset = 0;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        if (p.trim()) {
          range.setStart(node, offset);
          range.setEnd(node, offset + p.length);
          var r = range.getClientRects()[0];
          if (r && r.width > 0) c.fillText(p, r.left - rect.left, r.top - rect.top + asc);
        }
        offset += p.length;
      }
    }

    var step = Math.max(2, Math.min(4, Math.round(maxFont / 20)));
    var data = c.getImageData(0, 0, w, h).data;
    var pts = [];
    for (var y = 0; y < h; y += step) {
      for (var x = 0; x < w; x += step) {
        if (data[(y * w + x) * 4 + 3] > 70) {
          pts.push([x + (Math.random() - 0.5) * step * 0.8, y + (Math.random() - 0.5) * step * 0.8]);
        }
      }
    }
    if (pts.length > MAX_PARTICLES) {
      for (var k = 0; k < MAX_PARTICLES; k++) {
        var j = k + Math.floor(Math.random() * (pts.length - k));
        var tmp = pts[k]; pts[k] = pts[j]; pts[j] = tmp;
      }
      pts.length = MAX_PARTICLES;
    }
    return pts;
  }

  function runSnow(el) {
    try {
      var rect = el.getBoundingClientRect();
      var w = Math.ceil(rect.width), h = Math.ceil(rect.height);
      if (!w || !h) return finish(el);

      var pts = samplePoints(el, rect, w, h);
      if (!pts.length) return finish(el);

      var padX = 24, padT = 160, padB = 30;
      var cw = w + padX * 2, ch = h + padT + padB;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);

      var cv = document.createElement("canvas");
      cv.className = "snow-canvas";
      cv.width = cw * dpr; cv.height = ch * dpr;
      cv.style.cssText = "left:" + (-padX) + "px;top:" + (-padT) + "px;width:" + cw + "px;height:" + ch + "px";
      if (window.getComputedStyle(el).position === "static") el.style.position = "relative";
      el.appendChild(cv);
      var ctx = cv.getContext("2d");

      var DUR = 1200, SPREAD = 700;
      var n = pts.length, parts = new Array(n);
      for (var i = 0; i < n; i++) {
        var tx = pts[i][0] + padX, ty = pts[i][1] + padT;
        parts[i] = {
          tx: tx, ty: ty,
          sx: Math.min(cw - 3, Math.max(3, tx + (Math.random() - 0.5) * 200)),
          sy: Math.max(3, ty - (50 + Math.random() * (padT - 30))),
          d: (pts[i][0] / w) * SPREAD * 0.55 + Math.random() * SPREAD * 0.45,   // ไล่จากซ้ายไปขวา
          ph: Math.random() * 6.28,
          r: 0.8 + Math.random() * 0.9,
          k: i % 2
        };
      }

      var t0 = performance.now();
      var END = DUR + SPREAD + 40;

      (function frame(now) {
        var t = now - t0;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cw, ch);
        for (var pass = 0; pass < 2; pass++) {
          ctx.fillStyle = pass ? "#ffffff" : "#a9e4ff";
          ctx.globalAlpha = 0.92;
          ctx.beginPath();
          for (var i = 0; i < n; i++) {
            var q = parts[i];
            if (q.k !== pass) continue;
            var p = Math.min(1, Math.max(0, (t - q.d) / DUR));
            var e = 1 - Math.pow(1 - p, 3);
            var x = q.sx + (q.tx - q.sx) * e + Math.sin(t * 0.004 + q.ph) * (1 - e) * 10;
            var y = q.sy + (q.ty - q.sy) * e + Math.sin(t * 0.003 + q.ph * 1.3) * (1 - e) * 3;
            var r = q.r * (1 - 0.25 * e);
            ctx.moveTo(x + r, y);
            ctx.arc(x, y, r, 0, 6.2832);
          }
          ctx.fill();
        }

        if (t < END) {
          requestAnimationFrame(frame);
        } else {
          finish(el);                    // ตัวอักษรจริงค่อย ๆ ปรากฏ
          cv.style.opacity = "0";        // จุดหิมะค่อย ๆ จางหาย
          setTimeout(function () { if (cv.parentNode) cv.parentNode.removeChild(cv); }, 700);
        }
      })(t0);
    } catch (err) {
      finish(el);
    }
  }

  /* ==========================================================
     3) กล่องที่โผล่เป็นจุด
     ========================================================== */
  function runDots(el, delaySec) {
    el.style.setProperty("--dd", delaySec + "s");
    el.classList.add("dots-in");
    var ended = false;
    function end() { if (ended) return; ended = true; el.classList.add("dots-done"); }
    el.addEventListener("animationend", end, { once: true });
    setTimeout(end, 2500 + delaySec * 1000);
  }

  /* ==========================================================
     เชื่อมกับการเลื่อนหน้า
     ========================================================== */
  function initReveal() {
    var snowEls = Array.prototype.slice.call(document.querySelectorAll("[data-snow]"));
    var dotEls = Array.prototype.slice.call(document.querySelectorAll("[data-dots]"));

    function showAll() {
      snowEls.forEach(finish);
      dotEls.forEach(function (el) { el.classList.add("dots-done"); });
    }

    if (!("IntersectionObserver" in window)) { showAll(); window.__snowReady = true; return; }
    window.__snowReady = true;

    var io = new IntersectionObserver(function (entries) {
      var order = 0;
      entries.forEach(function (entry) {
        var el = entry.target;
        var isSnow = el.hasAttribute("data-snow");

        if (!entry.isIntersecting) {
          // เลื่อนผ่านไปแล้ว (เช่น เปิดลิงก์ #ผลงาน ตรง ๆ) ให้แสดงทันที
          if (entry.boundingClientRect.bottom < 0) {
            io.unobserve(el);
            if (isSnow) finish(el); else el.classList.add("dots-done");
          }
          return;
        }
        io.unobserve(el);
        if (isSnow) {
          setTimeout(function () { runSnow(el); }, order * 160);
        } else {
          runDots(el, order * 0.09);
        }
        order++;
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });

    snowEls.concat(dotEls).forEach(function (el) { io.observe(el); });
  }

  function whenFontsReady(cb) {
    if (!(document.fonts && document.fonts.load)) return cb();
    var done = false;
    function go() { if (!done) { done = true; cb(); } }
    Promise.all([
      document.fonts.load('700 1em "Anuphan"', "ก"),
      document.fonts.load('500 1em "Anuphan"', "ก"),
      document.fonts.load('400 1em "IBM Plex Sans Thai"', "ก"),
      document.fonts.load('600 1em "IBM Plex Sans Thai"', "ก")
    ]).then(go, go);
    setTimeout(go, 2200);   // ถ้าฟอนต์ช้าเกินไปก็เริ่มเลย
  }

  /* ==========================================================
     4) ตรวจสอบฟอร์มติดต่อ
     ========================================================== */
  function initForm() {
    var form = document.getElementById("contactForm");
    if (!form) return;

    var formAlert = document.getElementById("formAlert");
    var formSuccess = document.getElementById("formSuccess");

    var fields = [
      { id: "name",    empty: "กรุณากรอกชื่อผู้ติดต่อ" },
      { id: "email",   empty: "กรุณากรอกอีเมล", invalid: "รูปแบบอีเมลไม่ถูกต้อง เช่น name@example.com" },
      { id: "subject", empty: "กรุณากรอกหัวข้อ" },
      { id: "message", empty: "กรุณากรอกข้อความ" }
    ];

    var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    function setError(field, message) {
      var input = document.getElementById(field.id);
      document.getElementById(field.id + "-error").textContent = message;
      input.parentElement.classList.add("has-error");
      input.setAttribute("aria-invalid", "true");
    }

    function clearError(field) {
      var input = document.getElementById(field.id);
      document.getElementById(field.id + "-error").textContent = "";
      input.parentElement.classList.remove("has-error");
      input.removeAttribute("aria-invalid");
    }

    function validate() {
      var valid = true;
      var firstInvalid = null;

      fields.forEach(function (field) {
        var input = document.getElementById(field.id);
        var value = input.value.trim();

        if (value === "") {
          setError(field, field.empty);
          valid = false;
        } else if (field.id === "email" && !EMAIL_PATTERN.test(value)) {
          setError(field, field.invalid);
          valid = false;
        } else {
          clearError(field);
          return;
        }
        if (!firstInvalid) firstInvalid = input;
      });

      formAlert.hidden = valid;
      if (!valid) formSuccess.hidden = true;
      if (firstInvalid) firstInvalid.focus();
      return valid;
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (validate()) {
        form.reset();
        formAlert.hidden = true;
        fields.forEach(clearError);
        formSuccess.hidden = false;          // แจ้งผลในหน้า แทน alert()
        formSuccess.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    });

    fields.forEach(function (field) {
      document.getElementById(field.id).addEventListener("input", function () { clearError(field); });
    });
  }

  /* ==========================================================
     5) ไฮไลต์เมนูตามส่วนที่กำลังดูอยู่ (เฉพาะ index.html)
     ========================================================== */
  function initNavSpy() {
    if (!("IntersectionObserver" in window)) return;
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav a[href^="#"]'));
    if (!links.length) return;

    var map = {};
    links.forEach(function (a) {
      var sec = document.getElementById(a.getAttribute("href").slice(1));
      if (sec) map[sec.id] = a;
    });

    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var a = map[entry.target.id];
        if (a && entry.isIntersecting) {
          links.forEach(function (l) { l.classList.remove("is-active"); });
          a.classList.add("is-active");
        }
      });
    }, { rootMargin: "-40% 0px -55% 0px" });

    Object.keys(map).forEach(function (id) { spy.observe(document.getElementById(id)); });
  }

  /* ----- เริ่มทำงาน ----- */
  initForm();
  initNavSpy();

  if (!reduceMotion) {
    initSnowfield();
    // กันพลาด: ถ้าเอฟเฟกต์ไม่เริ่มภายใน 5 วินาที ให้แสดงเนื้อหาทั้งหมดทันที
    setTimeout(function () { if (!window.__snowReady) root.classList.remove("js"); }, 5000);
    try {
      whenFontsReady(function () {
        try { initReveal(); } catch (e) { root.classList.remove("js"); }
      });
    } catch (e) {
      root.classList.remove("js");
    }
  }
})();