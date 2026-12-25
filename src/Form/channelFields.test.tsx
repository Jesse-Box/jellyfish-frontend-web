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

it('labels each rgb field with its channel, not its unit', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');

	for (const label of ['R:', 'G:', 'B:']) {
		expect(screen.getAllByText(label)).toHaveLength(2);
	}

	expect(screen.queryAllByText('\u2116')).toHaveLength(0);
	expect(screen.queryAllByText('%')).toHaveLength(0);
	expect(screen.queryAllByText('\u2220')).toHaveLength(0);
});

it.each([
	['Lab', ['L:', 'a:', 'b:']],
	['OKLab', ['L:', 'a:', 'b:']],
])('renders %s with lowercase opponent axes', async (format, labels) => {
	const { user } = renderForm();

	await chooseFormat(user, format);

	for (const label of labels) {
		expect(screen.getAllByText(label)).toHaveLength(2);
	}

	expect(screen.queryAllByText('A:')).toHaveLength(0);
	expect(screen.queryAllByText('B:')).toHaveLength(0);
});

it.each([
	['HSL', ['H:', 'S:', 'L:']],
	['HWB', ['H:', 'W:', 'B:']],
	['LCH', ['L:', 'C:', 'H:']],
	['OKLCH', ['L:', 'C:', 'H:']],
])('renders %s with its MDN channel letters', async (format, labels) => {
	const { user } = renderForm();

	await chooseFormat(user, format);

	for (const label of labels) {
		expect(screen.getAllByText(label).length).toBeGreaterThan(0);
	}
});

it.each(['RGB', 'HSL', 'Lab', 'OKLCH'])(
	'has no alpha field for %s',
	async label => {
		const { user } = renderForm();

		await chooseFormat(user, label);

		expect(
			screen.queryByRole('textbox', { name: /alpha/i })
		).not.toBeInTheDocument();
	}
);

it('drops a pasted alpha and still fills the colour channels', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.click(channel('Foreground color 1', 'red'));
	await user.paste('rgb(255 0 0 / 50%)');

	expect(channel('Foreground color 1', 'red')).toHaveValue('255');
	expect(channel('Foreground color 1', 'green')).toHaveValue('0');
	expect(channel('Foreground color 1', 'blue')).toHaveValue('0');
	expect(
		screen.queryByRole('textbox', { name: /alpha/i })
	).not.toBeInTheDocument();
});

it('states a bare degree range on every hue field', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'HSL');

	expect(channel('Background color', 'hue')).toHaveAttribute(
		'placeholder',
		'0-360'
	);
	expect(channel('Foreground color 1', 'hue')).toHaveAttribute(
		'placeholder',
		'0-360'
	);
});

it('keeps the percent sign on the slots strict CSS requires it for', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'HSL');

	expect(channel('Background color', 'saturation')).toHaveAttribute(
		'placeholder',
		'0-100%'
	);
	expect(channel('Background color', 'lightness')).toHaveAttribute(
		'placeholder',
		'0-100%'
	);
});

it('offers no unit control on any row', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'OKLCH');

	expect(
		screen.queryByRole('button', { name: /^Units for/ })
	).not.toBeInTheDocument();
	expect(screen.queryAllByRole('menuitemradio')).toHaveLength(0);
});

it('sends a typed unit exactly as written', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'HSL');
	await user.type(channel('Background color', 'hue'), '0');
	await user.type(channel('Background color', 'saturation'), '0');
	await user.type(channel('Background color', 'lightness'), '100');
	await user.type(channel('Foreground color 1', 'hue'), '0.5turn');
	await user.type(channel('Foreground color 1', 'saturation'), '100%');
	await user.type(channel('Foreground color 1', 'lightness'), '50%');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit.mock.calls[0]?.[0].foregroundColors[0]?.value).toBe(
		'hsl(0.5turn 100% 50%)'
	);
});

it('sends a percentage typed into a hue field and nothing else', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'HSL');
	await user.type(channel('Background color', 'hue'), '0');
	await user.type(channel('Background color', 'saturation'), '0');
	await user.type(channel('Background color', 'lightness'), '100');
	await user.type(channel('Foreground color 1', 'hue'), '50%');
	await user.type(channel('Foreground color 1', 'saturation'), '100%');
	await user.type(channel('Foreground color 1', 'lightness'), '50%');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit.mock.calls[0]?.[0].foregroundColors[0]?.value).toBe(
		'hsl(50% 100% 50%)'
	);
});

it('puts a pasted angle in the hue field verbatim', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'HSL');
	await user.click(channel('Foreground color 1', 'hue'));
	await user.paste('hsl(0.5turn 100% 50%)');

	expect(channel('Foreground color 1', 'hue')).toHaveValue('0.5turn');
	expect(channel('Foreground color 1', 'saturation')).toHaveValue('100%');
	expect(channel('Foreground color 1', 'lightness')).toHaveValue('50%');
});
