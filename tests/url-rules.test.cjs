const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = path.join(__dirname, "..", "url-rules.js");
const rules = vm.runInNewContext(`${readFileSync(source, "utf8")}\nNightReaderRules`, { URL });

test("stores URL scope without credentials, query, fragment or trailing slash", () => {
  assert.equal(
    rules.forPage("https://me:secret@example.test/news/?token=abc#top"),
    "https://example.test/news"
  );
  assert.equal(rules.forPage("chrome://extensions/"), null);
  assert.equal(rules.forPage("file:///notes/index.html"), null);
  assert.equal(rules.forPage("broken"), null);
});

test("excludes only the saved page and slash-delimited descendants of the same origin", () => {
  const rule = "https://example.test/news";
  for (const [url, expected] of [
    ["https://example.test/news", true],
    ["https://example.test/news/?p=2#top", true],
    ["https://example.test/news/local/one", true],
    ["https://example.test/newsroom", false],
    ["https://example.test/news-local/one", false],
    ["https://example.test/", false],
    ["https://api.example.test/news", false],
    ["https://example.test:8080/news", false],
    ["http://example.test/news", false]
  ]) {
    assert.equal(rules.matches(rule, url), expected, url);
  }
});

test("a root rule covers its own origin and malformed entries match nothing", () => {
  assert.equal(rules.forPage("https://example.test/?secret"), "https://example.test/");
  assert.equal(rules.matches("https://example.test/", "https://example.test/elsewhere"), true);
  assert.equal(rules.matches("https://example.test/", "https://different.test/"), false);
  assert.equal(rules.matches("broken", "https://example.test/"), false);
});
