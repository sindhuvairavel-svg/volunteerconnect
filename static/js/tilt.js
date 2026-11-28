/* Reliable 3D tilt for desktop and mobile */
(function () {
    "use strict";
  
    var current = null;
  
    function reset() {
      if (!current) return;
      current.style.transform = "";
      current.classList.remove("tilting");
      current = null;
    }
  
    function tilt(el, clientX, clientY) {
      if (!el) return;
      if (current && current !== el) reset();
  
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
  
      var x = (clientX - r.left) / r.width - 0.5;
      var y = (clientY - r.top) / r.height - 0.5;
      var power = el.classList.contains("auth-card") ? 10 : 18;
  
      current = el;
      el.classList.add("tilting");
      el.style.transform =
        "perspective(700px) rotateX(" + (-y * power).toFixed(1) +
        "deg) rotateY(" + (x * power).toFixed(1) +
        "deg) scale(1.025)";
    }
  
    function findCard(target) {
      return target && target.closest
        ? target.closest(".flip, .tile, .badge, .auth-card")
        : null;
    }
  
    document.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
  
      var el = findCard(e.target);
      if (!el || (e.target.closest &&
        e.target.closest("input, select, button"))) {
        reset();
        return;
      }
  
      tilt(el, e.clientX, e.clientY);
    });
  
    document.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "touch") return;
  
      var el = findCard(e.target);
      if (!el || (e.target.closest &&
        e.target.closest("input, select, button"))) return;
  
      tilt(el, e.clientX, e.clientY);
    });
  
    document.addEventListener("pointerup", function (e) {
      if (e.pointerType === "touch") reset();
    });
  
    document.addEventListener("pointercancel", reset);
    document.documentElement.addEventListener("mouseleave", reset);
    window.addEventListener("blur", reset);
  
    document.documentElement.classList.add("intro");
  
    window.setTimeout(function () {
      document.documentElement.classList.remove("intro");
    }, 2500);
  })();