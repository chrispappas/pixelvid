import { pickTheme } from '../theme.ts';
import { createRoot } from 'react-dom/client';
import '../style.css';
import { App } from './App.tsx';

pickTheme();

createRoot(document.getElementById('root')!).render(<App />);
