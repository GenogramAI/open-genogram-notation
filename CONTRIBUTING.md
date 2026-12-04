# Contributing to Open Genogram Notation

Thank you for helping shape the standard. Suggestions are welcome from anyone who draws, teaches, studies or builds tools for genograms.

## How to propose a change

- **New symbol or line:** open a "Propose a symbol" issue. Say what it means, how it should be drawn, when clinicians need it, and cite a source (textbook, paper, agency form) if there is one.
- **Edit to an existing symbol or rule:** open a "Suggest an edit" issue and give the symbol id (for example `emotional-cutoff-repaired`) or the rule number (for example `L4`, `A2`, `GN-301`).
- **Bug in the code, schema or MCP server:** open a "Bug report" issue with a minimal Genogram JSON file that shows it.
- **No GitHub account:** use the form at https://genogramai.com/notation#contribute. It reaches the same editors.

## How proposals are handled

1. The editors read every proposal and may ask questions in the issue.
2. Accepted proposals ship in the next 1.x release. New symbols get a new stable id. Edits clarify wording or drawing but never change what an existing id means; that would need a 2.0.
3. Contributors are credited by name in the changelog unless they ask not to be.

## Pull requests

New here? Issues labelled [good first issue](https://github.com/GenogramAI/open-genogram-notation/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) are scoped for a first contribution; comment on one before you start.

Small fixes (typos, wording, docs, tests) are welcome as pull requests. For new symbols or rule changes, please open an issue first so the proposal can be discussed. The symbol dataset is generated from the GenogramAI editor source, so dataset changes are applied by the editors rather than merged directly.

## License

By contributing you agree that your contribution is licensed under CC BY 4.0 (specification, data and drawings) or MIT (code), matching the rest of the repository.
