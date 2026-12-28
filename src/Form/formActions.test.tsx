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

const singleFieldName = (colorName: string) => (name: string) =>
	name === colorName || name === `${colorName} hex`;

const foreground = (position: number) =>
	screen.getByRole('textbox', {
		name: singleFieldName(`Color ${position}`),
	});

const background = () =>
	screen.getByRole('textbox', { name: singleFieldName('Color') });

const addButton = () =>
	screen.getByRole('button', { name: 'Add foreground color' });

const clearButton = () =>
	screen.getByRole('button', { name: 'Clear the form' });

const errorSummary = () =>
	screen
		.getByRole('heading', { name: 'There is a problem' })
		.closest('[tabindex="-1"]') as HTMLElement;

const submitButton = () =>
	screen.getByRole('button', { name: 'Create Transparent Colors' });

const formatControl = () => screen.getByRole('combobox');

async function chooseNamed(user: UserEvent) {
	await user.click(formatControl());
	await user.click(await screen.findByRole('option', { name: 'Named' }));
}

it('puts the add button one forward tab from the last foreground input', async () => {
	const { user } = renderForm();

	foreground(1).focus();
	expect(foreground(1)).toHaveFocus();

	await user.tab();

	expect(addButton()).toHaveFocus();
});

it('reaches the add button forwards from the last of several inputs', async () => {
	const { user } = renderForm();

	await user.click(addButton());
	await user.click(addButton());

	foreground(3).focus();
	await user.tab();

	expect(
		screen.getByRole('button', { name: 'Remove Color 3' })
	).toHaveFocus();

	await user.tab();

	expect(addButton()).toHaveFocus();
});

it('orders the controls add, submit, then clear', async () => {
	renderForm();

	const order = screen
		.getAllByRole('button')
		.filter(button =>
			[
				'Add foreground color',
				'Create Transparent Colors',
				'Clear the form',
			].includes(button.textContent?.trim() ?? '')
		)
		.map(button => button.textContent?.trim());

	expect(order).toEqual([
		'Add foreground color',
		'Create Transparent Colors',
		'Clear the form',
	]);
});

it('renders the add button after the foreground inputs, not above them', async () => {
	renderForm();

	const position = foreground(1).compareDocumentPosition(addButton());

	expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('appends a row numbered next in sequence', async () => {
	const { user } = renderForm();

	await user.click(addButton());

	expect(foreground(2)).toBeInTheDocument();
	expect(foreground(2)).toHaveValue('');

	await user.click(addButton());

	expect(foreground(3)).toBeInTheDocument();
});

it('clears the colours and the extra rows, returning the format to hex', async () => {
	const { user } = renderForm();

	await chooseNamed(user);
	await user.click(addButton());
	await user.type(background(), 'white');
	await user.type(foreground(1), 'red');
	await user.type(foreground(2), 'blue');

	await user.click(clearButton());

	await waitFor(() => expect(background()).toHaveValue(''));
	expect(foreground(1)).toHaveValue('');
	expect(
		screen.queryByRole('textbox', { name: 'Color 2' })
	).not.toBeInTheDocument();
	expect(formatControl()).toHaveTextContent('Hex');
});

it('leaves exactly one foreground row after clearing', async () => {
	const { user } = renderForm();

	await user.click(addButton());
	await user.click(addButton());
	await user.click(clearButton());

	await waitFor(() =>
		expect(
			screen.queryByRole('textbox', { name: 'Color 2' })
		).not.toBeInTheDocument()
	);
	expect(foreground(1)).toBeInTheDocument();
	expect(
		screen.queryByRole('button', { name: 'Remove Color 1' })
	).not.toBeInTheDocument();
});

it('keeps numbering 1-based for rows added after a clear', async () => {
	const { user } = renderForm();

	await user.click(addButton());
	await user.click(clearButton());
	await waitFor(() =>
		expect(
			screen.queryByRole('textbox', { name: 'Color 2' })
		).not.toBeInTheDocument()
	);

	await user.click(addButton());

	expect(foreground(1)).toBeInTheDocument();
	expect(foreground(2)).toBeInTheDocument();
});

it('clears validation errors raised by a failed submission', async () => {
	const { user } = renderForm();

	await user.click(submitButton());

	await waitFor(() =>
		expect(background()).toHaveAccessibleDescription(
			'Please enter a color value!'
		)
	);

	await user.click(clearButton());

	await waitFor(() => expect(background()).toHaveAccessibleDescription(''));
	expect(background()).toBeValid();
	expect(foreground(1)).toBeValid();
});

it('clears a submission error', async () => {
	const { user } = renderForm();

	onSubmit.mockResolvedValue({
		success: false,
		error: 'Failed to send colors to backend: network down',
	});

	await chooseNamed(user);
	await user.type(background(), 'white');
	await user.type(foreground(1), 'red');
	await user.click(submitButton());

	await waitFor(() => errorSummary());

	await user.click(clearButton());

	await waitFor(() =>
		expect(
			screen.queryByRole('heading', { name: 'There is a problem' })
		).not.toBeInTheDocument()
	);
});

it('neither adding nor clearing submits the form', async () => {
	const { user } = renderForm();

	await chooseNamed(user);
	await user.type(background(), 'white');
	await user.type(foreground(1), 'red');

	await user.click(addButton());
	await user.click(clearButton());

	expect(onSubmit).not.toHaveBeenCalled();
});
