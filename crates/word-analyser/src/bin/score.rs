//! Scores the analyser on a JSON list of `{ "word", "count", "base" }` rows, where `base` lists the
//! headwords a word should reach and is empty when none exists.
//!
//! cargo run --release --bin score -- --lang fr --set fr-train.json --words ../../data [--misses]
//!
//! `--words` is word-graph's `data` folder. The first column of `<lang>/words/*.tsv` is the list of
//! known headwords. `--misses` prints each row that did not get the right word first.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::{env, fs, process};

use serde_json::Value;
use word_analyser::analyse;

const USAGE: &str =
    "Usage: score --lang fr --set fr-train.json --words <word-graph>/data [--misses]";

struct Arguments {
    language: String,
    set: PathBuf,
    words: PathBuf,
    shows_misses: bool,
}

#[derive(Default)]
struct Totals {
    first: usize,
    later: usize,
    wrong: usize,
    none: usize,
    quiet: usize,
    answered_without_base: usize,
}

fn main() {
    let arguments = read_arguments().unwrap_or_else(|message| {
        eprintln!("{message}\n{USAGE}");
        process::exit(1)
    });
    let headwords = read_headwords(&arguments.words.join(&arguments.language).join("words"));
    let text = fs::read_to_string(&arguments.set)
        .unwrap_or_else(|error| fail(&format!("cannot read {}: {error}", arguments.set.display())));
    let rows: Vec<Value> = serde_json::from_str(&text)
        .unwrap_or_else(|error| fail(&format!("the set is not a JSON list: {error}")));

    let mut totals = Totals::default();
    for row in &rows {
        let word = row["word"]
            .as_str()
            .unwrap_or_else(|| fail(&format!("a row has no `word`: {row}")));
        let base: Vec<&str> = row["base"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
            .collect();
        let candidates = analyse(word, &arguments.language, |candidate| {
            *headwords.get(candidate).unwrap_or(&0)
        });
        let outcome = judge(&base, &candidates, &mut totals);
        if arguments.shows_misses && outcome != "first" && outcome != "quiet" {
            println!("{outcome}\t{word}\t{}\t{}", show(&candidates), show(&base));
        }
    }

    let with_base = rows.len() - totals.quiet - totals.answered_without_base;
    let percent = |part: usize| 100.0 * part as f64 / with_base as f64;
    println!(
        "{}: {} words, {with_base} with a base word",
        arguments.set.display(),
        rows.len()
    );
    println!(
        "  top-1 correct  {:>4}  {:5.1}%",
        totals.first,
        percent(totals.first)
    );
    println!(
        "  any correct    {:>4}  {:5.1}%",
        totals.first + totals.later,
        percent(totals.first + totals.later)
    );
    println!(
        "  wrong          {:>4}  {:5.1}%",
        totals.wrong,
        percent(totals.wrong)
    );
    println!(
        "  none           {:>4}  {:5.1}%",
        totals.none,
        percent(totals.none)
    );
    println!(
        "  no base word, answered anyway {} of {}",
        totals.answered_without_base,
        totals.quiet + totals.answered_without_base
    );
    for name in ["rules.txt", "exceptions.txt"] {
        let path = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("languages")
            .join(&arguments.language)
            .join(name);
        let text = fs::read_to_string(&path).unwrap_or_default();
        println!(
            "  {}/{name}  {} bytes, {} lines",
            arguments.language,
            text.len(),
            text.lines().count()
        );
    }
}

fn judge(base: &[&str], candidates: &[String], totals: &mut Totals) -> &'static str {
    let (outcome, total) = if base.is_empty() {
        if candidates.is_empty() {
            ("quiet", &mut totals.quiet)
        } else {
            ("answered", &mut totals.answered_without_base)
        }
    } else if candidates.is_empty() {
        ("none", &mut totals.none)
    } else if base.contains(&candidates[0].as_str()) {
        ("first", &mut totals.first)
    } else if candidates
        .iter()
        .any(|candidate| base.contains(&candidate.as_str()))
    {
        ("later", &mut totals.later)
    } else {
        ("wrong", &mut totals.wrong)
    };
    *total += 1;
    outcome
}

/// How many word lists have each headword, in lower case, as the analyser compares them.
fn read_headwords(folder: &Path) -> HashMap<String, usize> {
    let entries = fs::read_dir(folder).unwrap_or_else(|error| {
        fail(&format!(
            "cannot read the word lists in {}: {error}",
            folder.display()
        ))
    });
    let mut counts = HashMap::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().is_none_or(|extension| extension != "tsv") {
            continue;
        }
        let text = fs::read_to_string(&path)
            .unwrap_or_else(|error| fail(&format!("cannot read {}: {error}", path.display())));
        let mut words: Vec<String> = text
            .lines()
            .filter_map(|line| line.split('\t').next())
            .map(str::to_lowercase)
            .collect();
        words.sort_unstable();
        words.dedup();
        for word in words {
            *counts.entry(word).or_insert(0) += 1;
        }
    }
    counts
}

fn read_arguments() -> Result<Arguments, String> {
    let mut values: HashMap<String, String> = HashMap::new();
    let mut shows_misses = false;
    let mut arguments = env::args().skip(1);
    while let Some(name) = arguments.next() {
        match name.as_str() {
            "--misses" => shows_misses = true,
            "--lang" | "--set" | "--words" => {
                let value = arguments.next().ok_or(format!("{name} needs a value"))?;
                values.insert(name, value);
            }
            _ => return Err(format!("unknown argument `{name}`")),
        }
    }
    let mut take = |name: &str| values.remove(name).ok_or(format!("pass {name}"));
    Ok(Arguments {
        language: take("--lang")?,
        set: take("--set")?.into(),
        words: take("--words")?.into(),
        shows_misses,
    })
}

fn show(words: &[impl AsRef<str>]) -> String {
    if words.is_empty() {
        "-".into()
    } else {
        words
            .iter()
            .map(AsRef::as_ref)
            .collect::<Vec<_>>()
            .join(",")
    }
}

fn fail(message: &str) -> ! {
    eprintln!("{message}");
    process::exit(1)
}
