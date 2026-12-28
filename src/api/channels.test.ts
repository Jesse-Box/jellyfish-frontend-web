import { describe, expect, it } from 'vitest';
import {
	COLOR_FORMAT_SHAPES,
	assembleColor,
	channelCount,
	channelIndex,
	channelMarker,
	channelPlaceholder,
	emptyChannelValues,
	findBlankChannels,
	findSpacedChannels,
	isHueChannel,
	knownChannelKeys,
	parseColorPaste,
} from './channels';
import { COLOR_FORMATS, detectColorFormat } from './colorFormat';

function values(channels: string[]) {
	return { channels };
}

function definitionFor(format: (typeof COLOR_FORMATS)[number], key: string) {
	const definition = COLOR_FORMAT_SHAPES[format].channels.find(
		entry => entry.key === key
	);

	if (!definition) {
		throw new Error(`no ${key} channel on ${format}`);
	}

	return definition;
}

const CHANNEL_FORMATS = COLOR_FORMATS.filter(
	format => COLOR_FORMAT_SHAPES[format].channels.length > 1
);

describe('the shape table', () => {
	it('still mirrors the backend full-scale table, hue slots included', () => {
		const scales = Object.fromEntries(
			CHANNEL_FORMATS.map(format => [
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

	it('records signedness on the a and b axes only', () => {
		const signed = CHANNEL_FORMATS.flatMap(format =>
			COLOR_FORMAT_SHAPES[format].channels
				.filter(definition => definition.signed)
				.map(definition => `${format}.${definition.key}`)
		);

		expect(signed).toEqual(['lab.a', 'lab.b', 'oklab.a', 'oklab.b']);
	});

	it('records open-endedness on chroma only', () => {
		const open = CHANNEL_FORMATS.flatMap(format =>
			COLOR_FORMAT_SHAPES[format].channels
				.filter(definition => definition.openEnded)
				.map(definition => `${format}.${definition.key}`)
		);

		expect(open).toEqual(['lch.c', 'oklch.c']);
	});

	it('records the percentage slots strict CSS requires', () => {
		const percentage = CHANNEL_FORMATS.flatMap(format =>
			COLOR_FORMAT_SHAPES[format].channels
				.filter(definition => definition.percentageSlot)
				.map(definition => `${format}.${definition.key}`)
		);

		expect(percentage).toEqual(['hsl.s', 'hsl.l', 'hwb.w', 'hwb.b']);
	});

	it('gives named and hex one channel apiece, keyed to the whole value', () => {
		expect(
			COLOR_FORMAT_SHAPES.named.channels.map(definition => definition.key)
		).toEqual(['value']);
		expect(
			COLOR_FORMAT_SHAPES.hex.channels.map(definition => definition.key)
		).toEqual(['value']);
		expect(channelCount('named')).toBe(1);
		expect(channelCount('hex')).toBe(1);
	});

	it('keeps named and hex on their own spellings, one channel or not', () => {
		expect(
			Object.fromEntries(
				COLOR_FORMATS.map(format => [
					format,
					COLOR_FORMAT_SHAPES[format].syntax,
				])
			)
		).toEqual({
			named: 'bare',
			hex: 'hash',
			rgb: 'function',
			hsl: 'function',
			hwb: 'function',
			lab: 'function',
			lch: 'function',
			oklab: 'function',
			oklch: 'function',
		});
		expect(
			COLOR_FORMATS.filter(
				format => !('kind' in COLOR_FORMAT_SHAPES[format])
			)
		).toEqual([...COLOR_FORMATS]);
	});

	it('leaves no format without a channel to name', () => {
		for (const format of COLOR_FORMATS) {
			expect(COLOR_FORMAT_SHAPES[format].channels.length).toBeGreaterThan(
				0
			);
		}
	});

	it('starts every format blank and assembling to nothing', () => {
		for (const format of COLOR_FORMATS) {
			const blank = emptyChannelValues(format);

			expect(blank.channels).toHaveLength(channelCount(format));
			expect(assembleColor(format, blank)).toBe('');
		}
	});
});

describe('channel labels', () => {
	it('labels each channel with its MDN notation, casing included', () => {
		const notation = Object.fromEntries(
			CHANNEL_FORMATS.map(format => [
				format,
				COLOR_FORMAT_SHAPES[format].channels.map(
					definition => definition.shortLabel
				),
			])
		);

		expect(notation).toEqual({
			rgb: ['R', 'G', 'B'],
			hsl: ['H', 'S', 'L'],
			hwb: ['H', 'W', 'B'],
			lab: ['L', 'a', 'b'],
			lch: ['L', 'C', 'H'],
			oklab: ['L', 'a', 'b'],
			oklch: ['L', 'C', 'H'],
		});
	});

	it('keeps the lab and oklab opponent axes lowercase', () => {
		for (const format of ['lab', 'oklab'] as const) {
			const [lightness, a, b] = COLOR_FORMAT_SHAPES[format].channels;

			expect(lightness?.shortLabel).toBe('L');
			expect(a?.shortLabel).toBe('a');
			expect(b?.shortLabel).toBe('b');
		}
	});

	it('marks a field with the channel rather than the unit', () => {
		expect(channelMarker(definitionFor('oklch', 'l'))).toBe('L');
		expect(channelMarker(definitionFor('oklch', 'c'))).toBe('C');
		expect(channelMarker(definitionFor('oklch', 'h'))).toBe('H');
		expect(channelMarker(definitionFor('lab', 'a'))).toBe('a');
		expect(channelMarker(definitionFor('rgb', 'g'))).toBe('G');
	});

	it('never puts a unit glyph on a field', () => {
		for (const format of CHANNEL_FORMATS) {
			for (const definition of COLOR_FORMAT_SHAPES[format].channels) {
				const marker = channelMarker(definition);

				expect(marker).not.toContain('№');
				expect(marker).not.toContain('%');
				expect(marker).not.toContain('∠');
			}
		}
	});
});

describe('assembly', () => {
	const cases: [(typeof COLOR_FORMATS)[number], string[], string][] = [
		['named', ['red'], 'red'],
		['hex', ['ff0000'], '#ff0000'],
		['rgb', ['255', '0', '0'], 'rgb(255 0 0)'],
		['hsl', ['0', '100', '50'], 'hsl(0 100 50)'],
		['hwb', ['0', '0', '0'], 'hwb(0 0 0)'],
		['lab', ['53.241', '80.092', '67.203'], 'lab(53.241 80.092 67.203)'],
		['lch', ['53.241', '104.552', '40'], 'lch(53.241 104.552 40)'],
		['oklab', ['0.628', '0.2248', '0.1258'], 'oklab(0.628 0.2248 0.1258)'],
		['oklch', ['0.628', '0.2577', '29.23'], 'oklch(0.628 0.2577 29.23)'],
	];

	it.each(cases)(
		'assembles %s from bare numbers with no unit appended',
		(format, channels, expected) => {
			expect(assembleColor(format, values(channels))).toBe(expected);
		}
	);

	it.each(cases)('assembles %s into its own format', (format, channels) => {
		expect(detectColorFormat(assembleColor(format, values(channels)))).toBe(
			format
		);
	});

	it('never leaks a marker glyph into the assembled string', () => {
		for (const [format, channels] of cases) {
			const assembled = assembleColor(format, values(channels));

			expect(assembled).not.toContain('№');
			expect(assembled).not.toContain('∠');
			expect(assembled).not.toContain(':');
		}
	});

	it('emits no alpha, because there is no alpha field', () => {
		expect(assembleColor('rgb', values(['255', '0', '0']))).toBe(
			'rgb(255 0 0)'
		);
		expect(assembleColor('rgb', values(['255', '0', '0']))).not.toContain(
			'/'
		);
	});

	it('skips a blank channel without leaving a gap', () => {
		expect(assembleColor('oklch', values(['0.7', '', '29']))).toBe(
			'oklch(0.7 29)'
		);
	});

	it('trims surrounding whitespace without touching the value', () => {
		expect(assembleColor('rgb', values(['  255  ', '0', '0']))).toBe(
			'rgb(255 0 0)'
		);
	});
});

describe('a typed unit reaches the request untouched', () => {
	it.each(['180', '180deg', '0.5turn', '100grad', '2rad', '100%', 'none'])(
		'sends a hue of %s exactly as typed',
		typed => {
			expect(assembleColor('hsl', values([typed, '100%', '50%']))).toBe(
				`hsl(${typed} 100% 50%)`
			);
		}
	);

	it('sends 50% typed into a hue field and nothing else', () => {
		expect(assembleColor('hsl', values(['50%', '100%', '50%']))).toBe(
			'hsl(50% 100% 50%)'
		);
	});

	it('appends no unit to a value that already carries one', () => {
		const assembled = assembleColor('hsl', values(['30deg', '100', '50']));

		expect(assembled).toBe('hsl(30deg 100 50)');
		expect(assembled).not.toContain('degdeg');
	});

	it('appends no percent sign to a percentage slot left bare', () => {
		expect(assembleColor('hsl', values(['0', '100', '50']))).toBe(
			'hsl(0 100 50)'
		);
	});

	it.each(CHANNEL_FORMATS)(
		'leaves a percentage typed into any %s channel alone',
		format => {
			const channels = COLOR_FORMAT_SHAPES[format].channels.map(
				() => '50%'
			);

			expect(assembleColor(format, values(channels))).toBe(
				`${format}(50% 50% 50%)`
			);
		}
	);
});

describe('placeholders', () => {
	const cases: [string, string, string][] = [
		['rgb', 'r', '0-255'],
		['rgb', 'g', '0-255'],
		['hsl', 's', '0-100%'],
		['hsl', 'l', '0-100%'],
		['hwb', 'w', '0-100%'],
		['hwb', 'b', '0-100%'],
		['lab', 'l', '0-100'],
		['lab', 'a', '-125-125'],
		['lab', 'b', '-125-125'],
		['lch', 'l', '0-100'],
		['lch', 'c', '0-150+'],
		['oklab', 'l', '0-1'],
		['oklab', 'a', '-0.4-0.4'],
		['oklch', 'l', '0-1'],
		['oklch', 'c', '0-0.4+'],
	];

	it.each(cases)('%s %s reads %s', (format, key, expected) => {
		const definition = definitionFor(
			format as (typeof COLOR_FORMATS)[number],
			key
		);

		expect(channelPlaceholder(definition)).toBe(expected);
	});

	it.each(['hsl', 'hwb', 'lch', 'oklch'] as const)(
		'states a bare degree range for %s hue',
		format => {
			expect(channelPlaceholder(definitionFor(format, 'h'))).toBe(
				'0-360'
			);
		}
	);

	it('advertises no suffix a bare hue does not need', () => {
		for (const format of ['hsl', 'hwb', 'lch', 'oklch'] as const) {
			const placeholder = channelPlaceholder(definitionFor(format, 'h'));

			expect(placeholder).not.toContain('deg');
			expect(placeholder).not.toContain('turn');
			expect(placeholder).not.toContain('%');
		}
	});

	it('never quotes 150% for chroma, because 100% already is 150', () => {
		expect(channelPlaceholder(definitionFor('lch', 'c'))).not.toContain(
			'150%'
		);
	});
});

describe('paste', () => {
	it('reads rgb in either spelling', () => {
		expect(parseColorPaste('rgb(255, 0, 0)', 'rgb')).toEqual(
			values(['255', '0', '0'])
		);
		expect(parseColorPaste('rgb(255 0 0)', 'rgb')).toEqual(
			values(['255', '0', '0'])
		);
	});

	it('distributes a pasted angle verbatim rather than splitting it', () => {
		expect(parseColorPaste('hsl(0.5turn 100% 50%)', 'hsl')).toEqual(
			values(['0.5turn', '100%', '50%'])
		);
	});

	it.each(['deg', 'turn', 'rad', 'grad'])(
		'keeps a pasted %s on the hue value',
		unit => {
			const parsed = parseColorPaste(`hsl(0.5${unit} 100% 50%)`, 'hsl');

			expect(parsed?.channels[0]).toBe(`0.5${unit}`);
			expect(assembleColor('hsl', parsed ?? values([]))).toBe(
				`hsl(0.5${unit} 100% 50%)`
			);
		}
	);

	it('keeps a pasted percentage as written rather than rescaling it', () => {
		const parsed = parseColorPaste('oklch(62.8% 0.2577 29.23)', 'oklch');

		expect(parsed?.channels).toEqual(['62.8%', '0.2577', '29.23']);
		expect(assembleColor('oklch', parsed ?? values([]))).toBe(
			'oklch(62.8% 0.2577 29.23)'
		);
	});

	it('drops a pasted alpha and still fills the colour channels', () => {
		expect(parseColorPaste('rgb(255 0 0 / 50%)', 'rgb')).toEqual(
			values(['255', '0', '0'])
		);
		expect(parseColorPaste('rgba(255, 0, 0, 0.5)', 'rgb')).toEqual(
			values(['255', '0', '0'])
		);
	});

	it('reads hex in either case, with or without a hash', () => {
		expect(parseColorPaste('#ff0000', 'hex')?.channels).toEqual(['ff0000']);
		expect(parseColorPaste('#FF0000', 'hex')?.channels).toEqual(['FF0000']);
		expect(parseColorPaste('ff0000', 'hex')?.channels).toEqual(['ff0000']);
	});

	it('ignores a paste whose format is not the selected one', () => {
		expect(parseColorPaste('#ff0000', 'rgb')).toBeNull();
		expect(parseColorPaste('rgb(255 0 0)', 'hsl')).toBeNull();
	});

	it('ignores a paste that is not a colour string', () => {
		expect(parseColorPaste('hello world', 'rgb')).toBeNull();
		expect(parseColorPaste('255', 'rgb')).toBeNull();
		expect(parseColorPaste('notahex', 'hex')).toBeNull();
		expect(parseColorPaste('red', 'named')).toBeNull();
	});

	it('ignores the wrong number of values', () => {
		expect(parseColorPaste('rgb(255 0)', 'rgb')).toBeNull();
		expect(parseColorPaste('rgb(255 0 0 0.5 1)', 'rgb')).toBeNull();
	});
});

describe('what the live contract accepts', () => {
	it('assembles only forms the API was recorded as accepting', () => {
		expect(assembleColor('hsl', values(['0', '100', '50']))).toBe(
			'hsl(0 100 50)'
		);
		expect(assembleColor('hwb', values(['0', '0', '0']))).toBe(
			'hwb(0 0 0)'
		);
		expect(assembleColor('oklch', values(['0.7', '0.2', '180']))).toBe(
			'oklch(0.7 0.2 180)'
		);
		expect(assembleColor('oklch', values(['70%', '0.2', '180']))).toBe(
			'oklch(70% 0.2 180)'
		);
		expect(assembleColor('hsl', values(['180deg', '100%', '50%']))).toBe(
			'hsl(180deg 100% 50%)'
		);
	});
});

describe('resolving a finding to a channel', () => {
	it('resolves the same key to different fields in different formats', () => {
		expect(channelIndex('lch', 'l')).toBe(0);
		expect(channelIndex('hsl', 'l')).toBe(2);
		expect(channelIndex('rgb', 'b')).toBe(2);
		expect(channelIndex('lab', 'b')).toBe(2);
		expect(channelIndex('lab', 'a')).toBe(1);
	});

	it('returns -1 for a key the current shape does not have', () => {
		expect(channelIndex('rgb', 'h')).toBe(-1);
		expect(channelIndex('oklch', 's')).toBe(-1);
		expect(channelIndex('rgb', 'nonsense')).toBe(-1);
	});

	it('resolves the single-channel formats to their one field', () => {
		expect(channelIndex('hex', 'value')).toBe(0);
		expect(channelIndex('named', 'value')).toBe(0);
	});

	it('returns -1 for a key a single-channel format does not have', () => {
		expect(channelIndex('hex', 'l')).toBe(-1);
		expect(channelIndex('named', 'l')).toBe(-1);
		expect(channelIndex(null, 'l')).toBe(-1);
	});

	it('returns -1 when no channel was reported', () => {
		expect(channelIndex('oklch', undefined)).toBe(-1);
	});

	it('keeps only the keys the current shape knows', () => {
		expect(
			knownChannelKeys('oklch', ['l', 's', undefined, 'h', 'nonsense'])
		).toEqual(['l', 'h']);
		expect(knownChannelKeys('hex', ['l'])).toEqual([]);
		expect(knownChannelKeys(null, ['l'])).toEqual([]);
	});

	it('treats a hue slot as the channel percentages cannot name', () => {
		expect(isHueChannel(definitionFor('hsl', 'h'))).toBe(true);
		expect(isHueChannel(definitionFor('hsl', 's'))).toBe(false);
	});
});

describe('blank channels', () => {
	it('names a single blank channel', () => {
		const fault = findBlankChannels('oklch', {
			channels: ['0.7', '', '29'],
		});

		expect(fault?.keys).toEqual(['c']);
		expect(fault?.message).toBe("'chroma' is required");
	});

	it('names the blank channel rather than a fixed one', () => {
		const lightness = findBlankChannels('oklch', {
			channels: ['', '0.2', '29'],
		});

		expect(lightness?.keys).toEqual(['l']);
		expect(lightness?.message).toBe("'lightness' is required");

		const hue = findBlankChannels('hsl', {
			channels: ['', '100', '50'],
		});

		expect(hue?.keys).toEqual(['h']);
		expect(hue?.message).toBe("'hue' is required");
	});

	it('names two blank channels together', () => {
		const fault = findBlankChannels('oklch', {
			channels: ['0.7', '', ''],
		});

		expect(fault?.keys).toEqual(['c', 'h']);
		expect(fault?.message).toBe("'chroma' and 'hue' are required");
	});

	it('names an opponent axis in its own lowercase form', () => {
		const fault = findBlankChannels('oklab', {
			channels: ['0.6', '', '0.1'],
		});

		expect(fault?.keys).toEqual(['a']);
		expect(fault?.message).toBe("'a axis' is required");
		expect(fault?.message).not.toContain('A axis');
	});

	it('names every channel when the whole colour is blank', () => {
		const fault = findBlankChannels('oklch', emptyChannelValues('oklch'));

		expect(fault?.keys).toEqual(['l', 'c', 'h']);
		expect(fault?.message).toBe('Please enter a color value!');
	});

	it('reports nothing when every channel is filled', () => {
		expect(
			findBlankChannels('oklch', { channels: ['0.7', '0.2', '29'] })
		).toBeNull();
	});

	it('treats whitespace as blank', () => {
		expect(
			findBlankChannels('oklch', { channels: ['0.7', '   ', '29'] })?.keys
		).toEqual(['c']);
	});

	it('reports nothing for a single-channel format that is filled', () => {
		expect(findBlankChannels('hex', { channels: ['ff0000'] })).toBeNull();
		expect(findBlankChannels('named', { channels: ['red'] })).toBeNull();
		expect(findBlankChannels(null, { channels: [''] })).toBeNull();
	});

	it.each([
		['hex', 'A hex value is required'],
		['named', 'A color name is required'],
	] as const)(
		'declares the %s channel required without quoting it',
		(format, expected) => {
			const fault = findBlankChannels(format, { channels: [''] });

			expect(fault?.keys).toEqual(['value']);
			expect(fault?.message).toBe(expected);
			expect(fault?.message).not.toContain("'");
		}
	);

	it('keeps the quotes wherever a blank channel has a sibling to be told from', () => {
		expect(
			findBlankChannels('rgb', { channels: ['255', '', '0'] })?.message
		).toBe("'green' is required");
		expect(
			findBlankChannels('oklch', { channels: ['0.7', '', ''] })?.message
		).toBe("'chroma' and 'hue' are required");
	});

	it('treats a single channel of whitespace as blank, not as a space fault', () => {
		const fault = findBlankChannels('hex', { channels: ['   '] });

		expect(fault?.keys).toEqual(['value']);
		expect(fault?.message).toBe('A hex value is required');
	});

	it('names a channel for every fault a blank colour can raise', () => {
		for (const format of COLOR_FORMATS) {
			const fault = findBlankChannels(format, emptyChannelValues(format));

			expect(fault?.keys).toEqual(
				COLOR_FORMAT_SHAPES[format].channels.map(
					definition => definition.key
				)
			);
		}
	});
});

describe('spaced channels', () => {
	it.each([
		['hex', 'A hex value cannot contain a space'],
		['named', 'A color name cannot contain a space'],
	] as const)(
		'declares the %s channel unspaceable without quoting it',
		(format, expected) => {
			const fault = findSpacedChannels(format, {
				channels: ['ff 0000'],
			});

			expect(fault?.keys).toEqual(['value']);
			expect(fault?.message).toBe(expected);
			expect(fault?.message).not.toContain("'");
		}
	);

	it('names the spaced channel alone and lists two together', () => {
		expect(
			findSpacedChannels('rgb', { channels: ['255', '0 0', '0'] })
		).toEqual({ keys: ['g'], message: "'green' cannot contain a space" });
		expect(
			findSpacedChannels('rgb', { channels: ['2 55', '0', '0 0'] })
		).toEqual({
			keys: ['r', 'b'],
			message: "'red' and 'blue' cannot contain a space",
		});
	});

	it('reports nothing when no channel carries an inner space', () => {
		expect(
			findSpacedChannels('rgb', { channels: [' 255 ', '0', '0'] })
		).toBeNull();
		expect(findSpacedChannels('hex', { channels: ['ff0000'] })).toBeNull();
		expect(findSpacedChannels(null, { channels: ['a b'] })).toBeNull();
	});
});
