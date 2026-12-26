import { CircleCheck } from 'lucide-react';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
		<div className="lg:h-full">
			<Card className="lg:h-full">
				<CardHeader>
					<CardTitle role="heading" aria-level={2}>
						Color Results
					</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-col gap-2 lg:h-full">
					{hasResults && (
						<Alert>
							<CircleCheck />
							<AlertTitle>
								Colors generated successfully!
							</AlertTitle>
						</Alert>
					)}

					{/* Preview paints the response background behind the swatch grid */}
					<div
						role="region"
						aria-label="Color preview"
						className="rounded-lg border border-border p-3 lg:flex lg:h-full lg:items-center"
						style={{
							backgroundColor:
								hasResults && response
									? response.backgroundColor ||
										backgroundColor
									: 'white',
						}}
					>
						{hasResults && response ? (
							<div className="w-full">
								<div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
									{response.results.map((result, index) => (
										<SwatchPair
											key={index}
											original={result.original}
											translucent={result.translucent}
										/>
									))}
								</div>
							</div>
						) : (
							<EmptyState />
						)}
					</div>
				</CardContent>
			</Card>
		</div>
	);
}

export default Results;
