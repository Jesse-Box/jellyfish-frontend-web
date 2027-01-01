import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';
import { renderApp } from '@/test/renderApp';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
	fetchMock.mockReset();
	vi.stubGlobal('fetch', fetchMock);
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function jsonResponse(body: unknown, status: number) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' },
	});
}

function respondWith(results: unknown[]) {
	fetchMock.mockImplementation((_input, init) => {
		if (init?.method === 'POST') {
			return Promise.resolve(
				jsonResponse(
					{ backgroundColor: 'white', status: 'success', results },
					200
				)
			);
		}

		return Promise.reject(new Error('metadata unavailable'));
	});
}

async function generate(user: ReturnType<typeof userEvent.setup>) {
	await user.click(screen.getByRole('combobox'));
	await user.click(await screen.findByRole('option', { name: 'Named' }));
	await user.type(screen.getByRole('textbox', { name: 'Color' }), 'white');
	await user.type(screen.getByRole('textbox', { name: 'Color 1' }), 'red');
	await user.click(
		screen.getByRole('button', { name: 'Create Translucent Colors' })
	);
}

it('titles the document before any colors are generated', async () => {
	renderApp(<App />);

	await waitFor(() => {
		expect(document.title).toBe('Jellyfish');
	});
});

it('counts the generated colors in the document title', async () => {
	respondWith([
		{
			id: 'a1',
			original: 'red',
			translucent: 'rgba(255, 0, 0, 0.5)',
			rgbaValues: { r: 255, g: 0, b: 0, a: 0.5 },
		},
	]);

	const user = userEvent.setup();
	renderApp(<App />);
	await generate(user);

	expect(
		await screen.findByRole('img', { name: 'Opaque: red' })
	).toBeInTheDocument();

	await waitFor(() => {
		expect(document.title).toBe('1 color — Jellyfish');
	});
});
