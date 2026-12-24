import { useEffect, useState } from 'react';
import {
	COLOR_FORMATS,
	COLOR_FORMAT_EXAMPLES,
	COLOR_FORMAT_LABELS,
	type ColorFormat,
} from './colorFormat';

export interface ColorFormatOption {
	name: ColorFormat;
	label: string;
	example: string;
}

export const FALLBACK_COLOR_FORMAT_OPTIONS: readonly ColorFormatOption[] =
	COLOR_FORMATS.map(name => ({
		name,
		label: COLOR_FORMAT_LABELS[name],
		example: COLOR_FORMAT_EXAMPLES[name],
	}));

const KNOWN_FORMATS = new Set<string>(COLOR_FORMATS);

function isColorFormat(candidate: unknown): candidate is ColorFormat {
	return typeof candidate === 'string' && KNOWN_FORMATS.has(candidate);
}

function readColorFormatOptions(body: unknown): ColorFormatOption[] {
	if (typeof body !== 'object' || body === null || !('formats' in body)) {
		return [];
	}

	const { formats } = body as Record<string, unknown>;

	if (!Array.isArray(formats)) {
		return [];
	}

	const options: ColorFormatOption[] = [];

	for (const entry of formats) {
		if (typeof entry !== 'object' || entry === null) {
			continue;
		}

		const { name, label, example } = entry as Record<string, unknown>;

		if (
			isColorFormat(name) &&
			typeof label === 'string' &&
			label &&
			typeof example === 'string' &&
			example
		) {
			options.push({ name, label, example });
		}
	}

	return options;
}

export function colorFormatsUrl(colorsUrl: string): string {
	const base = colorsUrl.endsWith('/') ? colorsUrl : `${colorsUrl}/`;

	return new URL('../formats/', base).toString();
}

export function useColorFormats(): readonly ColorFormatOption[] {
	const [options, setOptions] = useState<readonly ColorFormatOption[]>(
		FALLBACK_COLOR_FORMAT_OPTIONS
	);

	useEffect(() => {
		let active = true;

		const load = async () => {
			try {
				const response = await fetch(
					colorFormatsUrl(import.meta.env.VITE_API_BASE_URL)
				);

				if (!response.ok) {
					return;
				}

				const fetched = readColorFormatOptions(await response.json());

				if (active && fetched.length > 0) {
					setOptions(fetched);
				}
			} catch {
				return;
			}
		};

		void load();

		return () => {
			active = false;
		};
	}, []);

	return options;
}
