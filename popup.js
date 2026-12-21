const state = {
  tab: null,
  host: "",
  supported: false,
  globalEnabled: true,
  siteEnabled: true,
  nativeDark: false,
  excludedUrls: [],
  brightness: 92,
  skipNativeDark: true,
  invertMedia: true
};

const elements = {
  statusPill: document.querySelector("#status-pill"),
  statusText: document.querySelector("#status-text"),
  domain: document.querySelector("#domain"),
  siteToggle: document.querySelector("#site-toggle"),
  unavailable: document.querySelector("#unavailable"),
  brightness: document.querySelector("#brightness"),
  brightnessValue: document.querySelector("#brightness-value"),
  globalToggle: document.querySelector("#global-toggle"),
  darkSkipToggle: document.querySelector("#dark-skip-toggle"),
  invertMediaToggle: document.querySelector("#invert-media-toggle"),
  excludePage: document.querySelector("#exclude-page"),
  excludeCount: document.querySelector("#exclude-count"),
  excludeList: document.querySelector("#exclude-list"),
  excludeError: document.querySelector("#exclude-error"),
  shortcut: document.querySelector("#shortcut")
};

let brightnessSaveTimer = null;
let savingExclusions = false;

function isSupportedUrl(url) {
  return /^(https?|file):/i.test(url || "");
}

async function setShortcutLabel() {
  const commands = await chrome.commands.getAll();
  const shortcut = commands.find(({ name }) => name === "toggle-night-mode")?.shortcut;
  if (shortcut) {
    const modifiers = { "⌃": "Ctrl", "⌥": "Option", "⇧": "Shift", "⌘": "Command" };
    elements.shortcut.textContent = shortcut
      .replace(/[⌃⌥⇧⌘]/g, (key) => `${modifiers[key]}+`)
      .split("+").filter(Boolean).join(" + ");
    elements.shortcut.hidden = false;
  }
}

function updateRangeTrack(value) {
  const min = Number(elements.brightness.min);
  const max = Number(elements.brightness.max);
  const progress = ((value - min) / (max - min)) * 100;
  elements.brightness.style.setProperty("--range-progress", `${progress}%`);
}

function render() {
  const urlExcluded = state.excludedUrls.some((rule) =>
    NightReaderRules.matches(rule, state.tab?.url)
  );
  const skipNativeDark = state.nativeDark && state.skipNativeDark;
  const effectiveEnabled = state.supported && state.globalEnabled &&
    state.siteEnabled && !urlExcluded && !skipNativeDark;

  elements.statusPill.classList.toggle("is-off", !effectiveEnabled);
  elements.statusPill.classList.remove("is-loading");
  elements.statusText.textContent = !state.supported ? "不可用"
    : urlExcluded ? "网页已排除"
    : effectiveEnabled ? "已开启"
    : state.globalEnabled && state.siteEnabled && skipNativeDark ? "深色页面"
    : "已暂停";

  elements.domain.textContent = state.supported
    ? state.host || "本地文件"
    : "当前页面不支持";
  elements.siteToggle.checked = state.siteEnabled;
  elements.siteToggle.disabled = !state.supported;
  elements.globalToggle.checked = state.globalEnabled;
  elements.darkSkipToggle.checked = state.skipNativeDark;
  elements.invertMediaToggle.checked = state.invertMedia;
  elements.brightness.value = String(state.brightness);
  elements.brightnessValue.textContent = `${state.brightness}%`;
  updateRangeTrack(state.brightness);
  elements.unavailable.hidden = state.supported;
  elements.excludePage.disabled = savingExclusions || !state.supported ||
    !NightReaderRules.forPage(state.tab?.url) || urlExcluded;
  elements.excludePage.textContent = urlExcluded ? "当前网页已排除" : "排除当前页及子路径";
}

function renderExclusions() {
  elements.excludeCount.textContent = String(state.excludedUrls.length);
  elements.excludeList.hidden = state.excludedUrls.length === 0;
  elements.excludeList.replaceChildren(...state.excludedUrls.map((rule) => {
    const item = document.createElement("li");
    const url = document.createElement("span");
    url.textContent = rule;
    url.title = rule;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "exclude-remove";
    remove.textContent = "移除";
    remove.setAttribute("aria-label", `移除 ${rule}`);
    remove.addEventListener("click", () => saveExclusions(rule, false));
    item.append(url, remove);
    return item;
  }));
  render();
}

async function saveExclusions(rule, add) {
  if (!rule || savingExclusions) return;
  savingExclusions = true;
  elements.excludeError.hidden = true;
  render();

  try {
    const { nmExcludedUrls } = await chrome.storage.local.get({ nmExcludedUrls: [] });
    const rules = new Set(nmExcludedUrls);
    if (add) rules.add(rule);
    else rules.delete(rule);
    await chrome.storage.local.set({ nmExcludedUrls: [...rules] });
    const focusTarget = add ? elements.excludeList.lastElementChild : elements.excludeList.firstElementChild;
    (focusTarget?.querySelector("button") || elements.excludePage.closest("details").querySelector("summary")).focus();
  } catch (error) {
    console.error("Night Reader could not save exclusions:", error);
    elements.excludeError.hidden = false;
  } finally {
    savingExclusions = false;
    render();
  }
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
      files: ["url-rules.js", "content.js"]
    });
  } catch {
    return null;
  }

  return sendMessage({ type: "NM_GET_STATE" });
}

async function loadState() {
  const { nmExcludedUrls } = await chrome.storage.local.get({ nmExcludedUrls: [] });
  state.excludedUrls = nmExcludedUrls;
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  state.tab = tab || null;
  state.supported = isSupportedUrl(tab?.url);

  if (!state.supported) {
    elements.statusPill.classList.remove("is-loading");
    renderExclusions();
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

  renderExclusions();
}

elements.excludePage.addEventListener("click", () => {
  saveExclusions(NightReaderRules.forPage(state.tab?.url), true);
});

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

elements.invertMediaToggle.addEventListener("change", async () => {
  state.invertMedia = elements.invertMediaToggle.checked;
  const response = await sendMessage({
    type: "NM_SET_INVERT_MEDIA",
    enabled: state.invertMedia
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
  if (changes.nmInvertMedia) {
    state.invertMedia = changes.nmInvertMedia.newValue;
  }
  if (changes.nmExcludedSites) {
    const excluded = changes.nmExcludedSites.newValue || [];
    state.siteEnabled = !excluded.includes(state.host);
  }
  if (changes.nmExcludedUrls) {
    state.excludedUrls = changes.nmExcludedUrls.newValue ?? [];
    renderExclusions();
  }
});

setShortcutLabel().catch(console.error);
const installedVersion = chrome.runtime.getManifest().version;
document.querySelector("#installed-version").textContent = `当前版本 v${installedVersion}`;
const checkUpdate = document.querySelector("#check-update");
const updateStatus = document.querySelector("#update-status");
const updateDownload = document.querySelector("#update-download");

checkUpdate.addEventListener("click", async () => {
  checkUpdate.disabled = true;
  updateDownload.hidden = true;
  updateDownload.removeAttribute("href");
  updateStatus.textContent = "正在检查更新…";
  try {
    const update = await NightReaderUpdates.check(installedVersion);
    if (!update) {
      updateStatus.textContent = "已是最新版本。";
      return;
    }
    updateStatus.textContent = `发现新版 v${update.version}`;
    updateDownload.href = update.downloadUrl || update.releaseUrl;
    updateDownload.textContent = update.downloadUrl ? "下载更新" : "查看发布页";
    updateDownload.hidden = false;
  } catch {
    updateStatus.textContent = "无法检查更新，请稍后重试。";
  } finally {
    checkUpdate.disabled = false;
  }
});

loadState().catch((error) => {
  console.error("Night Reader popup:", error);
  state.supported = false;
  elements.statusPill.classList.remove("is-loading");
  elements.statusPill.classList.add("is-off");
  elements.statusText.textContent = "不可用";
  render();
});
