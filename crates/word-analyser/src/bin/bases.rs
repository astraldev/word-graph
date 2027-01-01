//! Prints the base words of the words on standard input, one word on each line, as a JSON object of
//! each word and its base words, best first. A word without any is left out.
//!
//! cargo run --release --bin bases -- --lang fr --words ../../data < words.txt

use std::collections::BTreeMap;
use std::io::{self, Read};
use std::{env, process};

use word_analyser::{analyse, read_headwords};

const USAGE: &str = "Usage: bases --lang fr --words <word-graph>/data < words.txt";

fn main() {
    let (language, words) = read_arguments().unwrap_or_else(|message| {
        eprintln!("{message}\n{USAGE}");
        process::exit(1)
    });
    let headwords =
        read_headwords(&words.join(&language).join("words")).unwrap_or_else(|message| {
            eprintln!("{message}");
            process::exit(1)
        });
    let mut input = String::new();
    if let Err(error) = io::stdin().read_to_string(&mut input) {
        eprintln!("cannot read the words: {error}");
        process::exit(1)
    }

    let bases: BTreeMap<&str, Vec<String>> = input
        .lines()
        .map(|word| {
            let found = analyse(word, &language, |candidate| {
                *headwords.get(candidate).unwrap_or(&0)
            });
            (word, found)
        })
        .filter(|(_, found)| !found.is_empty())
        .collect();
    println!("{}", serde_json::json!(bases));
}

fn read_arguments() -> Result<(String, std::path::PathBuf), String> {
    let mut arguments = env::args().skip(1);
    let (mut language, mut words) = (None, None);
    while let Some(name) = arguments.next() {
        let value = arguments.next().ok_or(format!("{name} needs a value"))?;
        match name.as_str() {
            "--lang" => language = Some(value),
            "--words" => words = Some(value.into()),
            _ => return Err(format!("unknown argument `{name}`")),
        }
    }
    Ok((language.ok_or("pass --lang")?, words.ok_or("pass --words")?))
}
