import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Form from './index';
import type { ColorFormValues, SubmitResult } from './index';
import { ANGLE_UNITS } from '../api/channels';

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

async function chooseUnit(
	user: UserEvent,
	colorName: string,
	unitLabel: string,
	channelLabel: string
) {
	await user.click(
		screen.getByRole('button', { name: `Units for ${colorName}` })
	);
	await user.click(
		await screen.findByRole('menuitemradio', {
			name: `${unitLabel} for ${channelLabel}`,
		})
	);
}

async function fill(user: UserEvent, colorName: string, parts: string[]) {
	const labels = {
		rgb: ['red', 'green', 'blue'],
	}.rgb;

	for (const [index, part] of parts.entries()) {
		const label = labels[index];
		if (label) {
			await user.type(channel(colorName, label), part);
		}
	}
}

it('gives every colour row its own unit menu', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.click(
		screen.getByRole('button', { name: 'Add foreground color' })
	);

	expect(
		screen.getByRole('button', { name: 'Units for Background color' })
	).toBeInTheDocument();
	expect(
		screen.getByRole('button', { name: 'Units for Foreground color 1' })
	).toBeInTheDocument();
	expect(
		screen.getByRole('button', { name: 'Units for Foreground color 2' })
	).toBeInTheDocument();
});

it.each(['Named', 'Hex'])('renders no unit menu for %s', async label => {
	const { user } = renderForm();

	await chooseFormat(user, label);

	expect(
		screen.queryByRole('button', { name: /^Units for/ })
	).not.toBeInTheDocument();
});

it('offers number and percentage for each rgb channel', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.click(
		screen.getByRole('button', { name: 'Units for Background color' })
	);

	for (const label of ['red', 'green', 'blue']) {
		expect(
			await screen.findByRole('menuitemradio', {
				name: `Number for ${label}`,
			})
		).toBeInTheDocument();
		expect(
			screen.getByRole('menuitemradio', {
				name: `Percentage for ${label}`,
			})
		).toBeInTheDocument();
	}
});

it('offers every angle unit for hue and never a percentage', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'HSL');
	await user.click(
		screen.getByRole('button', { name: 'Units for Background color' })
	);

	for (const name of ['Degrees', 'Turns', 'Radians', 'Gradians']) {
		expect(
			await screen.findByRole('menuitemradio', {
				name: `${name} for hue`,
			})
		).toBeInTheDocument();
	}

	expect(
		screen.queryByRole('menuitemradio', { name: 'Percentage for hue' })
	).not.toBeInTheDocument();
	expect(
		screen.queryByRole('menuitemradio', { name: 'Number for hue' })
	).not.toBeInTheDocument();
});

it('applies a chosen unit to that channel only', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await fill(user, 'Background color', ['255', '255', '255']);
	await fill(user, 'Foreground color 1', ['100', '0', '0']);

	await chooseUnit(user, 'Foreground color 1', 'Percentage', 'red');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));

	const submitted = onSubmit.mock.calls[0]?.[0];
	expect(submitted?.foregroundColors[0]?.value).toBe('rgb(100% 0 0)');
	expect(submitted?.backgroundColor).toBe('rgb(255 255 255)');
});

it('keeps each row independent of the others', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await fill(user, 'Background color', ['50', '0', '0']);
	await fill(user, 'Foreground color 1', ['255', '0', '0']);

	await chooseUnit(user, 'Background color', 'Percentage', 'red');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));

	const submitted = onSubmit.mock.calls[0]?.[0];
	expect(submitted?.backgroundColor).toBe('rgb(50% 0 0)');
	expect(submitted?.foregroundColors[0]?.value).toBe('rgb(255 0 0)');
});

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

it('keeps the channel label when the unit changes', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await chooseUnit(user, 'Background color', 'Percentage', 'green');

	await waitFor(() =>
		expect(channel('Background color', 'green')).toHaveAttribute(
			'placeholder',
			'0-100%'
		)
	);
	expect(screen.getAllByText('G:')).toHaveLength(2);
	expect(screen.queryAllByText('%')).toHaveLength(0);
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

it.each(ANGLE_UNITS)(
	'states the hue range for %s in its placeholder',
	async unit => {
		const labels = {
			deg: 'Degrees',
			turn: 'Turns',
			rad: 'Radians',
			grad: 'Gradians',
		};

		const { user } = renderForm();

		await chooseFormat(user, 'HSL');
		await chooseUnit(user, 'Background color', labels[unit], 'hue');

		await waitFor(() =>
			expect(channel('Background color', 'hue')).toHaveAttribute(
				'placeholder',
				expect.stringContaining(unit)
			)
		);
		expect(screen.getAllByText('H:').length).toBeGreaterThan(0);
		expect(screen.queryAllByText('\u2220')).toHaveLength(0);
	}
);

it('sends the chosen angle unit in the assembled string', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'HSL');
	await user.type(channel('Background color', 'hue'), '0');
	await user.type(channel('Background color', 'saturation'), '0');
	await user.type(channel('Background color', 'lightness'), '100');
	await user.type(channel('Foreground color 1', 'hue'), '0.5');
	await user.type(channel('Foreground color 1', 'saturation'), '100');
	await user.type(channel('Foreground color 1', 'lightness'), '50');

	await chooseUnit(user, 'Foreground color 1', 'Turns', 'hue');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit.mock.calls[0]?.[0].foregroundColors[0]?.value).toBe(
		'hsl(0.5turn 100% 50%)'
	);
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

it('selects the pasted angle unit rather than converting it', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'HSL');
	await user.type(channel('Background color', 'hue'), '0');
	await user.type(channel('Background color', 'saturation'), '0');
	await user.type(channel('Background color', 'lightness'), '100');
	await user.click(channel('Foreground color 1', 'hue'));
	await user.paste('hsl(0.5turn 100% 50%)');

	expect(channel('Foreground color 1', 'hue')).toHaveValue('0.5');
	expect(channel('Foreground color 1', 'hue')).toHaveAttribute(
		'placeholder',
		'0-1turn'
	);

	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit.mock.calls[0]?.[0].foregroundColors[0]?.value).toBe(
		'hsl(0.5turn 100% 50%)'
	);
});
