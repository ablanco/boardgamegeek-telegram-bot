# Domain docs

This repo uses a single-context layout: `GLOSSARY.md` at the repo root and decisions in `docs/adr/`.

## Before exploring

Read `GLOSSARY.md` and ADRs in `docs/adr/` that touch the area you are about to work in. Also follow the architecture guidance in `AGENTS.md`.

If these domain docs do not exist, proceed silently. The `domain-modeling` skill creates them lazily when terms or decisions are resolved.

## Use the glossary vocabulary

When naming a domain concept in an issue, refactor proposal, hypothesis, or test, use the term defined in `GLOSSARY.md`. If a needed concept is missing, reconsider whether it belongs to the domain or note the gap for `domain-modeling`.

## Flag ADR conflicts

If a proposal contradicts an existing ADR, identify the ADR and explain why it merits reopening rather than silently overriding it.
