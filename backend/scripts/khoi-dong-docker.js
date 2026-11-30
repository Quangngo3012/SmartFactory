// Điểm vào của container: KHOI_TAO_CSDL=1 thì khởi tạo CSDL trước (an toàn khi chạy lại), rồi mới mở máy chủ.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

if (process.env.KHOI_TAO_CSDL === '1') {
  const kq = spawnSync(process.execPath, [fileURLToPath(new URL('./khoi-tao-csdl.js', import.meta.url))], { stdio: 'inherit' });
  if (kq.status !== 0) process.exit(kq.status ?? 1);
}
await import('../server.js');
