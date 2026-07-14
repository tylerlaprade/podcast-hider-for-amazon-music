(() => {
  const observedRoots = new WeakSet();
  const hidingRules = [
    {
      selector: '[role="group"][aria-label*="podcast" i]',
      target: (element) => element
    },
    {
      selector: 'a[role="button"][href="/podcasts"]',
      target: (element) => element.closest("li") ?? element
    },
    {
      selector: "podcast-featured-play",
      target: (element) => element
    }
  ];

  function hidePodcastContent(root) {
    for (const rule of hidingRules) {
      if (
        root.nodeType === Node.ELEMENT_NODE &&
        root.matches(rule.selector)
      ) {
        rule.target(root).style.setProperty("display", "none", "important");
      }

      root.querySelectorAll?.(rule.selector).forEach((element) => {
        rule.target(element).style.setProperty("display", "none", "important");
      });
    }
  }

  function scan(root) {
    hidePodcastContent(root);

    if (root.nodeType === Node.ELEMENT_NODE && root.shadowRoot) {
      observe(root.shadowRoot);
    }

    root.querySelectorAll?.("*").forEach((element) => {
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
    scan(root);

    new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "attributes") {
          scan(mutation.target);
          continue;
        }

        for (const node of mutation.addedNodes) {
          if (
            node.nodeType === Node.ELEMENT_NODE ||
            node.nodeType === Node.DOCUMENT_FRAGMENT_NODE
          ) {
            scan(node);
          }
        }
      }
    }).observe(root, {
      attributeFilter: ["aria-label", "role"],
      attributes: true,
      childList: true,
      subtree: true
    });
  }

  observe(document);
})();
