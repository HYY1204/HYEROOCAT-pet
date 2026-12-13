// 校验 latest-lite.json 与它指向的更新包是否一致，并验签。
// 用法: node verify-release.mjs <latest-lite.json> <update.zip>
// 退出码 0 = 全部通过；非 0 = 有问题（CI 会标红）。
import { readFileSync, statSync } from 'node:fs';
import { createHash, createPublicKey, verify } from 'node:crypto';

// 与客户端 updater.js 内嵌的公钥相同（公钥可以公开）
const PUBLIC_KEY_B64 = 'MCowBQYDK2VwAyEAM0Mt6RCY+Qil9YKYbTX4MxN+mB0/WwUfZZ43dPJhWt4=';

const [manifestPath, zipPath] = process.argv.slice(2);
if (!manifestPath || !zipPath) {
  console.error('usage: node verify-release.mjs <manifest.json> <update.zip>');
  process.exit(2);
}

const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
const problems = [];

// 1. 签名（与可执行文件客户端完全一致的规范化方式）
const canonical = [m.build, m.version, m.sha256, m.size, m.url, (Array.isArray(m.notes) ? m.notes : []).join('\n')].join('\n');
const key = createPublicKey({ key: Buffer.from(PUBLIC_KEY_B64, 'base64'), format: 'der', type: 'spki' });
const sigOk = verify(null, Buffer.from(canonical, 'utf8'), key, Buffer.from(String(m.sig || ''), 'base64'));
if (!sigOk) problems.push('签名校验失败：manifest 内容与 sig 不匹配');

// 2. 包的大小和哈希
const zipSize = statSync(zipPath).size;
const zipSha = createHash('sha256').update(readFileSync(zipPath)).digest('hex');
if (zipSize !== Number(m.size)) problems.push(`size 不符：manifest=${m.size} 文件=${zipSize}`);
if (zipSha.toLowerCase() !== String(m.sha256).toLowerCase()) problems.push(`sha256 不符：manifest=${m.sha256} 文件=${zipSha}`);

// 3. 下载地址应指向本版本
if (!String(m.url).includes(`/v${m.version}/`) || !String(m.url).includes(`HYEROOCAT-update-${m.build}.zip`)) {
  problems.push(`url 与版本/构建号不匹配：${m.url}`);
}
if (!Number.isFinite(Number(m.build)) || Number(m.build) <= 0) problems.push('build 不是正整数');
if (m.sigAlg && m.sigAlg !== 'ed25519') problems.push(`不认识的 sigAlg: ${m.sigAlg}`);

console.log(`build=${m.build} version=${m.version} size=${zipSize} sha256=${zipSha}`);
if (m.sigAlg || m.keyId) console.log(`sigAlg=${m.sigAlg || '-'} keyId=${m.keyId || '-'}`);
if (problems.length) {
  for (const p of problems) console.error('ERROR: ' + p);
  process.exit(1);
}
console.log('OK: 签名 / 大小 / 哈希 / 地址 全部一致');
