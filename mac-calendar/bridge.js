import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {homedir, tmpdir} from 'node:os';
import path from 'node:path';

const run = promisify(execFile);
const source = fileURLToPath(new URL('.', import.meta.url));
const app = path.join(homedir(), 'Library/Caches/local.athens.calendar/Athens Calendar.app');
const binary = path.join(app, 'Contents/MacOS/AthensCalendar');
const info = path.join(source, 'Info.plist');
const swift = path.join(source, 'Calendar.swift');

async function build() {
  const existing = await stat(binary).catch(() => null);
  if (existing && await stat(path.join(app, "Contents/_CodeSignature/CodeResources")).catch(() => null) && existing.mtimeMs >= Math.max((await stat(info)).mtimeMs, (await stat(swift)).mtimeMs)) return;
  await mkdir(path.dirname(binary), {recursive:true});
  await copyFile(info, path.join(app, 'Contents/Info.plist'));
  await run('/usr/bin/swiftc', ['-parse-as-library', swift, '-o', binary], {
    env: {...process.env, MACOSX_DEPLOYMENT_TARGET:'14.0'}, timeout:120000
  });
  await run('/usr/bin/codesign', ['--force', '--sign', '-', app]);
}

let building;
export async function macCalendar(args) {
  building ??= build().finally(() => { building = null; });
  await building;
  // Launch as a named app so the permission belongs to Athens Calendar.
  const dir = await mkdtemp(path.join(tmpdir(), 'athens-calendar-'));
  const output = path.join(dir, 'result.json');
  try {
    await writeFile(output, '', {mode:0o600});
    await run('/usr/bin/open', ['-n', '-g', '-W', '--stdout', output, app, '--args', ...args], {timeout:120000});
    return JSON.parse(await readFile(output, 'utf8'));
  } finally {
    await rm(dir, {recursive:true, force:true});
  }
}
