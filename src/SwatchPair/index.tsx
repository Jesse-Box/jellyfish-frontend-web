import Swatch from './swatch';

interface SwatchPairProps {
	original: string;
	rgba: string;
}

function SwatchPair({ original, rgba }: SwatchPairProps) {
	return (
		<div className="flex flex-col">
			{/* Paired swatches sit flush, original above transparent */}
			<div className="flex flex-col overflow-hidden rounded-md border border-border">
				<Swatch color={original} label="Original" value={original} />
				<Swatch color={rgba} label="Transparent" value={rgba} />
			</div>
		</div>
	);
}

export default SwatchPair;
