interface SwatchProps {
	color: string;
	label: string;
	value: string;
}

function Swatch({ color, label, value }: SwatchProps) {
	const description = `${label}: ${value}`;

	return (
		<div
			role="img"
			aria-label={description}
			title={description}
			className="relative flex h-16 w-full items-end justify-start lg:h-20"
			style={{
				backgroundColor: color,
			}}
		>
			<span className="rounded bg-black/60 px-2 py-1 text-center text-xs leading-tight font-bold text-white drop-shadow-lg">
				{value}
			</span>
		</div>
	);
}

export default Swatch;
