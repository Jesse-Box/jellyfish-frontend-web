import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Swatch from './swatch';

interface SwatchPairProps {
	position?: number;
	original: string;
	translucent: string;
	/** The background the translucent colour is seen against. */
	backdrop?: string;
}

function copyToClipboard(value: string) {
	void navigator.clipboard?.writeText(value).catch(() => undefined);
}

function SwatchPair({
	position,
	original,
	translucent,
	backdrop,
}: SwatchPairProps) {
	return (
		<div className="flex items-start gap-2">
			{position !== undefined && (
				<span
					aria-hidden="true"
					className="mt-1.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-medium tabular-nums text-secondary-foreground"
				>
					{position}
				</span>
			)}

			<div className="flex min-w-0 flex-1 flex-col">
				<div className="flex h-14 items-center gap-2">
					<Swatch
						color={original}
						label="Original"
						value={original}
						position="top"
					/>
					<div className="flex min-w-0 flex-1 flex-col">
						<span className="text-xs leading-snug font-semibold">
							Opaque
						</span>
						<span className="text-sm leading-snug break-all">
							{original}
						</span>
					</div>
				</div>

				<div className="flex h-14 items-center gap-2">
					<Swatch
						color={translucent}
						label="Transparent"
						value={translucent}
						position="bottom"
						backdrop={backdrop}
					/>
					<div className="flex min-w-0 flex-1 flex-col">
						<span className="text-xs leading-snug font-semibold">
							Translucent
						</span>
						<span className="text-sm leading-snug break-all">
							{translucent}
						</span>
					</div>
					<Button
						type="button"
						variant="secondary"
						size="icon"
						aria-label={`Copy ${translucent}`}
						onClick={() => copyToClipboard(translucent)}
					>
						<Copy />
					</Button>
				</div>
			</div>
		</div>
	);
}

export default SwatchPair;
