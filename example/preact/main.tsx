/** @jsxImportSource preact */
import { render } from 'preact';
import { pickTheme } from '../theme.ts';
import '../style.css';
import { App } from './App.tsx';

pickTheme();

render(<App />, document.getElementById('root')!);
