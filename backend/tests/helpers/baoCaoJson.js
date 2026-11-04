// Reporter cho node:test — ghi kết quả TỪNG ca kiểm thử ra JSON để sinh bảng ca kiểm thử (M8).
// Dùng kèm reporter "spec" (in ra màn hình):
//   node --test --test-reporter=spec --test-reporter-destination=stdout
//               --test-reporter=./tests/helpers/baoCaoJson.js --test-reporter-destination=ket-qua.json ...
// Mỗi ca giữ đủ đường dẫn describe › it, vì nhiều ca chỉ ghi mã AC ở tên describe.
//
// Ca hỏng giữ thêm "chiTiet": loại lỗi, mã thoát / tín hiệu của tiến trình, và các dòng stderr cuối của file đó —
// khi CẢ FILE hỏng (tiến trình chết trước khi báo từng ca) câu lỗi chỉ là "test failed", không đủ để tìm nguyên nhân
// (04/11: mất dấu một lần baoMat.test.js hỏng vì chỉ còn đúng câu đó).
import path from 'node:path';

const SO_DONG_STDERR = 40;

export default async function* baoCaoJson(nguon) {
  const dangMo = [];   // tên các khối đang mở, theo độ sâu (nesting)
  const ketQua = [];
  const stderr = new Map(); // file → các dòng stderr gần nhất

  for await (const { type, data } of nguon) {
    if (type === 'test:stderr' || type === 'test:stdout') {
      const dong = stderr.get(data.file) ?? [];
      dong.push(...String(data.message).split(/\r?\n/).filter(Boolean).map((d) => (type === 'test:stdout' ? `[out] ${d}` : d)));
      stderr.set(data.file, dong.slice(-SO_DONG_STDERR));
      continue;
    }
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
      ...(loi && {
        chiTiet: {
          loai: loi.failureType ?? loi.code ?? null,
          maThoat: loi.exitCode ?? loi.cause?.exitCode ?? null,
          tinHieu: loi.signal ?? loi.cause?.signal ?? null,
          stack: String(loi.cause?.stack ?? loi.stack ?? '').split('\n').slice(0, 8).join('\n'),
          stderrCuoi: stderr.get(data.file) ?? [],
        },
      }),
    });
  }

  yield JSON.stringify({ thoiDiem: new Date().toISOString(), node: process.version, ketQua }, null, 1);
}
