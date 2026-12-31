import type { FormProvider, WordForm } from '#src/core/contracts/form-provider.ts'

/** The lists by Michal Měchura, which join the open word lists of many projects. */
export class LemmatizationLists implements FormProvider {
  readonly name = 'lemmatization-lists'
  readonly languages = 'bg ca cs cy de en es et fa fr ga gl hu it pt ro ru sk sl sv uk'.split(
    ' ',
  )

  async *readForms(language: string): AsyncIterable<WordForm> {
    const response = await fetch(
      `https://raw.githubusercontent.com/michmech/lemmatization-lists/943c9d5f04ed714d9a76970fdb00437e94bb9afb/lemmatization-${language}.txt`,
    )
    if (!response.ok) {
      throw new Error(
        `Lemmatization lists answered with status ${response.status} for "${language}"`,
      )
    }

    for (const line of (await response.text()).split(/\r?\n/)) {
      const [base, spelling] = line.split('\t')
      if (base && spelling) {
        yield { spelling, base }
      }
    }
  }
}
