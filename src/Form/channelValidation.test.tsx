import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Form from './index';
import type { ColorFormValues, SubmitResult } from './index';
import type { ColorError } from '../api/types';

const onSubmit = vi.fn<(values: ColorFormValues) => Promise<SubmitResult>>();

beforeEach(() => {
	onSubmit.mockReset();
	onSubmit.mockResolvedValue({ success: true });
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

const channel = (colorName: string, label: string, glyph: string) =>
	screen.getByLabelText(`${colorName} channel ${label} ${glyph}`);

const submit = () =>
	screen.getByRole('button', { name: 'Create Transparent Colors' });

const summaryHeading = () =>
	screen.getByRole('heading', { level: 2, name: 'There is a problem' });

const summary = () =>
	summaryHeading().closest('[tabindex="-1"]') as HTMLElement;

const noSummary = () =>
	screen.queryByRole('heading', { name: 'There is a problem' });

const warningIconFor = (input: HTMLElement) =>
	input.closest('[role="group"]')?.querySelector('svg') ?? null;

const entry = (name: string) => screen.getByRole('link', { name });

async function chooseFormat(user: UserEvent, label: string) {
	await user.click(screen.getByRole('combobox'));
	await user.click(await screen.findByRole('option', { name: label }));
}

function failWith(errors: ColorError[]) {
	onSubmit.mockResolvedValue({ success: false, error: 'rejected', errors });
}

it('keeps the other faulting channel when one is fixed', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.type(channel('Color', 'green', 'G'), '128');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(entry("Color: 'red' and 'blue' are required")).toBeInTheDocument();

	await user.type(channel('Color', 'red', 'R'), '255');

	await waitFor(() =>
		expect(entry("Color: 'blue' is required")).toBeInTheDocument()
	);

	const blue = channel('Color', 'blue', 'B');

	expect(blue).toBeInvalid();
	expect(blue).toHaveAccessibleDescription("'blue' is required");
	expect(warningIconFor(blue)).not.toBeNull();

	const red = channel('Color', 'red', 'R');

	expect(red).toBeValid();
	expect(red).toHaveAccessibleDescription('');
	expect(warningIconFor(red)).toBeNull();
});

it('keeps the other API finding when one channel is edited', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	for (const name of ['Color', 'Color 1']) {
		await user.type(channel(name, 'red', 'R'), '1');
		await user.type(channel(name, 'green', 'G'), '2');
		await user.type(channel(name, 'blue', 'B'), '3');
	}

	failWith([
		{ field: 'backgroundColor', channel: 'g', message: 'green is bad' },
		{ field: 'backgroundColor', channel: 'b', message: 'blue is bad' },
	]);
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(entry('Color: green is bad')).toBeInTheDocument();
	expect(entry('Color: blue is bad')).toBeInTheDocument();

	await user.type(channel('Color', 'green', 'G'), '9');

	await waitFor(() =>
		expect(
			screen.queryByRole('link', { name: 'Color: green is bad' })
		).not.toBeInTheDocument()
	);
	expect(entry('Color: blue is bad')).toBeInTheDocument();
	expect(channel('Color', 'blue', 'B')).toBeInvalid();
	expect(channel('Color', 'green', 'G')).toBeValid();
});

it('leaves a faulting channel untouched by an edit to an unrelated one', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.type(channel('Color', 'red', 'R'), '255');
	await user.type(channel('Color', 'blue', 'B'), '255');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());

	await user.type(channel('Color', 'red', 'R'), '0');

	const green = channel('Color', 'green', 'G');

	expect(green).toBeInvalid();
	expect(green).toHaveAccessibleDescription("'green' is required");
	expect(warningIconFor(green)).not.toBeNull();
	expect(entry("Color: 'green' is required")).toBeInTheDocument();
});

it('says nothing at all before a submit is attempted', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');

	await user.type(channel('Color', 'red', 'R'), '255');
	await user.tab();
	await user.tab();
	await user.type(channel('Color 1', 'green', 'G'), '128');
	await user.tab();

	expect(noSummary()).not.toBeInTheDocument();
	expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
	expect(channel('Color', 'blue', 'B')).toHaveAccessibleDescription('');
	expect(warningIconFor(channel('Color', 'blue', 'B'))).toBeNull();
});

it('faults a channel containing a space, and only that channel', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.type(channel('Color', 'red', 'R'), 'Hello World');
	await user.type(channel('Color', 'green', 'G'), '128');
	await user.type(channel('Color', 'blue', 'B'), '255');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(entry("Color: 'red' cannot contain a space")).toBeInTheDocument();

	const red = channel('Color', 'red', 'R');

	expect(red).toBeInvalid();
	expect(warningIconFor(red)).not.toBeNull();
	expect(channel('Color', 'green', 'G')).toBeValid();
	expect(channel('Color', 'blue', 'B')).toBeValid();
	expect(onSubmit).not.toHaveBeenCalled();
});

it('names both channels when two contain spaces', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.type(channel('Color', 'red', 'R'), 'Hello World');
	await user.type(channel('Color', 'green', 'G'), '128');
	await user.type(channel('Color', 'blue', 'B'), 'a b');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(
		entry("Color: 'red' and 'blue' cannot contain a space")
	).toBeInTheDocument();
});

it('faults a space in the single-channel hex field', async () => {
	const { user } = renderForm();

	await user.type(screen.getByLabelText('Color hex'), 'Hello World');
	await user.type(screen.getByLabelText('Color 1 hex'), 'ff0000');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(summary()).toHaveTextContent(
		'Color: A color value cannot contain a space'
	);
	expect(screen.getByLabelText('Color hex')).toBeInvalid();
	expect(onSubmit).not.toHaveBeenCalled();
});

it('defaults the format to hex, so no format problem can arise', async () => {
	const { user } = renderForm();

	expect(screen.getByRole('combobox')).toHaveTextContent('Hex');

	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(summary()).not.toHaveTextContent('Please choose a color format!');
	expect(
		within(summary())
			.getAllByRole('listitem')
			.map(item => item.textContent)
	).toEqual([
		'Color: Please enter a color value!',
		'Color 1: Please enter a color value!',
	]);
});

it('sends a bogus named keyword to the API instead of rejecting it', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Named');
	await user.type(screen.getByLabelText('Color'), 'burgundyish');
	await user.type(screen.getByLabelText('Color 1'), 'greenish');
	await user.click(submit());

	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
	expect(onSubmit).toHaveBeenCalledWith({
		colorFormat: 'named',
		backgroundColor: 'burgundyish',
		foregroundColors: [{ id: expect.any(String), value: 'greenish' }],
	});
	expect(noSummary()).not.toBeInTheDocument();
});

it('clears everything on a format change, both faults included', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.type(channel('Color', 'green', 'G'), '128');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(entry("Color: 'red' and 'blue' are required")).toBeInTheDocument();

	await chooseFormat(user, 'OKLCH');

	expect(noSummary()).not.toBeInTheDocument();
	expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
	expect(channel('Color', 'lightness', 'L')).toHaveValue('');
});

it('drops a colour entry once its last faulting channel is fixed', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.type(channel('Color', 'green', 'G'), '128');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());

	await user.type(channel('Color', 'red', 'R'), '255');
	await user.type(channel('Color', 'blue', 'B'), '255');

	await waitFor(() =>
		expect(
			screen.queryByRole('link', { name: /^Color: / })
		).not.toBeInTheDocument()
	);
	expect(channel('Color', 'green', 'G')).toBeValid();
});
