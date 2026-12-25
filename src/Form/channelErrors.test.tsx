import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from '../App';
import Form from './index';
import type { ColorFormValues, SubmitResult } from './index';
import type { ColorError } from '../api/types';

const onSubmit = vi.fn<(values: ColorFormValues) => Promise<SubmitResult>>();

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
	onSubmit.mockReset();
	onSubmit.mockResolvedValue({ success: true });
	fetchMock.mockReset();
	fetchMock.mockRejectedValue(new Error('metadata unavailable'));
	vi.stubGlobal('fetch', fetchMock);
	vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function renderForm() {
	return {
		user: userEvent.setup(),
		...render(<Form onSubmit={onSubmit} />),
	};
}

const channel = (colorName: string, label: string) =>
	screen.getByRole('textbox', { name: `${colorName} ${label}` });

const single = (colorName: string) =>
	screen.getByRole('textbox', { name: colorName });

const submitButton = () =>
	screen.getByRole('button', { name: 'Create Transparent Colors' });

async function chooseFormat(user: UserEvent, label: string) {
	await user.click(screen.getByRole('combobox'));
	await user.click(await screen.findByRole('option', { name: label }));
}

async function fillChannels(
	user: UserEvent,
	colorName: string,
	entries: [string, string][]
) {
	for (const [label, text] of entries) {
		if (text) {
			await user.type(channel(colorName, label), text);
		}
	}
}

function failBackgroundWith(errors: ColorError[]) {
	onSubmit.mockResolvedValue({
		success: false,
		error: 'the prose nobody reads',
		errors,
	});
}

const OKLCH_FILLED: [string, string][] = [
	['lightness', '0.7'],
	['chroma', '0.2'],
	['hue', '50'],
];

async function submitOklch(user: UserEvent) {
	await chooseFormat(user, 'OKLCH');
	await fillChannels(user, 'Background color', OKLCH_FILLED);
	await fillChannels(user, 'Foreground color 1', OKLCH_FILLED);
	await user.click(submitButton());
}

it('marks only the channel the finding names', async () => {
	const { user } = renderForm();

	failBackgroundWith([
		{
			field: 'backgroundColor',
			channel: 'h',
			reason: 'percentage-not-allowed',
			message: 'Hue can\'t be a percentage, got "50%"',
		},
	]);
	await submitOklch(user);

	await waitFor(() =>
		expect(channel('Background color', 'hue')).toBeInvalid()
	);
	expect(channel('Background color', 'lightness')).toBeValid();
	expect(channel('Background color', 'chroma')).toBeValid();
});

it('resolves the same key to a different field per format', async () => {
	const lch = renderForm();

	failBackgroundWith([
		{
			field: 'backgroundColor',
			channel: 'l',
			message: 'Lightness is out of range',
		},
	]);

	await chooseFormat(lch.user, 'LCH');
	await fillChannels(lch.user, 'Background color', [
		['lightness', '50'],
		['chroma', '20'],
		['hue', '40'],
	]);
	await fillChannels(lch.user, 'Foreground color 1', [
		['lightness', '50'],
		['chroma', '20'],
		['hue', '40'],
	]);
	await lch.user.click(submitButton());

	await waitFor(() =>
		expect(channel('Background color', 'lightness')).toBeInvalid()
	);
	expect(channel('Background color', 'chroma')).toBeValid();
	expect(channel('Background color', 'hue')).toBeValid();

	lch.unmount();

	const hsl = renderForm();

	await chooseFormat(hsl.user, 'HSL');
	await fillChannels(hsl.user, 'Background color', [
		['hue', '0'],
		['saturation', '100'],
		['lightness', '50'],
	]);
	await fillChannels(hsl.user, 'Foreground color 1', [
		['hue', '0'],
		['saturation', '100'],
		['lightness', '50'],
	]);
	await hsl.user.click(submitButton());

	await waitFor(() =>
		expect(channel('Background color', 'lightness')).toBeInvalid()
	);
	expect(channel('Background color', 'hue')).toBeValid();
	expect(channel('Background color', 'saturation')).toBeValid();
});

it('marks all three channels when three findings arrive', async () => {
	const { user } = renderForm();

	failBackgroundWith([
		{ field: 'backgroundColor', channel: 'l', message: 'Lightness is bad' },
		{ field: 'backgroundColor', channel: 'c', message: 'Chroma is bad' },
		{ field: 'backgroundColor', channel: 'h', message: 'Hue is bad' },
	]);
	await submitOklch(user);

	const alert = await screen.findByRole('alert', {
		name: 'Background color errors',
	});

	expect(alert).toHaveTextContent('Lightness is bad');
	expect(alert).toHaveTextContent('Chroma is bad');
	expect(alert).toHaveTextContent('Hue is bad');
	expect(channel('Background color', 'lightness')).toBeInvalid();
	expect(channel('Background color', 'chroma')).toBeInvalid();
	expect(channel('Background color', 'hue')).toBeInvalid();
});

it('marks every channel when the finding names none', async () => {
	const { user } = renderForm();

	failBackgroundWith([
		{ field: 'backgroundColor', message: 'Invalid backgroundColor format' },
	]);
	await submitOklch(user);

	await waitFor(() =>
		expect(channel('Background color', 'lightness')).toBeInvalid()
	);
	expect(channel('Background color', 'chroma')).toBeInvalid();
	expect(channel('Background color', 'hue')).toBeInvalid();
});

it('falls back to the whole card for a key the shape does not have', async () => {
	const { user } = renderForm();

	failBackgroundWith([
		{
			field: 'backgroundColor',
			channel: 's',
			message: 'Saturation is bad',
		},
	]);
	await submitOklch(user);

	await waitFor(() =>
		expect(channel('Background color', 'lightness')).toBeInvalid()
	);
	expect(channel('Background color', 'chroma')).toBeInvalid();
	expect(channel('Background color', 'hue')).toBeInvalid();
	expect(
		await screen.findByRole('alert', { name: 'Background color errors' })
	).toHaveTextContent('Saturation is bad');
});

it('falls back without throwing when a channel arrives for hex', async () => {
	const { user } = renderForm();

	failBackgroundWith([
		{
			field: 'backgroundColor',
			channel: 'l',
			message: 'Hex digits are out of range',
		},
	]);

	await chooseFormat(user, 'Hex');
	await user.type(single('Background color'), 'ff0000');
	await user.type(single('Foreground color 1'), '00ff00');
	await user.click(submitButton());

	await waitFor(() => expect(single('Background color')).toBeInvalid());
	expect(
		await screen.findByRole('alert', { name: 'Background color errors' })
	).toHaveTextContent('Hex digits are out of range');
});

it('renders a named finding and marks its single field', async () => {
	const { user } = renderForm();

	failBackgroundWith([
		{
			field: 'backgroundColor',
			reason: 'unknown-name',
			message: '"burgundy" is not a CSS color name',
		},
	]);

	await chooseFormat(user, 'Named');
	await user.type(single('Background color'), 'burgundy');
	await user.type(single('Foreground color 1'), 'red');
	await user.click(submitButton());

	await waitFor(() => expect(single('Background color')).toBeInvalid());
	expect(
		await screen.findByRole('alert', { name: 'Background color errors' })
	).toHaveTextContent('"burgundy" is not a CSS color name');
});

it('renders the message verbatim rather than composing one', async () => {
	const { user } = renderForm();

	const message = 'Hue can\'t be a percentage, got "50%"';
	failBackgroundWith([
		{
			field: 'backgroundColor',
			channel: 'h',
			reason: 'percentage-not-allowed',
			message,
		},
	]);
	await submitOklch(user);

	const alert = await screen.findByRole('alert', {
		name: 'Background color errors',
	});

	expect(alert).toHaveTextContent(message);
	expect(alert).not.toHaveTextContent('percentage-not-allowed');
	expect(alert).not.toHaveTextContent('Invalid backgroundColor format');
});

it('renders the message for a reason it has never heard of', async () => {
	const { user } = renderForm();

	failBackgroundWith([
		{
			field: 'backgroundColor',
			channel: 'c',
			reason: 'some-future-code-nobody-has-written-yet',
			message: 'Chroma must be a number',
		},
	]);
	await submitOklch(user);

	const alert = await screen.findByRole('alert', {
		name: 'Background color errors',
	});

	expect(alert).toHaveTextContent('Chroma must be a number');
	expect(channel('Background color', 'chroma')).toBeInvalid();
	expect(channel('Background color', 'hue')).toBeValid();
});

it('marks the whole card for a wrong-value-count finding', async () => {
	const { user } = renderForm();

	failBackgroundWith([
		{
			field: 'backgroundColor',
			reason: 'wrong-value-count',
			message: 'oklch() needs 3 values, got 2',
		},
	]);
	await submitOklch(user);

	await waitFor(() =>
		expect(channel('Background color', 'lightness')).toBeInvalid()
	);
	expect(channel('Background color', 'chroma')).toBeInvalid();
	expect(channel('Background color', 'hue')).toBeInvalid();
	expect(
		await screen.findByRole('alert', { name: 'Background color errors' })
	).toHaveTextContent('oklch() needs 3 values, got 2');
});

it('marks a blank chroma alone and never calls onSubmit', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'OKLCH');
	await fillChannels(user, 'Background color', [
		['lightness', '0.7'],
		['hue', '29'],
	]);
	await fillChannels(user, 'Foreground color 1', OKLCH_FILLED);
	await user.click(submitButton());

	await waitFor(() =>
		expect(channel('Background color', 'chroma')).toBeInvalid()
	);
	expect(channel('Background color', 'lightness')).toBeValid();
	expect(channel('Background color', 'hue')).toBeValid();
	expect(channel('Background color', 'chroma')).toHaveAccessibleDescription(
		"'chroma' is required"
	);
	expect(onSubmit).not.toHaveBeenCalled();
});

it('names whichever channel is blank', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'OKLCH');
	await fillChannels(user, 'Background color', [
		['chroma', '0.2'],
		['hue', '29'],
	]);
	await fillChannels(user, 'Foreground color 1', OKLCH_FILLED);
	await user.click(submitButton());

	await waitFor(() =>
		expect(
			channel('Background color', 'lightness')
		).toHaveAccessibleDescription("'lightness' is required")
	);
	expect(channel('Background color', 'chroma')).toBeValid();
	expect(channel('Background color', 'hue')).toBeValid();
});

it('keeps the old message when every channel is blank', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'OKLCH');
	await fillChannels(user, 'Foreground color 1', OKLCH_FILLED);
	await user.click(submitButton());

	await waitFor(() =>
		expect(
			channel('Background color', 'lightness')
		).toHaveAccessibleDescription('Please enter a color value!')
	);
	expect(channel('Background color', 'chroma')).toBeInvalid();
	expect(channel('Background color', 'hue')).toBeInvalid();
	expect(onSubmit).not.toHaveBeenCalled();
});

it('attributes a channel finding to the foreground entry that owns it', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'OKLCH');
	await fillChannels(user, 'Background color', OKLCH_FILLED);
	await user.click(
		screen.getByRole('button', { name: 'Add foreground color' })
	);
	await fillChannels(user, 'Foreground color 1', OKLCH_FILLED);
	await fillChannels(user, 'Foreground color 2', OKLCH_FILLED);

	onSubmit.mockImplementation(async values => {
		const second = values.foregroundColors[1];

		return {
			success: false,
			error: 'the prose nobody reads',
			errors: [
				{
					field: 'foregroundColor',
					id: second?.id,
					index: 1,
					channel: 'c',
					message: 'Chroma is bad',
				},
			],
		};
	});
	await user.click(submitButton());

	await waitFor(() =>
		expect(channel('Foreground color 2', 'chroma')).toBeInvalid()
	);
	expect(channel('Foreground color 2', 'lightness')).toBeValid();
	expect(channel('Foreground color 2', 'hue')).toBeValid();
	expect(channel('Foreground color 1', 'chroma')).toBeValid();
});

it('sends no request at all when a channel is blank', async () => {
	fetchMock.mockImplementation((_input, init) => {
		if (init?.method === 'POST') {
			return Promise.resolve(
				new Response(JSON.stringify({ status: 'error' }), {
					status: 400,
					headers: { 'Content-Type': 'application/json' },
				})
			);
		}

		return Promise.reject(new Error('metadata unavailable'));
	});

	const user = userEvent.setup();
	render(<App />);

	await chooseFormat(user, 'OKLCH');
	await fillChannels(user, 'Background color', [
		['lightness', '0.7'],
		['hue', '29'],
	]);
	await fillChannels(user, 'Foreground color 1', OKLCH_FILLED);
	await user.click(submitButton());

	await waitFor(() =>
		expect(channel('Background color', 'chroma')).toBeInvalid()
	);

	const posts = fetchMock.mock.calls.filter(
		call => call[1]?.method === 'POST'
	);
	expect(posts).toHaveLength(0);
});
