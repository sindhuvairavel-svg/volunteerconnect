/* Extra dashboard features: next shift countdown, more 3D graphs and an easy awards guide. */
document.addEventListener("DOMContentLoaded", function () {
    var home = document.querySelector('[data-panel="home"]');
    var chartsTab = document.querySelector('[data-panel="charts"]');
    var awardsTab = document.querySelector('[data-panel="awards"]');
    if (!home || !chartsTab || !awardsTab) return;
    var data = null, last = "", next = null;
  
    var style = document.createElement("style");
    style.textContent = [
      ".mx{display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:18px;margin-bottom:18px}",
      ".mx .box{text-align:center}.mx .wide{grid-column:1/-1}.mx svg{width:100%;max-height:300px}",
      ".mx [data-tip]{cursor:pointer}.mx [data-tip]:hover{filter:brightness(1.3)}",
      ".grow{animation:grow 1s ease backwards;transform-origin:50% 100%}@keyframes grow{from{transform:scaleY(0)}}",
      ".clock{display:flex;justify-content:center;gap:12px;perspective:600px;margin:10px}",
      ".clock div{min-width:74px;padding:10px;border-radius:10px;color:#111;background:linear-gradient(#F5D77A 50%,#D4AF37 50%);box-shadow:0 6px 0 #6b5318;transform:rotateX(12deg)}",
      ".clock b{display:block;font-size:30px}",
      ".medals{display:flex;flex-wrap:wrap;justify-content:center;gap:18px}",
      ".award{width:210px;padding:14px;border:1px solid var(--gold-dark);border-radius:16px;background:var(--card2)}",
      ".coin{width:92px;height:92px;line-height:92px;margin:6px auto;border-radius:50%;font-size:46px;color:#555;background:#2d2d2d;box-shadow:0 7px 0 #111}",
      ".award.won .coin{color:#111;background:linear-gradient(145deg,#FFF0B0,#D4AF37 55%,#8C6D1F);box-shadow:0 7px 0 #6b5318,0 0 30px rgba(212,175,55,.7);animation:turn 3s ease-in-out infinite}",
      "@keyframes turn{0%,100%{transform:perspective(400px) rotateY(-50deg)}50%{transform:perspective(400px) rotateY(50deg)}}",
      ".meter{height:12px;border-radius:8px;background:var(--rest);overflow:hidden;margin:8px 0}",
      ".meter i{display:block;height:100%;background:linear-gradient(90deg,#8C6D1F,#F5D77A);transition:width 1s}",
      ".steps{text-align:left;display:inline-block}.steps li{margin:6px 0}"
    ].join("");
    document.head.appendChild(style);
  
    function say(en, ta) { return getLang() === "ta" ? ta : en; }
    function esc(v) { return String(v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
    function block(title, inner, wide) { return '<div class="box' + (wide ? " wide" : "") + '"><h3>' + esc(title) + "</h3>" + inner + "</div>"; }
    function svg(w, h, body) { return '<svg viewBox="0 0 ' + w + " " + h + '">' + body + "</svg>"; }
    function label(x, y, s, size) { return '<text x="' + x + '" y="' + y + '" text-anchor="middle" style="font-size:' + (size || 11) + 'px">' + esc(s) + "</text>"; }
    function nothing() { return '<p class="muted">' + esc(say("Nothing to show yet.", "இன்னும் எதுவும் இல்லை.")) + "</p>"; }
    function area(name) { var el = document.createElement("div"); el.className = "mx"; el.id = name; return el; }
  
    var top = area("mxHome"), graphs = area("mxCharts"), awards = area("mxAwards");
    home.insertBefore(top, home.firstChild);
    chartsTab.insertBefore(graphs, chartsTab.firstChild);
    awardsTab.insertBefore(awards, awardsTab.firstChild);
  
    /* ---------- 3D shapes ---------- */
    function cylinder(x, base, w, h, tip) {
      var r = w / 2, ry = r * 0.35, y = base - h;
      return '<g class="grow" data-tip="' + esc(tip) + '"><path d="M' + x + " " + y + " v" + h + " a" + r + " " + ry + " 0 0 0 " + w + " 0 v" + (-h) + ' z" fill="url(#mxGold)"/>' +
        '<ellipse cx="' + (x + r) + '" cy="' + y + '" rx="' + r + '" ry="' + ry + '" fill="#F5D77A"/></g>';
    }
    var gradient = '<defs><linearGradient id="mxGold"><stop offset="0" stop-color="#8C6D1F"/><stop offset=".45" stop-color="#F5D77A"/><stop offset="1" stop-color="#6b5318"/></linearGradient></defs>';
  
    function pie(parts) {
      var total = parts.reduce(function (s, p) { return s + p.value; }, 0);
      if (!total) return nothing();
      var out = "", layer, start;
      function slice(a, b, dy, color, tip) {
        var large = b - a > Math.PI ? 1 : 0;
        function point(t) { return (200 + 140 * Math.cos(t)) + " " + (95 + dy + 70 * Math.sin(t)); }
        return '<path d="M200 ' + (95 + dy) + " L" + point(a) + " A140 70 0 " + large + " 1 " + point(b) + ' Z" fill="' + color + '" data-tip="' + esc(tip) + '"/>';
      }
      for (layer = 28; layer >= 0; layer -= 2) {
        start = -Math.PI / 2;
        parts.forEach(function (p) {
          var end = start + Math.min(p.value / total, 0.9999) * Math.PI * 2;
          if (p.value) out += slice(start, end, layer, layer ? p.dark : p.color, p.name + ": " + p.value);
          start = end;
        });
      }
      return svg(400, 210, out) + "<p>" + parts.map(function (p) { return '<b style="color:' + p.color + '">■</b> ' + esc(p.name + " " + p.value); }).join(" &nbsp; ") + "</p>";
    }
    function towers(rows) {
      if (!rows.length) return nothing();
      var max = Math.max.apply(null, rows.map(function (r) { return r.value; }).concat(1)), step = 600 / rows.length, w = Math.min(step * 0.6, 60), out = gradient;
      rows.forEach(function (r, i) {
        var x = i * step + (step - w) / 2, h = Math.max(150 * r.value / max, 3);
        out += cylinder(x, 185, w, h, r.tip) + label(x + w / 2, 175 - h - w * 0.2, r.text, 13) + label(x + w / 2, 212, r.name);
      });
      return svg(600, 220, out);
    }
    function podium(list) {
      if (!list.length) return nothing();
      var out = gradient, places = [[1, 60, 90], [0, 230, 140], [2, 400, 60]];
      places.forEach(function (p) {
        var person = list[p[0]];
        if (!person) return;
        var x = p[1], h = p[2], y = 210 - h, tip = person.name + ": " + person.hours + " " + say("hours", "மணி நேரம்");
        out += '<g class="grow" data-tip="' + esc(tip) + '"><polygon points="' + [x, y, x + 20, y - 18, x + 160, y - 18, x + 140, y].join(" ") + '" fill="#F5D77A"/>' +
          '<polygon points="' + [x + 140, y, x + 160, y - 18, x + 160, 192, x + 140, 210].join(" ") + '" fill="#6b5318"/>' +
          '<rect x="' + x + '" y="' + y + '" width="140" height="' + h + '" fill="#D4AF37"/></g>' +
          label(x + 80, y - 28, ["🥇", "🥈", "🥉"][p[0]] + " " + person.name, 17) + label(x + 70, 232, person.hours + " " + say("hours", "மணி"), 13);
      });
      return svg(600, 240, out);
    }
  
    /* ---------- sections ---------- */
    function drawHome() {
      var now = Date.now();
      next = data.schedule.filter(function (s) { return s.status === "approved" && !s.cancelled && Date.parse(s.end) > now; })[0] || null;
      top.innerHTML = block("⏳ " + say("My next shift", "என் அடுத்த ஷிப்ட்"), next ?
        "<p><b>" + esc(next.title) + "</b> · 📍 " + esc(next.zone) + '</p><div class="clock" id="mxClock"></div>' :
        '<p class="muted">' + esc(say("No confirmed shift. Open a card below and press Join.", "உறுதியான ஷிப்ட் இல்லை. கீழே ஒரு அட்டையைத் திறந்து சேருங்கள்.")) + "</p>", true);
      tick();
    }
    function tick() {
      var clock = document.getElementById("mxClock");
      if (!clock || !next) return;
      var left = Math.floor((Date.parse(next.start) - Date.now()) / 1000);
      if (left <= 0) { clock.innerHTML = "<div><b>▶</b>" + esc(say("Running now", "இப்போது நடக்கிறது")) + "</div>"; return; }
      var values = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
      var names = [say("Days", "நாள்"), say("Hours", "மணி"), say("Minutes", "நிமிடம்"), say("Seconds", "விநாடி")];
      clock.innerHTML = values.map(function (v, i) { return "<div><b>" + v + "</b>" + esc(names[i]) + "</div>"; }).join("");
    }
    function drawCharts() {
      var c = data.charts;
      var shifts = data.shifts.filter(function (s) { return s.status === "published"; }).slice(0, 8);
      var present = 0, absent = 0;
      c.attendance.forEach(function (a) { present += a.present; absent += a.absent; });
      graphs.innerHTML =
        block(say("3D: Filled and free places", "3D: நிரம்பிய / காலி இடங்கள்"), pie([
          { name: say("Filled", "நிரம்பியவை"), value: c.seats.filled, color: "#D4AF37", dark: "#6b5318" },
          { name: say("Free", "காலி"), value: c.seats.empty, color: "#6E6750", dark: "#37331f" }])) +
        block(say("3D: Present and absent", "3D: வந்தவர்கள் / வராதவர்கள்"), pie([
          { name: say("Present", "வந்தார்"), value: present, color: "#79C47A", dark: "#356b36" },
          { name: say("Absent", "வரவில்லை"), value: absent, color: "#E0605A", dark: "#7d2b28" }])) +
        block(say("3D: How full is each shift (%)", "3D: ஒவ்வொரு ஷிப்டும் எவ்வளவு நிரம்பியது (%)"), towers(shifts.map(function (s) {
          var percent = Math.round(100 * s.used / s.capacity);
          return { name: s.title.slice(0, 11), value: percent, text: percent + "%", tip: s.title + ": " + s.used + "/" + s.capacity };
        })), true) +
        block(say("3D: Signups in the last 7 days", "3D: கடந்த 7 நாள் பதிவுகள்"), towers(c.daily.slice(-7).map(function (d) {
          return { name: d.day.slice(5), value: d.total, text: d.total, tip: d.day + ": " + d.total };
        })), true) +
        block("🏆 " + say("3D Winners podium", "3D வெற்றியாளர் மேடை"), podium(data.leaderboard), true);
    }
    function drawAwards() {
      var me = data.me;
      var names = { first_step: say("First Step", "முதல் அடி"), regular: say("Regular Helper", "தொடர் உதவியாளர்"), ten_hours: say("10 Hour Star", "10 மணி நேர நட்சத்திரம்"), champion: say("Champion", "சாம்பியன்") };
      var cards = me.badges.map(function (b) {
        var have = b.unit === "hours" ? me.hours : me.shifts;
        var percent = Math.min(100, Math.round(100 * have / b.need));
        var unit = b.unit === "hours" ? say("hours", "மணி நேரம்") : say("shifts", "ஷிப்டுகள்");
        var more = Math.round((b.need - have) * 10) / 10;
        return '<div class="award' + (b.earned ? " won" : "") + '"><div class="coin">★</div><h3>' + esc(names[b.code]) + "</h3><p>" +
          esc(say("Goal: ", "இலக்கு: ") + b.need + " " + unit) + '</p><div class="meter"><i style="width:' + percent + '%"></i></div><b>' + percent + "%</b><p>" +
          esc(b.earned ? say("✅ You won this!", "✅ பெற்றுவிட்டீர்கள்!") : say(more + " more " + unit + " needed", "இன்னும் " + more + " " + unit + " தேவை")) + "</p></div>";
      }).join("");
      var steps = [
        say("Home page: tap a shift card and press Join.", "முகப்பில் ஷிப்ட் அட்டையைத் தொட்டு Join அழுத்துங்கள்."),
        say("Go to the shift on time.", "குறித்த நேரத்தில் ஷிப்டுக்குச் செல்லுங்கள்."),
        say("Show your QR code. The Zone Lead marks you present.", "QR குறியீட்டைக் காட்டுங்கள். பகுதித் தலைவர் வருகை பதிவார்."),
        say("Your hours go up and badges unlock automatically.", "உங்கள் நேரம் கூடும்; பேட்ஜ்கள் தானாகக் கிடைக்கும்.")];
      awards.innerHTML =
        block("🎯 " + say("How to win badges", "பேட்ஜ் பெறுவது எப்படி"), '<ol class="steps">' + steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol><p><b>" +
          esc(say("You have: ", "உங்களிடம்: ") + me.shifts + " " + say("shifts", "ஷிப்டுகள்") + " · " + me.hours + " " + say("hours", "மணி நேரம்")) + "</b></p>", true) +
        block("🏅 " + say("My badge progress", "என் பேட்ஜ் முன்னேற்றம்"), '<div class="medals">' + cards + "</div>", true);
    }
    function draw() { if (data) { drawHome(); drawCharts(); drawAwards(); } }
    function load() {
      fetch("/api/state/", { credentials: "same-origin" }).then(function (r) {
        if (!r.ok) throw new Error("failed");
        return r.json();
      }).then(function (fresh) {
        var copy = JSON.stringify([fresh.schedule, fresh.shifts, fresh.charts, fresh.me, fresh.leaderboard]);
        if (copy !== last) { last = copy; data = fresh; draw(); }
      }).catch(function () { /* the dashboard shows the connection warning */ })
        .then(function () { setTimeout(load, 5000); });
    }
    document.addEventListener("langchange", draw);
    setInterval(tick, 1000);
    load();
  });