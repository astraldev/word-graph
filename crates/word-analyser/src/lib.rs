//! Finds the base words of a word that has no entry of its own, such as `deviner` for `devinait`,
//! with rules for endings and a short list of irregular words instead of a list of every form.

mod headwords;
mod language;

use std::collections::HashMap;

pub use headwords::read_headwords;
use language::{EndingRule, Language, StemChange, StemPlace, find_language};

/// The shortest stem an ending rule may leave, so that `as` does not become `er`.
const SHORTEST_STEM: usize = 2;
/// The shortest prefix before an irregular word, so that `re` in `revint` counts and `a` does not.
const SHORTEST_PREFIX: usize = 2;

/// Propose the base words of `word`, best first.
///
/// Rules may propose words that do not exist, so only words that `known_in` knows are returned.
/// It says in how many of word-graph's word lists a word has an entry, with 0 for none. A word
/// that more lists have goes first, because it is more likely the word a text meant.
pub fn analyse(word: &str, language: &str, known_in: impl Fn(&str) -> usize) -> Vec<String> {
    let Some(rules) = find_language(language) else {
        return Vec::new();
    };
    let spelling = word.trim().replace('\u{2019}', "'").to_lowercase();
    if !is_single_word(&spelling) {
        return Vec::new();
    }

    let mut sources: HashMap<String, usize> = HashMap::new();
    let mut found: Vec<String> = Vec::new();
    for (index, shape) in list_shapes(&spelling, rules).into_iter().enumerate() {
        // Without its joined word, a word such as `mirarlo` or `father's` may already be the base.
        let itself = (index > 0).then(|| shape.clone());
        for candidate in itself.into_iter().chain(propose_bases(&shape, rules)) {
            if candidate == spelling || sources.contains_key(&candidate) {
                continue;
            }
            let count = known_in(&candidate);
            if count > 0 {
                sources.insert(candidate.clone(), count);
                found.push(candidate);
            }
        }
    }
    let mut ordered = put_bases_first(&found, rules);
    ordered.sort_by_key(|candidate| std::cmp::Reverse(sources[candidate]));
    ordered
}

/// Letters and apostrophes only. Words joined by a hyphen are split before they get here.
fn is_single_word(spelling: &str) -> bool {
    !spelling.is_empty()
        && spelling
            .chars()
            .all(|letter| letter.is_alphabetic() || letter == '\'')
}

/// The word, then the word without each word that the language joins to its end.
fn list_shapes(spelling: &str, rules: &Language) -> Vec<String> {
    let mut shapes = vec![spelling.to_string()];
    for attached in &rules.attached_words {
        let Some(rest) = spelling.strip_suffix(attached.as_str()) else {
            continue;
        };
        // An apostrophe shows where two words join, so even `i'm` splits. Without one, a short
        // rest is more likely part of a longer word, as `te` is of `tela`.
        let is_marked = attached.contains('\'');
        if !rest.is_empty() && (is_marked || rest.chars().count() > SHORTEST_STEM) {
            let accentless = rest
                .chars()
                .map(|letter| *rules.accents.get(&letter).unwrap_or(&letter));
            shapes.push(accentless.collect());
        }
    }
    shapes
}

/// Candidates for one shape, in the order they are trusted.
fn propose_bases(shape: &str, rules: &Language) -> Vec<String> {
    let mut bases = propose_irregular(shape, rules, false);
    bases.extend(propose_regular(
        shape,
        &rules.short_stem_endings,
        rules,
        true,
    ));
    bases.extend(propose_regular(shape, &rules.endings, rules, false));
    bases.extend(propose_irregular(shape, rules, true));
    bases
}

/// With `needs_short_stem`, only stems that [`is_short_stem`] accepts.
fn propose_regular(
    shape: &str,
    endings: &[EndingRule],
    rules: &Language,
    needs_short_stem: bool,
) -> Vec<String> {
    let mut bases = Vec::new();
    for rule in endings {
        for ending in &rule.endings {
            let Some(stem) = shape.strip_suffix(ending.as_str()) else {
                continue;
            };
            if stem.chars().count() < SHORTEST_STEM
                || (needs_short_stem && !is_short_stem(stem, rules))
            {
                continue;
            }
            for variant in list_stem_variants(stem, rules) {
                bases.extend(rule.bases.iter().map(|base| format!("{variant}{base}")));
            }
        }
    }
    bases
}

/// One syllable that ends in one vowel and one consonant, such as `hop`, `star` or `us`. A base of
/// that shape doubles its consonant before an ending, so when such a stem was not doubled, its
/// base ended in a silent e.
fn is_short_stem(stem: &str, rules: &Language) -> bool {
    let is_vowel = |letter: &char| rules.vowels.contains(letter);
    let letters: Vec<char> = stem.chars().collect();
    let [start @ .., vowel, last] = letters.as_slice() else {
        return false;
    };
    is_vowel(vowel) && !is_vowel(last) && !start.iter().any(is_vowel)
}

/// The stem as written, then with each spelling change that applies to it.
fn list_stem_variants(stem: &str, rules: &Language) -> Vec<String> {
    let mut variants = vec![stem.to_string()];
    variants.extend(
        rules
            .stem_changes
            .iter()
            .filter_map(|change| apply_change(stem, change, rules)),
    );
    variants
}

fn apply_change(stem: &str, change: &StemChange, rules: &Language) -> Option<String> {
    match change.place {
        StemPlace::End => stem
            .strip_suffix(change.find.as_str())
            .map(|rest| format!("{rest}{}", change.replace)),
        StemPlace::LastVowel => {
            let tail = rules
                .after_last_vowel
                .iter()
                .find(|tail| stem.ends_with(tail.as_str()));
            let core = &stem[..stem.len() - tail.map_or(0, |tail| tail.len())];
            let index = core.rfind(change.find.as_str())?;
            let rest = &core[index + change.find.len()..];
            if rest.chars().any(|letter| rules.vowels.contains(&letter)) {
                return None;
            }
            let tail = tail.map_or("", |tail| tail.as_str());
            Some(format!("{}{}{rest}{tail}", &core[..index], change.replace))
        }
    }
}

/// Irregular words that match the whole shape, or with `with_prefix`, its end after a prefix.
fn propose_irregular(shape: &str, rules: &Language, with_prefix: bool) -> Vec<String> {
    let mut bases = Vec::new();
    for (form, base) in &rules.irregular {
        let Some(prefix) = shape.strip_suffix(form.as_str()) else {
            continue;
        };
        let prefix_length = prefix.chars().count();
        if !with_prefix && prefix_length == 0 {
            bases.push(base.clone());
        } else if with_prefix && prefix_length >= SHORTEST_PREFIX {
            bases.push(format!("{prefix}{base}"));
        }
    }
    bases
}

/// Dictionaries also list some forms as headwords, such as `réveillé` beside `réveiller`. When one
/// candidate is such a form of another, the other one goes first.
fn put_bases_first(candidates: &[String], rules: &Language) -> Vec<String> {
    let mut ordered: Vec<String> = Vec::new();
    for candidate in candidates {
        let mut chain = vec![candidate.clone()];
        while let Some(next) = find_base_among(chain.last().unwrap_or(candidate), candidates, rules)
        {
            if chain.contains(&next) {
                break;
            }
            chain.push(next);
        }
        for word in chain.into_iter().rev() {
            if !ordered.contains(&word) {
                ordered.push(word);
            }
        }
    }
    ordered
}

fn find_base_among(word: &str, candidates: &[String], rules: &Language) -> Option<String> {
    rules.headword_forms.iter().find_map(|rule| {
        rule.endings
            .iter()
            .filter_map(|ending| word.strip_suffix(ending.as_str()))
            .find_map(|stem| {
                rule.bases
                    .iter()
                    .map(|base| format!("{stem}{base}"))
                    .find(|base| candidates.contains(base))
            })
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn knows(words: &[&str]) -> impl Fn(&str) -> usize {
        let words: Vec<String> = words.iter().map(|word| word.to_string()).collect();
        move |word| usize::from(words.iter().any(|known| known == word))
    }

    #[test]
    fn every_language_file_parses() {
        assert!(find_language("fr").is_some());
        assert!(find_language("en").is_some());
        assert!(find_language("es").is_some());
    }

    #[test]
    fn finds_a_regular_verb() {
        assert_eq!(analyse("devinait", "fr", knows(&["deviner"])), ["deviner"]);
    }

    #[test]
    fn finds_an_irregular_verb_after_a_prefix() {
        assert_eq!(analyse("revinrent", "fr", knows(&["revenir"])), ["revenir"]);
        assert_eq!(analyse("detuvo", "es", knows(&["detener"])), ["detener"]);
    }

    #[test]
    fn removes_a_joined_pronoun_and_its_accent() {
        assert_eq!(
            analyse("arrastrándose", "es", knows(&["arrastrar"])),
            ["arrastrar"]
        );
    }

    #[test]
    fn finds_the_word_before_an_apostrophe() {
        assert_eq!(analyse("don't", "en", knows(&["do"])), ["do"]);
        assert_eq!(analyse("i'm", "en", knows(&["i"])), ["i"]);
        assert_eq!(analyse("father's", "en", knows(&["father"])), ["father"]);
        assert_eq!(analyse("sailors'", "en", knows(&["sailor"])), ["sailor"]);
    }

    #[test]
    fn adds_the_silent_e_first_to_a_short_stem() {
        let known = ["hop", "hope"];
        assert_eq!(analyse("hoping", "en", knows(&known)), ["hope", "hop"]);
        assert_eq!(analyse("hopping", "en", knows(&known)), ["hop", "hope"]);
        assert_eq!(
            analyse("passing", "en", knows(&["pass", "passe"])),
            ["pass", "passe"]
        );
    }

    #[test]
    fn finds_an_irregular_english_word_after_a_prefix() {
        assert_eq!(
            analyse("misunderstood", "en", knows(&["misunderstand"])),
            ["misunderstand"]
        );
        assert_eq!(
            analyse("fishermen", "en", knows(&["fisherman"])),
            ["fisherman"]
        );
    }

    #[test]
    fn puts_the_base_before_a_form_that_is_also_a_headword() {
        assert_eq!(
            analyse("réveillés", "fr", knows(&["réveillé", "réveiller"])),
            ["réveiller", "réveillé"]
        );
    }

    #[test]
    fn puts_the_word_more_lists_know_first() {
        let known_in = |word: &str| match word {
            "tête" => 3,
            "têt" => 2,
            _ => 0,
        };
        assert_eq!(analyse("têtes", "fr", known_in), ["tête", "têt"]);
    }

    #[test]
    fn answers_nothing_for_an_unknown_language_or_a_hyphenated_word() {
        assert!(analyse("devinait", "xx", knows(&["deviner"])).is_empty());
        assert!(analyse("dit-il", "fr", knows(&["dire"])).is_empty());
    }
}
