(() => {
  const observedRoots = new WeakSet();
  // Shadow-DOM variant of hide-podcast-suggestions.css, which handles the
  // light DOM but cannot cross shadow boundaries; every open shadow root
  // gets its own copy. :host-context replaces that file's html[...] gate,
  // since a descendant combinator cannot see <html> from inside a shadow
  // tree. Keep the two in sync.
  const hidingCss = `
a[role="button"][href="/podcasts"],
li:has(a[role="button"][href="/podcasts"]) {
  display: none !important;
}

:host-context(html[data-hide-podcast-suggestions]) [role="group"][aria-label*="podcast" i],
:host-context(html[data-hide-podcast-suggestions]) podcast-featured-play,
:host-context(html[data-hide-podcast-suggestions]) [primary-href^="/podcasts/"],
:host-context(html[data-hide-podcast-suggestions]) music-shoveler[primary-text*="podcast" i],
:host-context(html[data-hide-podcast-suggestions]) music-container:not(:has(music-container)):has(music-shoveler[primary-text*="podcast" i]),
:host-context(html[data-hide-podcast-suggestions]) music-container:has([primary-href^="/podcasts/"]):not(:has([primary-href]:not([primary-href^="/podcasts/"]))) {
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
    if (root instanceof ShadowRoot) {
      style = document.createElement("style");
      style.textContent = hidingCss;
      root.append(style);
    }

    scan(root);

    new MutationObserver((mutations) => {
      if (style && !style.isConnected) {
        root.append(style);
      }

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
    }).observe(root, {
      // attachShadow fires no mutation record, so rescanning on these
      // attribute changes is the only path that rediscovers shadow roots
      // attached after their host was first scanned.
      attributeFilter: ["aria-label", "role"],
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
