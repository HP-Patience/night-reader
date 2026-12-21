const DEFAULTS = {
  nmEnabled: true,
  nmBrightness: 92,
  nmContrast: 96,
  nmExcludedSites: [],
  nmSkipNativeDark: true,
  nmInvertMedia: true
};

chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.local.get(Object.keys(DEFAULTS));
  const missing = {};

  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (current[key] === undefined) {
      missing[key] = value;
    }
  }

  if (Object.keys(missing).length > 0) {
    await chrome.storage.local.set(missing);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "toggle-night-mode") {
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "NM_TOGGLE_SITE" });
  } catch {
    // Restricted browser pages do not host content scripts.
  }
});
