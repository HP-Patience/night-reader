const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const source = readFileSync(require("node:path").join(__dirname, "../updates.js"), "utf8");
const { getUpdate } = vm.runInNewContext(`${source}\nNightReaderUpdates`);

const github = "https://github.com/HP-Patience/night-reader/releases";
const name = "night-reader-v1.10.0.zip";
const download = `${github}/download/v1.10.0/${name}`;
const release = { tag_name: "v1.10.0", assets: [{ name, browser_download_url: download }] };

test("compares version segments numerically and never offers a downgrade", () => {
  assert.equal(getUpdate("1.9.9", release).downloadUrl, download);
  assert.equal(getUpdate("1.10.0", release), null);
  assert.equal(getUpdate("1.11.0", release), null);
});

test("only offers the corresponding official ZIP and falls back to official release notes", () => {
  const update = getUpdate("1.9.9", {
    ...release,
    assets: [{ name, browser_download_url: `https://example.test/${name}` }]
  });
  assert.equal(update.downloadUrl, null);
  assert.equal(update.releaseUrl, `${github}/tag/v1.10.0`);
});

test("ignores drafts and prereleases and rejects invalid version tags", () => {
  assert.equal(getUpdate("1.9.9", { ...release, prerelease: true }), null);
  assert.equal(getUpdate("1.9.9", { ...release, draft: true }), null);
  assert.throws(() => getUpdate("1.9.9", { tag_name: "not-a-version" }), /Invalid release version/);
});
