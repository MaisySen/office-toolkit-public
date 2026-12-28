// Run with node --test compat/check.cjs after npm ci.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const { createRequire } = require("node:module");
const expo = createRequire(require.resolve("@expo/cli/package.json"));
const metro = createRequire(require.resolve("metro/package.json"));

async function tempDir(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "toolkit-check-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  return dir;
}

test("Expo CLI extracts a local archive through both file and pipeline APIs", async t => {
  const dir = await tempDir(t);
  await fs.mkdir(path.join(dir, "package"));
  await fs.writeFile(path.join(dir, "package", "gitignore"), "sample\n");
  const file = path.join(dir, "sample.tgz");
  await require("tar").create({ cwd: dir, gzip: true, file }, ["package/gitignore"]);
  const fromFile = path.join(dir, "from-file");
  await fs.mkdir(fromFile);
  await expo("tar").extract({ cwd: fromFile, file });
  assert.equal(await fs.readFile(path.join(fromFile, "package", "gitignore"), "utf8"), "sample\n");
  const fromStream = path.join(dir, "from-stream");
  await expo("./build/src/utils/npm.js").extractLocalNpmTarballAsync(file, { cwd: fromStream });
  assert.equal(await fs.readFile(path.join(fromStream, ".gitignore"), "utf8"), "sample\n");
});

test("Metro reads dimensions from both file paths and buffers", async t => {
  const dir = await tempDir(t);
  const file = path.join(dir, "pixel.png");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  await fs.writeFile(file, png);
  const assets = metro("./src/Assets.js");
  assert.deepEqual(assets.getAssetSize("png", png, file), { width: 1, height: 1 });
  const { width, height } = await assets.getAssetData(file, "pixel.png", [], "android", "/assets");
  assert.deepEqual([width, height], [1, 1]);
});
