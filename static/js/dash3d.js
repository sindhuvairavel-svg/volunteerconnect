/* Shows spinning 3D shift cards and 3D zone bars on the dashboard Home page. */
document.addEventListener("DOMContentLoaded", function () {
    var home = document.querySelector('[data-panel="home"]');
    if (!home) return; /* login and other pages */
  
    var style = document.createElement("style");
    style.textContent = [
      ".d3{border:1px solid #8C6D1F;border-radius:16px;background:#0B0B0B;color:#F5F1E6;text-align:center;overflow:hidden;margin-bottom:18px;padding:10px}",
      ".d3 h2{color:#D4AF37;margin:6px 0}",
      ".d3 button{background:#D4AF37;color:#111;border:0;border-radius:8px;padding:8px 20px;font-weight:bold;cursor:pointer;box-shadow:0 4px 0 #6b5318}",
      ".d3wrap{display:flex;flex-wrap:wrap}.d3wrap>div{flex:1 1 460px;min-width:0}",
      ".d3stage{height:300px;perspective:1100px;position:relative}",
      ".d3ring{position:absolute;left:50%;top:40px;width:172px;height:210px;margin-left:-86px;transform-style:preserve-3d}",
      ".d3card{position:absolute;left:0;top:0;width:172px;height:200px;box-sizing:border-box;padding:12px;border:2px solid #D4AF37;border-radius:16px;background:linear-gradient(145deg,#2c2815,#121212);box-shadow:0 0 25px rgba(212,175,55,.45);cursor:pointer;-webkit-backface-visibility:hidden;backface-visibility:hidden}",
      ".d3card h3{color:#F5D77A;margin:4px 0;font-size:16px}.d3card b{display:block;font-size:38px;color:#D4AF37}",
      ".d3info{min-height:40px;margin:4px 0}",
      ".d3chart{height:300px;perspective:900px;padding-top:20px}",
      ".d3floor{position:relative;width:440px;height:240px;margin:0 auto;transform-style:preserve-3d;animation:d3sway 7s ease-in-out infinite}",
      "@keyframes d3sway{0%,100%{transform:rotateX(-16deg) rotateY(-32deg)}50%{transform:rotateX(-16deg) rotateY(32deg)}}",
      ".d3bar{position:absolute;bottom:30px;width:54px;transform-style:preserve-3d}",
      ".d3bar div{position:absolute;box-sizing:border-box;border:1px solid #F5D77A}",
      ".d3bar span{position:absolute;width:90px;left:-18px;font-size:12px}"
    ].join("");
    document.head.appendChild(style);
  
    function make(tag, cls, text, parent) {
      var el = document.createElement(tag);
      if (cls) el.className = cls;
      if (text !== undefined) el.textContent = text;
      if (parent) parent.appendChild(el);
      return el;
    }
    var box = make("div", "d3");
    home.insertBefore(box, home.firstChild);
    var wrap = make("div", "d3wrap", undefined, box);
    var left = make("div", "", undefined, wrap), right = make("div", "", undefined, wrap);
    make("h2", "", "3D Shifts", left);
    var pause = make("button", "", "Stop / Start", left);
    pause.type = "button";
    var ring = make("div", "d3ring", undefined, make("div", "d3stage", undefined, left));
    var info = make("p", "d3info", "Click a card to see details", left);
    make("h2", "", "3D Volunteers by Zone", right);
    var floor = make("div", "d3floor", undefined, make("div", "d3chart", undefined, right));
  
    var angle = 0, radius = 260, spinning = true, lastCards = "", lastBars = "";
    pause.onclick = function () { spinning = !spinning; };
  
    function when(iso) { return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
    function drawCards(shifts) {
      var list = shifts.slice(0, 8);
      /* With only a few shifts, repeat them so the circle looks full. */
      while (list.length && list.length < 6) list = list.concat(shifts.slice(0, 8 - list.length));
      var step = 360 / Math.max(list.length, 1);
      radius = Math.max(260, list.length * 42);
      ring.innerHTML = "";
      if (!list.length) info.textContent = "No shifts to show";
      list.forEach(function (s, i) {
        var card = make("div", "d3card", undefined, ring);
        card.style.transform = "rotateY(" + (i * step) + "deg) translateZ(" + radius + "px)";
        make("h3", "", s.title, card);
        make("div", "", s.zone, card);
        make("div", "", when(s.start), card);
        make("b", "", s.free, card);
        make("div", "", "free places", card);
        card.onclick = function () {
          spinning = false;
          angle = -i * step;
          info.textContent = s.title + " | " + s.zone + " | " + when(s.start) + " | Total places: " + s.capacity + " | Free: " + s.free;
        };
      });
    }
    function drawBars(zones) {
      var list = zones.slice(0, 5);
      var max = Math.max.apply(null, list.map(function (z) { return z.total; }).concat(1));
      floor.innerHTML = "";
      list.forEach(function (z, i) {
        var h = Math.max(170 * z.total / max, 8), w = 54, half = w / 2;
        var bar = make("div", "d3bar", undefined, floor);
        bar.style.left = (220 - (list.length * 88 - 34) / 2 + i * 88) + "px";
        bar.style.height = h + "px";
        [["translateZ(" + half + "px)", h, "#D4AF37"],
         ["rotateY(180deg) translateZ(" + half + "px)", h, "#8C6D1F"],
         ["rotateY(90deg) translateZ(" + half + "px)", h, "#A98A29"],
         ["rotateY(-90deg) translateZ(" + half + "px)", h, "#A98A29"],
         ["rotateX(90deg) translateZ(" + half + "px)", w, "#F5D77A"]].forEach(function (f) {
          var face = make("div", "", undefined, bar);
          face.style.width = w + "px"; face.style.height = f[1] + "px"; face.style.top = "0";
          face.style.transform = f[0]; face.style.background = f[2];
        });
        make("span", "", String(z.total), bar).style.bottom = (h + 34) + "px";
        make("span", "", z.name, bar).style.top = (h + 8) + "px";
      });
    }
    function load() {
      fetch("/api/state/", { credentials: "same-origin" }).then(function (r) {
        if (!r.ok) throw new Error("failed");
        return r.json();
      }).then(function (data) {
        var cards = JSON.stringify(data.shifts.map(function (s) { return [s.id, s.title, s.zone, s.start, s.free, s.capacity]; }));
        var bars = JSON.stringify(data.charts.zones);
        if (cards !== lastCards) { lastCards = cards; drawCards(data.shifts); }
        if (bars !== lastBars) { lastBars = bars; drawBars(data.charts.zones); }
      }).catch(function () { /* the dashboard already shows the connection warning */ })
        .then(function () { setTimeout(load, 5000); });
    }
    function frame() {
      if (spinning) angle -= 0.35;
      ring.style.transform = "translateZ(-" + radius + "px) rotateY(" + angle + "deg)";
      requestAnimationFrame(frame);
    }
    load();
    frame();
  });