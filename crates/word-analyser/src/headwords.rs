//! Reads which headwords word-graph's word lists have, for the `known_in` of [`crate::analyse`].

use std::collections::HashMap;
use std::fs;
use std::path::Path;

/// How many word lists in `folder` have each headword, in lower case, as the analyser compares them.
/// The lists are the `.tsv` files of `<word-graph>/data/<language>/words`, with the word first.
pub fn read_headwords(folder: &Path) -> Result<HashMap<String, usize>, String> {
    let entries = fs::read_dir(folder).map_err(|error| {
        format!(
            "cannot read the word lists in {}: {error}",
            folder.display()
        )
    })?;
    let mut counts = HashMap::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().is_none_or(|extension| extension != "tsv") {
            continue;
        }
        let text = fs::read_to_string(&path)
            .map_err(|error| format!("cannot read {}: {error}", path.display()))?;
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
    Ok(counts)
}
