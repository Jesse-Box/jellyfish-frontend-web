import { describe, expect, it } from 'vitest';
import { assembleColor, parseColorPaste } from './channels';
import type { ColorFormat } from './colorFormat';
import { COLOR_FORMATS } from './colorFormat';

type AssemblyCase = [ColorFormat, string[], string];
type PasteCase = [ColorFormat, string, string[] | null];

const ONE_PER_FORMAT: AssemblyCase[] = [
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

const SPELLING_EDGES: AssemblyCase[] = [
	['named', [''], ''],
	['named', ['  rebeccapurple  '], 'rebeccapurple'],
	['hex', ['#ff0000'], '#ff0000'],
	['hex', [''], ''],
	['hex', ['  abc  '], '#abc'],
	['hex', ['AABBCCDD'], '#AABBCCDD'],
	['rgb', ['', '', ''], ''],
	['rgb', ['  255  ', '0', '0'], 'rgb(255 0 0)'],
	['rgb', ['255', '', '0'], 'rgb(255 0)'],
	['hsl', ['180deg', '100%', '50%'], 'hsl(180deg 100% 50%)'],
	['hsl', ['0.5turn', '100grad', '2rad'], 'hsl(0.5turn 100grad 2rad)'],
	['hsl', ['none', 'none', 'none'], 'hsl(none none none)'],
	['oklch', ['70%', '0.2', '180'], 'oklch(70% 0.2 180)'],
	['oklch', ['0.7', '0.2', '180'], 'oklch(0.7 0.2 180)'],
	['oklab', ['62.8%', '0.2248', '0.1258'], 'oklab(62.8% 0.2248 0.1258)'],
	['lab', ['-0.5', '-80', '67'], 'lab(-0.5 -80 67)'],
];

const PASTE_CASES: PasteCase[] = [
	['named', 'red', null],
	['hex', '#ff0000', ['ff0000']],
	['hex', 'ff0000', ['ff0000']],
	['hex', '#FF0000', ['FF0000']],
	['hex', '#abc', ['abc']],
	['hex', '#abcd', ['abcd']],
	['hex', '#aabbccdd', ['aabbccdd']],
	['hex', 'notahex', null],
	['rgb', 'rgb(255 0 0)', ['255', '0', '0']],
	['rgb', 'rgb(255, 0, 0)', ['255', '0', '0']],
	['rgb', 'rgb(255 0 0 / 50%)', ['255', '0', '0']],
	['rgb', 'rgba(255, 0, 0, 0.5)', ['255', '0', '0']],
	['rgb', 'RGB(255 0 0)', ['255', '0', '0']],
	['rgb', 'rgb(255 0)', null],
	['rgb', 'rgb(255 0 0 0.5 1)', null],
	['rgb', 'hsl(0 100% 50%)', null],
	['rgb', '255', null],
	['rgb', 'hello world', null],
	['hsl', 'hsl(0.5turn 100% 50%)', ['0.5turn', '100%', '50%']],
	['hsl', 'hsl(0deg 100% 50%)', ['0deg', '100%', '50%']],
	['hsl', 'hsl(0,100%,50%)', ['0', '100%', '50%']],
	['hwb', 'hwb(0 0% 0%)', ['0', '0%', '0%']],
	['lab', 'lab(53.241 80.092 67.203)', ['53.241', '80.092', '67.203']],
	['lch', 'lch(53.241 104.552 40)', ['53.241', '104.552', '40']],
	['oklab', 'oklab(0.628 0.2248 0.1258)', ['0.628', '0.2248', '0.1258']],
	['oklch', 'oklch(62.8% 0.2577 29.23)', ['62.8%', '0.2577', '29.23']],
	['oklch', 'oklch(0.628 0.2577 29.23)', ['0.628', '0.2577', '29.23']],
];

describe('the assembled string every format sends', () => {
	it.each(ONE_PER_FORMAT)(
		'%s assembles to the spelling the API was recorded as accepting',
		(format, channels, expected) => {
			expect(assembleColor(format, { channels })).toBe(expected);
		}
	);

	it('covers every format the selector offers', () => {
		expect(ONE_PER_FORMAT.map(([format]) => format)).toEqual([
			...COLOR_FORMATS,
		]);
	});

	it.each(SPELLING_EDGES)(
		'%s with %j still assembles to the same string',
		(format, channels, expected) => {
			expect(assembleColor(format, { channels })).toBe(expected);
		}
	);

	it('assembles a null format as the bare first channel', () => {
		expect(assembleColor(null, { channels: ['  red  '] })).toBe('red');
		expect(assembleColor(null, { channels: [] })).toBe('');
	});
});

describe('the paste distribution every format accepts', () => {
	it.each(PASTE_CASES)(
		'%s reads %s the same way',
		(format, text, expected) => {
			expect(parseColorPaste(text, format)?.channels ?? null).toEqual(
				expected
			);
		}
	);

	it('reads nothing when no format is chosen', () => {
		expect(parseColorPaste('red', null)).toBeNull();
	});
});
