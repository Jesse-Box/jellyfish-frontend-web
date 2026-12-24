import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Form from './index';
import type { ColorFormValues, SubmitResult } from './index';
import { COLOR_FORMATS } from '../api/colorFormat';
import { colorFormatsUrl } from '../api/useColorFormats';

const onSubmit = vi.fn<(values: ColorFormValues) => Promise<SubmitResult>>();

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
	onSubmit.mockReset();
	onSubmit.mockResolvedValue({ success: true });
	fetchMock.mockReset();
	vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

function metadataResponse(formats: unknown) {
	return new Response(JSON.stringify({ formats, status: 'success' }), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	});
}

function renderForm() {
	return {
		user: userEvent.setup(),
		...render(<Form onSubmit={onSubmit} />),
	};
}

async function openSelector(user: UserEvent) {
	await user.click(screen.getByRole('combobox'));
	return screen.findAllByRole('option');
}

it('requests the format metadata on mount', async () => {
	fetchMock.mockResolvedValue(metadataResponse([]));

	renderForm();

	await waitFor(() => expect(fetchMock).toHaveBeenCalled());

	const requested = String(fetchMock.mock.calls[0]?.[0]);
	expect(requested.endsWith('/api/formats/')).toBe(true);
});

it('derives the metadata url from the colors url', () => {
	expect(colorFormatsUrl('https://example.test/api/colors/')).toBe(
		'https://example.test/api/formats/'
	);
	expect(colorFormatsUrl('https://example.test/api/colors')).toBe(
		'https://example.test/api/formats/'
	);
});

it('drives the selector options from the fetched metadata', async () => {
	fetchMock.mockResolvedValue(
		metadataResponse([
			{ name: 'hex', label: 'Hexadecimal', example: '#abcdef' },
			{ name: 'named', label: 'CSS keyword', example: 'rebeccapurple' },
		])
	);

	const { user } = renderForm();

	await waitFor(() => expect(fetchMock).toHaveBeenCalled());

	const options = await openSelector(user);

	expect(options.map(option => option.textContent)).toEqual([
		'Hexadecimal',
		'CSS keyword',
	]);
});

it('uses the fetched example as the placeholder', async () => {
	fetchMock.mockResolvedValue(
		metadataResponse([
			{ name: 'named', label: 'CSS keyword', example: 'rebeccapurple' },
		])
	);

	const { user } = renderForm();

	await waitFor(() => expect(fetchMock).toHaveBeenCalled());
	await user.click(screen.getByRole('combobox'));
	await user.click(
		await screen.findByRole('option', { name: 'CSS keyword' })
	);

	await waitFor(() =>
		expect(
			screen.getByRole('textbox', { name: 'Background color' })
		).toHaveAttribute('placeholder', 'e.g., rebeccapurple')
	);
});

it('renders the fallback list when the fetch rejects', async () => {
	fetchMock.mockRejectedValue(new Error('cold start'));

	const { user } = renderForm();

	await waitFor(() => expect(fetchMock).toHaveBeenCalled());

	const options = await openSelector(user);

	expect(options).toHaveLength(COLOR_FORMATS.length);
	expect(options.map(option => option.textContent)).toEqual([
		'Named',
		'Hex',
		'RGB',
		'HSL',
		'HWB',
		'Lab',
		'LCH',
		'OKLab',
		'OKLCH',
	]);
});

it('renders the fallback list when the fetch returns an error status', async () => {
	fetchMock.mockResolvedValue(new Response('', { status: 503 }));

	const { user } = renderForm();

	await waitFor(() => expect(fetchMock).toHaveBeenCalled());

	expect(await openSelector(user)).toHaveLength(COLOR_FORMATS.length);
});

it('ignores metadata entries the client cannot validate', async () => {
	fetchMock.mockResolvedValue(
		metadataResponse([
			{ name: 'hex', label: 'Hex', example: '#ff0000' },
			{ name: 'cmyk', label: 'CMYK', example: 'cmyk(0 1 1 0)' },
		])
	);

	const { user } = renderForm();

	await waitFor(() => expect(fetchMock).toHaveBeenCalled());

	const options = await openSelector(user);

	expect(options.map(option => option.textContent)).toEqual(['Hex']);
});

it('allows submission while the metadata fetch is still pending', async () => {
	fetchMock.mockReturnValue(new Promise<Response>(() => {}));

	const { user } = renderForm();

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

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit).toHaveBeenCalledWith(
		expect.objectContaining({ colorFormat: 'named' })
	);
});
