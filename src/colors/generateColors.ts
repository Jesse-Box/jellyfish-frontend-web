import type { ColorFormat } from '@/colors/colorFormat';
import type { ColorError, ColorsResponse } from '@/colors/types';
import { readColorErrors } from '@/colors/types';

export interface GenerateColorsRequest {
	colorFormat: ColorFormat;
	backgroundColor: string;
	foregroundColor: { id: string; value: string }[];
}

export type GenerateColorsResult =
	| { ok: true; colors: ColorsResponse }
	| { ok: false; message: string; errors: ColorError[] };

async function readBackendFailure(
	response: Response
): Promise<{ message: string; errors: ColorError[] }> {
	const fallback = `HTTP error! status: ${response.status}`;

	try {
		const body: unknown = await response.json();
		const errors = readColorErrors(body);

		if (
			typeof body === 'object' &&
			body !== null &&
			'error' in body &&
			typeof body.error === 'string' &&
			body.error
		) {
			return { message: body.error, errors };
		}

		return { message: fallback, errors };
	} catch {
		return { message: fallback, errors: [] };
	}
}

export async function generateColors(
	request: GenerateColorsRequest
): Promise<GenerateColorsResult> {
	const response = await fetch(import.meta.env.VITE_API_BASE_URL, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
		},
		body: JSON.stringify(request),
	});

	if (!response.ok) {
		const failure = await readBackendFailure(response);

		return { ok: false, message: failure.message, errors: failure.errors };
	}

	const colors: ColorsResponse = await response.json();

	return { ok: true, colors };
}
