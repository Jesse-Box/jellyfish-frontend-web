export interface ColorResult {
	original: string;
	rgba: string;
	rgbaValues: { r: number; g: number; b: number; a: number };
}

export interface ColorsResponse {
	backgroundColor: string;
	results: ColorResult[];
	status: 'success';
}
