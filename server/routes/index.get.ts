import { defineHandler } from 'nitro'

import { renderSearchPage } from '#server/pages.ts'

/** The page to look up words on. */
export default defineHandler(renderSearchPage)
