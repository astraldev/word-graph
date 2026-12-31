import type { FormProvider, WordForm } from '#src/core/contracts/form-provider.ts'

/**
 * The file of each language: its project, the commit, and its name. Projects that state no license
 * are left out.
 */
const FILES: Record<string, string> = {
  ar: 'ara/e9b7521ab75e3a7da6f996a428031164993e6f19/ara',
  bg: 'bul/b60b78dbf1d65867419a260e91ca213dc355c2f3/bul',
  ca: 'cat/5fe904e0fb37867b4d9e6099fd0798aeeba37d14/cat',
  cs: 'ces/f0d4a4dfaec45b1f4a0ba0a1db1298f3d64af503/ces',
  da: 'dan/a14f95effb01e2fb81a252d36ee332d86f24d28b/dan',
  de: 'deu/d226d2112d3490d8f04ece10d4538123d4297a39/deu',
  el: 'ell/fce1186efc7c8036fe2b6a13c110c2f2cd140e38/ell',
  en: 'eng/66e0e9e8e2dcd196da081a25a48e5c1fe3d8b49b/eng',
  es: 'spa/b9655efb0e5ce0f99809badaa7f4e93017ab8430/spa',
  et: 'est/97663990872e6bbc06701839d33462833676ebc2/est',
  fa: 'fas/b0e4f832b6ffe5fc2457b8549c02525955b2ff97/fas',
  fr: 'fra/f672f8cceb2d5f5a1e2241b5622c8845f8274635/fra',
  ga: 'gle/efdca3ead351c804224b97336c3bcef8c78b6015/gle',
  he: 'heb/b2bff12338caa1922e6aeea128c617730f93d334/heb',
  hi: 'hin/ae6231f736fa5a08205c768ca23ff6c19e80d25e/hin',
  hu: 'hun/20d5e04211bbab3dd689c99637356a8eab7c5fd7/hun',
  hy: 'hye/8d404710b0451dae1576d3aaf77c91e638eff66b/hye',
  is: 'isl/71a748303ef3fcc30810f90687a543313563fa1a/isl',
  it: 'ita/fa2cc6ce173643e748bd8f4162709365bdc98805/ita',
  la: 'lat/050924c9f013e6aba4d7c87be243a1d79b6c5b10/lat',
  lt: 'lit/8367e0ab8cac32555e2f040da468bbfd7d476586/lit',
  lv: 'lav/0103e8ae2f0921378763c7d7875765a3ca3dc8df/lav',
  mk: 'mkd/d7a3968a6c70041ccbbddf47a4651ddfd75e4109/mkd',
  nl: 'nld/7654cbfbb81589d03f98231cec2e3ad21ee9e8aa/nld',
  nn: 'nno/dbd8ec0820f60b630b734dacea04edcffe921d27/nno',
  no: 'nob/7f6a1e622f8f36668704f149625ba4ec10d01673/nob',
  pl: 'pol/021f30fde6529be8433ec2f0e41b062f1c694c4c/pol',
  pt: 'por/fc2778e08e2da476d9d2f27f15f218b1cbb25ad5/por',
  ro: 'ron/0910e7850baef37f67817060fa8aae7c42cbe269/ron',
  ru: 'rus/50dcabfd0a04bd4d187ffb0d5cdd54af94863dec/rus',
  sq: 'sqi/63fed8fdd510d14a75d2d2dacb1c5ab1475617e7/sqi',
  sv: 'swe/dbd4aef2bb0940277894523708b2341930a94d57/swe',
  tr: 'tur/6c179ace7d2f3d7f3484020e5304c1544d07bb6b/tur',
  uk: 'ukr/d7d0284e926b7d4947c52aaafd1d7f8a40a2dec0/ukr',
}

/** UniMorph, which lists the forms of words, mostly from Wiktionary. */
export class UniMorph implements FormProvider {
  readonly name = 'unimorph'
  readonly languages = Object.keys(FILES)

  async *readForms(language: string): AsyncIterable<WordForm> {
    const response = await fetch(
      `https://raw.githubusercontent.com/unimorph/${FILES[language]}`,
    )
    if (!response.ok) {
      throw new Error(`UniMorph answered with status ${response.status} for "${language}"`)
    }

    let hasForms = false
    for (const line of (await response.text()).split('\n')) {
      const [base, spelling, features] = line.split('\t')
      if (base && spelling && features) {
        hasForms = true
        yield { spelling, base }
      }
    }
    if (!hasForms) {
      throw new Error(`UniMorph changed the shape of its file for "${language}"`)
    }
  }
}
