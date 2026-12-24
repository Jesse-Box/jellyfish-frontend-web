import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';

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

it('keeps the results panel when the form is cleared', async () => {
	fetchMock.mockImplementation((_input, init) => {
		if (init?.method === 'POST') {
			return Promise.resolve(
				jsonResponse(
					{
						backgroundColor: 'white',
						status: 'success',
						results: [
							{
								id: 'a1',
								original: 'red',
								rgba: 'rgba(255, 0, 0, 0.5)',
								rgbaValues: { r: 255, g: 0, b: 0, a: 0.5 },
							},
						],
					},
					200
				)
			);
		}

		return Promise.reject(new Error('metadata unavailable'));
	});

	const user = userEvent.setup();
	render(<App />);

	await user.click(screen.getByRole('combobox'));
	await user.click(await screen.findByRole('option', { name: 'Named' }));
	await user.type(
		screen.getByRole('textbox', { name: 'Background color' }),
		'white'
	);
	await user.type(
		screen.getByRole('textbox', { name: 'Foreground color 1' }),
		'red'
	);
	await user.click(
		screen.getByRole('button', { name: 'Create Transparent Colors' })
	);

	const swatch = await screen.findByRole('img', { name: 'Original: red' });
	expect(swatch).toBeInTheDocument();

	await user.click(screen.getByRole('button', { name: 'Clear the form' }));

	await waitFor(() =>
		expect(
			screen.getByRole('textbox', { name: 'Background color' })
		).toHaveValue('')
	);

	expect(
		screen.getByRole('img', { name: 'Original: red' })
	).toBeInTheDocument();
	expect(
		screen.getByRole('img', { name: 'Transparent: rgba(255, 0, 0, 0.5)' })
	).toBeInTheDocument();
	expect(
		screen.queryByRole('heading', { name: 'No colors generated yet' })
	).not.toBeInTheDocument();
});
