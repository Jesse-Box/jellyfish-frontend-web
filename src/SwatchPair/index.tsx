import Swatch from './swatch';

interface SwatchPairProps {
	original: string;
	translucent: string;
}

function SwatchPair({ original, translucent }: SwatchPairProps) {
	return (
		<div className="flex flex-col">
			{/* Paired swatches sit flush, original above transparent */}
			<div className="flex flex-col overflow-hidden rounded-md border border-border">
				<Swatch color={original} label="Original" value={original} />
				<Swatch
					color={translucent}
					label="Transparent"
					value={translucent}
				/>
			</div>
		</div>
	);
}

export default SwatchPair;
