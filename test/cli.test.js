import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../cli.js", import.meta.url));

function run(t, args) {
  const cwd = mkdtempSync(path.join(tmpdir(), "segue cli "));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  // One file reaches the song count check without invoking ffmpeg.
  writeFileSync(path.join(cwd, "one.wav"), "");
  const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });
  assert.ifError(result.error);
  return result;
}

for (const [args, status] of [[["--help"], 0], [[], 1]]) {
  test(`CLI prints usage for ${args[0] || "no arguments"}`, (t) => {
    const result = run(t, args);
    assert.equal(result.status, status);
    assert.match(result.stdout, /node cli\.js <folder or files>/);
    assert.equal(result.stderr, "");
  });
}

for (const [args, message] of [
  [["one.wav", "--length", "huge"], /--length must be short, balanced or long/],
  [["one.wav", "-o", "mix.mp3"], /output file must end in \.wav/],
  [["missing.wav"], /Not found: missing\.wav/],
  [["one.wav"], /Need at least two songs/],
]) {
  test(`CLI rejects ${args.join(" ")}`, (t) => {
    const result = run(t, args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, message);
    assert.equal(result.stdout, "");
  });
}

test("CLI leaves the output file out when it is the same file under another name", (t) => {
  const cwd = mkdtempSync(path.join(tmpdir(), "segue cli "));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const songs = path.join(cwd, "songs");
  mkdirSync(songs);
  writeFileSync(path.join(songs, "s1.wav"), "song-one");
  writeFileSync(path.join(songs, "s2.wav"), "song-two");
  // An old mix already in the folder; the new output points at the same file.
  writeFileSync(path.join(songs, "Mix.wav"), "old-mix-bytes");
  linkSync(path.join(songs, "Mix.wav"), path.join(cwd, "mix.wav"));

  const result = spawnSync(process.execPath, [cli, songs, "-o", path.join(cwd, "mix.wav")], { cwd, encoding: "utf8" });
  assert.ifError(result.error);
  assert.match(result.stdout, /Leaving out Mix\.wav \(that is the output file\)\./);
  assert.equal(result.stdout.match(/Leaving out/g).length, 1);
  // The song file must never be opened for writing.
  assert.equal(readFileSync(path.join(songs, "Mix.wav"), "utf8"), "old-mix-bytes");
  assert.equal(readFileSync(path.join(cwd, "mix.wav"), "utf8"), "old-mix-bytes");
});

test("CLI refuses when the output file is explicitly named as an input song", (t) => {
  const cwd = mkdtempSync(path.join(tmpdir(), "segue cli "));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFileSync(path.join(cwd, "s1.wav"), "");
  writeFileSync(path.join(cwd, "mix.wav"), "original");
  linkSync(path.join(cwd, "mix.wav"), path.join(cwd, "alias.wav"));

  const result = spawnSync(process.execPath, [cli, "s1.wav", "alias.wav", "-o", "mix.wav"], { cwd, encoding: "utf8" });
  assert.ifError(result.error);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /The output file is also listed as an input: alias\.wav/);
  assert.match(result.stderr, /Choose a different output name with -o\./);
  assert.equal(readFileSync(path.join(cwd, "mix.wav"), "utf8"), "original");
});
