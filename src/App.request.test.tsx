import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App';
import { renderApp } from '@/test/renderApp';
import { COLOR_FORMAT_SHAPES } from '@/colors/channels';

const singleFieldName = (colorName: string) => (name: string) =>
	name === colorName || name === `${colorName} hex`;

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

const errorSummary = () =>
	screen
		.getByRole('heading', { name: "There's a problem" })
		.closest('[tabindex="-1"]') as HTMLElement;

async function chooseFormat(user: UserEvent, label: string) {
	await user.click(screen.getByRole('combobox'));
	await user.click(await screen.findByRole('option', { name: label }));
}

async function submitColors(user: UserEvent, format: string, value: string) {
	await chooseFormat(user, format);
	await user.type(
		screen.getByRole('textbox', { name: singleFieldName('Color') }),
		'#ffffff'
	);
	await user.type(
		screen.getByRole('textbox', { name: singleFieldName('Color 1') }),
		value
	);
	await user.click(
		screen.getByRole('button', { name: 'Create Translucent Colors' })
	);
}

function postCalls() {
	return fetchMock.mock.calls.filter(call => call[1]?.method === 'POST');
}

function requestBody() {
	const body = postCalls()[0]?.[1]?.body;

	if (typeof body !== 'string') {
		throw new Error('fetch was not called with a string body');
	}

	return JSON.parse(body) as Record<string, unknown>;
}

it('sends the selected colorFormat in the request body', async () => {
	fetchMock.mockResolvedValue(
		jsonResponse(
			{
				backgroundColor: '#ffffff',
				status: 'success',
				results: [
					{
						original: '#ff0000',
						translucent: 'rgba(255, 0, 0, 0.5)',
						rgbaValues: { r: 255, g: 0, b: 0, a: 0.5 },
					},
				],
			},
			200
		)
	);

	const user = userEvent.setup();
	renderApp(<App />);

	await submitColors(user, 'Hex', '#ff0000');

	await waitFor(() => expect(postCalls()).toHaveLength(1));
	expect(requestBody()).toEqual({
		colorFormat: 'hex',
		backgroundColor: '#ffffff',
		foregroundColor: [{ id: expect.any(String), value: '#ff0000' }],
	});
});

it('sends the value exactly as typed, without prepending a hash', async () => {
	fetchMock.mockResolvedValue(
		jsonResponse(
			{ backgroundColor: 'red', status: 'success', results: [] },
			200
		)
	);

	const user = userEvent.setup();
	renderApp(<App />);

	await chooseFormat(user, 'Named');
	await user.type(screen.getByRole('textbox', { name: 'Color' }), 'red');
	await user.type(screen.getByRole('textbox', { name: 'Color 1' }), 'blue');
	await user.click(
		screen.getByRole('button', { name: 'Create Translucent Colors' })
	);

	await waitFor(() => expect(postCalls()).toHaveLength(1));
	expect(requestBody()).toEqual({
		colorFormat: 'named',
		backgroundColor: 'red',
		foregroundColor: [{ id: expect.any(String), value: 'blue' }],
	});
});

it('renders a backend 400 at form level, not as a field validation error', async () => {
	fetchMock.mockResolvedValue(
		jsonResponse(
			{
				error: "backgroundColor does not match colorFormat 'hex': red",
				status: 'error',
			},
			400
		)
	);

	const user = userEvent.setup();
	renderApp(<App />);

	await submitColors(user, 'Hex', '#ff0000');

	const formLevelAlert = await waitFor(() => errorSummary());
	expect(formLevelAlert).toHaveTextContent(
		"backgroundColor does not match colorFormat 'hex': red"
	);

	const backgroundInput = screen.getByRole('textbox', {
		name: 'Color hex',
	});
	const foregroundInput = screen.getByRole('textbox', {
		name: 'Color 1 hex',
	});

	expect(backgroundInput).toBeValid();
	expect(foregroundInput).toBeValid();
	expect(backgroundInput).toHaveAccessibleDescription('');
	expect(foregroundInput).toHaveAccessibleDescription('');
	expect(formLevelAlert).not.toContainElement(backgroundInput);
});

it('sends the assembled channel string and the declared format', async () => {
	fetchMock.mockImplementation((_input, init) => {
		if (init?.method === 'POST') {
			return Promise.resolve(
				jsonResponse(
					{ backgroundColor: 'x', status: 'success', results: [] },
					200
				)
			);
		}

		return Promise.reject(new Error('metadata unavailable'));
	});

	const user = userEvent.setup();
	renderApp(<App />);

	await chooseFormat(user, 'OKLCH');

	const shortLabelFor = (label: string) =>
		Object.values(COLOR_FORMAT_SHAPES)
			.flatMap(shape => shape.channels)
			.find(definition => definition.label === label)?.shortLabel ?? '';

	const channel = (colorName: string, label: string) =>
		screen.getByRole('textbox', {
			name: `${colorName} channel ${label} ${shortLabelFor(label)}`,
		});

	await user.type(channel('Color', 'lightness'), '1');
	await user.type(channel('Color', 'chroma'), '0');
	await user.type(channel('Color', 'hue'), '0');
	await user.type(channel('Color 1', 'lightness'), '0.628');
	await user.type(channel('Color 1', 'chroma'), '0.2577');
	await user.type(channel('Color 1', 'hue'), '29.23');
	await user.click(
		screen.getByRole('button', { name: 'Create Translucent Colors' })
	);

	await waitFor(() => expect(postCalls()).toHaveLength(1));

	const body = requestBody();
	expect(body.colorFormat).toBe('oklch');
	expect(body.backgroundColor).toBe('oklch(1 0 0)');
	expect(body.foregroundColor).toEqual([
		{ id: expect.any(String), value: 'oklch(0.628 0.2577 29.23)' },
	]);
});

it('renders the transparent swatch from the translucent key', async () => {
	fetchMock.mockImplementation((_input, init) => {
		if (init?.method !== 'POST') {
			return Promise.reject(new Error('metadata unavailable'));
		}

		return Promise.resolve(
			jsonResponse(
				{
					backgroundColor: '#ffffff',
					status: 'success',
					results: [
						{
							original: '#ff0000',
							translucent: 'rgba(255, 0, 0, 0.5)',
							rgbaValues: { r: 255, g: 0, b: 0, a: 0.5 },
						},
					],
				},
				200
			)
		);
	});

	const user = userEvent.setup();
	renderApp(<App />);

	await submitColors(user, 'Hex', '#ff0000');

	expect(
		await screen.findByRole('img', {
			name: 'Translucent: rgba(255, 0, 0, 0.5)',
		})
	).toBeInTheDocument();
	expect(
		screen.getByRole('img', { name: 'Opaque: #ff0000' })
	).toBeInTheDocument();
});

it('renders no colour for a response carrying only the old rgba key', async () => {
	fetchMock.mockImplementation((_input, init) => {
		if (init?.method !== 'POST') {
			return Promise.reject(new Error('metadata unavailable'));
		}

		return Promise.resolve(
			jsonResponse(
				{
					backgroundColor: '#ffffff',
					status: 'success',
					results: [
						{
							original: '#ff0000',
							rgba: 'rgba(255, 0, 0, 0.5)',
							rgbaValues: { r: 255, g: 0, b: 0, a: 0.5 },
						},
					],
				},
				200
			)
		);
	});

	const user = userEvent.setup();
	renderApp(<App />);

	await submitColors(user, 'Hex', '#ff0000');

	expect(
		await screen.findByRole('img', { name: 'Opaque: #ff0000' })
	).toBeInTheDocument();
	expect(
		screen.queryByRole('img', {
			name: 'Translucent: rgba(255, 0, 0, 0.5)',
		})
	).not.toBeInTheDocument();
});
