import { CircleCheck } from 'lucide-react';
import { Alert, AlertTitle } from '@/components/ui/alert';
import SwatchPair from '../SwatchPair';
import EmptyState from '../EmptyState';
import type { ColorsResponse } from '../api/types';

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
			{hasResults && (
				<Alert>
					<CircleCheck />
					<AlertTitle>Colors generated successfully!</AlertTitle>
				</Alert>
			)}

			<section className="flex flex-col gap-2">
				<h2 className="text-sm leading-tight font-semibold">Output</h2>

				{hasResults && response ? (
					<div
						role="region"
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
					</div>
				) : (
					<EmptyState />
				)}
			</section>
		</>
	);
}

export default Results;
