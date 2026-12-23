import ReactDOM from 'react-dom/client';
import './instrument';
import './index.css';
import App from './App';

const container = document.getElementById('root');

if (!container) {
	throw new Error('Missing #root element');
}

const root = ReactDOM.createRoot(container);
root.render(<App />);
