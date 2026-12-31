import { describe, expect, it } from 'vitest';
import {
	COLOR_FORMATS,
	COLOR_FORMAT_EXAMPLES,
	COLOR_FORMAT_LABELS,
	detectColorFormat,
	matchesColorFormat,
	type ColorFormat,
} from './colorFormat';

type AssertMutuallyAssignable<A, B> = [A] extends [B]
	? [B] extends [A]
		? true
		: never
	: never;

const unionMatchesConstant: AssertMutuallyAssignable<
	ColorFormat,
	(typeof COLOR_FORMATS)[number]
> = true;

describe('the frozen contract', () => {
	it('keeps the union and the runtime constant in agreement', () => {
		expect(unionMatchesConstant).toBe(true);
	});

	it('holds exactly the nine members, in the backend order', () => {
		expect([...COLOR_FORMATS]).toEqual([
			'named',
			'hex',
			'rgb',
			'hsl',
			'hwb',
			'lab',
			'lch',
			'oklab',
			'oklch',
		]);
	});

	it('does not include rgba', () => {
		expect([...COLOR_FORMATS]).not.toContain('rgba');
	});

	it('labels and examples every member', () => {
		for (const format of COLOR_FORMATS) {
			expect(COLOR_FORMAT_LABELS[format]).toBeTruthy();
			expect(COLOR_FORMAT_EXAMPLES[format]).toBeTruthy();
		}
	});

	it('offers examples that validate under their own format', () => {
		for (const format of COLOR_FORMATS) {
			expect(
				matchesColorFormat(COLOR_FORMAT_EXAMPLES[format], format)
			).toBe(true);
		}
	});
});

describe('detection against the backend implementation', () => {
	const cases: [string, ColorFormat | null][] = [
		['red', 'named'],
		['RED', 'named'],
		['Red', 'named'],
		['  red  ', 'named'],
		['aliceblue', 'named'],
		['rebeccapurple', 'named'],
		['#f00', 'hex'],
		['#ffff', 'hex'],
		['#ff0000', 'hex'],
		['#ff0000ff', 'hex'],
		['#ff000', null],
		['#ff00000', null],
		['#xyz', null],
		['ff0000', null],
		['', null],
		['rgb(255, 0, 0)', 'rgb'],
		['rgba(255, 0, 0, 0.5)', 'rgb'],
		['RGBA(255,0,0,.5)', 'rgb'],
		['rgb(', 'rgb'],
		['hsl(0, 100%, 50%)', 'hsl'],
		['hwb(0 0% 0%)', 'hwb'],
		['lab(54% 81 70)', 'lab'],
		['lch(54% 107 41)', 'lch'],
		['oklab(0.63 0.22 0.13)', 'oklab'],
		['oklch(0.63 0.26 29)', 'oklch'],
		['OKLCH(0.63 0.26 29)', 'oklch'],
	];

	it.each(cases)('detects %j as %j', (value, expected) => {
		expect(detectColorFormat(value)).toBe(expected);
	});

	it('accepts all four hex digit lengths', () => {
		for (const value of ['#abc', '#abcd', '#aabbcc', '#aabbccdd']) {
			expect(matchesColorFormat(value, 'hex')).toBe(true);
		}
	});

	it('rejects hex digit lengths the backend rejects', () => {
		for (const value of ['#ab', '#abcde', '#abcdefg']) {
			expect(matchesColorFormat(value, 'hex')).toBe(false);
		}
	});

	it('accepts rgba under rgb without offering rgba as a format', () => {
		expect(matchesColorFormat('rgba(255, 0, 0, 0.5)', 'rgb')).toBe(true);
	});

	it('rejects a value belonging to a different format', () => {
		expect(matchesColorFormat('#ff0000', 'rgb')).toBe(false);
		expect(matchesColorFormat('rgb(255,0,0)', 'hex')).toBe(false);
		expect(matchesColorFormat('red', 'hex')).toBe(false);
		expect(matchesColorFormat('red', 'named')).toBe(true);
		expect(matchesColorFormat('oklab(0.6 0.1 0.1)', 'oklch')).toBe(false);
		expect(matchesColorFormat('lab(54% 81 70)', 'lch')).toBe(false);
	});

	it('validates named loosely, leaving unknown names to the backend', () => {
		expect(matchesColorFormat('blurple', 'named')).toBe(true);
		expect(matchesColorFormat('not a color', 'named')).toBe(false);
		expect(matchesColorFormat('red1', 'named')).toBe(false);
	});
});
