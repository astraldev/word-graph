# Where the words come from

word-graph would know nothing without the people who collected these words and gave them away. **Thank you.**

| Source                                                                                                                     | Made by                                                                                                                                   | License                                                                 |
| -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [WikDict](https://www.wikdict.com)                                                                                         | Karl Bartel, from [Wiktionary](https://www.wiktionary.org) through [DBnary](http://kaiko.getalp.org/about-dbnary/)                        | [CC BY-SA](https://creativecommons.org/licenses/by-sa/3.0/)             |
| [Princeton WordNet](https://wordnet.princeton.edu), English                                                                | Christiane Fellbaum, George Miller and the WordNet team                                                                                   | [WordNet license](./en/words/wordnet-license.txt)                       |
| [Arabic WordNet](http://globalwordnet.org)                                                                                 | Sabri Elkateb, William Black, Horacio Rodríguez, Musa Alkhalifa and others, extended by Lahsen Abouenour, Karim Bouzoubaa and Paolo Rosso | [CC BY-SA 3.0](./ar/words/wordnet-license.txt)                          |
| [Multilingual Central Repository](https://github.com/omwn/omw-data/tree/main/wns/mcr), Spanish                             | Aitor Gonzalez-Agirre, Egoitz Laparra and German Rigau                                                                                    | [CC BY 3.0](./es/words/wordnet-license.txt)                             |
| [WOLF](http://alpage.inria.fr/~sagot/wolf-en.html), French                                                                 | Benoît Sagot and Darja Fišer                                                                                                              | [CeCILL-C](./fr/words/wordnet-license.html)                             |
| [Open Multilingual Wordnet](https://github.com/omwn/omw-data)                                                              | Francis Bond and others, who brought the four Wordnets into one form                                                                      | The license of each Wordnet                                             |
| [PanLex](https://panlex.org), from [this copy](https://huggingface.co/datasets/cointegrated/panlex-meanings) by David Dale | PanLex, a project of The Long Now Foundation                                                                                              | [CC0](https://creativecommons.org/publicdomain/zero/1.0/), see below    |
| [UniMorph](https://unimorph.github.io)                                                                                     | The UniMorph community, mostly from Wiktionary                                                                                            | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)         |
| [Lemmatization lists](https://github.com/michmech/lemmatization-lists)                                                     | Michal Měchura, from many open word lists                                                                                                 | [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/) |

## What was changed

Each `.tsv` file here holds the words of one source, under the license of that source. word-graph kept single
words, removed optional vowel marks and repeated entries, and sorted the rest. Everything else in the sources,
such as examples and pronunciations, was left out.

## PanLex

PanLex [publishes its data under CC0](https://dev.panlex.org/assimilation-principle/), which allows any use, and so
does the copy used here. The dictionaries that PanLex consulted can have
[permissions of their own](https://dev.panlex.org/source-registration/).

Its [license page](https://panlex.org/license/) named another license on 2026-12-31, CC BY-NC-SA 4.0, which does not
allow commercial use. If that matters to you, ask PanLex, or leave out the files named `panlex.tsv`.
