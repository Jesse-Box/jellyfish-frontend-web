import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Form from './index';
import type { ColorFormValues, SubmitResult } from './index';
import type { ColorError } from '../api/types';

const onSubmit = vi.fn<(values: ColorFormValues) => Promise<SubmitResult>>();

const PAGE_TITLE = 'Jellyfish Frontend';

beforeEach(() => {
	document.title = PAGE_TITLE;
	onSubmit.mockReset();
	onSubmit.mockResolvedValue({ success: true });
	vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
});

afterEach(() => {
	vi.unstubAllGlobals();
	document.title = PAGE_TITLE;
});

function renderForm() {
	return {
		user: userEvent.setup(),
		...render(<Form onSubmit={onSubmit} />),
	};
}

const summaryHeading = () =>
	screen.getByRole('heading', { level: 2, name: 'There is a problem' });

const summary = () =>
	summaryHeading().closest('[tabindex="-1"]') as HTMLElement;

const entry = (name: string) => screen.getByRole('link', { name });

const submit = () =>
	screen.getByRole('button', { name: 'Create Transparent Colors' });

const addButton = () =>
	screen.getByRole('button', { name: 'Add foreground color' });

const channel = (colorName: string, label: string, glyph: string) =>
	screen.getByLabelText(`${colorName} channel ${label} ${glyph}`);

async function chooseFormat(user: UserEvent, label: string) {
	await user.click(screen.getByRole('combobox'));
	await user.click(await screen.findByRole('option', { name: label }));
}

async function addForegrounds(user: UserEvent, count: number) {
	for (let added = 1; added < count; added += 1) {
		await user.click(addButton());
	}
}

function failWith(errors: ColorError[]) {
	onSubmit.mockResolvedValue({ success: false, error: 'rejected', errors });
}

it('announces a failed submit by moving focus, the only mechanism left', async () => {
	const { user } = renderForm();

	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());

	const root = summary();

	expect(root).toHaveFocus();
	expect(document.body).not.toHaveFocus();
	expect(root).toContainElement(summaryHeading());
	expect(within(root).getByRole('list')).toBeInTheDocument();
	expect(root.querySelectorAll('[role="alert"]')).toHaveLength(0);
});

it('announces a client failure and an API failure the same way', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Named');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	const clientEntry = entry('Color 1: Please enter a color value!');

	expect(within(summary()).getByRole('list')).toContainElement(
		clientEntry.closest('li')
	);

	await user.type(screen.getByLabelText('Color'), 'white');
	await user.type(screen.getByLabelText('Color 1'), 'burgundy');
	failWith([
		{
			field: 'foregroundColor',
			index: 0,
			message: 'Invalid foregroundColor format: burgundy',
		},
	]);
	await user.click(submit());

	const apiEntry = await screen.findByRole('link', {
		name: 'Color 1: Invalid foregroundColor format: burgundy',
	});

	expect(within(summary()).getByRole('list')).toContainElement(
		apiEntry.closest('li')
	);
	expect(apiEntry.tagName).toBe(clientEntry.tagName);
});

it('links the format problem to the format selector', async () => {
	const { user } = renderForm();

	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	const link = entry('Please choose a color format!');

	expect(link).toHaveAttribute('href', '#colorFormat');
	expect(document.getElementById('colorFormat')).toBe(
		screen.getByRole('combobox')
	);
});

it('links a background problem to its field and focuses it', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	const link = entry('Color: Please enter a color value!');
	const href = link.getAttribute('href') ?? '';
	const target = document.getElementById(href.slice(1));

	expect(target).toBe(channel('Color', 'red', 'R'));

	target?.focus();
	expect(channel('Color', 'red', 'R')).toHaveFocus();
});

it('links a foreground problem to its own field', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 2);
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	const link = entry('Color 2: Please enter a color value!');
	const href = link.getAttribute('href') ?? '';

	expect(document.getElementById(href.slice(1))).toBe(
		channel('Color 2', 'red', 'R')
	);
});

it('links to the faulting channel rather than the first one', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.type(channel('Color', 'red', 'R'), '255');
	await user.type(channel('Color', 'green', 'G'), '255');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	const link = screen.getByRole('link', { name: /^Color: / });
	const href = link.getAttribute('href') ?? '';

	expect(document.getElementById(href.slice(1))).toBe(
		channel('Color', 'blue', 'B')
	);
	expect(document.getElementById(href.slice(1))).not.toBe(
		channel('Color', 'red', 'R')
	);
});

it('renders an unmappable API error as text with no link', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Named');
	await user.type(screen.getByLabelText('Color'), 'white');
	await user.type(screen.getByLabelText('Color 1'), 'red');

	onSubmit.mockResolvedValue({
		success: false,
		error: 'Failed to send colors to backend: network down',
	});
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(summary()).toHaveTextContent('network down');
	expect(
		screen.queryByRole('link', { name: /network down/ })
	).not.toBeInTheDocument();
});

it('shows an API message inline beside its own colour, not only in the summary', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Named');
	await addForegrounds(user, 2);
	await user.type(screen.getByLabelText('Color'), 'white');
	await user.type(screen.getByLabelText('Color 1'), 'red');
	await user.type(screen.getByLabelText('Color 2'), 'burgundy');

	failWith([
		{
			field: 'foregroundColor',
			index: 1,
			message: 'Invalid foregroundColor format: burgundy',
		},
	]);
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());

	expect(screen.getByLabelText('Color 2')).toHaveAccessibleDescription(
		'Invalid foregroundColor format: burgundy'
	);
	expect(screen.getByLabelText('Color 1')).toHaveAccessibleDescription('');
});

it('carries the same message string inline and in the summary', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Named');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(entry('Color 1: Please enter a color value!')).toBeInTheDocument();
	expect(screen.getByLabelText('Color 1')).toHaveAccessibleDescription(
		'Please enter a color value!'
	);

	await user.type(screen.getByLabelText('Color'), 'white');
	await user.type(screen.getByLabelText('Color 1'), 'burgundy');
	failWith([
		{
			field: 'foregroundColor',
			index: 0,
			message: 'Invalid foregroundColor format: burgundy',
		},
	]);
	await user.click(submit());

	await screen.findByRole('link', {
		name: 'Color 1: Invalid foregroundColor format: burgundy',
	});
	expect(screen.getByLabelText('Color 1')).toHaveAccessibleDescription(
		'Invalid foregroundColor format: burgundy'
	);
});

it('lists problems in form order', async () => {
	const { user } = renderForm();

	await addForegrounds(user, 3);
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());

	const items = within(summary())
		.getAllByRole('listitem')
		.map(item => item.textContent);

	expect(items).toEqual([
		'Please choose a color format!',
		'Color: Please enter a color value!',
		'Color 1: Please enter a color value!',
		'Color 2: Please enter a color value!',
		'Color 3: Please enter a color value!',
	]);
});

it('keeps the live region absent, because it double-announced', async () => {
	const { user } = renderForm();

	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());

	const root = summary();

	expect(root).not.toHaveAttribute('role', 'alert');
	expect(root).toHaveAttribute('tabindex', '-1');
	expect(root.querySelectorAll('[role="alert"]')).toHaveLength(0);
	expect(within(root).queryAllByRole('alert')).toHaveLength(0);
});

it('keeps the heading a real level two heading', async () => {
	const { user } = renderForm();

	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(summaryHeading().tagName).toBe('H2');
	expect(summary()).not.toHaveAttribute('aria-label');
});

it('resets the colour list entry point when focus moves to the summary', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 3);

	const headings = () =>
		screen
			.getAllByRole('heading', { level: 3 })
			.slice(1)
			.map(item => item.getAttribute('tabindex'))
			.join(' ');

	screen.getByRole('heading', { level: 3, name: 'Color 3' }).focus();
	await waitFor(() => expect(headings()).toBe('-1 -1 0'));

	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(summary()).toHaveFocus();
	await waitFor(() => expect(headings()).toBe('0 -1 -1'));
});

it('prefixes the page title while a summary is shown', async () => {
	const { user } = renderForm();

	expect(document.title).toBe(PAGE_TITLE);

	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(document.title).toBe(`Error: ${PAGE_TITLE}`);
});

it('changes nothing at all on a successful submit', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Named');
	await user.type(screen.getByLabelText('Color'), 'white');
	await user.type(screen.getByLabelText('Color 1'), 'red');

	await user.click(submit());
	await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));

	expect(
		screen.queryByRole('heading', { name: 'There is a problem' })
	).not.toBeInTheDocument();
	expect(document.title).toBe(PAGE_TITLE);
	expect(submit()).toHaveFocus();
	expect(screen.getByLabelText('Color 1')).toHaveAccessibleDescription('');
});

it('shows no summary before any submit attempt', async () => {
	const { user } = renderForm();

	expect(
		screen.queryByRole('heading', { name: 'There is a problem' })
	).not.toBeInTheDocument();

	await chooseFormat(user, 'RGB');
	await user.type(channel('Color', 'red', 'R'), '255');

	expect(
		screen.queryByRole('heading', { name: 'There is a problem' })
	).not.toBeInTheDocument();
	expect(document.title).toBe(PAGE_TITLE);
});

it('shows a summary even when only one thing is wrong', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Named');
	await user.type(screen.getByLabelText('Color'), 'white');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(within(summary()).getAllByRole('listitem')).toHaveLength(1);
});

const warningIconFor = (input: HTMLElement) =>
	input.closest('[role="group"]')?.querySelector('svg') ?? null;

it('puts the warning icon on the faulting channel alone', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.type(channel('Color', 'red', 'R'), '255');
	await user.type(channel('Color', 'blue', 'B'), '255');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());

	expect(channel('Color', 'green', 'G')).toBeInvalid();
	expect(warningIconFor(channel('Color', 'green', 'G'))).not.toBeNull();

	expect(channel('Color', 'red', 'R')).toBeValid();
	expect(warningIconFor(channel('Color', 'red', 'R'))).toBeNull();
	expect(channel('Color', 'blue', 'B')).toBeValid();
	expect(warningIconFor(channel('Color', 'blue', 'B'))).toBeNull();
});

it('leaves no per-colour triangle behind', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.type(channel('Color', 'red', 'R'), '255');
	await user.type(channel('Color', 'blue', 'B'), '255');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());

	const section = summaryHeading().closest('form') as HTMLElement;
	const backgroundRow = channel('Color', 'green', 'G').closest(
		'[role="group"]'
	)?.parentElement?.parentElement as HTMLElement;

	expect(section).toContainElement(backgroundRow);
	expect(backgroundRow.querySelectorAll('svg')).toHaveLength(1);
});

it('keeps the warning icon silent', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.type(channel('Color', 'red', 'R'), '255');
	await user.type(channel('Color', 'blue', 'B'), '255');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());

	const green = channel('Color', 'green', 'G');
	const icon = warningIconFor(green);

	expect(icon).not.toBeNull();
	expect(icon?.closest('[aria-hidden="true"]')).not.toBeNull();
	expect(green).toHaveAccessibleName('Color channel green G');
	expect(green).toHaveAccessibleDescription("'green' is required");
});

it.each([
	['Named', 'Color 1'],
	['Hex', 'Color 1 hex'],
])('gives the %s branch the same affordance', async (format, label) => {
	const { user } = renderForm();

	await chooseFormat(user, format);
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());

	const input = screen.getByLabelText(label);

	expect(input).toBeInvalid();
	expect(warningIconFor(input)).not.toBeNull();
	expect(
		warningIconFor(input)?.closest('[aria-hidden="true"]')
	).not.toBeNull();
});

it('gives the no-format state the same affordance', async () => {
	const { user } = renderForm();

	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());

	const input = screen.getByLabelText('Color 1');

	expect(input).toBeInvalid();
	expect(warningIconFor(input)).not.toBeNull();
	expect(input).toHaveAccessibleName('Color 1');
});

it('keeps a foreground finding when a later submit fails on the background', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 2);

	for (const name of ['Color', 'Color 1', 'Color 2']) {
		for (const [label, glyph] of [
			['red', 'R'],
			['green', 'G'],
			['blue', 'B'],
		]) {
			await user.type(channel(name, label ?? '', glyph ?? ''), '255');
		}
	}

	failWith([
		{
			field: 'foregroundColor',
			index: 1,
			message: 'Invalid foregroundColor format: nope',
		},
	]);
	await user.click(submit());

	await screen.findByRole('link', {
		name: 'Color 2: Invalid foregroundColor format: nope',
	});

	await user.clear(channel('Color', 'green', 'G'));
	await user.click(submit());

	await waitFor(() =>
		expect(
			screen.getByRole('link', { name: /^Color: / })
		).toBeInTheDocument()
	);

	expect(
		screen.getByRole('link', {
			name: 'Color 2: Invalid foregroundColor format: nope',
		})
	).toBeInTheDocument();
	expect(channel('Color 2', 'red', 'R')).toHaveAccessibleDescription(
		'Invalid foregroundColor format: nope'
	);
});

async function fillRgb(user: UserEvent, names: string[]) {
	for (const name of names) {
		for (const [label, glyph] of [
			['red', 'R'],
			['green', 'G'],
			['blue', 'B'],
		]) {
			await user.type(channel(name, label ?? '', glyph ?? ''), '255');
		}
	}
}

it('clears only the edited colour own backend finding', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 2);
	await fillRgb(user, ['Color', 'Color 1', 'Color 2']);

	failWith([
		{ field: 'foregroundColor', index: 0, message: 'first is wrong' },
		{ field: 'foregroundColor', index: 1, message: 'second is wrong' },
	]);
	await user.click(submit());

	await screen.findByRole('link', { name: 'Color 1: first is wrong' });
	expect(
		screen.getByRole('link', { name: 'Color 2: second is wrong' })
	).toBeInTheDocument();

	await user.type(channel('Color 1', 'red', 'R'), '1');

	await waitFor(() =>
		expect(
			screen.queryByRole('link', { name: 'Color 1: first is wrong' })
		).not.toBeInTheDocument()
	);
	expect(
		screen.getByRole('link', { name: 'Color 2: second is wrong' })
	).toBeInTheDocument();
});

it('clears every backend finding once a submit succeeds', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await fillRgb(user, ['Color', 'Color 1']);

	failWith([
		{ field: 'foregroundColor', index: 0, message: 'first is wrong' },
	]);
	await user.click(submit());

	await screen.findByRole('link', { name: 'Color 1: first is wrong' });

	onSubmit.mockResolvedValue({ success: true });
	await user.click(submit());

	await waitFor(() =>
		expect(
			screen.queryByRole('heading', { name: 'There is a problem' })
		).not.toBeInTheDocument()
	);
	expect(channel('Color 1', 'red', 'R')).toHaveAccessibleDescription('');
	expect(channel('Color 1', 'red', 'R')).toBeValid();
});

it('leaves backend findings in place when no response arrives', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await fillRgb(user, ['Color', 'Color 1']);

	failWith([
		{ field: 'foregroundColor', index: 0, message: 'first is wrong' },
	]);
	await user.click(submit());

	await screen.findByRole('link', { name: 'Color 1: first is wrong' });

	onSubmit.mockRejectedValue(new Error('network down'));
	await user.click(submit());

	await waitFor(() =>
		expect(summary()).toHaveTextContent('Submission failed: network down')
	);
	expect(
		screen.getByRole('link', { name: 'Color 1: first is wrong' })
	).toBeInTheDocument();
	expect(channel('Color 1', 'red', 'R')).toHaveAccessibleDescription(
		'first is wrong'
	);
});

const invalidLabels = () =>
	Array.from(document.querySelectorAll('[aria-invalid="true"]')).map(
		element => element.getAttribute('aria-label')
	);

it('clears a client validation error when the format changes', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Hex');
	await user.type(screen.getByLabelText('Color hex'), 'ffffff');
	await user.type(screen.getByLabelText('Color 1 hex'), 'Hello World');
	await user.click(submit());

	await waitFor(() => expect(summaryHeading()).toBeInTheDocument());
	expect(invalidLabels()).toContain('Color 1 hex');

	await chooseFormat(user, 'OKLCH');

	expect(
		screen.queryByRole('heading', { name: 'There is a problem' })
	).not.toBeInTheDocument();
	expect(invalidLabels()).toEqual([]);
	expect(channel('Color 1', 'lightness', 'L')).toHaveAccessibleDescription(
		''
	);
	expect(warningIconFor(channel('Color 1', 'lightness', 'L'))).toBeNull();
});

it('clears a backend finding when the format changes', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await fillRgb(user, ['Color', 'Color 1']);

	failWith([
		{ field: 'foregroundColor', index: 0, message: 'first is wrong' },
	]);
	await user.click(submit());

	await screen.findByRole('link', { name: 'Color 1: first is wrong' });

	await chooseFormat(user, 'OKLCH');

	expect(
		screen.queryByRole('heading', { name: 'There is a problem' })
	).not.toBeInTheDocument();
	expect(invalidLabels()).toEqual([]);
	expect(channel('Color 1', 'lightness', 'L')).toHaveAccessibleDescription(
		''
	);
});

it('still clears the values themselves when the format changes', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await fillRgb(user, ['Color', 'Color 1']);

	expect(channel('Color 1', 'red', 'R')).toHaveValue('255');

	await chooseFormat(user, 'OKLCH');

	expect(channel('Color', 'lightness', 'L')).toHaveValue('');
	expect(channel('Color 1', 'lightness', 'L')).toHaveValue('');
	expect(channel('Color 1', 'chroma', 'C')).toHaveValue('');
	expect(channel('Color 1', 'hue', 'H')).toHaveValue('');
});

it('clears a network failure on a format change, value-independent though it is', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await fillRgb(user, ['Color', 'Color 1']);

	onSubmit.mockRejectedValue(new Error('network down'));
	await user.click(submit());

	await waitFor(() =>
		expect(summary()).toHaveTextContent('Submission failed: network down')
	);

	await chooseFormat(user, 'OKLCH');

	expect(
		screen.queryByRole('heading', { name: 'There is a problem' })
	).not.toBeInTheDocument();
});
