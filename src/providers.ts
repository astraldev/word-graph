import type { WordProvider } from './core/word-provider.ts'
import { WikDict } from './providers/wikdict.ts'
import { Wordnet } from './providers/wordnet.ts'

/** Every source of words. Adding a language asks each one that has it. */
export const providers: WordProvider[] = [new Wordnet(), new WikDict()]
