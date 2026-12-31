import type { MutableRefObject } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export interface ErrorSummaryProblem {
	id: string;
	message: string;
	fieldId?: string | undefined;
}

interface ErrorSummaryProps {
	problems: readonly ErrorSummaryProblem[];
	summaryRef: MutableRefObject<HTMLDivElement | null>;
}

function ErrorSummary({ problems, summaryRef }: ErrorSummaryProps) {
	if (problems.length === 0) {
		return null;
	}

	return (
		<div
			ref={summaryRef}
			tabIndex={-1}
			className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			{/* The summary is announced by focus, so it takes no alert role. */}
			<Alert role={undefined}>
				<TriangleAlert />
				<AlertTitle className="text-destructive">
					<h2 className="font-medium">There&apos;s a problem</h2>
				</AlertTitle>
				<AlertDescription className="text-foreground">
					<ul className="flex flex-col gap-0.5">
						{problems.map(problem => (
							<li key={problem.id}>
								{problem.fieldId ? (
									<a href={`#${problem.fieldId}`}>
										{problem.message}
									</a>
								) : (
									problem.message
								)}
							</li>
						))}
					</ul>
				</AlertDescription>
			</Alert>
		</div>
	);
}

export default ErrorSummary;
