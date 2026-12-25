import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Form from './index';
import type { ColorFormValues, SubmitResult } from './index';

const onSubmit = vi.fn<(values: ColorFormValues) => Promise<SubmitResult>>();

beforeEach(() => {
	onSubmit.mockReset();
	onSubmit.mockResolvedValue({ success: true });
	vi.stubGlobal(
		'fetch',
		vi
			.fn<typeof fetch>()
			.mockRejectedValue(new Error('metadata unavailable'))
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

function renderForm() {
	return {
		user: userEvent.setup(),
		...render(<Form onSubmit={onSubmit} />),
	};
}

const channel = (colorName: string, label: string) =>
	screen.getByRole('textbox', { name: `${colorName} ${label}` });

const submitButton = () =>
	screen.getByRole('button', { name: 'Create Transparent Colors' });

async function chooseFormat(user: UserEvent, label: string) {
	await user.click(screen.getByRole('combobox'));
	await user.click(await screen.findByRole('option', { name: label }));
}

async function fillRgb(user: UserEvent, colorName: string, rgb: string[]) {
	const [r = '', g = '', b = ''] = rgb;
	await user.type(channel(colorName, 'red'), r);
	await user.type(channel(colorName, 'green'), g);
	await user.type(channel(colorName, 'blue'), b);
}

it('presents three numeric channels for rgb', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');

	expect(channel('Background color', 'red')).toBeInTheDocument();
	expect(channel('Background color', 'green')).toBeInTheDocument();
	expect(channel('Background color', 'blue')).toBeInTheDocument();
	expect(
		screen.queryByRole('textbox', { name: 'Background color' })
	).not.toBeInTheDocument();
});

it('keeps named as one plain field', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Named');

	expect(
		screen.getByRole('textbox', { name: 'Background color' })
	).toBeInTheDocument();
	expect(
		screen.queryByRole('textbox', { name: 'Background color red' })
	).not.toBeInTheDocument();
});

it('supplies the hash for hex so the user never types it', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Hex');
	await user.type(
		screen.getByRole('textbox', { name: 'Background color' }),
		'ff0000'
	);
	await user.type(
		screen.getByRole('textbox', { name: 'Foreground color 1' }),
		'00ff00'
	);
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit).toHaveBeenCalledWith(
		expect.objectContaining({
			colorFormat: 'hex',
			backgroundColor: '#ff0000',
		})
	);
});

it('distinguishes the same channel across different foreground colours', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.click(
		screen.getByRole('button', { name: 'Add foreground color' })
	);

	await user.type(channel('Foreground color 1', 'green'), '11');
	await user.type(channel('Foreground color 2', 'green'), '22');

	expect(channel('Foreground color 1', 'green')).toHaveValue('11');
	expect(channel('Foreground color 2', 'green')).toHaveValue('22');
});

it('submits oklch lightness on the 0-1 scale, not 0-100', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'OKLCH');
	await user.type(channel('Background color', 'lightness'), '1');
	await user.type(channel('Background color', 'chroma'), '0');
	await user.type(channel('Background color', 'hue'), '0');
	await user.type(channel('Foreground color 1', 'lightness'), '0.628');
	await user.type(channel('Foreground color 1', 'chroma'), '0.2577');
	await user.type(channel('Foreground color 1', 'hue'), '29.23');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));

	const submitted = onSubmit.mock.calls[0]?.[0];
	expect(submitted?.foregroundColors[0]?.value).toBe(
		'oklch(0.628 0.2577 29.23deg)'
	);
	expect(submitted?.foregroundColors[0]?.value).not.toContain('62.8');
});

it('submits lab lightness on the 0-100 scale', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Lab');
	await user.type(channel('Background color', 'lightness'), '100');
	await user.type(channel('Background color', 'a axis'), '0');
	await user.type(channel('Background color', 'b axis'), '0');
	await user.type(channel('Foreground color 1', 'lightness'), '53.241');
	await user.type(channel('Foreground color 1', 'a axis'), '80.092');
	await user.type(channel('Foreground color 1', 'b axis'), '67.203');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));

	const submitted = onSubmit.mock.calls[0]?.[0];
	expect(submitted?.foregroundColors[0]?.value).toBe(
		'lab(53.241 80.092 67.203)'
	);
});

it('adds the percent sign for hsl without the user typing it', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'HSL');
	await user.type(channel('Background color', 'hue'), '0');
	await user.type(channel('Background color', 'saturation'), '0');
	await user.type(channel('Background color', 'lightness'), '100');
	await user.type(channel('Foreground color 1', 'hue'), '0');
	await user.type(channel('Foreground color 1', 'saturation'), '100');
	await user.type(channel('Foreground color 1', 'lightness'), '50');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit.mock.calls[0]?.[0].foregroundColors[0]?.value).toBe(
		'hsl(0deg 100% 50%)'
	);
});

it.each([
	['rgb(255, 0, 0)', ['255', '0', '0']],
	['rgb(255 0 0)', ['255', '0', '0']],
])('distributes a pasted %s across the channels', async (pasted, expected) => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.click(channel('Foreground color 1', 'red'));
	await user.paste(pasted);

	const [r, g, b] = expected;
	expect(channel('Foreground color 1', 'red')).toHaveValue(r);
	expect(channel('Foreground color 1', 'green')).toHaveValue(g);
	expect(channel('Foreground color 1', 'blue')).toHaveValue(b);
});

it('distributes a pasted oklch value and keeps its percentage as written', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'OKLCH');
	await user.click(channel('Foreground color 1', 'lightness'));
	await user.paste('oklch(62.8% 0.2577 29.23)');

	expect(channel('Foreground color 1', 'lightness')).toHaveValue('62.8');
	expect(channel('Foreground color 1', 'chroma')).toHaveValue('0.2577');
	expect(channel('Foreground color 1', 'hue')).toHaveValue('29.23');
});

it.each(['#ff0000', '#FF0000', 'ff0000'])(
	'accepts a pasted %s into the hex field',
	async pasted => {
		const { user } = renderForm();

		await chooseFormat(user, 'Hex');
		const field = screen.getByRole('textbox', {
			name: 'Foreground color 1',
		});
		await user.click(field);
		await user.paste(pasted);

		expect(field).toHaveValue(pasted.replace(/^#/, ''));
	}
);

it('leaves a paste whose format is not selected to validation', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.click(channel('Foreground color 1', 'red'));
	await user.paste('#ff0000');

	expect(channel('Foreground color 1', 'red')).toHaveValue('#ff0000');
	expect(channel('Foreground color 1', 'green')).toHaveValue('');
});

it('treats a paste that is not a colour string as ordinary text', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.click(channel('Foreground color 1', 'red'));
	await user.paste('hello');

	expect(channel('Foreground color 1', 'red')).toHaveValue('hello');
	expect(channel('Foreground color 1', 'green')).toHaveValue('');
});

it('clears the channel values when the format changes', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await fillRgb(user, 'Foreground color 1', ['255', '0', '0']);

	expect(channel('Foreground color 1', 'red')).toHaveValue('255');

	await chooseFormat(user, 'HSL');

	await waitFor(() =>
		expect(channel('Foreground color 1', 'hue')).toHaveValue('')
	);
	expect(channel('Foreground color 1', 'saturation')).toHaveValue('');
	expect(channel('Foreground color 1', 'lightness')).toHaveValue('');
});

it('marks every channel of a failing colour as invalid', async () => {
	onSubmit.mockResolvedValue({
		success: false,
		error: 'rejected',
		errors: [
			{
				field: 'backgroundColor',
				message: 'Invalid backgroundColor format: rgb(999 0 0)',
			},
		],
	});

	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await fillRgb(user, 'Background color', ['999', '0', '0']);
	await fillRgb(user, 'Foreground color 1', ['0', '0', '0']);
	await user.click(submitButton());

	await screen.findByRole('alert', { name: 'Background color errors' });

	expect(channel('Background color', 'red')).toBeInvalid();
	expect(channel('Background color', 'green')).toBeInvalid();
	expect(channel('Foreground color 1', 'red')).toBeValid();
});
