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
// DeepFilterNet3, the fast model for long files. Pinned to a commit.
const FAST = {
  url: 'https://raw.githubusercontent.com/Rikorose/DeepFilterNet/7b14b895fe7fc42cab72b4a4c1e49c982bd6404b/models/DeepFilterNet3_onnx.tar.gz',
  sha256: 'c94d91f70911001c946e0fabb4aa9adc37045f45a03b56008cb0c8244cb63616',
};
const FAST_FILES = ['enc.onnx', 'erb_dec.onnx', 'df_dec.onnx'];
// arm64-v8a is every phone this app supports; pass --abi=x86_64 for an emulator build.
const abis = process.argv
  .filter((a) => a.startsWith('--abi='))
  .flatMap((a) => a.slice(6).split(','));
if (abis.length === 0) abis.push('arm64-v8a');

const android = fileURLToPath(new URL('../modules/nivant-audio/android/', import.meta.url));
const jniRoot = join(android, 'src/main/jniLibs');
const jar = join(android, 'libs/sherpa-onnx.jar');
const model = join(android, 'src/main/assets/dpdfnet2_48khz_hr.onnx');
const fast = join(android, 'src/main/assets/deepfilternet3');
const LIBS = ['libonnxruntime.so', 'libsherpa-onnx-jni.so'];
// The C headers of the ONNX Runtime version inside the library above, for cpp/deepfilternet.c.
const HEADERS = {
  'onnxruntime_c_api.h': 'b69a133143c0da61782b2b02cc8a620d21ac139231fd211719776d10385135c1',
  'onnxruntime_ep_c_api.h': 'db86df0f846b8d3bdbf429a5c76c5805293196575ca3c475878612591cd18e51',
  'onnxruntime_error_code.h': '5ce3b054e798eced8d14f5b86e98692fd33470463f96194ce0700a2d53dd8721',
};
const headers = join(android, 'src/main/cpp/onnxruntime');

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

mkdirSync(headers, { recursive: true });
for (const [name, sha256] of Object.entries(HEADERS)) {
  const url = `https://raw.githubusercontent.com/microsoft/onnxruntime/v1.28.2/include/onnxruntime/core/session/${name}`;
  writeFileSync(join(headers, name), await download({ url, sha256 }));
}

const tmp = mkdtempSync(join(tmpdir(), 'nivant-'));
try {
  if (!FAST_FILES.every((f) => existsSync(join(fast, f)))) {
    const archive = join(tmp, 'fast.tar.gz');
    writeFileSync(archive, await download(FAST));
    execFileSync('tar', ['xzf', archive, '-C', tmp]);
    mkdirSync(fast, { recursive: true });
    for (const f of FAST_FILES) copyFileSync(join(tmp, 'tmp/export', f), join(fast, f));
  }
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
