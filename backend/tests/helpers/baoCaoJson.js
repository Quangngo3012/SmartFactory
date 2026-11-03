// Reporter cho node:test — ghi kết quả TỪNG ca kiểm thử ra JSON để sinh bảng ca kiểm thử (M8).
// Dùng kèm reporter "spec" (in ra màn hình):
//   node --test --test-reporter=spec --test-reporter-destination=stdout
//               --test-reporter=./tests/helpers/baoCaoJson.js --test-reporter-destination=ket-qua.json ...
// Mỗi ca giữ đủ đường dẫn describe › it, vì nhiều ca chỉ ghi mã AC ở tên describe.
import path from 'node:path';

export default async function* baoCaoJson(nguon) {
  const dangMo = [];   // tên các khối đang mở, theo độ sâu (nesting)
  const ketQua = [];

  for await (const { type, data } of nguon) {
    if (type === 'test:start') {
      dangMo[data.nesting] = data.name;
      dangMo.length = data.nesting + 1;
      continue;
    }
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    if (data.details?.type === 'suite') continue;   // chỉ ghi ca lá, không ghi khối describe

    const loi = data.details?.error;
    ketQua.push({
      file: data.file ? path.basename(data.file) : null,
      duongDan: [...dangMo.slice(0, data.nesting), data.name],
      dat: type === 'test:pass' && !data.skip && !data.todo,
      boQua: Boolean(data.skip || data.todo),
      thoiGianMs: Math.round(data.details?.duration_ms ?? 0),
      loi: loi ? String(loi.cause?.message ?? loi.message).slice(0, 300) : null,
    });
  }

  yield JSON.stringify({ thoiDiem: new Date().toISOString(), node: process.version, ketQua }, null, 1);
}
