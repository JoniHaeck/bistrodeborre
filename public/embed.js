/*
 * Reservatiewidget.
 * Gebruik: <script src="https://<domein>/embed.js" data-restaurant="mijn-restaurant"></script>
 * Verplicht:
 *   data-restaurant="slug"        het restaurant (zoals in /slug)
 * Optionele attributen op de script-tag:
 *   data-naam="Mijn Restaurant"   titel in de popup-kop (standaard "Reserveren")
 *   data-kleur="#8b8a69"          primaire kleur (hex)
 *   data-lettertype="Georgia, serif"
 *   data-target="#mijn-element"   plaats de widget in dit element (standaard: direct na de script-tag)
 *   data-modus="popup"            toon een knop die de widget in een popup opent
 *   data-knop-tekst="Reserveer een tafel"   tekst van die knop
 *   data-open=".mijn-knop"        gebruik eigen element(en) als knop i.p.v. de standaardknop (met data-modus="popup")
 *   data-positie="rechtsonder"    laat de standaardknop zweven in de hoek van het scherm ("rechtsonder" of "linksonder")
 * In popup-modus opent elke link naar "#reserveren" (bv. in het menu, ook "/#reserveren" vanaf een andere pagina) de popup.
 * Ook beschikbaar: window.ReservatieWidget.open() en .close() (bij meerdere widgets: de laatste).
 */
(function () {
  var script = document.currentScript;
  if (!script || !script.src) return;

  var restaurant = script.dataset.restaurant || "";
  if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(restaurant)) {
    console.error("Reservatiewidget: voeg data-restaurant=\"<slug>\" toe aan de script-tag.");
    return;
  }
  var naam = script.dataset.naam || "Reserveren";
  var origin = new URL(script.src).origin;
  var params = new URLSearchParams();
  if (script.dataset.kleur) params.set("kleur", script.dataset.kleur);
  if (script.dataset.lettertype) params.set("lettertype", script.dataset.lettertype);
  var query = params.toString();
  var src = origin + "/w/" + restaurant + (query ? "?" + query : "");
  var kleur = /^#[0-9a-fA-F]{3,8}$/.test(script.dataset.kleur || "") ? script.dataset.kleur : "#8b8a69";

  var sluitFn = null;
  var iframe = document.createElement("iframe");
  iframe.title = naam === "Reserveren" ? "Reserveren" : "Reserveren bij " + naam;
  iframe.setAttribute("scrolling", "no");

  window.addEventListener("message", function (event) {
    if (event.origin !== origin || event.source !== iframe.contentWindow) return;
    var data = event.data;
    if (data && data.type === "reservatie-widget-hoogte" && typeof data.hoogte === "number") {
      iframe.style.height = Math.ceil(data.hoogte) + "px";
    }
    if (data && data.type === "reservatie-widget-sluit" && sluitFn) sluitFn();
  });

  if (script.dataset.modus !== "popup") {
    iframe.src = src;
    iframe.loading = "lazy";
    iframe.style.cssText = "width:100%;border:0;display:block;min-height:480px;overflow:hidden";
    var doel = script.dataset.target ? document.querySelector(script.dataset.target) : null;
    if (doel) doel.appendChild(iframe);
    else script.parentNode.insertBefore(iframe, script.nextSibling);
    return;
  }

  // Popup-modus
  var overlay = document.createElement("div");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:2147483000;display:none;background:rgba(0,0,0,.55);overflow-y:auto;-webkit-overflow-scrolling:touch;padding:16px;box-sizing:border-box";
  var dialoog = document.createElement("div");
  dialoog.setAttribute("role", "dialog");
  dialoog.setAttribute("aria-modal", "true");
  dialoog.setAttribute("aria-label", iframe.title);
  dialoog.style.cssText =
    "position:relative;max-width:520px;margin:0 auto;background:#fff;border-radius:5px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.35)";
  var kop = document.createElement("div");
  kop.style.cssText =
    "display:flex;align-items:center;justify-content:space-between;padding:12px 12px 12px 20px;background:" + kleur +
    ";color:#000;font:400 22px/1.2 'DM Serif Text',Georgia,serif";
  kop.textContent = naam;
  var sluit = document.createElement("button");
  sluit.type = "button";
  sluit.setAttribute("aria-label", "Sluiten");
  sluit.textContent = "×";
  sluit.style.cssText =
    "width:36px;height:36px;border:0;border-radius:5px;background:transparent;color:#000;font-size:28px;line-height:1;cursor:pointer";
  kop.appendChild(sluit);
  iframe.style.cssText = "width:100%;border:0;display:block;min-height:480px;overflow:hidden";
  var binnen = document.createElement("div");
  binnen.style.cssText = "padding:16px";
  binnen.appendChild(iframe);
  dialoog.appendChild(kop);
  dialoog.appendChild(binnen);
  overlay.appendChild(dialoog);
  document.body.appendChild(overlay);

  var vorigeFocus = null;
  var vorigeOverflow = "";

  function open() {
    if (!iframe.src) iframe.src = src;
    vorigeFocus = document.activeElement;
    vorigeOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    overlay.style.display = "block";
    sluit.focus();
  }
  function close() {
    overlay.style.display = "none";
    document.body.style.overflow = vorigeOverflow;
    if (vorigeFocus && vorigeFocus.focus) vorigeFocus.focus();
  }

  sluit.addEventListener("click", close);
  overlay.addEventListener("mousedown", function (e) {
    if (e.target === overlay) close();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && overlay.style.display === "block") close();
  });

  sluitFn = close;
  window.ReservatieWidget = { open: open, close: close };

  // Links naar #reserveren openen de popup; één keer per pagina, ook bij meerdere widgets.
  if (!window.__reservatieWidgetAnker) {
    window.__reservatieWidgetAnker = true;
    var ANKER = "#reserveren";
    document.addEventListener("click", function (e) {
      var link = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!link || link.hash !== ANKER || link.pathname !== location.pathname || link.host !== location.host) return;
      e.preventDefault();
      window.ReservatieWidget.open();
    });
    if (location.hash === ANKER) {
      history.replaceState(null, "", location.pathname + location.search);
      open();
    }
  }

  var eigen = script.dataset.open ? document.querySelectorAll(script.dataset.open) : [];
  if (eigen.length) {
    Array.prototype.forEach.call(eigen, function (el) {
      el.addEventListener("click", function (e) {
        e.preventDefault();
        open();
      });
    });
  } else {
    var knop = document.createElement("button");
    knop.type = "button";
    knop.textContent = script.dataset.knopTekst || "Reserveer een tafel";
    knop.style.cssText =
      "display:inline-block;padding:12px 24px;border:0;border-radius:5px;background:" + kleur +
      ";color:#000;font:600 16px/1.1 'Open Sans',system-ui,sans-serif;cursor:pointer";
    knop.addEventListener("click", open);
    var positie = script.dataset.positie;
    if (positie === "rechtsonder" || positie === "linksonder") {
      // Zwevende knop: vast in de hoek, onder de popup (die een hogere z-index heeft).
      knop.style.position = "fixed";
      knop.style.bottom = "max(20px, env(safe-area-inset-bottom))";
      knop.style[positie === "rechtsonder" ? "right" : "left"] = "20px";
      knop.style.zIndex = "2147482999";
      knop.style.boxShadow = "0 4px 16px rgba(0,0,0,.25)";
      document.body.appendChild(knop);
      return;
    }
    var plek = script.dataset.target ? document.querySelector(script.dataset.target) : null;
    if (plek) plek.appendChild(knop);
    else script.parentNode.insertBefore(knop, script.nextSibling);
  }
})();
