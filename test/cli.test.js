import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
