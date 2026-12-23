const PLACEHOLDER_SWATCH_COLORS = [
	'bg-red-400',
	'bg-blue-500',
	'bg-green-500',
	'bg-yellow-400',
	'bg-purple-500',
	'bg-pink-400',
	'bg-indigo-500',
	'bg-teal-400',
	'bg-orange-400',
];

function EmptyState() {
	return (
		<div className="flex w-full items-center justify-center">
			<div className="mx-auto max-w-md p-8 text-center">
				<div className="mb-6">
					<div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-2xl border border-border p-3">
						<div className="grid h-full w-full grid-cols-3 gap-1">
							{PLACEHOLDER_SWATCH_COLORS.map(color => (
								<div
									key={color}
									className={`rounded-sm ${color}`}
								/>
							))}
						</div>
					</div>
				</div>
				<h3 className="mb-2 text-lg font-semibold">
					No colors generated yet
				</h3>
				<p className="mb-6 text-sm leading-relaxed text-muted-foreground">
					Enter a background color and at least one foreground color,
					then click{' '}
					<span className="font-semibold text-foreground">
						"Create Transparent Colors"
					</span>{' '}
					to see your color palette with transparency applied.
				</p>
			</div>
		</div>
	);
}

export default EmptyState;
