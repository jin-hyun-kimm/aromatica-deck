// 폰트는 전부 self-host (발표장 오프라인 대비, SPEC §2)
import maruRegular from '@kfonts/maruburi/MaruBuri-Regular.woff2?url';
import maruSemiBold from '@kfonts/maruburi/MaruBuri-SemiBold.woff2?url';
import maruBold from '@kfonts/maruburi/MaruBuri-Bold.woff2?url';
// Pretendard: dynamic-subset은 글자가 처음 등장할 때 파일을 받아 발표 중 깜빡일 수 있으므로 전체 파일을 쓴다
import 'pretendard/dist/web/variable/pretendardvariable.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/jost/400.css';
import '@fontsource/jost/500.css';
import '@fontsource/jost/600.css';

/** 모든 폰트를 실제로 내려받고 디코딩까지 끝낸다. onProgress: 0..1 */
export async function loadFonts(onProgress: (f: number) => void): Promise<void> {
  const maru = [
    [maruRegular, '400'],
    [maruSemiBold, '600'],
    [maruBold, '700'],
  ].map(([url, weight]) => new FontFace('MaruBuri', `url(${url}) format('woff2')`, { weight, display: 'block' }));

  const css = [
    ['400 40px "Instrument Serif"', 'Aa01'],
    ['italic 400 40px "Instrument Serif"', 'Aa01'],
    ['500 40px Jost', 'AROMATICA'],
    ['600 40px Jost', 'ROSEMARY'],
    ['400 40px "Pretendard Variable"', '가나다 Aa 0123'],
    ['700 40px "Pretendard Variable"', '가나다 Aa 0123'],
  ];

  const total = maru.length + css.length;
  let done = 0;
  const tick = () => onProgress(++done / total);

  await Promise.all([
    ...maru.map((face) =>
      face
        .load()
        .then((f) => document.fonts.add(f))
        .catch((e) => console.warn('[fonts] MaruBuri 로드 실패', e))
        .finally(tick),
    ),
    ...css.map(([spec, sample]) =>
      document.fonts
        .load(spec, sample)
        .catch(() => undefined)
        .finally(tick),
    ),
  ]);
}
