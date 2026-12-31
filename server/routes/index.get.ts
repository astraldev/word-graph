import { defineCachedHandler } from 'nitro/cache'

import { renderSearchPage } from '#server/pages/search/search.ts'

/** The page to look up words on. */
export default defineCachedHandler(renderSearchPage, { maxAge: 86_400 })
