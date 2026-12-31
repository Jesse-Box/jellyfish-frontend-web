import { Plus } from 'lucide-react';

function EmptyState() {
	return (
		<div className="flex w-full flex-col items-center gap-4 rounded-lg border border-dashed border-border p-6">
			<div className="flex size-10 items-center justify-center rounded-lg bg-muted">
				<Plus aria-hidden="true" className="size-6 text-foreground" />
			</div>
			<div className="flex w-full flex-col items-center gap-2 text-center max-w-md">
				<h3 className="text-lg leading-tight font-medium text-foreground">
					No colors generated yet
				</h3>
				<p className="text-sm text-muted-foreground">
					Enter a background color and at least one foreground color,
					then click{' '}
					<span className="font-semibold text-foreground">
						"Create Translucent Colors"
					</span>{' '}
					to see your color palette with transparency applied.
				</p>
			</div>
		</div>
	);
}

export default EmptyState;
