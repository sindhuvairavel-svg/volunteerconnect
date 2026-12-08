/* VolunteerConnect extras: "My Hours" summary, shift history table,
   CSV download, calendar (.ics) download and a printable certificate.
   Uses only the data already sent by /api/state/ - no backend change needed.
   Works in old browsers (no arrow functions, no template strings). */
   (function () {
    "use strict";
  
    /* ---------- small helpers (pure, testable) ---------- */
    function lang() { try { return typeof getLang === "function" ? getLang() : "en"; } catch (e) { return "en"; } }
    function say(en, ta) { return lang() === "ta" ? ta : en; }
    function esc(v) {
      return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; });
    }
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function hoursOf(item) {
      var a = Date.parse(item.start), b = Date.parse(item.end);
      if (isNaN(a) || isNaN(b) || b <= a) return null;
      return Math.round((b - a) / 360000) / 10;
    }
    function when(iso) {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return "";
      return d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    }
    function sorted(schedule) {
      return (schedule || []).slice().sort(function (x, y) { return Date.parse(y.start) - Date.parse(x.start); });
    }
    function csvCell(v) {
      var s = String(v == null ? "" : v);
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    function buildCsv(schedule) {
      var rows = [["Shift", "Zone", "Start", "End", "Hours", "Status"]];
      sorted(schedule).forEach(function (s) {
        var h = hoursOf(s);
        rows.push([s.title, s.zone, s.start, s.end, h === null ? "" : h, s.cancelled ? "cancelled" : s.status]);
      });
      return "\ufeff" + rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n";
    }
    function icsDate(iso) {
      var d = new Date(iso);
      return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" +
        pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + "Z";
    }
    function icsText(v) { return String(v == null ? "" : v).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
    function buildIcs(schedule) {
      var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//VolunteerConnect//Shifts//EN", "CALSCALE:GREGORIAN"];
      (schedule || []).forEach(function (s, i) {
        if (s.cancelled || s.status !== "approved") return;
        if (isNaN(Date.parse(s.start)) || isNaN(Date.parse(s.end))) return;
        lines.push("BEGIN:VEVENT",
          "UID:vc-" + (s.id != null ? s.id : i) + "-" + icsDate(s.start) + "@volunteerconnect",
          "DTSTAMP:" + icsDate(new Date().toISOString()),
          "DTSTART:" + icsDate(s.start),
          "DTEND:" + icsDate(s.end),
          "SUMMARY:" + icsText(s.title),
          "LOCATION:" + icsText(s.zone),
          "END:VEVENT");
      });
      lines.push("END:VCALENDAR");
      return lines.join("\r\n") + "\r\n";
    }
    function buildCertificate(name, shifts, hours) {
      var date = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
      return "<!doctype html><html><head><meta charset='utf-8'><title>Certificate</title><style>" +
        "@page{size:landscape;margin:0}body{margin:0;background:#0B0B0B;font-family:Georgia,'Times New Roman',serif;color:#F5F1E6}" +
        ".c{box-sizing:border-box;width:100vw;height:100vh;padding:40px;display:flex}" +
        ".in{flex:1;border:6px double #D4AF37;border-radius:6px;text-align:center;display:flex;flex-direction:column;justify-content:center;padding:20px;" +
        "background:radial-gradient(ellipse at top,#2c2815,#0B0B0B 65%);-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
        "h1{color:#D4AF37;font-size:46px;margin:0;letter-spacing:4px}h2{color:#F5D77A;font-size:38px;margin:18px 0;font-weight:normal;font-style:italic}" +
        "p{font-size:20px;margin:8px 0}b{color:#D4AF37}.s{color:#B5AD98;font-size:15px;margin-top:30px}" +
        "button{margin:16px auto 0;padding:10px 24px;background:#D4AF37;border:0;border-radius:8px;font-weight:bold;cursor:pointer}@media print{button{display:none}}" +
        "</style></head><body><div class='c'><div class='in'><h1>CERTIFICATE</h1><p>of Volunteer Service</p><p>This is proudly presented to</p>" +
        "<h2>" + esc(name) + "</h2><p>for completing <b>" + esc(shifts) + "</b> shifts and <b>" + esc(hours) + "</b> hours of service</p>" +
        "<p class='s'>VolunteerConnect &middot; " + esc(date) + "</p><button onclick='window.print()'>Print / Save as PDF</button></div></div></body></html>";
    }
  
    /* expose for testing, harmless in the browser */
    if (typeof window !== "undefined") window.VCExtras = { buildCsv: buildCsv, buildIcs: buildIcs, buildCertificate: buildCertificate, hoursOf: hoursOf };
  
    /* ---------- page part ---------- */
    document.addEventListener("DOMContentLoaded", function () {
      var panel = document.querySelector('[data-panel="awards"]');
      if (!panel) return; /* login and other pages */
  
      var style = document.createElement("style");
      style.textContent =
        ".xt .sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;margin:10px 0}" +
        ".xt .sum div{background:var(--card2);border:1px solid var(--gold-dark);border-radius:12px;padding:10px;text-align:center}" +
        ".xt .sum b{display:block;font-size:1.8rem;color:var(--gold)}" +
        ".xt .tools{justify-content:center;margin:12px 0}";
      document.head.appendChild(style);
  
      var box = document.createElement("div");
      box.className = "box xt";
      box.style.marginTop = "18px";
      panel.appendChild(box);
  
      var data = null, last = "";
  
      function download(name, type, text) {
        var blob = new Blob([text], { type: type });
        if (window.navigator && window.navigator.msSaveBlob) { window.navigator.msSaveBlob(blob, name); return; }
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); document.body.removeChild(a); }, 500);
      }
      function draw() {
        if (!data) return;
        var me = data.me || {}, list = sorted(data.schedule);
        var done = 0;
        list.forEach(function (s) { if (!s.cancelled && s.status === "approved" && Date.parse(s.end) < Date.now()) done++; });
        var rows = list.map(function (s) {
          var h = hoursOf(s), st = s.cancelled ? "cancelled" : s.status;
          return "<tr><td>" + esc(s.title) + "</td><td>" + esc(s.zone) + "</td><td>" + esc(when(s.start)) + "</td><td>" +
            (h === null ? "-" : esc(h)) + '</td><td><span class="tag ' + esc(st) + '">' + esc(st) + "</span></td></tr>";
        }).join("");
        var canCert = Number(me.hours) > 0;
        box.innerHTML =
          "<h3>📊 " + esc(say("My hours and history", "என் மணி நேரம் & வரலாறு")) + "</h3>" +
          '<div class="sum"><div><b>' + esc(me.shifts || 0) + "</b>" + esc(say("Shifts", "ஷிப்டுகள்")) + "</div>" +
          "<div><b>" + esc(me.hours || 0) + "</b>" + esc(say("Hours", "மணி நேரம்")) + "</div>" +
          "<div><b>" + esc(done) + "</b>" + esc(say("Finished", "முடிந்தவை")) + "</div></div>" +
          '<div class="actions tools"><button class="btn" type="button" id="xtCsv">⬇ CSV</button>' +
          '<button class="btn ghost" type="button" id="xtIcs">📅 ' + esc(say("Add to calendar", "காலெண்டரில் சேர்")) + "</button>" +
          '<button class="btn ghost" type="button" id="xtCert"' + (canCert ? "" : " disabled") + ">🎓 " + esc(say("Certificate", "சான்றிதழ்")) + "</button></div>" +
          (canCert ? "" : '<p class="muted">' + esc(say("Certificate unlocks after your first confirmed hours.", "முதல் மணி நேரம் பதிவான பிறகு சான்றிதழ் கிடைக்கும்.")) + "</p>") +
          (rows ? '<div class="table"><table><thead><tr><th>' + esc(say("Shift", "ஷிப்ட்")) + "</th><th>" + esc(say("Zone", "பகுதி")) + "</th><th>" +
            esc(say("Start", "தொடக்கம்")) + "</th><th>" + esc(say("Hours", "மணி")) + "</th><th>" + esc(say("Status", "நிலை")) + "</th></tr></thead><tbody>" + rows + "</tbody></table></div>"
            : '<p class="muted">' + esc(say("No shifts yet.", "இன்னும் ஷிப்ட் இல்லை.")) + "</p>");
  
        document.getElementById("xtCsv").onclick = function () { download("my-shifts.csv", "text/csv;charset=utf-8", buildCsv(data.schedule)); };
        document.getElementById("xtIcs").onclick = function () { download("my-shifts.ics", "text/calendar;charset=utf-8", buildIcs(data.schedule)); };
        document.getElementById("xtCert").onclick = function () {
          if (!canCert) return;
          var w = window.open("", "_blank");
          if (!w) { alert(say("Please allow pop-ups to see the certificate.", "சான்றிதழைப் பார்க்க pop-up அனுமதியுங்கள்.")); return; }
          w.document.write(buildCertificate(me.name || me.username || "Volunteer", me.shifts || 0, me.hours || 0));
          w.document.close();
        };
      }
      function load() {
        fetch("/api/state/", { credentials: "same-origin" }).then(function (r) {
          if (!r.ok) throw new Error("failed");
          return r.json();
        }).then(function (fresh) {
          var copy = JSON.stringify([fresh.schedule, fresh.me]);
          if (copy !== last) { last = copy; data = fresh; draw(); }
        }).catch(function () { /* dashboard already shows the connection warning */ })
          .then(function () { setTimeout(load, 8000); });
      }
      document.addEventListener("langchange", draw);
      load();
    });
  })();