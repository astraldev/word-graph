import type { FormProvider } from './core/form-provider.ts'
import { isSingleWord, normalizeSpelling } from './core/spelling.ts'
import type { WordProvider } from './core/word-provider.ts'
import type { StoredForm, StoredLink, WordStore } from './core/word-store.ts'

interface AddOptions {
  /** Where to look for words. */
  wordProviders: WordProvider[]
  /** Where to look for forms of words. */
  formProviders: FormProvider[]
  /** Where to save them. */
  store: WordStore
}

/** Add a language to the store. Nothing is saved when a provider fails. */
export async function addLanguage(language: string, options: AddOptions): Promise<void> {
  const languages = await options.store.listLanguages()
  const stored = languages.map(({ code }) => code).filter((code) => code !== language)
  const links: StoredLink[] = []

  for (const provider of options.wordProviders) {
    if (!provider.languages.includes(language)) {
      continue
    }
    for await (const link of provider.readLinks(language, stored)) {
      const spelling = normalizeSpelling(link.spelling)
      if (isSingleWord(spelling)) {
        const meaning = link.meaning.replaceAll(/\s+/g, ' ')
        links.push({ ...link, meaning, spelling, provider: provider.name })
      }
    }
  }

  // The other languages gain words too, and those need their forms.
  const grown = new Set([language, ...links.map((link) => link.language)])
  const forms = await Promise.all(
    [...grown].map((code) => readForms(code, options.formProviders)),
  )

  await options.store.saveLinks(links)
  await options.store.saveForms(forms.flat())
}

async function readForms(language: string, providers: FormProvider[]): Promise<StoredForm[]> {
  const forms: StoredForm[] = []

  for (const provider of providers) {
    if (!provider.languages.includes(language)) {
      continue
    }
    for await (const form of provider.readForms(language)) {
      const spelling = normalizeSpelling(form.spelling)
      const base = normalizeSpelling(form.base)
      if (spelling !== base && isSingleWord(spelling)) {
        forms.push({ language, spelling, base, provider: provider.name })
      }
    }
  }
  return forms
}
