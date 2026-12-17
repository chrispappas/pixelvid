import { pickTheme } from '../theme.ts';
import { createApp } from 'vue';
import '../style.css';
import App from './App.vue';

pickTheme();

createApp(App).mount('#root');
