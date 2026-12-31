import type { FormProvider } from './core/contracts/form-provider.ts'
import type { WordProvider } from './core/contracts/word-provider.ts'
import { LemmatizationLists } from './providers/forms/lemmatization-lists.ts'
import { UniMorph } from './providers/forms/unimorph.ts'
import { PanLex } from './providers/words/panlex.ts'
import { WikDict } from './providers/words/wikdict.ts'
import { Wordnet } from './providers/words/wordnet.ts'

/** Every source of words. Adding a language asks each one that has it. */
export const wordProviders: WordProvider[] = [new Wordnet(), new WikDict(), new PanLex()]

/** Every source of word forms. A language without one only finds base words. */
export const formProviders: FormProvider[] = [new UniMorph(), new LemmatizationLists()]
