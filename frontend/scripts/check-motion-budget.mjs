import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_ASSETS = path.resolve(process.cwd(), 'dist', 'assets');
const MAX_GZIP_BYTES = 15 * 1024;

if (!fs.existsSync(DIST_ASSETS)) {
  console.error(`Missing build output directory: ${DIST_ASSETS}`);
  process.exit(1);
}

const files = fs.readdirSync(DIST_ASSETS).filter((f) => f.startsWith('motion-kit-') && f.endsWith('.js'));
if (files.length === 0) {
  console.error('Expected a dedicated lazy motion-kit-*.js chunk in dist/assets');
  process.exit(1);
}

let totalGzip = 0;
for (const file of files) {
  const raw = fs.readFileSync(path.join(DIST_ASSETS, file));
  const gz = zlib.gzipSync(raw, { level: 9 }).length;
  totalGzip += gz;
  console.log(`[motion-budget] ${file}: ${(raw.length / 1024).toFixed(2)} KB raw, ${(gz / 1024).toFixed(2)} KB gzipped`);
}

if (totalGzip > MAX_GZIP_BYTES) {
  console.error(
    `[motion-budget] FAILED: motion-kit gzipped size ${totalGzip} bytes exceeds 15 KB (${MAX_GZIP_BYTES} bytes).`
  );
  process.exit(1);
}

console.log(`[motion-budget] PASSED: ${(totalGzip / 1024).toFixed(2)} KB gzipped (< 15.00 KB).`);
