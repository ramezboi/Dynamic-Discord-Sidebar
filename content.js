(function () {
  "use strict";

  const CH_KEY = "nds-collapsed"; // channel list hidden
  const SRV_KEY = "nds-servers-hidden"; // server rail hidden
  const WIDTH_KEY = "nds-width";
  const PEEK_HIDE_DELAY = 220; // ms grace period before hiding the peeked sidebar

  let collapsed = localStorage.getItem(CH_KEY) === "true";
  let serversHidden = localStorage.getItem(SRV_KEY) === "true";
  let savedWidth = parseInt(localStorage.getItem(WIDTH_KEY), 10) || 240;

  let channelBtn = null;
  let serversBtn = null;
  let hoverZone = null;
  let hideTimer = null;
  const wired = new WeakSet(); // elements that already have peek listeners

  const q = (sel) => document.querySelector(sel);

  /* ------------------------------------------------------------------ *
   * Element discovery. Discord ships hashed, changing class names, so we
   * match loosely (`[class*="..."]`) and derive relationships from the
   * DOM tree instead of trusting exact selectors.
   * ------------------------------------------------------------------ */

  function getGuilds() {
    return q('nav[class*="guilds_"]') || q('[class*="guilds_"]');
  }

  function getChannelList() {
    return q('[class*="sidebarList_"]') || q('ul[aria-label="Channels"]');
  }

  function getPanels() {
    return q('[class*="panels_"]');
  }

  function getChat() {
    return q('[class*="page_"]') || q('main[class*="chatContent_"]') || q("main");
  }

  // Walk up from the channel list to the largest container that still
  // EXCLUDES the server rail and the chat. That container is the "channel
  // column" we hide (channels, and in the default layout the user panel).
  function getChannelColumn() {
    const list = getChannelList();
    if (!list) return null;
    const guilds = getGuilds();
    const chat = getChat();
    let el = list;
    while (el.parentElement && el.parentElement !== document.body) {
      const p = el.parentElement;
      if (guilds && p.contains(guilds)) break;
      if (chat && p.contains(chat)) break;
      el = p;
    }
    return el;
  }

  function getChannelTargets() {
    const targets = [];
    const col = getChannelColumn();
    if (col) targets.push(col);
    // In the "enhanced" layout the user panel is a separate grid item and
    // would otherwise leave a stub column, so hide it too.
    const panels = getPanels();
    if (panels && !targets.some((t) => t.contains(panels))) {
      panels.dataset.ndsUserpanel = "1";
      targets.push(panels);
    }
    return targets;
  }

  /* ------------------------------------------------------------------ *
   * Geometry -> CSS variables (drive the peek overlay + hover zone)
   * ------------------------------------------------------------------ */

  function setVar(name, px) {
    document.documentElement.style.setProperty(name, Math.round(px) + "px");
  }

  function updateGeometry() {
    const guilds = getGuilds();
    // Anchor the peek/hover to the right edge of the server rail. If the
    // rail is hidden (or missing), anchor to the far left.
    if (guilds && !serversHidden) {
      const r = guilds.getBoundingClientRect();
      setVar("--nds-left", r.right);
      setVar("--nds-top", r.top);
      setVar("--nds-height", r.height);
    } else {
      const chat = getChat();
      const r = chat ? chat.getBoundingClientRect() : null;
      setVar("--nds-left", 0);
      setVar("--nds-top", r ? r.top : 0);
      setVar("--nds-height", r ? r.height : window.innerHeight);
    }

    if (!collapsed) {
      const col = getChannelColumn();
      if (col) {
        const w = col.getBoundingClientRect().width;
        if (w > 120) {
          savedWidth = w;
          localStorage.setItem(WIDTH_KEY, String(Math.round(w)));
        }
      }
    }
    setVar("--nds-width", savedWidth);
  }

  /* ------------------------------------------------------------------ *
   * Peek (hover-to-reveal) handling
   * ------------------------------------------------------------------ */

  function startPeek() {
    if (!collapsed) return;
    clearTimeout(hideTimer);
    updateGeometry();
    document.body.classList.add("nds-peek");
  }

  function scheduleHidePeek() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => document.body.classList.remove("nds-peek"), PEEK_HIDE_DELAY);
  }

  function wirePeek(el) {
    if (!el || wired.has(el)) return;
    el.addEventListener("mouseenter", startPeek);
    el.addEventListener("mouseleave", scheduleHidePeek);
    wired.add(el);
  }

  /* ------------------------------------------------------------------ *
   * Hover zone (thin strip just right of the server list)
   * ------------------------------------------------------------------ */

  function ensureHoverZone() {
    if (hoverZone && document.body.contains(hoverZone)) return;
    hoverZone = document.createElement("div");
    hoverZone.className = "nds-hover-zone";
    hoverZone.addEventListener("mouseenter", startPeek);
    hoverZone.addEventListener("mouseleave", scheduleHidePeek);
    document.body.appendChild(hoverZone);
  }

  /* ------------------------------------------------------------------ *
   * Toolbar buttons (placed in the top-right toolbar, left of Inbox)
   * ------------------------------------------------------------------ */

  const CH_ICON = `
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="15" rx="2.5"
            stroke="currentColor" stroke-width="1.8"/>
      <line x1="9.5" y1="4.5" x2="9.5" y2="19.5"
            stroke="currentColor" stroke-width="1.8"/>
    </svg>`;

  const SRV_ICON = `
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="6" cy="6" r="2.1" fill="currentColor"/>
      <circle cx="6" cy="12" r="2.1" fill="currentColor"/>
      <circle cx="6" cy="18" r="2.1" fill="currentColor"/>
      <rect x="11" y="4.5" width="10" height="15" rx="2.2"
            stroke="currentColor" stroke-width="1.8"/>
    </svg>`;

  function makeButton(cls, icon, onClick) {
    const b = document.createElement("button");
    b.className = "nds-toggle-btn " + cls;
    b.innerHTML = icon;
    b.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });
    return b;
  }

  function createButtons() {
    if (!channelBtn) channelBtn = makeButton("nds-channel-btn", CH_ICON, toggleChannels);
    if (!serversBtn) serversBtn = makeButton("nds-servers-btn", SRV_ICON, toggleServers);
  }

  function placeButtons() {
    createButtons();
    // Find the Inbox button anywhere and dock just left of it.
    const inbox =
      q('[aria-label="Inbox" i]') || q('[aria-label*="Inbox" i]');
    let parent = null;
    let before = null;
    if (inbox && inbox.parentElement) {
      parent = inbox.parentElement;
      before = inbox;
    } else {
      const toolbar = q('[class*="toolbar_"]');
      if (!toolbar) return;
      parent = toolbar;
      before = null; // append at end (right side) as a fallback
    }

    // Desired order (left -> right): serversBtn, channelBtn, [inbox]
    if (channelBtn.parentElement !== parent || channelBtn.nextSibling !== before) {
      parent.insertBefore(channelBtn, before);
    }
    if (serversBtn.parentElement !== parent || serversBtn.nextSibling !== channelBtn) {
      parent.insertBefore(serversBtn, channelBtn);
    }

    // Match Discord's own icon spacing: copy the Inbox button's horizontal
    // margins onto our buttons so every toolbar icon is evenly spaced.
    if (inbox) {
      const cs = getComputedStyle(inbox);
      [serversBtn, channelBtn].forEach((b) => {
        b.style.marginLeft = cs.marginLeft;
        b.style.marginRight = cs.marginRight;
      });
    }
  }

  function updateButtons() {
    if (channelBtn) {
      channelBtn.classList.toggle("nds-active", collapsed);
      const label = collapsed ? "Show Channels" : "Hide Channels";
      channelBtn.setAttribute("aria-label", label);
      channelBtn.setAttribute("title", label);
    }
    if (serversBtn) {
      serversBtn.classList.toggle("nds-active", serversHidden);
      const label = serversHidden ? "Show Servers" : "Hide Servers";
      serversBtn.setAttribute("aria-label", label);
      serversBtn.setAttribute("title", label);
    }
  }

  /* ------------------------------------------------------------------ *
   * State reconciliation (re-run on DOM changes since React re-renders)
   * ------------------------------------------------------------------ */

  function reconcile() {
    placeButtons();
    ensureHoverZone();

    // Channel column targets.
    const targets = getChannelTargets();
    document.querySelectorAll(".nds-collapsed-el").forEach((el) => {
      if (!targets.includes(el)) el.classList.remove("nds-collapsed-el");
    });
    targets.forEach((el) => {
      el.classList.add("nds-collapsed-el");
      if (el.dataset.ndsUserpanel) el.classList.add("nds-userpanel-el");
      wirePeek(el);
    });

    // Server rail target.
    const guilds = getGuilds();
    document.querySelectorAll(".nds-guilds-el").forEach((el) => {
      if (el !== guilds) el.classList.remove("nds-guilds-el");
    });
    if (guilds) guilds.classList.add("nds-guilds-el");

    document.body.classList.toggle("nds-collapsed", collapsed);
    document.body.classList.toggle("nds-servers-hidden", serversHidden);
    if (!collapsed) document.body.classList.remove("nds-peek");

    updateGeometry();
    updateButtons();
  }

  function toggleChannels() {
    if (!collapsed) updateGeometry(); // capture width before hiding
    collapsed = !collapsed;
    localStorage.setItem(CH_KEY, String(collapsed));
    clearTimeout(hideTimer);
    document.body.classList.remove("nds-peek");
    reconcile();
  }

  function toggleServers() {
    serversHidden = !serversHidden;
    localStorage.setItem(SRV_KEY, String(serversHidden));
    reconcile();
  }

  /* ------------------------------------------------------------------ *
   * Boot
   * ------------------------------------------------------------------ */

  let scheduled = false;
  function scheduleReconcile() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      reconcile();
    });
  }

  const boot = setInterval(() => {
    if (getChannelList() && q('[class*="toolbar_"]')) {
      clearInterval(boot);
      reconcile();
    }
  }, 400);

  new MutationObserver(scheduleReconcile).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  window.addEventListener("resize", () => updateGeometry());
})();
