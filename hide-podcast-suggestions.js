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

  function scan(root) {
    if (root.shadowRoot) {
      observe(root.shadowRoot);
    }

    root.querySelectorAll("*").forEach((element) => {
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

    scan(root);
    reconcile();

    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "attributes") {
          scan(mutation.target);
          continue;
        }

        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            scan(node);
          }
        }
      }
      reconcile();
    }).observe(root, {
      // attachShadow fires no mutation record, so attribute changes on a host
      // let us find shadow roots attached after the host was first scanned.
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
