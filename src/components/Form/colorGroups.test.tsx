import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Form from './index';
import type { ColorFormValues, SubmitResult } from './index';
import type { ColorError } from '@/colors/types';
import { COLOR_FORMAT_SHAPES, channelMarker } from '@/colors/channels';
import { COLOR_FORMAT_LABELS, type ColorFormat } from '@/colors/colorFormat';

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

const CHANNEL_FORMATS = (
	Object.keys(COLOR_FORMAT_SHAPES) as ColorFormat[]
).filter(format => COLOR_FORMAT_SHAPES[format].channels.length > 1);

const colorHeading = (name: string) =>
	screen.getByRole('heading', { level: 3, name });

const colorSection = (name: string) => {
	// The heading's row sits inside the colour's own wrapper, which holds its error.
	const wrapper = colorHeading(name).parentElement?.parentElement;

	if (!wrapper) {
		throw new Error(`The heading ${name} has no wrapper element`);
	}

	return wrapper;
};

const submit = () =>
	screen.getByRole('button', { name: 'Create Translucent Colors' });

const addButton = () =>
	screen.getByRole('button', { name: 'Add Foreground Color' });

async function chooseFormat(user: UserEvent, label: string) {
	await user.click(screen.getByRole('combobox'));
	await user.click(await screen.findByRole('option', { name: label }));
}

async function addForegrounds(user: UserEvent, count: number) {
	for (let added = 1; added < count; added += 1) {
		await user.click(addButton());
	}
}

it('exposes one headed section per colour, background included', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 3);

	for (const name of ['Color', 'Color 1', 'Color 2', 'Color 3']) {
		expect(screen.getAllByRole('heading', { level: 3, name })).toHaveLength(
			1
		);
		expect(
			within(colorSection(name)).getByRole('textbox', {
				name: `${name} channel red R`,
			})
		).toBeInTheDocument();
	}
});

it('reaches a channel input one heading below its card heading', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'OKLCH');
	await addForegrounds(user, 2);

	const input = screen.getByRole('textbox', {
		name: 'Color 2 channel lightness L',
	});

	expect(input.closest('[role="row"], [role="gridcell"]')).toBeNull();

	for (const group of screen.queryAllByRole('group')) {
		expect(group).toHaveAccessibleName('');
	}

	expect(input.closest('label')).toBeNull();
	expect(document.querySelector(`label[for="${input.id}"]`)).toBeNull();
	expect(input).toHaveAttribute('aria-label', 'Color 2 channel lightness L');
	expect(input).toHaveAccessibleName('Color 2 channel lightness L');

	const section = colorSection('Color 2');

	expect(section).not.toHaveAttribute('role');
	expect(section).not.toHaveAttribute('aria-labelledby');
	expect(section).toContainElement(input);
});

it('leaves no colour named by a role=group anywhere in the form', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 3);

	for (const name of ['Color', 'Color 1', 'Color 2', 'Color 3']) {
		expect(screen.queryAllByRole('group', { name })).toHaveLength(0);
		expect(colorSection(name)).not.toHaveAttribute('role');
	}

	for (const group of screen.queryAllByRole('group')) {
		expect(group).toHaveAccessibleName('');
	}
});

it('labels every channel by attribute, with no label element in the section', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 2);

	for (const name of ['Color', 'Color 1', 'Color 2']) {
		const section = colorSection(name);

		expect(section.querySelectorAll('label')).toHaveLength(0);

		for (const definition of COLOR_FORMAT_SHAPES.rgb.channels) {
			const expected = `${name} channel ${definition.label} ${definition.shortLabel}`;
			const input = within(section).getByRole('textbox', {
				name: expected,
			});

			expect(input).toHaveAttribute('aria-label', expected);
			expect(input).toHaveAccessibleName(expected);
		}
	}
});

it('puts each colour own channels and remove button inside its own section', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 2);

	const second = within(colorSection('Color 2'));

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

it('keeps the error text and the warning inside the colour section', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await user.click(submit());

	await waitFor(() =>
		expect(
			within(colorSection('Color 1')).getByText(
				'Please enter a color value!'
			)
		).toBeInTheDocument()
	);
	expect(
		within(colorSection('Color 1')).getByRole('textbox', {
			name: 'Color 1 channel red R',
		})
	).toBeInvalid();

	const warning = colorSection('Color 1').querySelector('svg');

	expect(warning).not.toBeNull();
	expect(warning).toHaveAttribute('aria-hidden', 'true');
});

it('gives each colour a level three heading under the card headings', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 3);

	const headings = screen.getAllByRole('heading', { level: 3 });

	expect(headings).toHaveLength(4);

	for (const [position, name] of [
		'Color',
		'Color 1',
		'Color 2',
		'Color 3',
	].entries()) {
		expect(headings[position]).toHaveAccessibleName(name);
	}

	const cardHeadings = screen
		.getAllByRole('heading', { level: 2 })
		.map(heading => heading.textContent);

	expect(cardHeadings).toEqual(['Background', 'Foreground']);
});

it('announces each colour name once, as a heading and nowhere else', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 3);

	for (const name of ['Color', 'Color 1', 'Color 2', 'Color 3']) {
		expect(screen.getAllByRole('heading', { level: 3, name })).toHaveLength(
			1
		);

		const carriers = Array.from(
			document.querySelectorAll(`[aria-label="${name}"]`)
		);

		expect(carriers).toHaveLength(0);

		expect(colorSection(name)).toContainElement(colorHeading(name));
	}
});

it.each(CHANNEL_FORMATS)(
	'ends every channel name with its visible glyph for %s',
	async format => {
		const { user } = renderForm();

		await chooseFormat(user, COLOR_FORMAT_LABELS[format]);

		for (const definition of COLOR_FORMAT_SHAPES[format].channels) {
			const expected = `Color 1 channel ${definition.label} ${definition.shortLabel}`;
			const input = screen.getByRole('textbox', { name: expected });
			const name = input.getAttribute('aria-label') ?? '';

			expect(name.endsWith(` ${definition.shortLabel}`)).toBe(true);
			expect(name).toBe(expected);

			const marker = channelMarker(definition);

			expect(name.endsWith(` ${marker}`)).toBe(true);
			expect(name.slice(-marker.length)).toBe(marker);
		}
	}
);

it('keeps no hash in the hex name', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'Hex');

	for (const name of ['Color hex', 'Color 1 hex']) {
		const input = screen.getByRole('textbox', { name });

		expect(input.getAttribute('aria-label')).toBe(name);
		expect(name).not.toContain('#');
	}
});

it.each([...CHANNEL_FORMATS, 'hex' as const])(
	'announces no addon and no bare marker for %s',
	async format => {
		const { user } = renderForm();

		await chooseFormat(user, COLOR_FORMAT_LABELS[format]);

		const addons = Array.from(
			document.querySelectorAll('[data-slot="input-group-addon"]')
		);

		expect(addons.length).toBeGreaterThan(0);

		for (const addon of addons) {
			expect(addon).toHaveAttribute('aria-hidden', 'true');
		}

		const markers =
			format === 'hex'
				? ['#']
				: COLOR_FORMAT_SHAPES[format].channels.map(
						definition => definition.shortLabel
					);

		for (const marker of markers) {
			expect(screen.queryAllByText(`${marker}:`)).toHaveLength(0);

			for (const carrier of screen.queryAllByText(marker)) {
				expect(carrier.closest('[aria-hidden="true"]')).not.toBeNull();
			}
		}
	}
);

it('renders the visible marker without a colon', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'OKLCH');

	const addons = Array.from(
		document.querySelectorAll('[data-slot="input-group-addon"]')
	).map(addon => addon.textContent);

	expect(addons).toEqual(['L', 'C', 'H', 'L', 'C', 'H']);

	for (const definition of COLOR_FORMAT_SHAPES.oklch.channels) {
		expect(channelMarker(definition)).toBe(definition.shortLabel);
		expect(channelMarker(definition)).not.toContain(':');
	}
});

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
		screen.getByRole('textbox', { name: 'Color hex' })
	).toBeInTheDocument();
	expect(
		screen.getByRole('textbox', { name: 'Color 1 hex' })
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

it('builds the background section from the same code path as a foreground', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');

	const shapeOf = (group: HTMLElement) =>
		Array.from(group.querySelectorAll('h3, input, button, p')).map(
			element => element.tagName
		);

	expect(shapeOf(colorSection('Color'))).toEqual(
		shapeOf(colorSection('Color 1'))
	);

	expect(
		within(colorSection('Color')).getByRole('heading', { level: 3 })
	).toHaveTextContent('Color');
	expect(
		within(colorSection('Color')).getByRole('textbox', {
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
		screen.getByRole('heading', { level: 3, name: 'Color 1' }),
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
		screen.getByRole('button', { name: 'Clear Form' }),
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

it('roves one tabindex over the headings and adds no grid roles', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');
	await addForegrounds(user, 2);

	const headings = screen.getAllByRole('heading', { level: 3 });
	const foregroundHeadings = headings.slice(1);

	expect(foregroundHeadings).toHaveLength(2);
	expect(
		foregroundHeadings.filter(
			heading => heading.getAttribute('tabindex') === '0'
		)
	).toHaveLength(1);
	expect(
		foregroundHeadings.filter(
			heading => heading.getAttribute('tabindex') === '-1'
		)
	).toHaveLength(1);
	expect(headings[0]).not.toHaveAttribute('tabindex');

	expect(screen.queryByRole('grid')).not.toBeInTheDocument();
	expect(screen.queryByRole('row')).not.toBeInTheDocument();
	expect(screen.queryByRole('gridcell')).not.toBeInTheDocument();
});

it('names the summary entry by the shortened colour name', async () => {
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

	const entry = await screen.findByRole('link', {
		name: 'Color 2: Invalid foregroundColor format: burgundy',
	});

	expect(entry).toBeInTheDocument();
	expect(
		screen.queryByRole('link', { name: /^Color 1:/ })
	).not.toBeInTheDocument();
	expect(colorSection('Color 2')).toBeInTheDocument();
});

it('heads a colour in every format and before a format is chosen', async () => {
	const { user } = renderForm();

	expect(colorSection('Color')).toBeInTheDocument();
	expect(colorSection('Color 1')).toBeInTheDocument();

	for (const format of Object.keys(COLOR_FORMAT_SHAPES) as ColorFormat[]) {
		await chooseFormat(user, COLOR_FORMAT_LABELS[format]);

		expect(colorSection('Color')).toBeInTheDocument();
		expect(colorSection('Color 1')).toBeInTheDocument();
		expect(
			within(colorSection('Color 1')).getByRole('heading', { level: 3 })
		).toHaveTextContent('Color 1');
	}
});

it('heads a lone foreground colour that has no remove button', async () => {
	const { user } = renderForm();

	await chooseFormat(user, 'RGB');

	const only = within(colorSection('Color 1'));

	expect(only.getByRole('heading', { level: 3 })).toHaveTextContent(
		'Color 1'
	);
	expect(only.queryByRole('button')).not.toBeInTheDocument();
	expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2);
});

it.each(CHANNEL_FORMATS)(
	'gives no channel input a placeholder for %s',
	async format => {
		const { user } = renderForm();

		await chooseFormat(user, COLOR_FORMAT_LABELS[format]);

		for (const name of ['Color', 'Color 1']) {
			const inputs = within(colorSection(name)).getAllByRole('textbox');

			expect(inputs).toHaveLength(
				COLOR_FORMAT_SHAPES[format].channels.length
			);

			for (const input of inputs) {
				expect(input).not.toHaveAttribute('placeholder');
			}
		}
	}
);

it('drops every value-shape hint, and the no-format instruction with them', async () => {
	const { user } = renderForm();

	for (const name of ['Color hex', 'Color 1 hex']) {
		expect(screen.getByRole('textbox', { name })).not.toHaveAttribute(
			'placeholder'
		);
	}

	await chooseFormat(user, 'Named');

	for (const name of ['Color', 'Color 1']) {
		expect(screen.getByRole('textbox', { name })).not.toHaveAttribute(
			'placeholder'
		);
	}

	await chooseFormat(user, 'Hex');

	for (const name of ['Color hex', 'Color 1 hex']) {
		expect(screen.getByRole('textbox', { name })).not.toHaveAttribute(
			'placeholder'
		);
	}
});
