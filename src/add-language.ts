import { isSingleWord, normalizeSpelling } from './core/spelling.ts'
import type { WordProvider } from './core/word-provider.ts'
import type { StoredLink, WordStore } from './core/word-store.ts'

interface AddOptions {
  /** Where to look for words. */
  providers: WordProvider[]
  /** Where to save them. */
  store: WordStore
}

/** Add a language to the store. Nothing is saved when a provider fails. */
export async function addLanguage(language: string, options: AddOptions): Promise<void> {
  const links: StoredLink[] = []

  for (const provider of options.providers) {
    if (!provider.languages.includes(language)) {
      continue
    }
    for await (const link of provider.readLinks(language)) {
      const spelling = normalizeSpelling(link.spelling)
      if (isSingleWord(spelling)) {
        links.push({ ...link, spelling, provider: provider.name })
      }
    }
  }

  await options.store.saveLinks(links)
}
