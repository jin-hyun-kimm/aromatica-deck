import { createRoot } from 'react-dom/client';
import './fonts';
import './styles/global.css';
import './styles/templates.css';
import { App } from './App';
import { PresenterView } from './presenter/PresenterView';
import { CheckPage } from './check/CheckPage';

// StrictMode는 쓰지 않는다 — 이펙트 이중 실행이 GSAP 타임라인·WebGL 컨텍스트를 두 번 만든다.
const q = new URLSearchParams(location.search);
const Root = q.has('presenter') ? PresenterView : q.has('check') ? CheckPage : App;
createRoot(document.getElementById('root')!).render(<Root />);
