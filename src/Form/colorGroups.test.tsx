import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Form from './index';
import type { ColorFormValues, SubmitResult } from './index';
import type { ColorError } from '../api/types';
import { COLOR_FORMAT_SHAPES } from '../api/channels';
import { COLOR_FORMAT_LABELS, type ColorFormat } from '../api/colorFormat';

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

const colorGroup = (name: string) => screen.getByRole('group', { name });

const submit = () =>
	screen.getByRole('button', { name: 'Create Transparent Colors' });

const addButton = () =>
	screen.getByRole('button', { name: 'Add foreground color' });

async function chooseFormat(user: UserEvent, label: string) {
	await user.click(screen.getByRole('combobox'));
	await user.click(await screen.findByRole('option', { name: label }));
}

async function addForegrounds(user: UserEvent, count: number) {
	for (let added = 1; added < count; added += 1) {
		await user.click(addButton());
	}
}

it('exposes one named group per colour, background included', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 3);

	expect(colorGroup('Color')).toBeInTheDocument();
	expect(colorGroup('Color 1')).toBeInTheDocument();
	expect(colorGroup('Color 2')).toBeInTheDocument();
	expect(colorGroup('Color 3')).toBeInTheDocument();
	expect(screen.getAllByRole('group', { name: 'Color' })).toHaveLength(1);
});

it('puts each colour own channels and remove button inside its own group', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 2);

	const second = within(colorGroup('Color 2'));

	expect(
		second.getByRole('textbox', { name: 'Color 2 channel red R' })
	).toBeInTheDocument();
	expect(
		second.getByRole('textbox', { name: 'Color 2 channel green G' })
	).toBeInTheDocument();
	expect(
		second.getByRole('textbox', { name: 'Color 2 channel blue B' })
	).toBeInTheDocument();
	expect(
		second.getByRole('button', { name: 'Remove Color 2' })
	).toBeInTheDocument();

	expect(
		second.queryByRole('textbox', { name: 'Color 1 channel red R' })
	).not.toBeInTheDocument();
	expect(
		second.queryByRole('textbox', { name: 'Color channel red R' })
	).not.toBeInTheDocument();
});

it('keeps the error text and the warning inside the colour group', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.click(submit());

	await waitFor(() =>
		expect(
			within(colorGroup('Color 1')).getByText(
				'Please enter a color value!'
			)
		).toBeInTheDocument()
	);
	expect(
		within(colorGroup('Color 1')).getByRole('textbox', {
			name: 'Color 1 channel red R',
		})
	).toBeInvalid();

	const warning = colorGroup('Color 1').querySelector('svg');

	expect(warning).not.toBeNull();
	expect(warning).toHaveAttribute('aria-hidden', 'true');
});

it('gives each colour a level three heading under the card headings', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 3);

	const headings = screen
		.getAllByRole('heading', { level: 3 })
		.map(heading => heading.textContent);

	expect(headings).toEqual(['Color', 'Color 1', 'Color 2', 'Color 3']);

	const cardHeadings = screen
		.getAllByRole('heading', { level: 2 })
		.map(heading => heading.textContent);

	expect(cardHeadings).toEqual([
		'Color Format',
		'Background Color',
		'Foreground Colors',
	]);
});

it('names the group from the heading rather than a duplicated label', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');

	const group = colorGroup('Color 1');
	const heading = screen.getByRole('heading', {
		level: 3,
		name: 'Color 1',
	});

	expect(group).toHaveAccessibleName('Color 1');
	expect(group).toContainElement(heading);
	expect(group).not.toHaveAttribute('aria-label');
});

it.each(
	Object.keys(COLOR_FORMAT_SHAPES).filter(
		format => COLOR_FORMAT_SHAPES[format as ColorFormat].kind === 'channels'
	) as ColorFormat[]
)(
	'keeps every visible channel glyph inside its accessible name for %s',
	async format => {
		const { user } = renderForm();

		await chooseFormat(user, COLOR_FORMAT_LABELS[format]);

		for (const definition of COLOR_FORMAT_SHAPES[format].channels) {
			const input = screen.getByRole('textbox', {
				name: `Color 1 channel ${definition.label} ${definition.shortLabel}`,
			});

			expect(input).toBeInTheDocument();
			expect(
				screen.getAllByText(`${definition.shortLabel}:`).length
			).toBeGreaterThan(0);
		}
	}
);

it('spells a channel name as the colour, the channel word, the label and the glyph', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'OKLCH');
	await addForegrounds(user, 2);

	expect(
		screen.getByRole('textbox', { name: 'Color 2 channel lightness L' })
	).toBeInTheDocument();
	expect(
		screen.getByRole('textbox', { name: 'Color channel lightness L' })
	).toBeInTheDocument();
});

it('keeps the hash in the hex name and leaves named as the colour alone', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Hex');

	expect(
		screen.getByRole('textbox', { name: 'Color hex #' })
	).toBeInTheDocument();
	expect(
		screen.getByRole('textbox', { name: 'Color 1 hex #' })
	).toBeInTheDocument();

	await chooseFormat(user, 'Named');

	expect(screen.getByRole('textbox', { name: 'Color' })).toBeInTheDocument();
	expect(
		screen.getByRole('textbox', { name: 'Color 1' })
	).toBeInTheDocument();
});

it('shares no accessible name between two controls in the form', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 3);

	const expected = ['Color', 'Color 1', 'Color 2', 'Color 3'].flatMap(
		colorName =>
			COLOR_FORMAT_SHAPES.rgb.channels.map(
				definition =>
					`${colorName} channel ${definition.label} ${definition.shortLabel}`
			)
	);

	for (const name of expected) {
		expect(screen.getAllByRole('textbox', { name })).toHaveLength(1);
	}

	expect(screen.getAllByRole('textbox')).toHaveLength(expected.length);

	for (const name of ['Remove Color 1', 'Remove Color 2', 'Remove Color 3']) {
		expect(screen.getAllByRole('button', { name })).toHaveLength(1);
	}
});

it('builds the background group from the same code path as a foreground', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');

	const shapeOf = (group: HTMLElement) =>
		Array.from(group.querySelectorAll('h3, input, button, p')).map(
			element => element.tagName
		);

	expect(shapeOf(colorGroup('Color'))).toEqual(
		shapeOf(colorGroup('Color 1'))
	);

	expect(
		within(colorGroup('Color')).getByRole('heading', { level: 3 })
	).toHaveTextContent('Color');
	expect(
		within(colorGroup('Color')).getByRole('textbox', {
			name: 'Color channel red R',
		})
	).toBeInTheDocument();
});

it('leaves the tab order through the colours unchanged', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 2);

	const sequence = [
		screen.getByRole('combobox'),
		screen.getByRole('textbox', { name: 'Color channel red R' }),
		screen.getByRole('textbox', { name: 'Color channel green G' }),
		screen.getByRole('textbox', { name: 'Color channel blue B' }),
		screen.getByRole('textbox', { name: 'Color 1 channel red R' }),
		screen.getByRole('textbox', { name: 'Color 1 channel green G' }),
		screen.getByRole('textbox', { name: 'Color 1 channel blue B' }),
		screen.getByRole('button', { name: 'Remove Color 1' }),
		screen.getByRole('textbox', { name: 'Color 2 channel red R' }),
		screen.getByRole('textbox', { name: 'Color 2 channel green G' }),
		screen.getByRole('textbox', { name: 'Color 2 channel blue B' }),
		screen.getByRole('button', { name: 'Remove Color 2' }),
		addButton(),
		submit(),
		screen.getByRole('button', { name: 'Clear the form' }),
	];

	sequence[0]?.focus();
	expect(sequence[0]).toHaveFocus();

	for (const next of sequence.slice(1)) {
		await user.tab();
		expect(next).toHaveFocus();
	}

	await user.tab();
	expect(document.body).toHaveFocus();
});

it('adds no tabindex and no grid roles to the colour groups', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 2);

	for (const group of screen.getAllByRole('group')) {
		expect(group).not.toHaveAttribute('tabindex');
	}

	expect(screen.queryByRole('grid')).not.toBeInTheDocument();
	expect(screen.queryByRole('row')).not.toBeInTheDocument();
	expect(screen.queryByRole('gridcell')).not.toBeInTheDocument();
});

it('names the foreground alert entry by the shortened colour name', async () => {
	const { user } = renderForm();
	const errors: ColorError[] = [
		{
			field: 'foregroundColor',
			index: 1,
			message: 'Invalid foregroundColor format: burgundy',
		},
	];

	onSubmit.mockResolvedValue({
		success: false,
		error: 'rejected',
		errors,
	});

	await chooseFormat(user, 'Named');
	await addForegrounds(user, 2);
	await user.type(screen.getByRole('textbox', { name: 'Color' }), 'white');
	await user.type(screen.getByRole('textbox', { name: 'Color 1' }), 'red');
	await user.type(
		screen.getByRole('textbox', { name: 'Color 2' }),
		'burgundy'
	);
	await user.click(submit());

	const alert = await screen.findByRole('alert', {
		name: 'Foreground color errors',
	});

	expect(alert).toHaveTextContent(
		'Color 2: Invalid foregroundColor format: burgundy'
	);
	expect(alert).not.toHaveTextContent('Color 1:');
	expect(colorGroup('Color 2')).toBeInTheDocument();
});

it('groups a colour in every format and before a format is chosen', async () => {
	const { user } = renderForm();

	expect(colorGroup('Color')).toBeInTheDocument();
	expect(colorGroup('Color 1')).toBeInTheDocument();

	for (const format of Object.keys(COLOR_FORMAT_SHAPES) as ColorFormat[]) {
		await chooseFormat(user, COLOR_FORMAT_LABELS[format]);

		expect(colorGroup('Color')).toBeInTheDocument();
		expect(colorGroup('Color 1')).toBeInTheDocument();
		expect(
			within(colorGroup('Color 1')).getByRole('heading', { level: 3 })
		).toHaveTextContent('Color 1');
	}
});

it('groups and heads a lone foreground colour that has no remove button', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');

	const only = within(colorGroup('Color 1'));

	expect(only.getByRole('heading', { level: 3 })).toHaveTextContent(
		'Color 1'
	);
	expect(only.queryByRole('button')).not.toBeInTheDocument();
	expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2);
});
