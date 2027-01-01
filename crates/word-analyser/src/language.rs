//! How one language changes the shape of its words, read from `languages/<code>/rules.txt` and
//! `exceptions.txt`.
//!
//! Both files are plain text. A `#` starts a comment, and `-` stands for nothing.
//!
//! `rules.txt` has these sections:
//!
//! - `[settings]`: `vowels: a e i`, `after last vowel: gu qu` (letters that may follow the vowel a
//!   stem change looks for), `attached words: lo n't` (words joined to the end, longest first) and
//!   `drop accents: á=a`.
//! - `[endings]`: `ais ait > er ir` cuts any of the endings and adds each base in turn. Earlier
//!   lines give earlier candidates.
//! - `[short stem endings]`: the same format, tried first and only on a stem of one short syllable,
//!   such as the `hop` of `hoping`, which is `hope` because `hop` would double its `p`.
//! - `[headword forms]`: the same format, for forms that dictionaries also list as headwords, such
//!   as `grande`. A candidate goes after its own base when both were found.
//! - `[stem changes]`: `end ç > c` replaces the end of a stem, and `vowel è > é` replaces its last
//!   vowel.
//! - `[stem endings]`: `future: ai as a` names the endings that follow an irregular stem.
//!
//! `exceptions.txt` has one line for each irregular word and group: `être: suis es est` lists forms
//! as written, and `être future: ser` lists stems that take the endings of `future`.

use std::collections::HashMap;
use std::sync::OnceLock;

/// Cut one of `endings` from a word and add each of `bases` in turn, as `-aient` to `-er`.
pub struct EndingRule {
    pub endings: Vec<String>,
    pub bases: Vec<String>,
}

/// A spelling that changes inside a stem, such as the `è` of `répète`, which is `é` in `répéter`.
pub struct StemChange {
    pub place: StemPlace,
    pub find: String,
    pub replace: String,
}

pub enum StemPlace {
    End,
    LastVowel,
}

pub struct Language {
    pub vowels: Vec<char>,
    pub after_last_vowel: Vec<String>,
    pub attached_words: Vec<String>,
    pub accents: HashMap<char, char>,
    pub endings: Vec<EndingRule>,
    pub short_stem_endings: Vec<EndingRule>,
    pub headword_forms: Vec<EndingRule>,
    pub stem_changes: Vec<StemChange>,
    /// Every form of an irregular word with its base, the written forms first.
    pub irregular: Vec<(String, String)>,
}

/// The languages the analyser knows, by ISO 639-1 code.
pub fn find_language(code: &str) -> Option<&'static Language> {
    static LANGUAGES: OnceLock<HashMap<&str, Language>> = OnceLock::new();
    LANGUAGES
        .get_or_init(|| {
            HashMap::from([
                (
                    "en",
                    parse_language(
                        include_str!("../languages/en/rules.txt"),
                        include_str!("../languages/en/exceptions.txt"),
                    ),
                ),
                (
                    "es",
                    parse_language(
                        include_str!("../languages/es/rules.txt"),
                        include_str!("../languages/es/exceptions.txt"),
                    ),
                ),
                (
                    "fr",
                    parse_language(
                        include_str!("../languages/fr/rules.txt"),
                        include_str!("../languages/fr/exceptions.txt"),
                    ),
                ),
            ])
        })
        .get(code)
}

fn parse_language(rules: &str, exceptions: &str) -> Language {
    let mut language = Language {
        vowels: Vec::new(),
        after_last_vowel: Vec::new(),
        attached_words: Vec::new(),
        accents: HashMap::new(),
        endings: Vec::new(),
        short_stem_endings: Vec::new(),
        headword_forms: Vec::new(),
        stem_changes: Vec::new(),
        irregular: Vec::new(),
    };
    let mut stem_endings: HashMap<String, Vec<String>> = HashMap::new();
    let mut section = "";

    for (index, line) in list_lines(rules) {
        if let Some(name) = line
            .strip_prefix('[')
            .and_then(|rest| rest.strip_suffix(']'))
        {
            section = name;
            continue;
        }
        match section {
            "settings" => {
                let (key, value) = line
                    .split_once(':')
                    .unwrap_or_else(|| invalid("rules.txt", index, line, "no `:`"));
                let words = list_words(value);
                match key.trim() {
                    "vowels" => language.vowels = words.iter().flat_map(|w| w.chars()).collect(),
                    "after last vowel" => language.after_last_vowel = words,
                    "attached words" => language.attached_words = words,
                    "drop accents" => {
                        for pair in words {
                            let mut letters = pair.chars();
                            let (Some(from), Some('='), Some(to)) =
                                (letters.next(), letters.next(), letters.next())
                            else {
                                invalid("rules.txt", index, line, "write an accent as `á=a`")
                            };
                            language.accents.insert(from, to);
                        }
                    }
                    _ => invalid("rules.txt", index, line, "unknown setting"),
                }
            }
            "endings" | "short stem endings" | "headword forms" => {
                let (endings, bases) = line
                    .split_once('>')
                    .unwrap_or_else(|| invalid("rules.txt", index, line, "no `>`"));
                let rule = EndingRule {
                    endings: list_words(endings),
                    bases: list_words(bases),
                };
                match section {
                    "endings" => language.endings.push(rule),
                    "short stem endings" => language.short_stem_endings.push(rule),
                    _ => language.headword_forms.push(rule),
                }
            }
            "stem changes" => {
                let (left, replace) = line
                    .split_once('>')
                    .unwrap_or_else(|| invalid("rules.txt", index, line, "no `>`"));
                let (place, find) = left
                    .trim()
                    .split_once(' ')
                    .unwrap_or_else(|| invalid("rules.txt", index, line, "no place"));
                let place = match place {
                    "end" => StemPlace::End,
                    "vowel" => StemPlace::LastVowel,
                    _ => invalid(
                        "rules.txt",
                        index,
                        line,
                        "a change happens at the `end` or the last `vowel`",
                    ),
                };
                language.stem_changes.push(StemChange {
                    place,
                    find: to_text(find.trim()),
                    replace: to_text(replace.trim()),
                });
            }
            "stem endings" => {
                let (name, endings) = line
                    .split_once(':')
                    .unwrap_or_else(|| invalid("rules.txt", index, line, "no `:`"));
                stem_endings.insert(name.trim().to_string(), list_words(endings));
            }
            _ => invalid("rules.txt", index, line, "line outside a known section"),
        }
    }

    let mut built_forms = Vec::new();
    for (index, line) in list_lines(exceptions) {
        let (head, words) = line
            .split_once(':')
            .unwrap_or_else(|| invalid("exceptions.txt", index, line, "no `:`"));
        let head = list_words(head);
        match head.as_slice() {
            [base] => {
                language.irregular.extend(
                    list_words(words)
                        .into_iter()
                        .map(|form| (form, base.clone())),
                );
            }
            [base, group] => {
                let endings = stem_endings.get(group).unwrap_or_else(|| {
                    invalid("exceptions.txt", index, line, "no such stem ending")
                });
                for stem in list_words(words) {
                    built_forms.extend(
                        endings
                            .iter()
                            .map(|ending| (format!("{stem}{ending}"), base.clone())),
                    );
                }
            }
            _ => invalid(
                "exceptions.txt",
                index,
                line,
                "write `base:` or `base group:`",
            ),
        }
    }
    language.irregular.extend(built_forms);
    language
}

fn invalid(file: &str, index: usize, line: &str, message: &str) -> ! {
    panic!("{file} line {index}: {message}: `{line}`")
}

/// The lines that hold something, without comments, with their numbers.
fn list_lines(text: &str) -> impl Iterator<Item = (usize, &str)> {
    text.lines()
        .enumerate()
        .map(|(index, line)| (index + 1, line.split('#').next().unwrap_or("").trim()))
        .filter(|(_, line)| !line.is_empty())
}

fn list_words(text: &str) -> Vec<String> {
    text.split_whitespace().map(to_text).collect()
}

/// `-` stands for nothing, so that an ending can add no letters.
fn to_text(word: &str) -> String {
    if word == "-" {
        String::new()
    } else {
        word.to_string()
    }
}
