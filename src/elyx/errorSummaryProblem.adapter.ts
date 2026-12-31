import type { ErrorSummaryProblem } from '@/components/Form/ErrorSummary';

interface ErrorSummaryProblemProps {
	/** The message the summary shows for this problem. */
	message?: string;
	/** The id of the field the problem links to, without the #. */
	fieldId?: string;
}

/**
 * One problem of the ErrorSummary, for Elyx. Elyx calls it once per item of
 * `problems`, so each item takes the id from its own index.
 */
export function errorSummaryProblem(
	{
		message = "Color 1: 'lightness' is required",
		fieldId = 'fg1',
	}: ErrorSummaryProblemProps = {},
	index = 0
): ErrorSummaryProblem {
	return { id: `problem-${index}`, message, fieldId };
}
