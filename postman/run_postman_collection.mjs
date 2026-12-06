import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const collection = JSON.parse(fs.readFileSync(path.join(rootDir, 'postman', 'QLQS_DaiDoi_C159.postman_collection.json'), 'utf8'));
const envFile = JSON.parse(fs.readFileSync(path.join(rootDir, 'postman', 'QLQS_Local.postman_environment.json'), 'utf8'));

const env = Object.fromEntries(envFile.values.map((v) => [v.key, v.value]));

function resolveVars(str) {
  if (!str) return str;
  return str.replace(/\{\{(\w+)\}\}/g, (_, k) => env[k] ?? '');
}

async function waitForServer() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${env.baseUrl}/api/health`);
      if (r.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function main() {
  const backendDir = path.join(rootDir, 'backend');
  const dllPath = path.join(backendDir, 'bin', 'Debug', 'net9.0', 'Qlqs.Api.dll');
  const proc = spawn('dotnet', [dllPath], {
    cwd: backendDir,
    env: { ...process.env, ResetDatabaseOnStartup: 'true' },
    stdio: 'ignore',
  });

  try {
    if (!(await waitForServer())) throw new Error('Backend failed to start');

    let total = 0;
    let passed = 0;

    for (const folder of collection.item) {
      console.log(`\n📂 ${folder.name}`);
      for (const item of folder.item) {
        total++;
        const url = resolveVars(typeof item.request.url === 'string' ? item.request.url : item.request.url.raw);
        const headers = {};
        for (const h of item.request.header || []) headers[h.key] = resolveVars(h.value);
        const body = item.request.body?.raw ? resolveVars(item.request.body.raw) : undefined;

        const res = await fetch(url, { method: item.request.method, headers, body });
        const text = await res.text();
        let json = {};
        try { json = JSON.parse(text); } catch {}

        // Save environment variables if Login or Create endpoints match Postman script
        const scriptLines = (item.event?.find((e) => e.listen === 'test')?.script?.exec || []).join('\n');
        const setMatch = scriptLines.match(/pm\.environment\.set\('(\w+)',\s*(.+?)\);/);
        if (setMatch && json?.data) {
          const varName = setMatch[1];
          const expr = setMatch[2];
          if (expr.includes('.token')) env[varName] = json.data.token;
          else if (expr.includes('.madkrn')) env[varName] = json.data.madkrn;
          else if (expr.includes('.makb')) env[varName] = json.data.makb;
          else if (expr.includes('.matk')) env[varName] = json.data.matk;
          else if (expr.includes('.sophieu')) env[varName] = json.data.sophieu;
          else if (expr.includes('.mabc')) env[varName] = json.data.mabc;
        }

        const expected403 = scriptLines.includes('403');
        const expected409 = scriptLines.includes('409');
        const expectedStatus = expected403 ? 403 : expected409 ? 409 : 200;

        if (res.status === expectedStatus) {
          passed++;
          console.log(`  ✅ ${item.name} -> HTTP ${res.status}`);
        } else {
          console.error(`  ❌ ${item.name} -> Expected ${expectedStatus}, got ${res.status}: ${text}`);
        }
      }
    }

    console.log(`\n=============================================`);
    console.log(`POSTMAN COLLECTION RUNNER: ${passed}/${total} REQUESTS PASSED`);
    console.log(`=============================================`);
    if (passed < total) process.exit(1);
  } finally {
    proc.kill();
  }
}

main();
