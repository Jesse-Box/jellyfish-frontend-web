import { useSeoMeta } from '@unhead/react';
import { siteMeta } from './siteMeta';

interface AppHeadInput {
	resultCount: number;
}

export function useAppHead({ resultCount }: AppHeadInput) {
	const title =
		resultCount > 0
			? `${resultCount} ${resultCount === 1 ? 'color' : 'colors'} — ${siteMeta.title}`
			: siteMeta.title;

	useSeoMeta({
		title,
		description: siteMeta.description,
		ogTitle: title,
		ogDescription: siteMeta.description,
		ogType: 'website',
		ogUrl: siteMeta.url,
		ogImage: siteMeta.image,
		twitterCard: 'summary_large_image',
		twitterTitle: title,
		twitterDescription: siteMeta.description,
		twitterImage: siteMeta.image,
	});
}
