import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';
import { renderApp } from '@/test/renderApp';

beforeEach(() => {
	vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
	vi.unstubAllGlobals();
});

it('renders the heading and the submit control', () => {
	renderApp(<App />);

	expect(
		screen.getByRole('heading', { level: 1, name: 'Jellyfish' })
	).toBeInTheDocument();
	expect(
		screen.getByRole('button', { name: 'Create Translucent Colors' })
	).toBeInTheDocument();
});
