import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';
import { renderApp } from '@/test/renderApp';

vi.mock('@/components/Form', () => ({
	default: () => {
		throw new Error('Form exploded');
	},
}));

beforeEach(() => {
	vi.stubGlobal('fetch', vi.fn());
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

it('renders the Sentry fallback when a child throws', () => {
	renderApp(<App />);

	expect(
		screen.getByRole('heading', { name: 'Something went wrong' })
	).toBeInTheDocument();
	expect(
		screen.getByRole('button', { name: 'Try again' })
	).toBeInTheDocument();
});
