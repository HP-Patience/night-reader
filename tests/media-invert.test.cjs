const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const contentSource = readFileSync(path.join(__dirname, "..", "content.js"), "utf8");
const cssSource = readFileSync(path.join(__dirname, "..", "night-mode.css"), "utf8");

function createContentScriptHarness(stored = {}) {
  let messageListener;
  let storedSettings = { ...stored };
  const root = {
    dataset: {},
    style: { setProperty() {} }
  };
  const context = {
    console,
    document: {
      documentElement: root,
      body: {},
      readyState: "complete",
      querySelector() {
        return null;
      }
    },
    getComputedStyle() {
      return { backgroundColor: "rgba(0, 0, 0, 0)", color: "rgb(255, 255, 255)" };
    },
    window: {},
    chrome: {
      storage: {
        local: {
          async get(keys) {
            if (Array.isArray(keys)) {
              return Object.fromEntries(keys.map((key) => [key, storedSettings[key]]));
            }
            if (typeof keys === "string") return { [keys]: storedSettings[keys] };
            return storedSettings;
          },
          async set(patch) {
            storedSettings = { ...storedSettings, ...patch };
          }
        },
        onChanged: { addListener() {} }
      },
      runtime: {
        onMessage: {
          addListener(listener) {
            messageListener = listener;
          }
        }
      }
    },
    location: { hostname: "example.test", href: "https://example.test/" },
    NightReaderRules: { matches: () => false }
  };

  vm.runInNewContext(contentSource, context);

  return {
    async send(message) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      return new Promise((resolve) => messageListener(message, {}, resolve));
    }
  };
}

test("media inversion is enabled by default and can be disabled through the message API", async () => {
  const harness = createContentScriptHarness();

  assert.equal((await harness.send({ type: "NM_GET_STATE" })).invertMedia, true);
  assert.equal(
    (await harness.send({ type: "NM_SET_INVERT_MEDIA", enabled: false })).invertMedia,
    false
  );
  assert.equal((await harness.send({ type: "NM_GET_STATE" })).invertMedia, false);
});

test("media inversion setting is restored from storage", async () => {
  const harness = createContentScriptHarness({ nmInvertMedia: false });

  assert.equal((await harness.send({ type: "NM_GET_STATE" })).invertMedia, false);
});

test("all media selectors use the media filter variable", () => {
  for (const selector of ["img", "video", "canvas", "picture > img"]) {
    const rule = cssSource.match(new RegExp(`:root\\[data-night-mode=\\"on\\"\\] ${selector}[^}]*\\}`));
    assert.ok(rule, `missing media selector: ${selector}`);
    assert.match(rule[0], /filter:\s*var\(\s*--nm-media-filter/);
  }
});
