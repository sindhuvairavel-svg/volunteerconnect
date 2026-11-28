(function () {
  "use strict";
  var D = null, last = "", online = true, flipped = {}, month = new Date(), busy = false, seq = 0;
  month.setDate(1);
  var $ = function (id) { return document.getElementById(id); };
  function esc(v) { return String(v === null || v === undefined ? "" : v).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function locale() { return getLang() === "ta" ? "ta-IN" : "en-IN"; }
  function when(iso) { return new Date(iso).toLocaleString(locale(), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
  function empty() { return '<p class="muted">' + esc(t("empty")) + "</p>"; }
  function badge(status) { return '<span class="tag ' + status + '">' + esc(t("st_" + status)) + "</span>"; }
  function button(label, act, id, extra) { return '<button type="button" class="btn ' + (extra || "") + '" data-act="' + act + '" data-id="' + (id || "") + '">' + esc(label) + "</button>"; }
  function csrf() { var m = document.cookie.match(/csrftoken=([^;]+)/); return m ? m[1] : ""; }
  function uid() { return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12); }
  function shiftById(id) { return D.shifts.filter(function (s) { return s.id === Number(id); })[0]; }
  function toast(msg, bad) {
    var el = document.createElement("div"); el.className = "toast" + (bad ? " bad" : ""); el.textContent = msg;
    $("toast").appendChild(el); setTimeout(function () { el.remove(); }, 4500);
  }

  /* ---------- live updates (polling every 4 seconds) ---------- */
  function timedFetch(url, options) {
    var control = new AbortController(), timer = setTimeout(function () { control.abort(); }, 8000);
    options = options || {}; options.signal = control.signal; options.credentials = "same-origin";
    return fetch(url, options).finally(function () { clearTimeout(timer); });
  }
  function setOnline(value) {
    if (value && !online) toast(t("online"));
    online = value; $("offline").hidden = value; $("dot").className = value ? "" : "off";
  }
  function refresh() {
    var query = new URLSearchParams(new FormData($("filters")));
    if (query.get("open")) query.set("open", "1");
    var mine = ++seq;
    return timedFetch("/api/state/?" + query.toString()).then(function (r) {
      if (r.status === 401) { location.href = "/login/"; }
      if (!r.ok) throw new Error("bad");
      return r.json();
    }).then(function (data) {
      if (mine !== seq) return; /* an older answer arrived late */
      setOnline(true);
      $("updated").textContent = new Date(data.now).toLocaleTimeString(locale());
      var copy = JSON.stringify(Object.assign({}, data, { now: "" }));
      D = data;
      if (copy !== last) { last = copy; render(); }
    }).catch(function () { if (mine === seq) setOnline(false); });
  }

  /* ---------- actions ---------- */
  function send(name, data) {
    data.request_id = data.request_id || uid();
    return timedFetch("/api/" + name + "/", { method: "POST", headers: { "Content-Type": "application/json", "X-CSRFToken": csrf() }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().then(function (body) { return { ok: r.ok, body: body }; }); })
      .catch(function () { return { ok: false, body: { error: "network" } }; });
  }
  function openModal(html) { $("modalBody").innerHTML = html; $("modal").hidden = false; }
  function closeModal() { $("modal").hidden = true; busy = false; }
  function confirmBox(question, name, data) {
    data.request_id = uid(); /* same id on retry, so it can never run twice */
    openModal('<div class="medal spin">?</div><h2>' + esc(t("sure")) + "</h2><p>" + question + '</p><p class="error" id="formError"></p><div class="actions"><button class="btn" id="yes">' + esc(t("yes")) + '</button><button class="btn ghost" data-close>' + esc(t("no")) + "</button></div>");
    $("yes").onclick = function () { run(name, data, $("yes")); };
    $("yes").focus();
  }
  function run(name, data, source) {
    if (busy) return; busy = true; if (source) source.disabled = true;
    send(name, data).then(function (res) {
      busy = false; if (source) source.disabled = false;
      if (res.ok) {
        openModal('<div class="medal spin ok">✓</div><h2>' + esc(t("done")) + "</h2>" + (res.body.result && res.body.result.status ? "<p>" + badge(res.body.result.status) + "</p>" : ""));
        setTimeout(closeModal, 1600); refresh(); return;
      }
      if (res.body.error === "confirm_needed") {
        var next = Object.assign({}, data, { confirm: true });
        confirmBox(esc(t("moved_warning")) + "<br><b>" + res.body.moved.map(esc).join(", ") + "</b>", name, next); return;
      }
      var message = t("err_" + res.body.error) + (res.body.other ? " (" + res.body.other + ")" : "");
      if ($("formError")) { $("formError").textContent = message; if (source && res.body.error === "network") source.textContent = t("retry"); }
      else toast(message, true);
      refresh();
    });
  }

  /* ---------- drawing the page ---------- */
  function card(s) {
    var action = "", over = Date.parse(s.end) < Date.parse(D.now), joined = ["pending", "approved", "waitlisted"].indexOf(s.mine) >= 0;
    if (D.user.role === "volunteer" && s.status === "published" && !over) {
      if (joined) { if (Date.parse(s.start) > Date.parse(D.now)) action = button(t("leave"), "leave", s.id, "ghost"); }
      else if (s.mine !== "rejected") action = button(t(s.free ? "join" : "join_wait"), "join", s.id);
    }
    if (s.token) action += button(t("show_qr"), "qr", s.id);
    return '<article class="flip' + (flipped[s.id] ? " on" : "") + '" data-card="' + s.id + '" tabindex="0"><div class="inner">' +
      '<div class="face front"><small>' + esc(s.event) + "</small><h3>" + esc(s.title) + "</h3><p>🕒 " + esc(when(s.start)) + "<br>📍 " + esc(s.zone) + "</p><div><b class=\"count\">" + s.free + "</b> " + esc(t("free_places")) + " " + (s.mine ? badge(s.mine) : "") + (s.status !== "published" ? badge(s.status) : "") + "</div></div>" +
      '<div class="face back"><h3>' + esc(s.title) + "</h3><p>" + esc(when(s.start)) + " – " + esc(when(s.end)) + "<br>" + esc(t("total_places")) + ": " + s.capacity + " · " + esc(t("filled")) + ": " + s.used + " · " + esc(t("waiting")) + ": " + s.waiting + (s.needs_approval ? "<br>★ " + esc(t("needs_ok")) : "") + '</p><div class="actions">' + action + button(t("flip_back"), "flip", s.id, "ghost") + "</div></div></div></article>";
  }
  function renderHome() {
    $("shifts").innerHTML = D.shifts.map(card).join("") || empty();
    Charts.doughnut($("seatChart"), D.charts.seats.filled, D.charts.seats.empty);
    $("seats").innerHTML = D.shifts.map(function (s) {
      return '<button class="row" data-act="details" data-id="' + s.id + '"><span>' + esc(s.title) + "<small>" + esc(when(s.start)) + "</small></span><b>" + s.free + "/" + s.capacity + '</b><i><u style="width:' + Math.min(100, 100 * s.used / s.capacity) + '%"></u></i></button>';
    }).join("") || empty();
    var html = D.reminders.map(function (r) { return '<div class="note new">⏰ <b>' + esc(r.title) + "</b><small>" + esc(t("reminder")) + " · " + esc(when(r.start)) + "</small></div>"; }).join("");
    html += "<h3>" + esc(t("my_schedule")) + "</h3>" + (D.schedule.map(function (s) {
      return '<button class="row" data-act="mine" data-id="' + s.id + '"><span>' + esc(s.title) + "<small>" + esc(when(s.start)) + "</small></span>" + badge(s.cancelled ? "cancelled" : s.status) + "</button>";
    }).join("") || empty());
    html += "<h3>" + esc(t("announcements")) + "</h3>" + (D.announcements.map(function (a) { return '<div class="note">📢 ' + esc(a.message) + "<small>" + esc(when(a.at)) + "</small></div>"; }).join("") || empty());
    html += "<h3>" + esc(t("recent_alerts")) + "</h3>" + (D.notifications.slice(0, 6).map(note).join("") || empty());
    $("mine").innerHTML = html;
  }
  function note(n) { return '<div class="note' + (n.read ? "" : " new") + '"><b>' + esc(t("n_" + n.kind)) + "</b><br>" + esc(n.kind === "role_changed" ? t("role_" + n.detail) : n.detail) + "<small>" + esc(when(n.at)) + "</small></div>"; }
  function renderTotals() {
    var x = D.totals;
    $("totals").innerHTML = [["volunteers", x.volunteers], ["available", x.available], ["completed", x.completed], ["attendance", x.attendance === null ? "–" : x.attendance + "%"], ["hours", D.me.hours]].map(function (i) {
      return '<button class="tile" data-act="total" data-id="' + i[0] + '"><b>' + esc(i[1]) + "</b><span>" + esc(t("t_" + i[0])) + "</span></button>";
    }).join("");
  }
  function renderCharts() {
    var c = D.charts;
    Charts.doughnut($("c1"), c.seats.filled, c.seats.empty); Charts.bars($("c2"), c.zones);
    Charts.line($("c3"), c.daily); Charts.stacked($("c4"), c.attendance); Charts.timeline($("c5"), D.schedule, when);
  }
  function dayKey(d) { return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); }
  function calendarShifts() {
    /* Uses the visible shift list plus my own schedule (so finished filters do not hide it). */
    var all = {}; D.shifts.concat(D.schedule).forEach(function (s) { all[s.id] = all[s.id] || s; });
    return Object.keys(all).map(function (k) { return all[k]; });
  }
  function renderCalendar() {
    $("month").textContent = month.toLocaleDateString(locale(), { month: "long", year: "numeric" });
    var first = month.getDay(), days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(), out = "", i;
    for (i = 0; i < 7; i++) out += "<b>" + esc(new Date(2023, 0, 1 + i).toLocaleDateString(locale(), { weekday: "short" })) + "</b>";
    for (i = 0; i < first; i++) out += "<span></span>";
    var all = calendarShifts();
    for (i = 1; i <= days; i++) {
      var date = new Date(month.getFullYear(), month.getMonth(), i), key = dayKey(date);
      var found = all.filter(function (s) { return dayKey(new Date(s.start)) === key; });
      out += '<button data-act="day" data-id="' + key + '" class="' + (found.length ? "has" : "") + (key === dayKey(new Date()) ? " today" : "") + '">' + i + (found.length ? "<em>" + found.length + "</em>" : "") + "</button>";
    }
    $("calendar").innerHTML = out;
  }
  function renderAwards() {
    var me = D.me;
    $("awards").innerHTML = '<div class="box"><h3>' + esc(t("badges")) + '</h3><div class="badges">' + me.badges.map(function (b) {
      return '<button class="badge ' + (b.earned ? "earned" : "") + '" data-act="badge" data-id="' + b.code + '"><span>★</span>' + esc(t("b_" + b.code)) + "</button>";
    }).join("") + '</div><p><a class="btn" href="/certificate/">' + esc(t("certificate")) + "</a></p></div>" +
      '<div class="box"><h3>' + esc(t("leaderboard")) + "</h3>" + (D.leaderboard.map(function (p, i) {
        return '<button class="row" data-act="leader" data-id="' + i + '"><span>' + (["🥇", "🥈", "🥉"][i] || i + 1) + " " + esc(p.name) + "</span><b>" + p.hours + " " + esc(t("hours")) + "</b></button>";
      }).join("") || empty()) + "</div>" +
      '<div class="box full"><h3>' + esc(t("my_history")) + "</h3>" + (me.history.map(function (h) {
        return '<div class="note"><b>' + esc(h.title) + "</b> · " + esc(h.event) + "<small>" + esc(when(h.start)) + " · " + h.hours + " " + esc(t("hours")) + "</small></div>";
      }).join("") || empty()) + "</div>";
  }
  function renderManage() {
    var boss = D.user.role === "organizer" || D.user.role === "admin";
    $("manageTools").innerHTML = boss ? button(t("new_event"), "newEvent") + button(t("new_shift"), "newShift") + button(t("send_message"), "announce", "", "ghost") : "";
    $("manage").innerHTML = D.shifts.filter(function (s) { return s.can_manage; }).map(function (s) {
      var tools = "";
      if (boss && s.status !== "cancelled") tools = button(t("edit"), "edit", s.id, "ghost") + (s.status === "draft" ? button(t("publish"), "publish", s.id) : "") + button(t("cancel_shift"), "cancel", s.id, "danger");
      var people = (s.people || []).map(function (p) {
        var b = "";
        if (s.status === "published" && p.status === "pending") b = button(t("approve"), "approve", p.id) + button(t("reject"), "reject", p.id, "danger");
        if (s.status === "published" && p.status === "approved" && Date.parse(s.start) - 36e5 <= Date.parse(D.now)) b = button(t("present"), "present", p.id, p.present === true ? "" : "ghost") + button(t("absent"), "absent", p.id, p.present === false ? "danger" : "ghost");
        return '<div class="person"><span><b>' + esc(p.name) + "</b> " + badge(p.status) + (p.present === null ? "" : " · " + esc(t(p.present ? "present" : "absent"))) + '</span><span class="actions">' + b + "</span></div>";
      }).join("");
      return '<div class="box"><h3>' + esc(s.title) + "</h3><p>" + esc(s.event) + " · " + esc(s.zone) + "<br>" + esc(when(s.start)) + " · " + s.used + "/" + s.capacity + " " + badge(s.status) + '</p><div class="actions">' + tools + "</div>" + (people || empty()) + "</div>";
    }).join("") || empty();
  }
  function renderUsers() {
    if (!D.users || document.activeElement.closest("#users")) return;
    $("users").innerHTML = D.users.map(function (u) {
      return '<form class="box" data-user="' + u.id + '"><h3>' + esc(u.name) + "</h3><p>" + esc(t("role_" + u.role)) + (u.requested ? " · <b>" + esc(t("asked")) + ": " + esc(t("role_" + u.requested)) + "</b>" : "") + "</p><label>" + esc(t("role")) + '<select name="role">' + ["volunteer", "organizer", "zone_lead", "admin"].map(function (r) { return '<option value="' + r + '"' + (r === (u.requested || u.role) ? " selected" : "") + ">" + esc(t("role_" + r)) + "</option>"; }).join("") + "</select></label><label>" + esc(t("zone")) + '<select name="zone">' + options(D.zones, u.zone, "–") + '</select></label><button class="btn">' + esc(t("save")) + "</button></form>";
    }).join("");
  }
  function renderAudit() {
    if (!D.audit) return;
    $("audit").innerHTML = "<table><tr>" + ["time", "who", "action", "target", "change", "result"].map(function (k) { return "<th>" + esc(t("a_" + k)) + "</th>"; }).join("") + "</tr>" + D.audit.map(function (a) {
      return "<tr><td>" + esc(when(a.at)) + "</td><td>" + esc(a.actor) + "</td><td>" + esc(a.action) + "</td><td>" + esc(a.target) + "</td><td><code>" + esc(a.old) + " → " + esc(a["new"]) + '</code></td><td class="' + (a.result === "accepted" ? "" : "error") + '">' + esc(a.result) + "</td></tr>";
    }).join("") + "</table>";
  }
  function options(list, selected, blank) {
    return (blank ? '<option value="">' + esc(blank) + "</option>" : "") + list.map(function (i) { return '<option value="' + i.id + '"' + (i.id === selected ? " selected" : "") + ">" + esc(i.name) + "</option>"; }).join("");
  }
  function render() {
    var role = D.user.role, boss = role === "organizer" || role === "admin";
    $("who").textContent = D.user.name + " · " + t("role_" + role);
    $("unread").textContent = D.unread;
    document.querySelector('[data-tab="manage"]').hidden = !(boss || role === "zone_lead");
    document.querySelector('[data-tab="users"]').hidden = role !== "admin";
    document.querySelector('[data-tab="audit"]').hidden = !boss;
    var filter = $("zoneFilter");
    if (document.activeElement !== filter) { var chosen = Number(filter.value); filter.innerHTML = options(D.zones, chosen, t("all_zones")); }
    renderTotals(); renderHome(); renderCharts(); renderCalendar(); renderAwards(); renderManage(); renderUsers(); renderAudit();
  }

  /* ---------- forms ---------- */
  function field(label, name, type, value, extra) { return "<label>" + esc(t(label)) + '<input name="' + name + '" type="' + type + '" value="' + esc(value) + '" ' + (extra || "required") + "></label>"; }
  function localInput(iso) { if (!iso) return ""; var d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }
  function formBox(title, inner, name, build) {
    var key = uid();
    openModal("<h2>" + esc(title) + '</h2><form id="actionForm">' + inner + '<p class="error" id="formError"></p><button class="btn wide">' + esc(t(name === "announce" ? "send" : "save")) + "</button></form>");
    $("actionForm").onsubmit = function (e) {
      e.preventDefault();
      var data = build(new FormData(e.target));
      /* A changed form is a new request; an unchanged retry keeps its id. */
      var body = JSON.stringify(data); if (e.target.dataset.body && e.target.dataset.body !== body) key = uid();
      e.target.dataset.body = body; data.request_id = key;
      run(name, data, e.target.querySelector("button"));
    };
  }
  function shiftForm(s) {
    formBox(t(s ? "edit" : "new_shift"),
      "<label>" + esc(t("event")) + '<select name="event" required>' + options(D.events, s && s.event_id) + "</select></label>" +
      "<label>" + esc(t("zone")) + '<select name="zone" required>' + options(D.zones, s && s.zone_id) + "</select></label>" +
      field("title", "title", "text", s ? s.title : "", 'required maxlength="120"') +
      field("start", "start", "datetime-local", localInput(s && s.start)) + field("end", "end", "datetime-local", localInput(s && s.end)) +
      field("total_places", "capacity", "number", s ? s.capacity : 5, 'required min="1" max="1000"') +
      '<label class="check"><input type="checkbox" name="needs_approval"' + (s && s.needs_approval ? " checked" : "") + "> " + esc(t("needs_ok")) + "</label>",
      s ? "shift_update" : "shift_create", function (f) {
        var data = { event: f.get("event"), zone: f.get("zone"), title: f.get("title"), capacity: f.get("capacity"), needs_approval: !!f.get("needs_approval"),
          start: f.get("start") ? new Date(f.get("start")).toISOString() : "", end: f.get("end") ? new Date(f.get("end")).toISOString() : "" };
        if (s) { data.shift = s.id; data.version = s.version; }
        return data;
      });
  }
  function details(s) {
    var names = s.people ? "<p>" + s.people.map(function (p) { return esc(p.name) + " " + badge(p.status); }).join("<br>") + "</p>" : "";
    openModal("<h2>" + esc(s.title) + "</h2><p>" + esc(s.event) + " · 📍 " + esc(s.zone) + "<br>" + esc(when(s.start)) + " – " + esc(when(s.end)) + "</p><p>" + esc(t("total_places")) + ": <b>" + s.capacity + "</b><br>" + esc(t("filled")) + ": <b>" + s.used + "</b><br>" + esc(t("free")) + ": <b>" + s.free + "</b><br>" + esc(t("waiting")) + ": <b>" + s.waiting + "</b></p>" + (s.mine ? badge(s.mine) : "") + names);
  }

  var handlers = {
    flip: function (id) { flipped[id] = false; document.querySelector('[data-card="' + id + '"]').classList.remove("on"); },
    join: function (id) { var s = shiftById(id); confirmBox(esc(t(s.free ? "join" : "join_wait")) + ": <b>" + esc(s.title) + "</b><br>" + esc(when(s.start)), "signup", { shift: s.id }); },
    leave: function (id) { var s = shiftById(id); confirmBox(esc(t("leave")) + ": <b>" + esc(s.title) + "</b>", "withdraw", { shift: s.id }); },
    qr: function (id) { var s = shiftById(id); openModal("<h2>" + esc(t("show_qr")) + "</h2><p>" + esc(s.title) + '</p><img class="qr" alt="QR" src="/qr/' + s.token + '.svg"><p>' + esc(t("qr_help")) + "</p><code>" + s.token + "</code>"); },
    details: function (id) { details(shiftById(id)); },
    mine: function (id) { var s = D.schedule.filter(function (x) { return x.id === Number(id); })[0], full = shiftById(id); if (full) return details(full); openModal("<h2>" + esc(s.title) + "</h2><p>📍 " + esc(s.zone) + "<br>" + esc(when(s.start)) + " – " + esc(when(s.end)) + "</p>" + badge(s.status)); },
    total: function (id) { openModal("<h2>" + esc(t("t_" + id)) + '</h2><p class="huge">' + esc(id === "hours" ? D.me.hours : D.totals[id] === null ? "–" : D.totals[id] + (id === "attendance" ? "%" : "")) + "</p><p>" + esc(t("d_" + id)) + "</p>"); },
    day: function (key) { var list = calendarShifts().filter(function (s) { return dayKey(new Date(s.start)) === key; }); openModal("<h2>" + esc(t("tab_calendar")) + "</h2>" + (list.map(function (s) { return '<div class="note"><b>' + esc(s.title) + "</b><small>" + esc(when(s.start)) + " – " + esc(when(s.end)) + " · " + esc(s.zone) + "</small></div>"; }).join("") || empty())); },
    badge: function (code) { var b = D.me.badges.filter(function (x) { return x.code === code; })[0]; openModal('<div class="medal spin">★</div><h2>' + esc(t("b_" + code)) + "</h2><p>" + b.need + " " + esc(t(b.unit)) + "</p><p>" + esc(t(b.earned ? "earned" : "locked")) + "</p>"); },
    leader: function (i) { var p = D.leaderboard[i]; openModal("<h2>" + esc(p.name) + "</h2><p>" + p.hours + " " + esc(t("hours")) + " · " + p.shifts + " " + esc(t("shifts")) + "</p>"); },
    newEvent: function () { formBox(t("new_event"), field("name", "name", "text", "", 'required maxlength="120"'), "event_create", function (f) { return { name: f.get("name") }; }); },
    newShift: function () { shiftForm(null); },
    edit: function (id) { shiftForm(shiftById(id)); },
    announce: function () { formBox(t("send_message"), field("message", "message", "text", "", 'required maxlength="300"'), "announce", function (f) { return { message: f.get("message") }; }); },
    publish: function (id) { confirmBox(esc(t("publish") + ": " + shiftById(id).title), "shift_status", { shift: Number(id), status: "published" }); },
    cancel: function (id) { confirmBox(esc(t("cancel_shift") + ": " + shiftById(id).title), "shift_status", { shift: Number(id), status: "cancelled" }); },
    approve: function (id) { confirmBox(esc(t("approve")), "decide", { signup: Number(id), approve: true }); },
    reject: function (id) { confirmBox(esc(t("reject")), "decide", { signup: Number(id), approve: false }); },
    present: function (id) { confirmBox(esc(t("present")), "attendance", { signup: Number(id), present: true }); },
    absent: function (id) { confirmBox(esc(t("absent")), "attendance", { signup: Number(id), present: false }); }
  };

  document.addEventListener("click", function (e) {
    var el;
    if (e.target.closest(".close") || e.target.closest("[data-close]") || e.target === $("modal")) return closeModal();
    if (!D) return;
    if ((el = e.target.closest("[data-act]"))) return handlers[el.dataset.act](el.dataset.id);
    if ((el = e.target.closest("[data-card]"))) { flipped[el.dataset.card] = !flipped[el.dataset.card]; el.classList.toggle("on"); return; }
    if ((el = e.target.closest("[data-tip]"))) return openModal('<p class="huge small">' + esc(el.getAttribute("data-tip")) + "</p>");
    if ((el = e.target.closest("[data-tab]"))) {
      document.querySelectorAll("[data-tab]").forEach(function (b) { b.classList.toggle("on", b === el); });
      document.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.dataset.panel !== el.dataset.tab; });
      return;
    }
    if (e.target.closest("#bell")) {
      openModal("<h2>" + esc(t("alerts")) + "</h2>" + (D.notifications.map(note).join("") || empty()));
      send("read_all", {}).then(refresh);
    }
    if (e.target.closest("#prev") || e.target.closest("#next")) { month.setMonth(month.getMonth() + (e.target.closest("#next") ? 1 : -1)); renderCalendar(); }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeModal();
    if (e.key === "Enter" && e.target.dataset && e.target.dataset.card) e.target.click();
  });
  document.addEventListener("submit", function (e) {
    var id = e.target.dataset.user; if (!id) return;
    e.preventDefault(); var f = new FormData(e.target); document.activeElement.blur(); last = "";
    confirmBox(esc(t("save")), "set_role", { profile: Number(id), role: f.get("role"), zone: f.get("zone") });
  });
  var typing;
  $("filters").addEventListener("input", function () { clearTimeout(typing); typing = setTimeout(refresh, 300); });
  document.addEventListener("langchange", function () { if (D) render(); });
  window.addEventListener("offline", function () { setOnline(false); });
  window.addEventListener("online", refresh);
  (function loop() { refresh().finally(function () { setTimeout(loop, 4000); }); })();
})();
