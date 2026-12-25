import { describe, expect, it } from 'vitest';
import {
	ANGLE_UNITS,
	COLOR_FORMAT_SHAPES,
	assembleColor,
	channelCount,
	channelIndex,
	channelPlaceholder,
	defaultUnits,
	emptyChannelValues,
	findBlankChannels,
	isHueChannel,
	knownChannelKeys,
	parseColorPaste,
	channelMarker,
	unitsForChannel,
	type ChannelUnit,
} from './channels';
import { COLOR_FORMATS, detectColorFormat } from './colorFormat';

function values(channels: string[], units: ChannelUnit[]) {
	return { channels, units };
}

function withDefaults(
	format: (typeof COLOR_FORMATS)[number],
	channels: string[]
) {
	return { channels, units: defaultUnits(format) };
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
	format => COLOR_FORMAT_SHAPES[format].kind === 'channels'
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

	it('keeps named and hex free of channels', () => {
		expect(COLOR_FORMAT_SHAPES.named.channels).toHaveLength(0);
		expect(COLOR_FORMAT_SHAPES.hex.channels).toHaveLength(0);
		expect(channelCount('named')).toBe(1);
		expect(channelCount('hex')).toBe(1);
	});
});

describe('units offered per channel', () => {
	it('offers number and percentage on every non-hue channel', () => {
		const valueChannels = CHANNEL_FORMATS.flatMap(format =>
			COLOR_FORMAT_SHAPES[format].channels.filter(
				definition => !isHueChannel(definition)
			)
		);

		expect(valueChannels.length).toBeGreaterThan(0);
		expect(
			valueChannels.map(definition => unitsForChannel(definition))
		).toEqual(valueChannels.map(() => ['number', 'percentage']));
	});

	it('offers every angle unit on hue, and never a percentage or bare number', () => {
		for (const format of ['hsl', 'hwb', 'lch', 'oklch'] as const) {
			const definition = definitionFor(format, 'h');
			const units = unitsForChannel(definition);

			expect(units).toEqual([...ANGLE_UNITS]);
			expect(units).not.toContain('percentage');
			expect(units).not.toContain('number');
		}
	});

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
		expect(channelMarker(definitionFor('oklch', 'l'))).toBe('L:');
		expect(channelMarker(definitionFor('oklch', 'c'))).toBe('C:');
		expect(channelMarker(definitionFor('oklch', 'h'))).toBe('H:');
		expect(channelMarker(definitionFor('lab', 'a'))).toBe('a:');
		expect(channelMarker(definitionFor('rgb', 'g'))).toBe('G:');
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

describe('defaults', () => {
	it('match what each format emitted before units existed', () => {
		expect(defaultUnits('rgb')).toEqual(['number', 'number', 'number']);
		expect(defaultUnits('hsl')).toEqual([
			'deg',
			'percentage',
			'percentage',
		]);
		expect(defaultUnits('hwb')).toEqual([
			'deg',
			'percentage',
			'percentage',
		]);
		expect(defaultUnits('lab')).toEqual(['number', 'number', 'number']);
		expect(defaultUnits('lch')).toEqual(['number', 'number', 'deg']);
		expect(defaultUnits('oklab')).toEqual(['number', 'number', 'number']);
		expect(defaultUnits('oklch')).toEqual(['number', 'number', 'deg']);
	});

	it('starts every format blank and assembling to nothing', () => {
		for (const format of COLOR_FORMATS) {
			const blank = emptyChannelValues(format);

			expect(blank.channels).toHaveLength(channelCount(format));
			expect(blank.units).toEqual(defaultUnits(format));
			expect(assembleColor(format, blank)).toBe('');
		}
	});
});

describe('assembly with default units', () => {
	const cases: [(typeof COLOR_FORMATS)[number], string[], string][] = [
		['named', ['red'], 'red'],
		['hex', ['ff0000'], '#ff0000'],
		['rgb', ['255', '0', '0'], 'rgb(255 0 0)'],
		['hsl', ['0', '100', '50'], 'hsl(0deg 100% 50%)'],
		['hwb', ['0', '0', '0'], 'hwb(0deg 0% 0%)'],
		['lab', ['53.241', '80.092', '67.203'], 'lab(53.241 80.092 67.203)'],
		['lch', ['53.241', '104.552', '40'], 'lch(53.241 104.552 40deg)'],
		['oklab', ['0.628', '0.2248', '0.1258'], 'oklab(0.628 0.2248 0.1258)'],
		['oklch', ['0.628', '0.2577', '29.23'], 'oklch(0.628 0.2577 29.23deg)'],
	];

	it.each(cases)('assembles %s', (format, channels, expected) => {
		expect(assembleColor(format, withDefaults(format, channels))).toBe(
			expected
		);
	});

	it.each(cases)('assembles %s into its own format', (format, channels) => {
		expect(
			detectColorFormat(
				assembleColor(format, withDefaults(format, channels))
			)
		).toBe(format);
	});

	it('never leaks a marker glyph into the assembled string', () => {
		for (const [format, channels] of cases) {
			const assembled = assembleColor(
				format,
				withDefaults(format, channels)
			);

			expect(assembled).not.toContain('№');
			expect(assembled).not.toContain('∠');
		}
	});

	it('emits no alpha, because there is no alpha field', () => {
		expect(
			assembleColor('rgb', withDefaults('rgb', ['255', '0', '0']))
		).toBe('rgb(255 0 0)');
		expect(
			assembleColor('rgb', withDefaults('rgb', ['255', '0', '0']))
		).not.toContain('/');
	});
});

describe('assembly honours the chosen unit per channel', () => {
	it('appends a percent sign to the chosen channel only', () => {
		expect(
			assembleColor(
				'rgb',
				values(['100', '0', '0'], ['percentage', 'number', 'number'])
			)
		).toBe('rgb(100% 0 0)');
	});

	it('leaves neighbours alone when the middle channel changes unit', () => {
		expect(
			assembleColor(
				'rgb',
				values(['255', '50', '0'], ['number', 'percentage', 'number'])
			)
		).toBe('rgb(255 50% 0)');
	});

	it('lets hsl be written in plain numbers', () => {
		expect(
			assembleColor(
				'hsl',
				values(['0', '100', '50'], ['deg', 'number', 'number'])
			)
		).toBe('hsl(0deg 100 50)');
	});

	it.each(ANGLE_UNITS)('carries the %s unit on hue', unit => {
		const assembled = assembleColor(
			'hsl',
			values(['0.5', '100', '50'], [unit, 'percentage', 'percentage'])
		);

		expect(assembled).toBe(`hsl(0.5${unit} 100% 50%)`);
	});

	it('writes oklch lightness as a percentage when chosen', () => {
		expect(
			assembleColor(
				'oklch',
				values(
					['62.8', '0.2577', '29.23'],
					['percentage', 'number', 'deg']
				)
			)
		).toBe('oklch(62.8% 0.2577 29.23deg)');
	});
});

describe('placeholders', () => {
	const cases: [string, string, ChannelUnit, string][] = [
		['rgb', 'r', 'number', '0-255'],
		['rgb', 'r', 'percentage', '0-100%'],
		['hsl', 's', 'number', '0-100'],
		['hsl', 's', 'percentage', '0-100%'],
		['hwb', 'w', 'number', '0-100'],
		['lab', 'l', 'number', '0-100'],
		['lab', 'l', 'percentage', '0-100%'],
		['lab', 'a', 'number', '-125-125'],
		['lab', 'a', 'percentage', '-100%-100%'],
		['lch', 'l', 'number', '0-100'],
		['lch', 'c', 'number', '0-150+'],
		['lch', 'c', 'percentage', '0-100%+'],
		['oklab', 'l', 'number', '0-1'],
		['oklab', 'a', 'number', '-0.4-0.4'],
		['oklab', 'a', 'percentage', '-100%-100%'],
		['oklch', 'l', 'number', '0-1'],
		['oklch', 'c', 'number', '0-0.4+'],
		['oklch', 'c', 'percentage', '0-100%+'],
	];

	it.each(cases)('%s %s in %s reads %s', (format, key, unit, expected) => {
		const definition = definitionFor(
			format as (typeof COLOR_FORMATS)[number],
			key
		);

		expect(channelPlaceholder(definition, unit)).toBe(expected);
	});

	const hueCases: [ChannelUnit, string][] = [
		['deg', '0-360deg'],
		['turn', '0-1turn'],
		['rad', '0-6.2832rad'],
		['grad', '0-400grad'],
	];

	it.each(hueCases)('hue in %s reads %s', (unit, expected) => {
		expect(channelPlaceholder(definitionFor('hsl', 'h'), unit)).toBe(
			expected
		);
	});

	it('states the same hue ranges for every hue-bearing format', () => {
		for (const format of ['hsl', 'hwb', 'lch', 'oklch'] as const) {
			for (const [unit, expected] of hueCases) {
				expect(
					channelPlaceholder(definitionFor(format, 'h'), unit)
				).toBe(expected);
			}
		}
	});

	it('never quotes 150% for chroma, because 100% already is 150', () => {
		expect(
			channelPlaceholder(definitionFor('lch', 'c'), 'percentage')
		).not.toContain('150');
	});
});

describe('paste', () => {
	it('reads rgb in either spelling', () => {
		expect(parseColorPaste('rgb(255, 0, 0)', 'rgb')).toEqual(
			values(['255', '0', '0'], ['number', 'number', 'number'])
		);
		expect(parseColorPaste('rgb(255 0 0)', 'rgb')).toEqual(
			values(['255', '0', '0'], ['number', 'number', 'number'])
		);
	});

	it('sets each channel unit to match a mixed paste', () => {
		expect(
			parseColorPaste('oklch(62.8% 0.2577 29.23deg)', 'oklch')
		).toEqual(
			values(['62.8', '0.2577', '29.23'], ['percentage', 'number', 'deg'])
		);
	});

	it('keeps a pasted percentage as written rather than rescaling it', () => {
		const parsed = parseColorPaste('oklch(62.8% 0.2577 29.23)', 'oklch');

		expect(parsed?.channels[0]).toBe('62.8');
		expect(parsed?.units[0]).toBe('percentage');
		expect(assembleColor('oklch', parsed ?? values([], []))).toBe(
			'oklch(62.8% 0.2577 29.23deg)'
		);
	});

	it.each(ANGLE_UNITS)(
		'selects %s from a pasted angle without converting',
		unit => {
			const parsed = parseColorPaste(`hsl(0.5${unit} 100% 50%)`, 'hsl');

			expect(parsed?.channels[0]).toBe('0.5');
			expect(parsed?.units[0]).toBe(unit);
			expect(assembleColor('hsl', parsed ?? values([], []))).toBe(
				`hsl(0.5${unit} 100% 50%)`
			);
		}
	);

	it('reads a bare hue number as degrees, as CSS does', () => {
		const parsed = parseColorPaste('hsl(180 100% 50%)', 'hsl');

		expect(parsed?.channels[0]).toBe('180');
		expect(parsed?.units[0]).toBe('deg');
	});

	it('drops a pasted alpha and still fills the colour channels', () => {
		expect(parseColorPaste('rgb(255 0 0 / 50%)', 'rgb')).toEqual(
			values(['255', '0', '0'], ['number', 'number', 'number'])
		);
		expect(parseColorPaste('rgba(255, 0, 0, 0.5)', 'rgb')).toEqual(
			values(['255', '0', '0'], ['number', 'number', 'number'])
		);
	});

	it('reads hex in either case, with or without a hash', () => {
		expect(parseColorPaste('#ff0000', 'hex')?.channels).toEqual(['ff0000']);
		expect(parseColorPaste('#FF0000', 'hex')?.channels).toEqual(['FF0000']);
		expect(parseColorPaste('ff0000', 'hex')?.channels).toEqual(['ff0000']);
	});

	it('rejects an angle on a channel that is not a hue, as the backend does', () => {
		expect(parseColorPaste('rgb(255deg 0 0)', 'rgb')).toBeNull();
		expect(parseColorPaste('lab(50deg 0 0)', 'lab')).toBeNull();
	});

	it('rejects a percentage on a hue, as the backend does', () => {
		expect(parseColorPaste('hsl(50% 100% 50%)', 'hsl')).toBeNull();
		expect(parseColorPaste('oklch(0.6 0.2 50%)', 'oklch')).toBeNull();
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
		expect(
			assembleColor(
				'hsl',
				values(['0', '100', '50'], ['deg', 'number', 'number'])
			)
		).toBe('hsl(0deg 100 50)');
		expect(
			assembleColor(
				'rgb',
				values(
					['100', '0', '0'],
					['percentage', 'percentage', 'percentage']
				)
			)
		).toBe('rgb(100% 0% 0%)');
		expect(
			assembleColor(
				'rgb',
				values(['255', '0', '0'], ['number', 'percentage', 'number'])
			)
		).toBe('rgb(255 0% 0)');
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

	it('returns -1 for formats that have no channels at all', () => {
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
});

describe('blank channels', () => {
	it('names a single blank channel', () => {
		const fault = findBlankChannels('oklch', {
			channels: ['0.7', '', '29'],
			units: defaultUnits('oklch'),
		});

		expect(fault?.keys).toEqual(['c']);
		expect(fault?.message).toBe("'chroma' is required");
	});

	it('names the blank channel rather than a fixed one', () => {
		const lightness = findBlankChannels('oklch', {
			channels: ['', '0.2', '29'],
			units: defaultUnits('oklch'),
		});

		expect(lightness?.keys).toEqual(['l']);
		expect(lightness?.message).toBe("'lightness' is required");

		const hue = findBlankChannels('hsl', {
			channels: ['', '100', '50'],
			units: defaultUnits('hsl'),
		});

		expect(hue?.keys).toEqual(['h']);
		expect(hue?.message).toBe("'hue' is required");
	});

	it('names two blank channels together', () => {
		const fault = findBlankChannels('oklch', {
			channels: ['0.7', '', ''],
			units: defaultUnits('oklch'),
		});

		expect(fault?.keys).toEqual(['c', 'h']);
		expect(fault?.message).toBe("'chroma' and 'hue' are required");
	});

	it('names an opponent axis in its own lowercase form', () => {
		const fault = findBlankChannels('oklab', {
			channels: ['0.6', '', '0.1'],
			units: defaultUnits('oklab'),
		});

		expect(fault?.keys).toEqual(['a']);
		expect(fault?.message).toBe("'a axis' is required");
		expect(fault?.message).not.toContain('A axis');
	});

	it('reports nothing when every channel is blank', () => {
		expect(
			findBlankChannels('oklch', emptyChannelValues('oklch'))
		).toBeNull();
	});

	it('reports nothing when every channel is filled', () => {
		expect(
			findBlankChannels('oklch', {
				channels: ['0.7', '0.2', '29'],
				units: defaultUnits('oklch'),
			})
		).toBeNull();
	});

	it('treats whitespace as blank', () => {
		expect(
			findBlankChannels('oklch', {
				channels: ['0.7', '   ', '29'],
				units: defaultUnits('oklch'),
			})?.keys
		).toEqual(['c']);
	});

	it('reports nothing for formats without channels', () => {
		expect(
			findBlankChannels('hex', {
				channels: ['ff0000'],
				units: ['number'],
			})
		).toBeNull();
		expect(
			findBlankChannels('named', { channels: ['red'], units: ['number'] })
		).toBeNull();
		expect(
			findBlankChannels(null, { channels: [''], units: ['number'] })
		).toBeNull();
	});
});
