import type { MutableRefObject } from 'react';
import { TriangleAlert } from 'lucide-react';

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
			className="flex w-full gap-2 rounded-lg border border-destructive bg-card px-2.5 py-2 text-left text-sm text-destructive outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			<TriangleAlert
				aria-hidden
				className="size-4 shrink-0 translate-y-1"
			/>
			<div className="flex flex-col gap-0.5">
				<h2 className="font-medium">There is a problem</h2>
				<div role="alert">
					<ul className="flex flex-col gap-0.5">
						{problems.map(problem => (
							<li key={problem.id}>
								{problem.fieldId ? (
									<a
										href={`#${problem.fieldId}`}
										className="underline underline-offset-3"
									>
										{problem.message}
									</a>
								) : (
									problem.message
								)}
							</li>
						))}
					</ul>
				</div>
			</div>
		</div>
	);
}

export default ErrorSummary;
