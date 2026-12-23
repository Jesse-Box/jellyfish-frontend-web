import Swatch from './swatch';

interface SwatchPairProps {
	original: string;
	rgba: string;
}

function SwatchPair({ original, rgba }: SwatchPairProps) {
	return (
		<div className="flex flex-col">
			{/* Paired Swatches - No gap between original and transparent */}
			<div className="flex flex-col border border-white/20 rounded-md overflow-hidden">
				<Swatch color={original} label="Original" value={original} />
				<Swatch color={rgba} label="Transparent" value={rgba} />
			</div>
		</div>
	);
}

export default SwatchPair;
