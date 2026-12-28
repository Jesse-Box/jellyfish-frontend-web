import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Form from './index';
import type { SubmitResult } from './index';
import { COLOR_FORMAT_SHAPES } from '../api/channels';

const EMPTY_COLOR_MESSAGE = 'Please enter a color value!';

const onSubmit = vi.fn<(values: unknown) => Promise<SubmitResult>>();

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

const formatControl = () => screen.getByRole('combobox');

const singleFieldName = (colorName: string) => (name: string) =>
	name === colorName || name === `${colorName} hex`;

const background = () =>
	screen.getByRole('textbox', { name: singleFieldName('Color') });

const shortLabelFor = (label: string) =>
	Object.values(COLOR_FORMAT_SHAPES)
		.flatMap(shape => shape.channels)
		.find(definition => definition.label === label)?.shortLabel ?? '';

const channel = (colorName: string, label: string) =>
	screen.getByRole('textbox', {
		name: `${colorName} channel ${label} ${shortLabelFor(label)}`,
	});

const foreground = (position: number) =>
	screen.getByRole('textbox', {
		name: singleFieldName(`Color ${position}`),
	});

const errorSummary = () =>
	screen
		.getByRole('heading', { name: 'There is a problem' })
		.closest('[tabindex="-1"]') as HTMLElement;

const submitButton = () =>
	screen.getByRole('button', { name: /Create Transparent Colors|Sending/ });

async function chooseFormat(user: UserEvent, label: string) {
	await user.click(formatControl());
	await user.click(await screen.findByRole('option', { name: label }));
}

it('names the format control for the whole request', () => {
	renderForm();

	expect(formatControl()).toHaveAccessibleName(
		'Color format for every color in this request'
	);
});

it('offers exactly the nine formats and never rgba', async () => {
	const { user } = renderForm();

	await user.click(formatControl());
	const options = await screen.findAllByRole('option');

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
	expect(
		screen.queryByRole('option', { name: /rgba/i })
	).not.toBeInTheDocument();
});

it('defaults the format to hex, so none need be chosen', async () => {
	const { user } = renderForm();

	expect(formatControl()).toHaveTextContent('Hex');

	await user.type(background(), 'ff0000');
	await user.type(foreground(1), '00ff00');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit).toHaveBeenCalledWith({
		colorFormat: 'hex',
		backgroundColor: '#ff0000',
		foregroundColors: [{ id: expect.any(String), value: '#00ff00' }],
	});
});

it('blocks an empty submission on every field', async () => {
	const { user } = renderForm();

	await user.click(submitButton());

	await waitFor(() =>
		expect(background()).toHaveAccessibleDescription(EMPTY_COLOR_MESSAGE)
	);
	expect(foreground(1)).toHaveAccessibleDescription(EMPTY_COLOR_MESSAGE);
	expect(onSubmit).toHaveBeenCalledTimes(0);
});

it('passes the chosen format to onSubmit with the assembled colors', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.type(channel('Color', 'red'), '255');
	await user.type(channel('Color', 'green'), '255');
	await user.type(channel('Color', 'blue'), '255');
	await user.type(channel('Color 1', 'red'), '255');
	await user.type(channel('Color 1', 'green'), '0');
	await user.type(channel('Color 1', 'blue'), '0');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit).toHaveBeenCalledWith({
		colorFormat: 'rgb',
		backgroundColor: 'rgb(255 255 255)',
		foregroundColors: [{ id: expect.any(String), value: 'rgb(255 0 0)' }],
	});
});

it('accepts a pasted rgba value under rgb, dropping its alpha', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.click(channel('Color', 'red'));
	await user.paste('rgba(255, 0, 0, 0.5)');
	await user.type(channel('Color 1', 'red'), '0');
	await user.type(channel('Color 1', 'green'), '0');
	await user.type(channel('Color 1', 'blue'), '0');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit).toHaveBeenCalledWith(
		expect.objectContaining({
			backgroundColor: 'rgb(255 0 0)',
		})
	);
	expect(channel('Color', 'red')).toBeValid();
});

it.each(['#abc', '#abcd', '#aabbcc', '#aabbccdd'])(
	'accepts %s under hex',
	async value => {
		const { user } = renderForm();

		await chooseFormat(user, 'Hex');
		await user.type(background(), value);
		await user.type(foreground(1), '#000000');
		await user.click(submitButton());

		await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
		expect(background()).toBeValid();
	}
);

it('clears the entered colors and their errors when the format changes', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Hex');
	await user.type(background(), 'Hello World');
	await user.click(submitButton());

	await waitFor(() =>
		expect(background()).toHaveAccessibleDescription(
			'A color value cannot contain a space'
		)
	);
	expect(background()).toHaveValue('Hello World');

	await chooseFormat(user, 'Named');

	await waitFor(() => expect(background()).toHaveValue(''));
	expect(background()).toHaveAccessibleDescription('');
	expect(background()).toBeValid();
});

it('sends a bogus value to the API rather than rejecting it locally', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Named');
	await user.type(background(), 'burgundyish');
	await user.type(foreground(1), 'not-a-colour');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit).toHaveBeenCalledWith({
		colorFormat: 'named',
		backgroundColor: 'burgundyish',
		foregroundColors: [{ id: expect.any(String), value: 'not-a-colour' }],
	});
	expect(background()).toBeValid();
});

it('adds and removes foreground entries', async () => {
	const { user } = renderForm();

	expect(
		screen.queryByRole('button', { name: 'Remove Color 1' })
	).not.toBeInTheDocument();

	await user.click(
		screen.getByRole('button', { name: 'Add foreground color' })
	);
	await user.type(foreground(2), '#abcdef');
	await user.click(screen.getByRole('button', { name: 'Remove Color 1' }));

	await waitFor(() => expect(foreground(1)).toHaveValue('#abcdef'));
	expect(
		screen.queryByRole('button', { name: 'Remove Color 1' })
	).not.toBeInTheDocument();
});

it('clears only the edited field error when the user types', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Hex');
	await user.click(submitButton());
	await waitFor(() =>
		expect(background()).toHaveAccessibleDescription(EMPTY_COLOR_MESSAGE)
	);
	expect(foreground(1)).toHaveAccessibleDescription(EMPTY_COLOR_MESSAGE);

	await user.type(background(), '#ffffff');

	await waitFor(() => expect(background()).toHaveAccessibleDescription(''));
	expect(foreground(1)).toHaveAccessibleDescription(EMPTY_COLOR_MESSAGE);
});

it('disables the control and reads Sending... while in flight', async () => {
	let release: (result: SubmitResult) => void = () => {};
	onSubmit.mockReturnValue(
		new Promise<SubmitResult>(resolve => {
			release = resolve;
		})
	);

	const { user } = renderForm();

	await chooseFormat(user, 'Hex');
	await user.type(background(), '#ffffff');
	await user.type(foreground(1), '#000000');
	await user.click(submitButton());

	const sending = await screen.findByRole('button', { name: 'Sending...' });
	expect(sending).toBeDisabled();

	release({ success: true });

	await waitFor(() =>
		expect(
			screen.getByRole('button', { name: 'Create Transparent Colors' })
		).toBeEnabled()
	);
});

it('renders a failed submission at form level, not as a field error', async () => {
	const failure = 'Failed to send colors to backend: colorFormat is required';
	onSubmit.mockResolvedValue({ success: false, error: failure });

	const { user } = renderForm();

	await chooseFormat(user, 'Hex');
	await user.type(background(), '#ffffff');
	await user.type(foreground(1), '#000000');
	await user.click(submitButton());

	const formLevelAlert = await waitFor(() => errorSummary());
	expect(formLevelAlert).toHaveTextContent(failure);

	expect(background()).not.toHaveAccessibleDescription(failure);
	expect(foreground(1)).not.toHaveAccessibleDescription(failure);
	expect(formatControl()).not.toHaveAccessibleDescription(failure);
	expect(background()).toBeValid();
	expect(foreground(1)).toBeValid();
	expect(formLevelAlert).not.toContainElement(background());
});

it('surfaces a rejected onSubmit rather than swallowing it', async () => {
	onSubmit.mockRejectedValue(new Error('network down'));

	const { user } = renderForm();

	await chooseFormat(user, 'Hex');
	await user.type(background(), '#ffffff');
	await user.type(foreground(1), '#000000');
	await user.click(submitButton());

	const formLevelAlert = await waitFor(() => errorSummary());
	expect(formLevelAlert).toHaveTextContent('Submission failed: network down');
	expect(background()).toBeValid();
});
