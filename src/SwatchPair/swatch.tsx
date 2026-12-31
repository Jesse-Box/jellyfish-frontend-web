interface SwatchProps {
	color: string;
	label: string;
	value: string;
	/** Which end of the stacked pair the chip sits at, so its corners round. */
	position?: 'top' | 'bottom';
	/** Painted behind the chip, so a translucent colour shows its effect. */
	backdrop?: string;
}

function Swatch({
	color,
	label,
	value,
	position = 'top',
	backdrop,
}: SwatchProps) {
	const description = `${label}: ${value}`;
	const corners = position === 'top' ? 'rounded-t-md' : 'rounded-b-md';

	const chip = (
		<div
			role="img"
			aria-label={description}
			title={description}
			className={`h-14 w-8 shrink-0 ${corners}`}
			style={{
				backgroundColor: color,
			}}
		/>
	);

	if (!backdrop) {
		return chip;
	}

	return (
		<div
			className={`h-14 w-8 shrink-0 overflow-hidden ${corners}`}
			style={{ backgroundColor: backdrop }}
		>
			{chip}
		</div>
	);
}

export default Swatch;
