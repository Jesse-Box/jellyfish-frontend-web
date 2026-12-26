export interface ColorResult {
	id?: string;
	original: string;
	translucent: string;
	rgbaValues: { r: number; g: number; b: number; a: number };
}

export interface ColorsResponse {
	backgroundColor: string;
	results: ColorResult[];
	status: 'success';
}

export type ColorErrorField = 'backgroundColor' | 'foregroundColor';

export interface ColorError {
	field: ColorErrorField;
	message: string;
	value?: string;
	id?: string;
	index?: number;
	channel?: string;
	reason?: string;
}

export function isColorError(candidate: unknown): candidate is ColorError {
	if (typeof candidate !== 'object' || candidate === null) {
		return false;
	}

	const { field, message } = candidate as Record<string, unknown>;

	return (
		typeof message === 'string' &&
		(field === 'backgroundColor' || field === 'foregroundColor')
	);
}

export function readColorErrors(body: unknown): ColorError[] {
	if (typeof body !== 'object' || body === null || !('errors' in body)) {
		return [];
	}

	const { errors } = body as Record<string, unknown>;

	return Array.isArray(errors) ? errors.filter(isColorError) : [];
}
