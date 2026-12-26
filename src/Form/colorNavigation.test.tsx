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

const heading = (name: string) =>
	screen.getByRole('heading', { level: 3, name });

const channel = (colorName: string, label: string, glyph: string) =>
	screen.getByRole('textbox', {
		name: `${colorName} channel ${label} ${glyph}`,
	});

const addButton = () =>
	screen.getByRole('button', { name: 'Add foreground color' });

const submit = () =>
	screen.getByRole('button', { name: 'Create Transparent Colors' });

const clearButton = () =>
	screen.getByRole('button', { name: 'Clear the form' });

const foregroundHeadings = () =>
	screen.getAllByRole('heading', { level: 3 }).slice(1);

async function chooseFormat(user: UserEvent, label: string) {
	await user.click(screen.getByRole('combobox'));
	await user.click(await screen.findByRole('option', { name: label }));
}

async function addForegrounds(user: UserEvent, count: number) {
	for (let added = 1; added < count; added += 1) {
		await user.click(addButton());
	}
}

async function rgbForm(count: number) {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, count);

	return user;
}

async function typedRgbForm(count: number) {
	const user = await rgbForm(count);

	await user.type(channel('Color', 'red', 'R'), '255');
	await user.type(channel('Color 1', 'green', 'G'), '128');

	if (count > 1) {
		await user.type(channel(`Color ${count}`, 'blue', 'B'), '64');
	}

	return user;
}

function colorStops(count: number) {
	return Array.from({ length: count }, (_, index) => {
		const name = `Color ${index + 1}`;

		return [
			channel(name, 'red', 'R'),
			channel(name, 'green', 'G'),
			channel(name, 'blue', 'B'),
			screen.getByRole('button', { name: `Remove ${name}` }),
		];
	}).flat();
}

function forwardSequence(count: number) {
	return [
		screen.getByRole('combobox'),
		channel('Color', 'red', 'R'),
		channel('Color', 'green', 'G'),
		channel('Color', 'blue', 'B'),
		heading('Color 1'),
		...colorStops(count),
		addButton(),
		submit(),
		clearButton(),
	];
}

async function walk(user: UserEvent, sequence: HTMLElement[]) {
	sequence[0]?.focus();
	expect(sequence[0]).toHaveFocus();

	for (const next of sequence.slice(1)) {
		await user.tab();
		expect(next).toHaveFocus();
	}
}

it('costs exactly one extra tab stop at three colours', async () => {
	const user = await typedRgbForm(3);
	const sequence = forwardSequence(3);

	expect(sequence).toHaveLength(20);

	await walk(user, sequence);

	await user.tab();
	expect(document.body).toHaveFocus();
});

it('still costs exactly one extra tab stop at five colours', async () => {
	const user = await typedRgbForm(5);
	const sequence = forwardSequence(5);

	expect(sequence).toHaveLength(28);

	await walk(user, sequence);

	await user.tab();
	expect(document.body).toHaveFocus();
});

it('grows by the inputs only, never by a second heading', async () => {
	const user = await rgbForm(3);

	expect(forwardSequence(3)).toHaveLength(20);
	expect(
		foregroundHeadings().filter(
			item => item.getAttribute('tabindex') === '0'
		)
	).toHaveLength(1);

	await addForegrounds(user, 3);
	await user.click(addButton());
	await user.click(addButton());

	expect(forwardSequence(5)).toHaveLength(28);
	expect(
		foregroundHeadings().filter(
			item => item.getAttribute('tabindex') === '0'
		)
	).toHaveLength(1);
});

it('enters the focused colour inputs on the next Tab', async () => {
	const user = await typedRgbForm(3);

	heading('Color 2').focus();
	await user.tab();

	expect(channel('Color 2', 'red', 'R')).toHaveFocus();
});

it('walks from one colour into the next, skipping its heading', async () => {
	const user = await typedRgbForm(3);

	screen.getByRole('button', { name: 'Remove Color 1' }).focus();
	await user.tab();

	expect(channel('Color 2', 'red', 'R')).toHaveFocus();
	expect(heading('Color 2')).not.toHaveFocus();
});

it('leaves the list from the last colour last control', async () => {
	const user = await rgbForm(3);

	screen.getByRole('button', { name: 'Remove Color 3' }).focus();
	await user.tab();

	expect(addButton()).toHaveFocus();
});

it('moves between colours with the arrow keys without wrapping', async () => {
	const user = await rgbForm(3);

	heading('Color 1').focus();

	await user.keyboard('{ArrowDown}');
	expect(heading('Color 2')).toHaveFocus();

	await user.keyboard('{ArrowDown}');
	expect(heading('Color 3')).toHaveFocus();

	await user.keyboard('{ArrowUp}{ArrowUp}');
	expect(heading('Color 1')).toHaveFocus();

	await user.keyboard('{ArrowUp}');
	expect(heading('Color 1')).toHaveFocus();
});

it('escapes to the add button with ArrowDown from the last colour', async () => {
	const user = await rgbForm(3);

	heading('Color 3').focus();
	await user.keyboard('{ArrowDown}');

	expect(addButton()).toHaveFocus();
	expect(heading('Color 1')).not.toHaveFocus();
});

it('returns from the add button to the last colour with ArrowUp', async () => {
	const user = await rgbForm(3);

	heading('Color 3').focus();
	await user.keyboard('{ArrowDown}');
	expect(addButton()).toHaveFocus();

	await user.keyboard('{ArrowUp}');
	expect(heading('Color 3')).toHaveFocus();
});

it('escapes forward only from the last colour, not a middle one', async () => {
	const user = await rgbForm(3);

	heading('Color 2').focus();
	await user.keyboard('{ArrowDown}');

	expect(heading('Color 3')).toHaveFocus();
	expect(addButton()).not.toHaveFocus();
});

it('keeps the add button a normal tab stop, not a composite item', async () => {
	await rgbForm(3);

	expect(addButton()).not.toHaveAttribute('tabindex', '-1');

	heading('Color 2').focus();

	expect(addButton()).not.toHaveAttribute('tabindex', '-1');
});

it('enters the list on the first heading even after arrowing away', async () => {
	const user = await typedRgbForm(3);

	heading('Color 1').focus();
	await user.keyboard('{ArrowDown}');
	expect(heading('Color 2')).toHaveFocus();

	channel('Color', 'blue', 'B').focus();
	await user.tab();

	expect(heading('Color 1')).toHaveFocus();
});

it('puts the roving tab stop on the first heading before any interaction', () => {
	vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
	render(<Form onSubmit={onSubmit} />);

	const headings = screen.getAllByRole('heading', { level: 3 });

	expect(headings[0]).not.toHaveAttribute('tabindex');
	expect(headings[1]).toHaveAttribute('tabindex', '0');
});

it('restores the first heading as the tab stop once focus leaves', async () => {
	await rgbForm(3);

	const tabbable = () =>
		foregroundHeadings()
			.map(item => item.getAttribute('tabindex'))
			.join(' ');

	heading('Color 3').focus();
	await waitFor(() => expect(tabbable()).toBe('-1 -1 0'));

	channel('Color', 'red', 'R').focus();
	await waitFor(() => expect(tabbable()).toBe('0 -1 -1'));
});

it('reaches the first and last colour with Home and End', async () => {
	const user = await rgbForm(4);

	heading('Color 2').focus();

	await user.keyboard('{End}');
	expect(heading('Color 4')).toHaveFocus();

	await user.keyboard('{Home}');
	expect(heading('Color 1')).toHaveFocus();
});

it('keeps exactly one heading tabbable as the arrows move', async () => {
	const user = await rgbForm(3);

	const tabbable = () =>
		foregroundHeadings()
			.map(item => item.getAttribute('tabindex'))
			.join(' ');

	expect(tabbable()).toBe('0 -1 -1');

	heading('Color 1').focus();
	await user.keyboard('{ArrowDown}');

	expect(heading('Color 2')).toHaveFocus();
	expect(tabbable()).toBe('-1 0 -1');

	await user.keyboard('{End}');

	expect(tabbable()).toBe('-1 -1 0');
});

it('leaves arrow keys inside a channel input untouched', async () => {
	const user = await rgbForm(3);

	const green = channel('Color 2', 'green', 'G') as HTMLInputElement;

	await user.click(green);
	await user.type(green, '255');

	green.setSelectionRange(1, 1);
	expect(green).toHaveFocus();

	await user.keyboard('{ArrowDown}');

	expect(green).toHaveFocus();
	expect(green.selectionStart).toBe(1);
	expect(green.selectionEnd).toBe(1);

	await user.keyboard('{ArrowUp}');

	expect(green).toHaveFocus();
	expect(green.selectionStart).toBe(1);
	expect(green).toHaveValue('255');
});

it('keeps the background heading inert', async () => {
	const user = await rgbForm(3);

	const background = screen.getByRole('heading', {
		level: 3,
		name: 'Color',
	});

	expect(background).not.toHaveAttribute('tabindex');

	heading('Color 1').focus();
	await user.keyboard('{ArrowUp}');

	expect(heading('Color 1')).toHaveFocus();
	expect(background).not.toHaveFocus();
});

it('renders the focused heading as on-screen content, not hidden text', async () => {
	await rgbForm(3);

	const focused = heading('Color 2');

	focused.focus();

	expect(focused).toHaveFocus();
	expect(focused).toHaveTextContent('2');
	expect(focused.querySelector('[aria-hidden="true"]')).toHaveTextContent(
		'2'
	);

	const background = screen.getByRole('heading', {
		level: 3,
		name: 'Color',
	});

	expect(background).toHaveTextContent('Color');
	expect(background.querySelector('[aria-hidden="true"]')).toBeNull();
});

it('names the numeral with the full colour name it contains', async () => {
	await rgbForm(3);

	const second = heading('Color 2');

	expect(second).toHaveAccessibleName('Color 2');
	expect(second).toHaveTextContent('2');
});

it('focuses the previous colour after removing a middle one', async () => {
	const user = await rgbForm(3);

	await user.click(screen.getByRole('button', { name: 'Remove Color 2' }));

	await waitFor(() => expect(foregroundHeadings()).toHaveLength(2));
	expect(heading('Color 1')).toHaveFocus();
	expect(document.body).not.toHaveFocus();
});

it('focuses the new last colour after removing the last one', async () => {
	const user = await rgbForm(3);

	await user.click(screen.getByRole('button', { name: 'Remove Color 3' }));

	await waitFor(() => expect(foregroundHeadings()).toHaveLength(2));
	expect(heading('Color 2')).toHaveFocus();
	expect(document.body).not.toHaveFocus();
});

it('focuses the new first colour after removing the first one', async () => {
	const user = await rgbForm(3);

	await user.click(screen.getByRole('button', { name: 'Remove Color 1' }));

	await waitFor(() => expect(foregroundHeadings()).toHaveLength(2));
	expect(heading('Color 1')).toHaveFocus();
	expect(document.body).not.toHaveFocus();
});

it('renumbers the colours that remain after a removal', async () => {
	const user = await rgbForm(3);

	await user.type(channel('Color 3', 'red', 'R'), '7');
	await user.click(screen.getByRole('button', { name: 'Remove Color 1' }));

	await waitFor(() => expect(foregroundHeadings()).toHaveLength(2));
	expect(channel('Color 2', 'red', 'R')).toHaveValue('7');
	expect(
		screen.queryByRole('heading', { level: 3, name: 'Color 3' })
	).not.toBeInTheDocument();
});
