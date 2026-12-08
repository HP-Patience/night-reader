const state = {
  tab: null,
  host: "",
  supported: false,
  globalEnabled: true,
  siteEnabled: true,
  pageApplied: false,
  nativeDark: false,
  brightness: 92,
  skipNativeDark: true
};

const elements = {
  statusPill: document.querySelector("#status-pill"),
  statusText: document.querySelector("#status-text"),
  siteControl: document.querySelector("#site-control"),
  domain: document.querySelector("#domain"),
  siteToggle: document.querySelector("#site-toggle"),
  unavailable: document.querySelector("#unavailable"),
  settings: document.querySelector("#settings"),
  brightness: document.querySelector("#brightness"),
  brightnessValue: document.querySelector("#brightness-value"),
  globalToggle: document.querySelector("#global-toggle"),
  darkSkipToggle: document.querySelector("#dark-skip-toggle"),
  engineLabel: document.querySelector("#engine-label"),
  shortcut: document.querySelector("#shortcut")
};

let brightnessSaveTimer = null;

function isSupportedUrl(url) {
  return /^(https?|file):/i.test(url || "");
}

function setShortcutLabel() {
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
  elements.shortcut.textContent = isMac ? "⌘ ⇧ D" : "Alt ⇧ D";
}

function updateRangeTrack(value) {
  const min = Number(elements.brightness.min);
  const max = Number(elements.brightness.max);
  const progress = ((value - min) / (max - min)) * 100;
  elements.brightness.style.setProperty("--range-progress", `${progress}%`);
}

function render() {
  const effectiveEnabled =
    state.globalEnabled && state.siteEnabled && state.pageApplied;

  elements.statusPill.classList.toggle("is-off", !effectiveEnabled);
  elements.statusPill.classList.remove("is-loading");
  elements.statusText.textContent = effectiveEnabled
    ? "已开启"
    : state.nativeDark && state.skipNativeDark && state.siteEnabled
      ? "深色页面"
      : "已暂停";

  elements.domain.textContent = state.supported
    ? state.host
    : "当前页面不支持";
  elements.siteToggle.checked = state.siteEnabled;
  elements.siteToggle.disabled = !state.supported;
  elements.globalToggle.checked = state.globalEnabled;
  elements.darkSkipToggle.checked = state.skipNativeDark;
  elements.brightness.value = String(state.brightness);
  elements.brightnessValue.textContent = `${state.brightness}%`;
  updateRangeTrack(state.brightness);
  elements.unavailable.hidden = state.supported;
  elements.settings.style.opacity = state.supported ? "1" : "0.45";

  const isRfa = state.host.endsWith("rfa.org");
  elements.engineLabel.lastChild.textContent = isRfa
    ? " RFA 页面精修"
    : " 智能夜间滤镜";
}

async function sendMessage(message) {
  if (!state.tab?.id || !state.supported) {
    return null;
  }

  try {
    return await chrome.tabs.sendMessage(state.tab.id, message);
  } catch {
    return null;
  }
}

async function ensureContentScript() {
  const response = await sendMessage({ type: "NM_GET_STATE" });
  if (response) {
    return response;
  }

  try {
    await chrome.scripting.insertCSS({
      target: { tabId: state.tab.id },
      files: ["night-mode.css"]
    });
    await chrome.scripting.executeScript({
      target: { tabId: state.tab.id },
      files: ["content.js"]
    });
  } catch {
    return null;
  }

  await new Promise((resolve) => setTimeout(resolve, 80));
  return sendMessage({ type: "NM_GET_STATE" });
}

async function loadState() {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  state.tab = tab || null;
  state.supported = isSupportedUrl(tab?.url);

  if (!state.supported) {
    elements.statusPill.classList.remove("is-loading");
    render();
    return;
  }

  try {
    state.host = new URL(tab.url).hostname || "本地文件";
  } catch {
    state.host = "当前页面";
  }

  const response = await ensureContentScript();
  if (response) {
    Object.assign(state, response);
  } else {
    state.supported = false;
  }

  render();
}

elements.siteToggle.addEventListener("change", async () => {
  const response = await sendMessage({
    type: "NM_SET_SITE_ENABLED",
    enabled: elements.siteToggle.checked
  });

  if (response) {
    Object.assign(state, response);
    render();
  }
});

elements.globalToggle.addEventListener("change", async () => {
  state.globalEnabled = elements.globalToggle.checked;
  const response = await sendMessage({
    type: "NM_SET_GLOBAL_ENABLED",
    enabled: state.globalEnabled
  });

  if (response) {
    Object.assign(state, response);
  }

  render();
});

elements.darkSkipToggle.addEventListener("change", async () => {
  state.skipNativeDark = elements.darkSkipToggle.checked;
  const response = await sendMessage({
    type: "NM_SET_SKIP_NATIVE_DARK",
    enabled: state.skipNativeDark
  });

  if (response) {
    Object.assign(state, response);
  }

  render();
});

elements.brightness.addEventListener("input", () => {
  const value = Number(elements.brightness.value);
  elements.brightnessValue.textContent = `${value}%`;
  updateRangeTrack(value);
  state.brightness = value;

  clearTimeout(brightnessSaveTimer);
  brightnessSaveTimer = setTimeout(async () => {
    const response = await sendMessage({
      type: "NM_SET_BRIGHTNESS",
      value
    });

    if (response) {
      Object.assign(state, response);
      render();
    }
  }, 90);
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") {
    return;
  }

  if (changes.nmEnabled) {
    state.globalEnabled = changes.nmEnabled.newValue;
  }
  if (changes.nmBrightness) {
    state.brightness = changes.nmBrightness.newValue;
  }
  if (changes.nmSkipNativeDark) {
    state.skipNativeDark = changes.nmSkipNativeDark.newValue;
  }
  if (changes.nmExcludedSites) {
    const excluded = changes.nmExcludedSites.newValue || [];
    state.siteEnabled = !excluded.includes(state.host);
  }
});

setShortcutLabel();
loadState().catch((error) => {
  console.error("Night Reader popup:", error);
  state.supported = false;
  elements.statusPill.classList.remove("is-loading");
  elements.statusPill.classList.add("is-off");
  elements.statusText.textContent = "不可用";
  render();
});
