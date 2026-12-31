import SwatchPair from '@/components/SwatchPair';
import EmptyState from '@/components/EmptyState';
import type { ColorsResponse } from '@/colors/types';

interface ResultsProps {
	response: ColorsResponse | null;
	backgroundColor: string;
}

function Results({ response, backgroundColor }: ResultsProps) {
	const hasResults = Boolean(
		response && response.status === 'success' && response.results
	);

	return (
		<>
			<section className="flex flex-col gap-2">
				<h2 className="text-sm leading-tight font-semibold">Output</h2>

				{hasResults && response ? (
					<section
						role="list"
						aria-label="Color preview"
						className="flex flex-col gap-2 rounded-md border border-border p-2"
					>
						{response.results.map((result, index) => (
							<SwatchPair
                key={index}
								position={index + 1}
								original={result.original}
								translucent={result.translucent}
								backdrop={
									response.backgroundColor || backgroundColor
								}
							/>
						))}
					</section>
				) : (
					<EmptyState />
				)}
			</section>
		</>
	);
}

export default Results;
