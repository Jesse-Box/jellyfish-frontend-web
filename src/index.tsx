import ReactDOM from 'react-dom/client';
import { ThemeProvider } from 'next-themes';
import { createHead, UnheadProvider } from '@unhead/react/client';
import './instrument';
import './index.css';
import App from './App';

const container = document.getElementById('root');

if (!container) {
	throw new Error('Missing #root element');
}

const head = createHead();

const root = ReactDOM.createRoot(container);
root.render(
	<UnheadProvider value={head}>
		<ThemeProvider attribute="class" defaultTheme="system" enableSystem>
			<App />
		</ThemeProvider>
	</UnheadProvider>
);
