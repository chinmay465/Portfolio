// Build-time only: downloads the noise-removal library and model, checks them against known
// SHA-256 sums, and puts them where the Android build packs them into the APK.
// The app never downloads anything.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RELEASES = 'https://github.com/k2-fsa/sherpa-onnx/releases/download';
const AAR = {
  url: `${RELEASES}/v2.0.4/sherpa-onnx-2.0.4.aar`,
  sha256: '1a0408dd0b315e20c2f7a340476c56e5581e923f44e0dc38e9f7750640905efc',
};
const MODEL = {
  url: `${RELEASES}/speech-enhancement-models/dpdfnet2_48khz_hr.onnx`,
  sha256: '0b399f8a58dc4d70d8cd97541f5c39869406145193b957d00a03b66070944928',
};
// arm64-v8a is every phone this app supports; pass --abi=x86_64 for an emulator build.
const abis = process.argv
  .filter((a) => a.startsWith('--abi='))
  .flatMap((a) => a.slice(6).split(','));
if (abis.length === 0) abis.push('arm64-v8a');

const android = fileURLToPath(new URL('../modules/nivant-audio/android/', import.meta.url));
const jniRoot = join(android, 'src/main/jniLibs');
const jar = join(android, 'libs/sherpa-onnx.jar');
const model = join(android, 'src/main/assets/dpdfnet2_48khz_hr.onnx');
const LIBS = ['libonnxruntime.so', 'libsherpa-onnx-jni.so'];

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function download({ url, sha256 }) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (sha(bytes) !== sha256) throw new Error(`${url}: checksum mismatch, not using it`);
  return bytes;
}

if (!existsSync(model) || sha(readFileSync(model)) !== MODEL.sha256) {
  const bytes = await download(MODEL);
  mkdirSync(join(model, '..'), { recursive: true });
  writeFileSync(model, bytes);
}

const tmp = mkdtempSync(join(tmpdir(), 'nivant-'));
try {
  const aar = join(tmp, 'engine.aar');
  writeFileSync(aar, await download(AAR));
  execFileSync('unzip', ['-q', aar, 'classes.jar', ...abis.map((a) => `jni/${a}/*`), '-d', tmp]);
  rmSync(jniRoot, { recursive: true, force: true });
  mkdirSync(join(jar, '..'), { recursive: true });
  copyFileSync(join(tmp, 'classes.jar'), jar);
  for (const abi of abis) {
    mkdirSync(join(jniRoot, abi), { recursive: true });
    for (const lib of LIBS) copyFileSync(join(tmp, 'jni', abi, lib), join(jniRoot, abi, lib));
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
console.log(`Noise engine ready for ${abis.join(', ')}.`);
