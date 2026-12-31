import type { ColorChannelValues } from '@/colors/channels';

interface ColorChannelValuesProps {
	/** What's typed in the field: one value, or one per channel, as "255 99 71". */
	typed?: string;
}

/** Makes a colour field's value for Elyx, from text a designer can edit. */
export function colorChannelValues({
	typed = '',
}: ColorChannelValuesProps = {}): ColorChannelValues {
	return { channels: typed.trim().split(/[\s,]+/) };
}
