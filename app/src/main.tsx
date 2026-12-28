import { createRoot } from 'react-dom/client';
import './styles/app.css';
import { startLook } from './state/look';
import { App } from './App';
startLook();
createRoot(document.getElementById('root')!).render(<App />);
