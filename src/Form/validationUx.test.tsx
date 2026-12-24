import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Form from './index';
import type { ColorFormValues, SubmitResult } from './index';
import type { ColorError } from '../api/types';

const onSubmit = vi.fn<(values: ColorFormValues) => Promise<SubmitResult>>();

let submitted: ColorFormValues | null = null;

beforeEach(() => {
	submitted = null;
	onSubmit.mockReset();
	onSubmit.mockImplementation(async values => {
		submitted = values;
		return { success: true };
	});
	vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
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

const foreground = (position: number) =>
	screen.getByRole('textbox', { name: `Foreground color ${position}` });

const background = () =>
	screen.getByRole('textbox', { name: 'Background color' });

const submit = () =>
	screen.getByRole('button', { name: 'Create Transparent Colors' });

const foregroundAlert = () =>
	screen.getByRole('alert', { name: 'Foreground color errors' });

const backgroundAlert = () =>
	screen.getByRole('alert', { name: 'Background color errors' });

async function chooseNamed(user: UserEvent) {
	await user.click(screen.getByRole('combobox'));
	await user.click(await screen.findByRole('option', { name: 'Named' }));
}

async function addForegrounds(user: UserEvent, count: number) {
	for (let added = 1; added < count; added += 1) {
		await user.click(
			screen.getByRole('button', { name: 'Add foreground color' })
		);
	}
}

async function fill(user: UserEvent, values: string[]) {
	await chooseNamed(user);
	await addForegrounds(user, values.length);
	await user.type(background(), 'white');

	for (const [position, value] of values.entries()) {
		await user.type(foreground(position + 1), value);
	}
}

function failWith(errors: ColorError[]) {
	onSubmit.mockImplementation(async values => {
		submitted = values;
		return {
			success: false,
			error: 'ignored prose',
			errors,
		};
	});
}

function idOf(position: number) {
	const entry = submitted?.foregroundColors[position];

	if (!entry) {
		throw new Error(`no submitted foreground entry at ${position}`);
	}

	return entry.id;
}

it('numbers each foreground input in its accessible name', async () => {
	const { user } = renderForm();

	await addForegrounds(user, 3);

	expect(foreground(1)).toBeInTheDocument();
	expect(foreground(2)).toBeInTheDocument();
	expect(foreground(3)).toBeInTheDocument();
	expect(
		screen.getByRole('textbox', { name: 'Background color' })
	).toBeInTheDocument();
	expect(
		screen.queryByRole('textbox', { name: /Background color 1/ })
	).not.toBeInTheDocument();
});

it('names the failing input by number on the foreground card', async () => {
	const { user } = renderForm();

	await fill(user, ['red', 'burgundy']);
	await user.click(submit());
	await waitFor(() => expect(submitted).not.toBeNull());

	failWith([
		{
			field: 'foregroundColor',
			id: idOf(1),
			index: 1,
			message: 'Invalid foregroundColor format: burgundy',
		},
	]);
	await user.click(submit());

	const alert = await screen.findByRole('alert', {
		name: 'Foreground color errors',
	});
	expect(alert).toHaveTextContent(
		'Foreground color 2: Invalid foregroundColor format: burgundy'
	);
	expect(alert).not.toHaveTextContent('Foreground color 1:');
});

it('names every failing foreground in one submission', async () => {
	const { user } = renderForm();

	await fill(user, ['red', 'burgundy', 'blue', 'notacolour']);
	await user.click(submit());
	await waitFor(() => expect(submitted).not.toBeNull());

	failWith([
		{
			field: 'foregroundColor',
			id: idOf(1),
			index: 1,
			message: 'Invalid foregroundColor format: burgundy',
		},
		{
			field: 'foregroundColor',
			id: idOf(3),
			index: 3,
			message: 'Invalid foregroundColor format: notacolour',
		},
	]);
	await user.click(submit());

	const alert = await screen.findByRole('alert', {
		name: 'Foreground color errors',
	});
	const lines = within(alert).getAllByRole('listitem');

	expect(lines.map(line => line.textContent)).toEqual([
		'Foreground color 2: Invalid foregroundColor format: burgundy',
		'Foreground color 4: Invalid foregroundColor format: notacolour',
	]);
	expect(foreground(2)).toBeInvalid();
	expect(foreground(4)).toBeInvalid();
	expect(foreground(1)).toBeValid();
	expect(foreground(3)).toBeValid();
});

it('matches errors by id when they arrive out of positional order', async () => {
	const { user } = renderForm();

	await fill(user, ['red', 'burgundy', 'notacolour']);
	await user.click(submit());
	await waitFor(() => expect(submitted).not.toBeNull());

	failWith([
		{
			field: 'foregroundColor',
			id: idOf(2),
			index: 2,
			message: 'third entry failed',
		},
		{
			field: 'foregroundColor',
			id: idOf(1),
			index: 1,
			message: 'second entry failed',
		},
	]);
	await user.click(submit());

	const alert = await screen.findByRole('alert', {
		name: 'Foreground color errors',
	});

	expect(alert).toHaveTextContent('Foreground color 3: third entry failed');
	expect(alert).toHaveTextContent('Foreground color 2: second entry failed');
	expect(alert).not.toHaveTextContent('Foreground color 1');
});

it('prefers id over a contradictory index', async () => {
	const { user } = renderForm();

	await fill(user, ['red', 'burgundy', 'blue']);
	await user.click(submit());
	await waitFor(() => expect(submitted).not.toBeNull());

	failWith([
		{
			field: 'foregroundColor',
			id: idOf(1),
			index: 0,
			message: 'belongs to the second input',
		},
	]);
	await user.click(submit());

	const alert = await screen.findByRole('alert', {
		name: 'Foreground color errors',
	});

	expect(alert).toHaveTextContent(
		'Foreground color 2: belongs to the second input'
	);
	expect(foreground(2)).toBeInvalid();
	expect(foreground(1)).toBeValid();
});

it('falls back to index when no id is supplied', async () => {
	const { user } = renderForm();

	await fill(user, ['red', 'burgundy']);
	await user.click(submit());
	await waitFor(() => expect(submitted).not.toBeNull());

	failWith([
		{
			field: 'foregroundColor',
			index: 1,
			message: 'positional only',
		},
	]);
	await user.click(submit());

	const alert = await screen.findByRole('alert', {
		name: 'Foreground color errors',
	});

	expect(alert).toHaveTextContent('Foreground color 2: positional only');
});

it('keeps an error with its input when an earlier input is removed', async () => {
	const { user } = renderForm();

	await fill(user, ['red', 'blue', 'notacolour']);
	await user.click(submit());
	await waitFor(() => expect(submitted).not.toBeNull());

	failWith([
		{
			field: 'foregroundColor',
			id: idOf(2),
			index: 2,
			message: 'the third colour failed',
		},
	]);
	await user.click(submit());

	await waitFor(() =>
		expect(foregroundAlert()).toHaveTextContent(
			'Foreground color 3: the third colour failed'
		)
	);
	expect(foreground(3)).toBeInvalid();

	await user.click(
		screen.getByRole('button', { name: 'Remove Foreground color 1' })
	);

	await waitFor(() => expect(foreground(2)).toHaveValue('notacolour'));
	expect(foregroundAlert()).toHaveTextContent(
		'Foreground color 2: the third colour failed'
	);
	expect(foreground(2)).toBeInvalid();
	expect(foreground(1)).toBeValid();
});

it('shows background and foreground errors on their own cards at once', async () => {
	const { user } = renderForm();

	await fill(user, ['red', 'burgundy']);
	await user.click(submit());
	await waitFor(() => expect(submitted).not.toBeNull());

	failWith([
		{
			field: 'backgroundColor',
			message: 'Invalid backgroundColor format: chartreusey',
		},
		{
			field: 'foregroundColor',
			id: idOf(1),
			index: 1,
			message: 'Invalid foregroundColor format: burgundy',
		},
	]);
	await user.click(submit());

	await waitFor(() =>
		expect(backgroundAlert()).toHaveTextContent(
			'Invalid backgroundColor format: chartreusey'
		)
	);
	expect(foregroundAlert()).toHaveTextContent('Foreground color 2:');
	expect(backgroundAlert()).not.toHaveTextContent('Foreground color');
	expect(background()).toBeInvalid();
	expect(
		screen.queryByRole('alert', { name: 'Submission error' })
	).not.toBeInTheDocument();
});

it('clears a card error once its own input is edited', async () => {
	const { user } = renderForm();

	await fill(user, ['red', 'burgundy']);
	await user.click(submit());
	await waitFor(() => expect(submitted).not.toBeNull());

	failWith([
		{
			field: 'foregroundColor',
			id: idOf(1),
			index: 1,
			message: 'Invalid foregroundColor format: burgundy',
		},
	]);
	await user.click(submit());
	await waitFor(() => expect(foregroundAlert()).toBeInTheDocument());

	await user.type(foreground(2), 'x');

	await waitFor(() =>
		expect(
			screen.queryByRole('alert', { name: 'Foreground color errors' })
		).not.toBeInTheDocument()
	);
});

it('keeps a network failure in the form-level alert', async () => {
	const { user } = renderForm();

	await fill(user, ['red']);
	await user.click(submit());
	await waitFor(() => expect(submitted).not.toBeNull());

	onSubmit.mockResolvedValue({
		success: false,
		error: 'Failed to send colors to backend: network down',
	});
	await user.click(submit());

	const alert = await screen.findByRole('alert', {
		name: 'Submission error',
	});
	expect(alert).toHaveTextContent('network down');
	expect(
		screen.queryByRole('alert', { name: 'Foreground color errors' })
	).not.toBeInTheDocument();
	expect(
		screen.queryByRole('alert', { name: 'Background color errors' })
	).not.toBeInTheDocument();
	expect(foreground(1)).toBeValid();
});

it('keeps an unattributable error in the form-level alert', async () => {
	const { user } = renderForm();

	await fill(user, ['red']);
	await user.click(submit());
	await waitFor(() => expect(submitted).not.toBeNull());

	failWith([
		{
			field: 'foregroundColor',
			id: 'an-id-that-is-not-rendered',
			message: 'orphaned failure',
		},
	]);
	await user.click(submit());

	const alert = await screen.findByRole('alert', {
		name: 'Submission error',
	});
	expect(alert).toHaveTextContent('orphaned failure');
	expect(
		screen.queryByRole('alert', { name: 'Foreground color errors' })
	).not.toBeInTheDocument();
});

it('sends a stable id per foreground entry', async () => {
	const { user } = renderForm();

	await fill(user, ['red', 'blue']);
	await user.click(submit());

	await waitFor(() => expect(submitted).not.toBeNull());

	const entries = submitted?.foregroundColors ?? [];
	const ids = entries.map(entry => entry.id);

	expect(entries.map(entry => entry.value)).toEqual(['red', 'blue']);
	expect(new Set(ids).size).toBe(2);
	for (const id of ids) {
		expect(id).toBeTruthy();
	}
});

it('renders the number visibly, leading each foreground input', async () => {
	const { user } = renderForm();

	await addForegrounds(user, 3);

	for (const position of [1, 2, 3]) {
		const marker = screen.getByText(String(position));

		expect(marker).toBeVisible();
		expect(marker).toHaveAttribute('aria-hidden', 'true');
	}
});

it('announces each foreground number exactly once', async () => {
	const { user } = renderForm();

	await addForegrounds(user, 2);

	expect(foreground(1)).toHaveAccessibleName('Foreground color 1');
	expect(foreground(2)).toHaveAccessibleName('Foreground color 2');
	expect(background()).toHaveAccessibleName('Background color');
});

it('focuses the input when its number is clicked', async () => {
	const { user } = renderForm();

	await addForegrounds(user, 2);
	await user.click(screen.getByText('2'));

	expect(foreground(2)).toHaveFocus();
});
