// 결과물 시연용 휴대폰 페이지 (발표 화면과 별도 입구: /refill/).
// 서버·저장소가 없다. 모든 상태는 이 화면 안에서만 유지된다.
import { createRoot } from 'react-dom/client';
// 휴대폰 데이터로도 빨리 열리도록 글자 조각을 필요할 때만 받는 묶음을 쓴다 (발표 화면은 전체 파일).
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import '@fontsource/jost/400.css';
import '@fontsource/jost/500.css';
import './refill.css';
import { Refill } from './Refill';

createRoot(document.getElementById('root')!).render(<Refill />);
