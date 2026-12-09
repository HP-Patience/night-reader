const NightReaderUpdates = (() => {
  const repository = "HP-Patience/night-reader";
  const releases = `https://github.com/${repository}/releases`;

  function parseVersion(version) {
    if (typeof version !== "string" || !/^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2,3}$/.test(version)) {
      throw new Error("Invalid release version");
    }
    const parts = version.split(".").map(Number);
    if (parts.some((part) => part > 65535)) throw new Error("Invalid release version");
    return parts;
  }

  function getUpdate(installed, release) {
    if (release?.draft || release?.prerelease) return null;
    if (typeof release?.tag_name !== "string" || !release.tag_name.startsWith("v")) {
      throw new Error("Invalid release version");
    }

    const tag = release.tag_name;
    const version = tag.slice(1);
    const available = parseVersion(version);
    const current = parseVersion(installed);
    let difference = 0;
    for (let index = 0; index < 4 && difference === 0; index++) {
      difference = (available[index] ?? 0) - (current[index] ?? 0);
    }
    if (difference <= 0) return null;

    const name = `night-reader-${tag}.zip`;
    const url = `${releases}/download/${tag}/${name}`;
    const hasPackage = Array.isArray(release.assets) && release.assets.some((asset) =>
      asset?.name === name && asset.browser_download_url === url
    );
    return { version, releaseUrl: `${releases}/tag/${tag}`, downloadUrl: hasPackage ? url : null };
  }

  async function check(installed) {
    const response = await fetch(`https://api.github.com/repos/${repository}/releases/latest`, {
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      cache: "no-cache",
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`);
    return getUpdate(installed, await response.json());
  }

  return { getUpdate, check };
})();
