(() => {
  const observedRoots = new WeakSet();
  const alwaysHiddenAttribute = "data-podcast-hider-always-hidden";
  const routeHiddenAttribute = "data-podcast-hider-hidden";
  // hide-podcast-suggestions.css handles the light DOM. A shadow root gets
  // this small rule only after podcast content appears inside it.
  const shadowHidingCss = `
[${alwaysHiddenAttribute}],
:host-context(html[data-hide-podcast-suggestions]) [${routeHiddenAttribute}] {
  display: none !important;
}
`;

  function updateRouteFlag() {
    const onPodcastPage =
      location.pathname === "/podcasts" ||
      location.pathname.startsWith("/podcasts/");
    document.documentElement?.toggleAttribute(
      "data-hide-podcast-suggestions",
      !onPodcastPage
    );
  }

  function addMatches(elements, root, selector) {
    root.querySelectorAll(selector).forEach((element) => elements.add(element));
  }

  function syncMarkers(root, attribute, desiredElements) {
    root.querySelectorAll(`[${attribute}]`).forEach((element) => {
      if (!desiredElements.has(element)) {
        element.removeAttribute(attribute);
      }
    });

    for (const element of desiredElements) {
      if (!element.hasAttribute(attribute)) {
        element.setAttribute(attribute, "");
      }
    }
  }

  function markPodcastContent(root) {
    const alwaysHidden = new Set();
    const routeHidden = new Set();

    root
      .querySelectorAll('a[role="button"][href="/podcasts"]')
      .forEach((link) => {
        alwaysHidden.add(link);
        const item = link.closest("li");
        if (item) {
          alwaysHidden.add(item);
        }
      });

    addMatches(
      routeHidden,
      root,
      '[role="group"][aria-label*="podcast" i]'
    );
    addMatches(routeHidden, root, "podcast-featured-play");
    addMatches(routeHidden, root, '[primary-href^="/podcasts/"]');
    addMatches(
      routeHidden,
      root,
      'music-shoveler[primary-text*="podcast" i]'
    );

    root.querySelectorAll("music-container").forEach((container) => {
      const containsContainer = container.querySelector("music-container");
      const podcastShoveler = container.querySelector(
        'music-shoveler[primary-text*="podcast" i]'
      );
      if (!containsContainer && podcastShoveler) {
        routeHidden.add(container);
      }

      const podcastCard = container.querySelector(
        '[primary-href^="/podcasts/"]'
      );
      const nonPodcastCard = container.querySelector(
        '[primary-href]:not([primary-href^="/podcasts/"])'
      );
      if (podcastCard && !nonPodcastCard) {
        routeHidden.add(container);
      }
    });

    syncMarkers(root, alwaysHiddenAttribute, alwaysHidden);
    syncMarkers(root, routeHiddenAttribute, routeHidden);

    return alwaysHidden.size > 0 || routeHidden.size > 0;
  }

  // Walk a subtree once for open shadow roots. Called on initial attach and
  // for newly inserted nodes — not on every attribute tweak.
  function discoverShadowRoots(node) {
    if (node.nodeType === Node.ELEMENT_NODE && node.shadowRoot) {
      observe(node.shadowRoot);
    }

    if (typeof node.querySelectorAll !== "function") {
      return;
    }

    node.querySelectorAll("*").forEach((element) => {
      if (element.shadowRoot) {
        observe(element.shadowRoot);
      }
    });
  }

  function observe(root) {
    if (observedRoots.has(root)) {
      return;
    }

    observedRoots.add(root);

    let style = null;
    let scheduled = false;
    let rafId = 0;
    let timerId = 0;
    let lastFullDiscoverAt = 0;
    const pendingDiscover = new Set();
    // attachShadow emits no mutation. A full walk catches roots attached
    // after their host was first seen; throttle so attribute storms cannot
    // reintroduce a querySelectorAll("*") on every record.
    const fullDiscoverIntervalMs = 1000;
    // rAF never fires while the document is hidden, and Amazon Music keeps
    // mutating in background tabs for hours. The timer keeps the queue
    // draining there. Audible tabs are exempt from background timer
    // throttling, so keep the interval long; nothing is visible anyway.
    const flushFallbackMs = 2000;

    const reconcile = () => {
      const hasPodcastContent = markPodcastContent(root);
      if (!(root instanceof ShadowRoot)) {
        return;
      }

      if (!hasPodcastContent) {
        style?.remove();
        return;
      }

      if (!style) {
        style = document.createElement("style");
        style.textContent = shadowHidingCss;
      }
      if (!style.isConnected) {
        root.append(style);
      }
    };

    // Coalesce discovery + marking to one pass per frame. Amazon's SPA
    // emits many mutations per paint; running mark/scan for each one is
    // what hung the renderer under 1.1.0-era load.
    const flush = () => {
      scheduled = false;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);

      // Pause, don't release: reconciling a detached root can re-append the
      // style forever, but the observer must survive so a recycled host
      // resumes marking on reattachment. Once Amazon drops its references
      // the whole cluster is collectable despite the live registration.
      if (root instanceof ShadowRoot && !root.host.isConnected) {
        pendingDiscover.clear();
        return;
      }

      for (const node of pendingDiscover) {
        if (node.isConnected) {
          discoverShadowRoots(node);
        }
      }
      pendingDiscover.clear();

      const now = performance.now();
      if (now - lastFullDiscoverAt >= fullDiscoverIntervalMs) {
        lastFullDiscoverAt = now;
        discoverShadowRoots(root);
      }

      reconcile();
    };

    const schedule = () => {
      if (scheduled) {
        return;
      }
      scheduled = true;
      rafId = requestAnimationFrame(flush);
      timerId = setTimeout(flush, flushFallbackMs);
    };

    lastFullDiscoverAt = performance.now();
    discoverShadowRoots(root);
    reconcile();

    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "attributes") {
          // Cheap host-only check for a shadow attached after first scan.
          const target = mutation.target;
          if (
            target.nodeType === Node.ELEMENT_NODE &&
            target.shadowRoot
          ) {
            observe(target.shadowRoot);
          }
          continue;
        }

        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            pendingDiscover.add(node);
          }
        }
      }
      // Attribute changes (primary-href, aria-label, …) still need a re-mark
      // so recycled cards unhide when they become music content.
      schedule();
    }).observe(root, {
      attributeFilter: [
        "aria-label",
        "href",
        "primary-href",
        "primary-text",
        "role"
      ],
      attributes: true,
      childList: true,
      subtree: true
    });
  }

  updateRouteFlag();
  // Fires for every same-document URL change (pushState, replaceState, and
  // traversal), which DOM mutations alone do not reliably signal.
  window.navigation?.addEventListener("currententrychange", updateRouteFlag);
  observe(document);
})();
