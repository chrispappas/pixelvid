import { createRoot } from 'react-dom/client';
import { pickTheme } from '../theme.ts';
import '../style.css';
import { App } from './App.tsx';

pickTheme();

createRoot(document.getElementById('root')!).render(<App />);
