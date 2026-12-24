import { describe, expect, it } from 'vitest';
import {
	COLOR_FORMAT_SHAPES,
	assembleColor,
	channelCount,
	emptyChannelValues,
	parseColorPaste,
} from './channels';
import { COLOR_FORMATS, detectColorFormat } from './colorFormat';

function values(channels: string[], alpha = '') {
	return { channels, alpha };
}

describe('the shape table', () => {
	it('covers every format in the enum', () => {
		for (const format of COLOR_FORMATS) {
			expect(COLOR_FORMAT_SHAPES[format]).toBeDefined();
		}
	});

	it('gives the seven function formats three channels each', () => {
		const channelFormats = COLOR_FORMATS.filter(
			format => COLOR_FORMAT_SHAPES[format].kind === 'channels'
		);

		expect(channelFormats).toEqual([
			'rgb',
			'hsl',
			'hwb',
			'lab',
			'lch',
			'oklab',
			'oklch',
		]);

		for (const format of channelFormats) {
			expect(COLOR_FORMAT_SHAPES[format].channels).toHaveLength(3);
			expect(channelCount(format)).toBe(3);
		}
	});

	it('keeps named and hex as single fields without alpha', () => {
		expect(COLOR_FORMAT_SHAPES.named.kind).toBe('text');
		expect(COLOR_FORMAT_SHAPES.hex.kind).toBe('hex');
		expect(COLOR_FORMAT_SHAPES.named.supportsAlpha).toBe(false);
		expect(COLOR_FORMAT_SHAPES.hex.supportsAlpha).toBe(false);
		expect(channelCount('named')).toBe(1);
		expect(channelCount('hex')).toBe(1);
	});

	it('mirrors the backend full-scale table, including hue slots', () => {
		const scales = Object.fromEntries(
			COLOR_FORMATS.filter(
				format => COLOR_FORMAT_SHAPES[format].kind === 'channels'
			).map(format => [
				format,
				COLOR_FORMAT_SHAPES[format].channels.map(
					definition => definition.fullScale
				),
			])
		);

		expect(scales).toEqual({
			rgb: [255, 255, 255],
			hsl: [null, 100, 100],
			hwb: [null, 100, 100],
			lab: [100, 125, 125],
			lch: [100, 150, null],
			oklab: [1, 0.4, 0.4],
			oklch: [1, 0.4, null],
		});
	});

	it('starts every format with blank channels', () => {
		for (const format of COLOR_FORMATS) {
			const blank = emptyChannelValues(format);

			expect(blank.channels).toHaveLength(channelCount(format));
			expect(blank.channels.every(entry => entry === '')).toBe(true);
			expect(blank.alpha).toBe('');
			expect(assembleColor(format, blank)).toBe('');
		}
	});
});

describe('assembly', () => {
	const cases: [string, string[], string][] = [
		['named', ['red'], 'red'],
		['hex', ['ff0000'], '#ff0000'],
		['rgb', ['255', '0', '0'], 'rgb(255 0 0)'],
		['hsl', ['0', '100', '50'], 'hsl(0 100% 50%)'],
		['hwb', ['0', '0', '0'], 'hwb(0 0% 0%)'],
		['lab', ['53.241', '80.092', '67.203'], 'lab(53.241 80.092 67.203)'],
		['lch', ['53.241', '104.552', '40'], 'lch(53.241 104.552 40)'],
		['oklab', ['0.628', '0.2248', '0.1258'], 'oklab(0.628 0.2248 0.1258)'],
		['oklch', ['0.628', '0.2577', '29.23'], 'oklch(0.628 0.2577 29.23)'],
	];

	it.each(cases)('assembles %s', (format, channels, expected) => {
		const assembled = assembleColor(
			format as (typeof COLOR_FORMATS)[number],
			values(channels)
		);

		expect(assembled).toBe(expected);
	});

	it.each(cases)('assembles %s into its own format', (format, channels) => {
		const assembled = assembleColor(
			format as (typeof COLOR_FORMATS)[number],
			values(channels)
		);

		expect(detectColorFormat(assembled)).toBe(format);
	});

	it('strips a hash the user typed into the hex field', () => {
		expect(assembleColor('hex', values(['#ff0000']))).toBe('#ff0000');
	});

	it('appends alpha after a slash when present', () => {
		expect(assembleColor('rgb', values(['255', '0', '0'], '0.5'))).toBe(
			'rgb(255 0 0 / 0.5)'
		);
	});

	it('omits alpha entirely when blank', () => {
		expect(assembleColor('rgb', values(['255', '0', '0'], '   '))).toBe(
			'rgb(255 0 0)'
		);
	});

	it('carries percent units the user never typed', () => {
		expect(assembleColor('hsl', values(['0', '100', '50']))).toContain(
			'100%'
		);
		expect(assembleColor('hwb', values(['0', '20', '30']))).toBe(
			'hwb(0 20% 30%)'
		);
		expect(assembleColor('rgb', values(['255', '0', '0']))).not.toContain(
			'%'
		);
	});
});

describe('the oklab and oklch lightness scale', () => {
	it('leaves an oklch lightness of 0.628 unscaled', () => {
		expect(
			assembleColor('oklch', values(['0.628', '0.2577', '29.23']))
		).toBe('oklch(0.628 0.2577 29.23)');
	});

	it('leaves an oklab lightness of 0.628 unscaled', () => {
		expect(
			assembleColor('oklab', values(['0.628', '0.2248', '0.1258']))
		).toBe('oklab(0.628 0.2248 0.1258)');
	});

	it('leaves a lab lightness of 53.241 unscaled', () => {
		expect(
			assembleColor('lab', values(['53.241', '80.092', '67.203']))
		).toBe('lab(53.241 80.092 67.203)');
	});

	it('leaves an lch lightness of 53.241 unscaled', () => {
		expect(assembleColor('lch', values(['53.241', '104.552', '40']))).toBe(
			'lch(53.241 104.552 40)'
		);
	});

	it('scales a pasted oklch percentage into 0-1 rather than 0-100', () => {
		const parsed = parseColorPaste('oklch(62.8% 0.2577 29.23)', 'oklch');

		expect(parsed?.channels[0]).toBe('0.628');
		expect(parsed?.channels[0]).not.toBe('62.8');
		expect(assembleColor('oklch', parsed ?? values([]))).toBe(
			'oklch(0.628 0.2577 29.23)'
		);
	});

	it('keeps a pasted lab percentage on the 0-100 scale', () => {
		const parsed = parseColorPaste('lab(53.241% 80.092 67.203)', 'lab');

		expect(parsed?.channels[0]).toBe('53.241');
	});
});

describe('paste', () => {
	it('reads rgb with commas', () => {
		expect(parseColorPaste('rgb(255, 0, 0)', 'rgb')).toEqual(
			values(['255', '0', '0'])
		);
	});

	it('reads rgb with spaces', () => {
		expect(parseColorPaste('rgb(255 0 0)', 'rgb')).toEqual(
			values(['255', '0', '0'])
		);
	});

	it('reads rgba into rgb with its alpha', () => {
		expect(parseColorPaste('rgba(255, 0, 0, 0.5)', 'rgb')).toEqual(
			values(['255', '0', '0'], '0.5')
		);
	});

	it('reads an alpha written after a slash', () => {
		expect(parseColorPaste('rgb(255 0 0 / 0.5)', 'rgb')).toEqual(
			values(['255', '0', '0'], '0.5')
		);
	});

	it('reads oklch with a percentage lightness', () => {
		expect(parseColorPaste('oklch(62.8% 0.2577 29.23)', 'oklch')).toEqual(
			values(['0.628', '0.2577', '29.23'])
		);
	});

	it('reads lowercase and uppercase hex, with or without a hash', () => {
		expect(parseColorPaste('#ff0000', 'hex')).toEqual(values(['ff0000']));
		expect(parseColorPaste('#FF0000', 'hex')).toEqual(values(['FF0000']));
		expect(parseColorPaste('ff0000', 'hex')).toEqual(values(['ff0000']));
		expect(parseColorPaste('#abc', 'hex')).toEqual(values(['abc']));
		expect(parseColorPaste('#aabbccdd', 'hex')).toEqual(
			values(['aabbccdd'])
		);
	});

	it('ignores a paste whose format is not the selected one', () => {
		expect(parseColorPaste('#ff0000', 'rgb')).toBeNull();
		expect(parseColorPaste('rgb(255 0 0)', 'hsl')).toBeNull();
		expect(parseColorPaste('hsl(0 100% 50%)', 'rgb')).toBeNull();
	});

	it('ignores a paste that is not a colour string', () => {
		expect(parseColorPaste('hello world', 'rgb')).toBeNull();
		expect(parseColorPaste('255', 'rgb')).toBeNull();
		expect(parseColorPaste('', 'rgb')).toBeNull();
		expect(parseColorPaste('notahex', 'hex')).toBeNull();
	});

	it('ignores a percentage in a hue slot, as the backend does', () => {
		expect(parseColorPaste('hsl(50% 100% 50%)', 'hsl')).toBeNull();
		expect(parseColorPaste('oklch(0.6 0.2 50%)', 'oklch')).toBeNull();
	});

	it('ignores the wrong number of values', () => {
		expect(parseColorPaste('rgb(255 0)', 'rgb')).toBeNull();
		expect(parseColorPaste('rgb(255 0 0 0.5 1)', 'rgb')).toBeNull();
	});

	it('does not distribute into a plain named field', () => {
		expect(parseColorPaste('red', 'named')).toBeNull();
	});
});
