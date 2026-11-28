/* Small SVG charts written for this project: no internet or library needed.
   Every shape with data-tip can be touched to see details. */
(function () {
  function esc(v) { return String(v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function svg(w, h, body) { return '<svg viewBox="0 0 ' + w + " " + h + '" role="img">' + body + "</svg>"; }
  function text(x, y, s, cls, anchor) { return '<text x="' + x + '" y="' + y + '" class="' + (cls || "") + '" text-anchor="' + (anchor || "middle") + '">' + esc(s) + "</text>"; }
  function rect(x, y, w, h, cls, tip) { return '<rect x="' + x + '" y="' + y + '" width="' + Math.max(w, 0) + '" height="' + Math.max(h, 0) + '" rx="3" class="' + cls + '" data-tip="' + esc(tip) + '"/>'; }
  function none() { return '<p class="muted">' + esc(t("empty")) + "</p>"; }
  function legend(items) { return '<div class="legend">' + items.map(function (i) { return '<span><i class="' + i[0] + '"></i>' + esc(i[1]) + "</span>"; }).join("") + "</div>"; }
  function short(s, n) { return s.length > n ? s.slice(0, n - 1) + "…" : s; }

  window.Charts = {
    doughnut: function (el, filled, empty) {
      var total = filled + empty, r = 70, c = 2 * Math.PI * r, part = total ? c * filled / total : 0;
      if (!total) { el.innerHTML = none(); return; }
      el.innerHTML = svg(200, 200,
        '<circle cx="100" cy="100" r="70" class="ring rest" data-tip="' + esc(t("free") + ": " + empty) + '"/>' +
        '<circle cx="100" cy="100" r="70" class="ring gold" stroke-dasharray="' + part + " " + (c - part) + '" transform="rotate(-90 100 100)" data-tip="' + esc(t("filled") + ": " + filled) + '"/>' +
        text(100, 102, Math.round(100 * filled / total) + "%", "big") + text(100, 124, t("filled"))) +
        legend([["gold", t("filled") + " " + filled], ["rest", t("free") + " " + empty]]);
    },
    bars: function (el, rows) {
      if (!rows.length) { el.innerHTML = none(); return; }
      var max = Math.max.apply(null, rows.map(function (r) { return r.total; }).concat(1)), w = 400 / rows.length, out = "";
      rows.forEach(function (r, i) {
        var h = 140 * r.total / max, x = i * w + w * 0.2;
        out += rect(x, 165 - h, w * 0.6, h + 2, "gold", r.name + ": " + r.total) + text(x + w * 0.3, 158 - h, r.total) + text(x + w * 0.3, 190, short(r.name, Math.floor(w / 7)), "tiny");
      });
      el.innerHTML = svg(400, 200, out);
    },
    line: function (el, rows) {
      var max = Math.max.apply(null, rows.map(function (r) { return r.total; }).concat(1)), step = 370 / Math.max(rows.length - 1, 1);
      var points = rows.map(function (r, i) { return [15 + i * step, 160 - 130 * r.total / max]; });
      var path = points.map(function (p) { return p.join(","); }).join(" ");
      var out = '<polygon points="15,160 ' + path + ' 385,160" class="area"/><polyline points="' + path + '" class="stroke"/>';
      rows.forEach(function (r, i) {
        out += '<circle cx="' + points[i][0] + '" cy="' + points[i][1] + '" r="6" class="gold" data-tip="' + esc(r.day + " · " + t("signups") + ": " + r.total) + '"/>';
        if (i % 3 === 1) out += text(points[i][0], 182, r.day.slice(5), "tiny");
        if (r.total) out += text(points[i][0], points[i][1] - 10, r.total, "tiny");
      });
      el.innerHTML = svg(400, 195, out);
    },
    stacked: function (el, rows) {
      if (!rows.length) { el.innerHTML = none(); return; }
      var max = Math.max.apply(null, rows.map(function (r) { return r.present + r.absent; })), w = 400 / rows.length, out = "";
      rows.forEach(function (r, i) {
        var p = 140 * r.present / max, a = 140 * r.absent / max, x = i * w + w * 0.25;
        out += rect(x, 165 - p, w * 0.5, p, "gold", r.name + " · " + t("present") + ": " + r.present) +
          rect(x, 165 - p - a, w * 0.5, a, "red", r.name + " · " + t("absent") + ": " + r.absent) +
          text(x + w * 0.25, 188, short(r.name, Math.floor(w / 7)), "tiny");
      });
      el.innerHTML = svg(400, 198, out) + legend([["gold", t("present")], ["red", t("absent")]]);
    },
    timeline: function (el, rows, format) {
      rows = rows.filter(function (r) { return !r.cancelled; });
      if (!rows.length) { el.innerHTML = none(); return; }
      var min = Math.min.apply(null, rows.map(function (r) { return Date.parse(r.start); }));
      var max = Math.max.apply(null, rows.map(function (r) { return Date.parse(r.end); }));
      var out = "", span = max - min || 1;
      rows.forEach(function (r, i) {
        var s = Date.parse(r.start), e = Date.parse(r.end);
        var clash = rows.some(function (o) { return o !== r && Date.parse(o.start) < e && Date.parse(o.end) > s; });
        var x = 210 + 580 * (s - min) / span, w = Math.max(580 * (e - s) / span, 8), y = i * 34 + 8;
        out += text(5, y + 15, short(r.title, 28), "", "start") + rect(x, y, w, 22, clash ? "red" : "gold",
          r.title + " · " + format(r.start) + " – " + format(r.end) + " · " + t("st_" + r.status) + (clash ? " · ⚠ " + t("clash") : ""));
      });
      el.innerHTML = svg(800, rows.length * 34 + 12, out) + legend([["gold", t("my_schedule")], ["red", t("clash")]]);
    }
  };
})();
