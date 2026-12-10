// QR 코드 모듈 행렬. 평면 QR 카드(SVG)와 3D 병 뒷면 라벨(캔버스)이 같은 행렬을 쓴다.
import qrcode from 'qrcode-generator';

const cache = new Map<string, boolean[][]>();

/** 오류 정정 M (15%). 주소가 짧을수록 칸이 커져 멀리서도 잘 찍힌다. */
export function qrMatrix(text: string): boolean[][] {
  const hit = cache.get(text);
  if (hit) return hit;
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  const m = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
  cache.set(text, m);
  return m;
}

/** 어두운 칸을 가로로 이어 붙인 SVG path (칸 하나 = 1 단위) */
export function qrPath(m: boolean[][]): string {
  let d = '';
  m.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < row.length && row[x + w]) w++;
      d += `M${x} ${y}h${w}v1h-${w}z`;
      x += w;
    }
  });
  return d;
}
