import type { SelectOption } from '@/components/Select';
import { FALLBACK_COLOR_FORMAT_OPTIONS } from '@/colors/useColorFormats';

/**
 * One option of the Select, for the colour formats. Elyx calls it once per
 * item, so each item takes the format at its own index.
 */
export function selectOption(
	_props: Record<string, never> = {},
	index = 0
): SelectOption {
	const option =
		FALLBACK_COLOR_FORMAT_OPTIONS[index % FALLBACK_COLOR_FORMAT_OPTIONS.length];

	return { value: option?.name ?? '', label: option?.label ?? '' };
}
