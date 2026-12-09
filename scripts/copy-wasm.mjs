// Salin mesin pembaca barcode (zxing) ke public/ supaya disajikan dari situs sendiri, bukan CDN.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
const candidates = [
  'node_modules/barcode-detector/node_modules/zxing-wasm/dist/reader/zxing_reader.wasm',
  'node_modules/zxing-wasm/dist/reader/zxing_reader.wasm',
];
const src = candidates.find((p) => existsSync(p));
if (!src) throw new Error('zxing_reader.wasm tidak ditemukan di node_modules');
mkdirSync('public', { recursive: true });
copyFileSync(src, 'public/zxing_reader.wasm');
console.log('zxing_reader.wasm disalin dari', src);
