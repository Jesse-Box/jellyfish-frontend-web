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
	screen.getByLabelText(
		`${colorName} channel ${label} ${glyph}`
	) as HTMLInputElement;

const removeButton = (colorName: string) =>
	screen.getByRole('button', { name: `Remove ${colorName}` });

const addButton = () =>
	screen.getByRole('button', { name: 'Add foreground color' });

const foregroundHeadings = () =>
	screen.getAllByRole('heading', { level: 3 }).slice(1);

async function chooseFormat(user: UserEvent, label: string) {
	await user.click(screen.getByRole('combobox'));
	await user.click(await screen.findByRole('option', { name: label }));
}

async function rgbForm(count: number) {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');

	for (let added = 1; added < count; added += 1) {
		await user.click(addButton());
	}

	return user;
}

it.each([0, 1, 3])(
	'moves down the column with the caret at position %i',
	async caret => {
		const user = await rgbForm(3);
		const green = channel('Color 1', 'green', 'G');

		await user.click(green);
		await user.type(green, '255');

		green.setSelectionRange(caret, caret);
		expect(green).toHaveFocus();
		expect(green.selectionStart).toBe(caret);

		await user.keyboard('{ArrowDown}');

		expect(channel('Color 2', 'green', 'G')).toHaveFocus();
	}
);

it('keeps the root from acting when the caret sits at the end', async () => {
	const user = await rgbForm(3);
	const green = channel('Color 1', 'green', 'G');

	await user.click(green);
	await user.type(green, '255');

	green.setSelectionRange(3, 3);

	await user.keyboard('{ArrowDown}');

	expect(channel('Color 2', 'green', 'G')).toHaveFocus();
	expect(heading('Color 2')).not.toHaveFocus();
});

it('moves up the column with the caret mid-value', async () => {
	const user = await rgbForm(3);
	const green = channel('Color 3', 'green', 'G');

	await user.click(green);
	await user.type(green, '255');

	green.setSelectionRange(1, 1);
	await user.keyboard('{ArrowUp}');

	expect(channel('Color 2', 'green', 'G')).toHaveFocus();
});

it.each([
	['red', 'R'],
	['green', 'G'],
	['blue', 'B'],
])('preserves the %s column in both directions', async (label, glyph) => {
	const user = await rgbForm(3);

	channel('Color 1', label, glyph).focus();

	await user.keyboard('{ArrowDown}');
	expect(channel('Color 2', label, glyph)).toHaveFocus();

	await user.keyboard('{ArrowDown}');
	expect(channel('Color 3', label, glyph)).toHaveFocus();

	await user.keyboard('{ArrowUp}');
	expect(channel('Color 2', label, glyph)).toHaveFocus();

	await user.keyboard('{ArrowUp}');
	expect(channel('Color 1', label, glyph)).toHaveFocus();
});

it('treats the remove button as a column position', async () => {
	const user = await rgbForm(3);

	removeButton('Color 1').focus();

	await user.keyboard('{ArrowDown}');
	expect(removeButton('Color 2')).toHaveFocus();

	await user.keyboard('{ArrowDown}');
	expect(removeButton('Color 3')).toHaveFocus();

	await user.keyboard('{ArrowUp}');
	expect(removeButton('Color 2')).toHaveFocus();
});

it('never crosses columns on a vertical move', async () => {
	const user = await rgbForm(3);

	channel('Color 1', 'blue', 'B').focus();
	await user.keyboard('{ArrowDown}');

	expect(channel('Color 2', 'blue', 'B')).toHaveFocus();
	expect(channel('Color 2', 'red', 'R')).not.toHaveFocus();
	expect(channel('Color 2', 'green', 'G')).not.toHaveFocus();
	expect(heading('Color 2')).not.toHaveFocus();
});

it('reaches the add button with ArrowDown from the last colour', async () => {
	const user = await rgbForm(3);

	channel('Color 3', 'blue', 'B').focus();
	await user.keyboard('{ArrowDown}');

	expect(addButton()).toHaveFocus();
});

it('reaches the add button from the last colour remove button', async () => {
	const user = await rgbForm(3);

	removeButton('Color 3').focus();
	await user.keyboard('{ArrowDown}');

	expect(addButton()).toHaveFocus();
});

it('reaches its own heading with ArrowUp from the first colour', async () => {
	const user = await rgbForm(3);

	channel('Color 1', 'green', 'G').focus();
	await user.keyboard('{ArrowUp}');

	expect(heading('Color 1')).toHaveFocus();
});

it('reaches its own heading from the first colour remove button', async () => {
	const user = await rgbForm(3);

	removeButton('Color 1').focus();
	await user.keyboard('{ArrowUp}');

	expect(heading('Color 1')).toHaveFocus();
});

it('wraps in neither direction from the inputs', async () => {
	const user = await rgbForm(3);

	channel('Color 3', 'red', 'R').focus();
	await user.keyboard('{ArrowDown}');
	expect(addButton()).toHaveFocus();
	expect(channel('Color 1', 'red', 'R')).not.toHaveFocus();

	channel('Color 1', 'red', 'R').focus();
	await user.keyboard('{ArrowUp}');
	expect(heading('Color 1')).toHaveFocus();
	expect(channel('Color 3', 'red', 'R')).not.toHaveFocus();
});

it('keeps ArrowUp from the add button on the last heading', async () => {
	const user = await rgbForm(3);

	channel('Color 3', 'blue', 'B').focus();
	await user.keyboard('{ArrowDown}');
	expect(addButton()).toHaveFocus();

	await user.keyboard('{ArrowUp}');
	expect(heading('Color 3')).toHaveFocus();
});

it('leaves horizontal keys moving the caret, not focus', async () => {
	const user = await rgbForm(3);
	const green = channel('Color 2', 'green', 'G');

	await user.click(green);
	await user.type(green, '255');

	green.setSelectionRange(1, 1);

	await user.keyboard('{ArrowRight}');
	expect(green).toHaveFocus();
	expect(green.selectionStart).toBe(2);

	await user.keyboard('{ArrowRight}');
	expect(green).toHaveFocus();
	expect(green.selectionStart).toBe(3);

	await user.keyboard('{ArrowLeft}{ArrowLeft}');
	expect(green).toHaveFocus();
	expect(green.selectionStart).toBe(1);
	expect(green).toHaveValue('255');
});

it('selects the value on arrival so typing replaces it', async () => {
	const user = await rgbForm(3);
	const green = channel('Color 2', 'green', 'G');

	await user.click(green);
	await user.type(green, '255');

	channel('Color 1', 'green', 'G').focus();
	await user.keyboard('{ArrowDown}');

	expect(green).toHaveFocus();
	expect(green.selectionStart).toBe(0);
	expect(green.selectionEnd).toBe(3);
});

it('moves only to its own heading and the add button with one colour', async () => {
	const user = await rgbForm(1);

	expect(screen.queryByRole('button', { name: 'Remove Color 1' })).toBeNull();

	channel('Color 1', 'green', 'G').focus();
	await user.keyboard('{ArrowUp}');
	expect(heading('Color 1')).toHaveFocus();

	channel('Color 1', 'green', 'G').focus();
	await user.keyboard('{ArrowDown}');
	expect(addButton()).toHaveFocus();
});

it('works the same in the single-input formats', async () => {
	const user = await rgbForm(1);

	await chooseFormat(user, 'Named');
	await user.click(addButton());

	screen.getByLabelText('Color 1').focus();
	await user.keyboard('{ArrowDown}');

	expect(screen.getByLabelText('Color 2')).toHaveFocus();

	await user.keyboard('{ArrowDown}');
	expect(addButton()).toHaveFocus();
});

it('brings the heading tab stop along with a move made from an input', async () => {
	const user = await rgbForm(3);

	const tabbable = () =>
		foregroundHeadings()
			.map(item => item.getAttribute('tabindex'))
			.join(' ');

	expect(tabbable()).toBe('0 -1 -1');

	channel('Color 1', 'green', 'G').focus();
	await user.keyboard('{ArrowDown}{ArrowDown}');

	expect(channel('Color 3', 'green', 'G')).toHaveFocus();
	await waitFor(() => expect(tabbable()).toBe('-1 -1 0'));

	await user.tab({ shift: true });
	expect(channel('Color 3', 'red', 'R')).toHaveFocus();

	await user.tab({ shift: true });
	expect(heading('Color 3')).toHaveFocus();
});

it('leaves the entry reset working after a move from an input', async () => {
	const user = await rgbForm(3);

	channel('Color 1', 'green', 'G').focus();
	await user.keyboard('{ArrowDown}{ArrowDown}');
	expect(channel('Color 3', 'green', 'G')).toHaveFocus();

	screen.getByLabelText('Color channel blue B').focus();
	await user.tab();

	expect(heading('Color 1')).toHaveFocus();
});

it('leaves removal focus working after a move from an input', async () => {
	const user = await rgbForm(3);

	channel('Color 1', 'green', 'G').focus();
	await user.keyboard('{ArrowDown}');
	expect(channel('Color 2', 'green', 'G')).toHaveFocus();

	await user.click(removeButton('Color 2'));

	await waitFor(() => expect(foregroundHeadings()).toHaveLength(2));
	expect(heading('Color 1')).toHaveFocus();
});

it('leaves Home and End working from a heading after an input move', async () => {
	const user = await rgbForm(4);

	channel('Color 1', 'green', 'G').focus();
	await user.keyboard('{ArrowDown}');
	expect(channel('Color 2', 'green', 'G')).toHaveFocus();

	heading('Color 2').focus();
	await user.keyboard('{End}');
	expect(heading('Color 4')).toHaveFocus();

	await user.keyboard('{Home}');
	expect(heading('Color 1')).toHaveFocus();
});
