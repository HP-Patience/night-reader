var NightReaderRules = (() => {
  function forPage(value) {
    try {
      const { protocol, origin, pathname } = new URL(value);
      if (protocol === "https:" || protocol === "http:") {
        return origin + (pathname.replace(/\/+$/, "") || "/");
      }
    } catch {
      // Invalid or unsupported URLs cannot be saved as rules.
    }
    return null;
  }

  function matches(rule, url) {
    const base = forPage(rule);
    const page = forPage(url);
    return Boolean(base && page && (
      page === base || page.startsWith(base.endsWith("/") ? base : `${base}/`)
    ));
  }

  return { forPage, matches };
})();
