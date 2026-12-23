import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import Form from './index';
import type { SubmitResult } from './index';

const EMPTY_COLOR_MESSAGE = 'Please enter a color value!';

const UNSUPPORTED_FORMAT_MESSAGE =
	'Please enter a supported format: #RGB, #RRGGBB, rgb(), hsl(), hwb(), oklch(), lch(), or lab()';

const onSubmit = vi.fn<(values: unknown) => Promise<SubmitResult>>();

beforeEach(() => {
	onSubmit.mockReset();
	onSubmit.mockResolvedValue({ success: true });
});

function renderForm() {
	return {
		user: userEvent.setup(),
		...render(<Form onSubmit={onSubmit} />),
	};
}

const background = () =>
	screen.getByRole('textbox', { name: 'Background color' });

const foreground = (position: number) =>
	screen.getByRole('textbox', { name: `Foreground color ${position}` });

const submitButton = () =>
	screen.getByRole('button', { name: /Create Transparent Colors|Sending/ });

it('blocks an empty submission and reports it on the background field', async () => {
	const { user } = renderForm();

	await user.click(submitButton());

	await waitFor(() =>
		expect(background()).toHaveAccessibleDescription(EMPTY_COLOR_MESSAGE)
	);
	expect(foreground(1)).toHaveAccessibleDescription(EMPTY_COLOR_MESSAGE);
	expect(onSubmit).not.toHaveBeenCalled();
});

it('reports the specific supported-format message, naming every format', async () => {
	const { user } = renderForm();

	await user.type(background(), 'not-a-color');
	await user.type(foreground(1), 'also-not-a-color');
	await user.click(submitButton());

	await waitFor(() =>
		expect(background()).toHaveAccessibleDescription(
			UNSUPPORTED_FORMAT_MESSAGE
		)
	);
	expect(foreground(1)).toHaveAccessibleDescription(
		UNSUPPORTED_FORMAT_MESSAGE
	);
	expect(screen.queryByText(/valid hex color/)).not.toBeInTheDocument();
	expect(onSubmit).not.toHaveBeenCalled();
});

it('adds another foreground input', async () => {
	const { user } = renderForm();

	expect(screen.getAllByRole('textbox')).toHaveLength(2);

	await user.click(
		screen.getByRole('button', { name: 'Add foreground color' })
	);

	expect(foreground(2)).toBeInTheDocument();
	expect(screen.getAllByRole('textbox')).toHaveLength(3);
});

it('removes a foreground entry only while more than one exists', async () => {
	const { user } = renderForm();

	expect(
		screen.queryByRole('button', { name: 'Remove Foreground color 1' })
	).not.toBeInTheDocument();

	await user.click(
		screen.getByRole('button', { name: 'Add foreground color' })
	);
	await user.type(foreground(2), '#ABCDEF');

	await user.click(
		screen.getByRole('button', { name: 'Remove Foreground color 1' })
	);

	await waitFor(() => expect(foreground(1)).toHaveValue('#ABCDEF'));
	expect(
		screen.queryByRole('button', { name: 'Remove Foreground color 1' })
	).not.toBeInTheDocument();
});

it('clears only the edited field error when the user types', async () => {
	const { user } = renderForm();

	await user.click(submitButton());
	await waitFor(() =>
		expect(background()).toHaveAccessibleDescription(EMPTY_COLOR_MESSAGE)
	);

	await user.type(background(), '#FFFFFF');

	await waitFor(() => expect(background()).toHaveAccessibleDescription(''));
	expect(background()).toBeValid();
	expect(foreground(1)).toHaveAccessibleDescription(EMPTY_COLOR_MESSAGE);
});

it('submits once with the background trimmed', async () => {
	const { user } = renderForm();

	await user.type(background(), '  #FFFFFF  ');
	await user.type(foreground(1), '#000000');
	await user.click(submitButton());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit).toHaveBeenCalledWith({
		backgroundColor: '#FFFFFF',
		foregroundColors: ['#000000'],
	});
});

it('blocks submission while a foreground entry is left empty', async () => {
	const { user } = renderForm();

	await user.type(background(), '#FFFFFF');
	await user.type(foreground(1), '#000000');
	await user.click(
		screen.getByRole('button', { name: 'Add foreground color' })
	);
	await user.click(submitButton());

	await waitFor(() =>
		expect(foreground(2)).toHaveAccessibleDescription(EMPTY_COLOR_MESSAGE)
	);
	expect(onSubmit).not.toHaveBeenCalled();
});

it('disables the control and reads Sending... while in flight', async () => {
	let release: (result: SubmitResult) => void = () => {};
	onSubmit.mockReturnValue(
		new Promise<SubmitResult>(resolve => {
			release = resolve;
		})
	);

	const { user } = renderForm();

	await user.type(background(), '#FFFFFF');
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
	const failure = 'Failed to send colors to backend: HTTP error! status: 500';
	onSubmit.mockResolvedValue({ success: false, error: failure });

	const { user } = renderForm();

	await user.type(background(), '#FFFFFF');
	await user.type(foreground(1), '#000000');
	await user.click(submitButton());

	const formLevelAlert = await screen.findByRole('alert', {
		name: 'Submission error',
	});
	expect(formLevelAlert).toHaveTextContent(failure);

	expect(background()).not.toHaveAccessibleDescription(failure);
	expect(foreground(1)).not.toHaveAccessibleDescription(failure);
	expect(background()).toBeValid();
	expect(foreground(1)).toBeValid();
	expect(formLevelAlert).not.toContainElement(background());
	expect(formLevelAlert).not.toContainElement(foreground(1));
});

it('surfaces a rejected onSubmit rather than swallowing it', async () => {
	onSubmit.mockRejectedValue(new Error('network down'));

	const { user } = renderForm();

	await user.type(background(), '#FFFFFF');
	await user.type(foreground(1), '#000000');
	await user.click(submitButton());

	const formLevelAlert = await screen.findByRole('alert', {
		name: 'Submission error',
	});
	expect(formLevelAlert).toHaveTextContent('Submission failed: network down');
	expect(background()).toBeValid();
});

it('clears a previous submission failure on the next attempt', async () => {
	onSubmit.mockResolvedValueOnce({
		success: false,
		error: 'server exploded',
	});

	const { user } = renderForm();

	await user.type(background(), '#FFFFFF');
	await user.type(foreground(1), '#000000');
	await user.click(submitButton());

	await screen.findByRole('alert', { name: 'Submission error' });

	onSubmit.mockResolvedValue({ success: true });
	await user.click(submitButton());

	await waitFor(() =>
		expect(
			screen.queryByRole('alert', { name: 'Submission error' })
		).not.toBeInTheDocument()
	);
});
