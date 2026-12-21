import { useEffect } from 'react'

const SITE = 'Disha'

/** Sets the tab title and meta description for the current route. */
export function usePageMeta(title: string | null, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE}, a free FDE course` : `${SITE}, a free FDE course`
    if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', description)
  }, [title, description])
}
