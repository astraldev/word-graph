import { uniqBy } from 'es-toolkit'

import type { FormProvider, StoredForm } from '#src/core/contracts/form-provider.ts'
import type { StoredLink, WordProvider } from '#src/core/contracts/word-provider.ts'
import { isSingleWord, normalizeSpelling } from '#src/core/spelling.ts'

import type { WordFiles } from './word-files.ts'

interface AddOptions {
  /** Where to look for words. */
  wordProviders: WordProvider[]
  /** Where to look for forms of words. */
  formProviders: FormProvider[]
  /** Where to save them. */
  files: WordFiles
}

/** Add a language to the files. Nothing is saved when a provider fails. */
export async function addLanguage(language: string, options: AddOptions): Promise<void> {
  const { files, wordProviders, formProviders } = options
  const stored = (await files.listLanguages()).filter((code) => code !== language)
  const added = Map.groupBy(
    await readLinks(language, { providers: wordProviders, stored }),
    (link) => link.language,
  )

  // The other languages gain words too, and those need their forms.
  const grown = await Promise.all(
    [...added].map(async ([code, links]) => {
      const known = {
        links: (await Array.fromAsync(files.readLinks(code))).flat(),
        forms: (await Array.fromAsync(files.readForms(code))).flat(),
      }
      const words = { links: [...known.links, ...links], forms: known.forms }
      const forms = await readForms(code, formProviders)
      return { code, links: words.links, forms: joinForms(words, forms) }
    }),
  )

  for (const { code, links, forms } of grown) {
    await files.save(code, { links, forms })
  }
}

async function readLinks(
  language: string,
  options: { providers: WordProvider[]; stored: string[] },
): Promise<StoredLink[]> {
  const links: StoredLink[] = []

  for (const provider of options.providers) {
    if (!provider.languages.includes(language)) {
      continue
    }
    for await (const link of provider.readLinks(language, options.stored)) {
      const spelling = normalizeSpelling(link.spelling)
      if (isSingleWord(spelling)) {
        const meaning = link.meaning.replaceAll(/\s+/g, ' ')
        links.push({ ...link, meaning, spelling, provider: provider.name })
      }
    }
  }
  return links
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
        forms.push({ spelling, base, provider: provider.name })
      }
    }
  }
  return forms
}

/** Keep each form once, and only the forms of words that have a meaning. */
function joinForms(
  words: { links: StoredLink[]; forms: StoredForm[] },
  added: StoredForm[],
): StoredForm[] {
  const bases = new Set(words.links.map((link) => link.spelling))
  const forms = [...words.forms, ...added].filter((form) => bases.has(form.base))
  return uniqBy(forms, (form) => `${form.base} ${form.spelling}`)
}
