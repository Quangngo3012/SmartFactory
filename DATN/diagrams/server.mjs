// Server nhỏ để xuất sơ đồ ra ảnh: phục vụ index.html + các file .mmd, nhận SVG/PNG gửi về và ghi vào out/.
//   node DATN/diagrams/server.mjs     → mở http://localhost:5600 (trang tự vẽ & lưu toàn bộ sơ đồ)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(DIR, 'out');
const PORT = Number(process.env.PORT) || 5600;
const LOAI = { '.html': 'text/html', '.js': 'text/javascript', '.mmd': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };

fs.mkdirSync(OUT, { recursive: true });

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const traLoi = (code, body, type = 'text/plain') => { res.writeHead(code, { 'Content-Type': `${type}; charset=utf-8` }); res.end(body); };

  if (req.method === 'GET' && url.pathname === '/list') {
    return traLoi(200, JSON.stringify(fs.readdirSync(DIR).filter((f) => f.endsWith('.mmd')).sort()), 'application/json');
  }
  if (req.method === 'POST' && url.pathname === '/save') {
    const ten = path.basename(url.searchParams.get('name') || '');
    if (!/^[\w.-]+\.(svg|png|json)$/.test(ten)) return traLoi(400, 'Tên file không hợp lệ');
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', () => {
      const body = Buffer.concat(parts);
      const data = ten.endsWith('.png') ? Buffer.from(body.toString().replace(/^data:image\/png;base64,/, ''), 'base64') : body;
      fs.writeFileSync(path.join(OUT, ten), data);
      traLoi(200, 'ok');
    });
    return;
  }
  const file = path.join(DIR, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith(DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return traLoi(404, 'Không tìm thấy');
  traLoi(200, fs.readFileSync(file), LOAI[path.extname(file)] || 'application/octet-stream');
}).listen(PORT, () => console.log(`Sơ đồ: http://localhost:${PORT}`));
