(() => {
  const DEFAULTS = {
    nmEnabled: true,
    nmBrightness: 92,
    nmContrast: 96,
    nmExcludedSites: [],
    nmExcludedUrls: [],
    nmSkipNativeDark: true,
    nmInvertMedia: true
  };

  const root = document.documentElement;
  const host = location.hostname;
  let settings = { ...DEFAULTS };
  let nativeDark = false;

  function parseColor(value) {
    const match = value.match(
      /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/
    );

    if (!match) {
      return null;
    }

    return {
      r: Number(match[1]),
      g: Number(match[2]),
      b: Number(match[3]),
      a: match[4] === undefined ? 1 : Number(match[4])
    };
  }

  function relativeLuminance(color) {
    if (!color) {
      return null;
    }

    const channels = [color.r, color.g, color.b].map((channel) => {
      const normalized = channel / 255;
      return normalized <= 0.04045
        ? normalized / 12.92
        : ((normalized + 0.055) / 1.055) ** 2.4;
    });

    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }

  function opaqueBackground(element) {
    if (!element) {
      return null;
    }

    const color = parseColor(getComputedStyle(element).backgroundColor);
    return color && color.a > 0.85 ? color : null;
  }

  function detectNativeDarkPage() {
    if (!document.body) {
      return false;
    }

    const primary =
      document.querySelector("main, article, [role='main']") || document.body;
    const background =
      opaqueBackground(primary) ||
      opaqueBackground(document.body) ||
      opaqueBackground(root);

    if (!background) {
      return false;
    }

    const backgroundLuminance = relativeLuminance(background);
    const textLuminance = relativeLuminance(
      parseColor(getComputedStyle(primary).color)
    );

    return (
      backgroundLuminance !== null &&
      textLuminance !== null &&
      backgroundLuminance < 0.16 &&
      textLuminance > 0.42
    );
  }

  function shouldApply() {
    const isExcluded = settings.nmExcludedSites.includes(host);
    const urlExcluded = settings.nmExcludedUrls.some((rule) =>
      NightReaderRules.matches(rule, location.href)
    );
    const skipBecauseDark = settings.nmSkipNativeDark && nativeDark;
    return settings.nmEnabled && !isExcluded && !urlExcluded && !skipBecauseDark;
  }

  function applySettings() {
    const brightness = Math.min(
      1,
      Math.max(0.7, Number(settings.nmBrightness) / 100)
    );
    const contrast = Math.min(
      1.15,
      Math.max(0.8, Number(settings.nmContrast) / 100)
    );
    const mediaBrightness = 1 / brightness;
    const mediaContrast = 1 / contrast;
    const active = shouldApply();

    root.style.setProperty("--nm-brightness", brightness.toFixed(3));
    root.style.setProperty("--nm-media-brightness", mediaBrightness.toFixed(3));
    root.style.setProperty("--nm-media-contrast", mediaContrast.toFixed(3));
    root.style.setProperty("--nm-contrast", contrast.toFixed(3));
    root.style.setProperty(
      "--nm-media-filter",
      settings.nmInvertMedia
        ? "invert(1) hue-rotate(180deg) brightness(var(--nm-media-brightness, 1.087)) contrast(var(--nm-media-contrast, 1.042))"
        : "none"
    );

    if (active) {
      root.dataset.nightMode = "on";
    } else {
      delete root.dataset.nightMode;
    }
  }

  function getPublicState() {
    const isExcluded = settings.nmExcludedSites.includes(host);
    return {
      host,
      globalEnabled: settings.nmEnabled,
      siteEnabled: !isExcluded,
      pageApplied: shouldApply(),
      nativeDark,
      brightness: Number(settings.nmBrightness),
      skipNativeDark: settings.nmSkipNativeDark,
      invertMedia: settings.nmInvertMedia
    };
  }

  async function saveSettings(patch) {
    settings = { ...settings, ...patch };
    await chrome.storage.local.set(patch);
    applySettings();
    return getPublicState();
  }

  async function setSiteEnabled(enabled) {
    const current = await chrome.storage.local.get("nmExcludedSites");
    const next = new Set(current.nmExcludedSites || []);

    if (enabled) {
      next.delete(host);
    } else {
      next.add(host);
    }

    return saveSettings({ nmExcludedSites: [...next] });
  }

  async function toggleSite() {
    const isExcluded = settings.nmExcludedSites.includes(host);
    return setSiteEnabled(isExcluded);
  }

  async function loadSettings() {
    const stored = await chrome.storage.local.get(Object.keys(DEFAULTS));
    for (const [key, value] of Object.entries(DEFAULTS)) {
      settings[key] = stored[key] ?? value;
    }
    for (const key of ["nmExcludedSites", "nmExcludedUrls"]) {
      if (!Array.isArray(settings[key])) settings[key] = [];
    }
    applySettings();
  }

  const loaded = loadSettings();

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== "string") {
      return false;
    }

    const respond = async () => {
      await loaded;
      switch (message.type) {
        case "NM_GET_STATE":
          return getPublicState();
        case "NM_TOGGLE_SITE":
          return toggleSite();
        case "NM_SET_SITE_ENABLED":
          return setSiteEnabled(Boolean(message.enabled));
        case "NM_SET_GLOBAL_ENABLED":
          return saveSettings({ nmEnabled: Boolean(message.enabled) });
        case "NM_SET_BRIGHTNESS": {
          const brightness = Math.min(
            100,
            Math.max(70, Number(message.value) || DEFAULTS.nmBrightness)
          );
          return saveSettings({ nmBrightness: brightness });
        }
        case "NM_SET_SKIP_NATIVE_DARK":
          return saveSettings({
            nmSkipNativeDark: Boolean(message.enabled)
          });
        case "NM_SET_INVERT_MEDIA":
          return saveSettings({
            nmInvertMedia: Boolean(message.enabled)
          });
        default:
          return null;
      }
    };

    respond()
      .then((result) => sendResponse(result))
      .catch((error) => {
        console.error("Night Reader:", error);
        sendResponse(null);
      });

    return true;
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") {
      return;
    }

    for (const key of Object.keys(DEFAULTS)) {
      if (changes[key]) {
        settings[key] = changes[key].newValue ?? DEFAULTS[key];
      }
    }

    applySettings();
  });

  function finishPageInspection() {
    nativeDark = detectNativeDarkPage();
    applySettings();
  }

  window.navigation?.addEventListener("currententrychange", applySettings);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", finishPageInspection, {
      once: true
    });
  } else {
    finishPageInspection();
  }
})();
