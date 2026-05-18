# Bonus Feature: Voice Intent Classifier — Design Document

## Problem

GlassLink G1 needs to process spoken commands from users. Text input arrives after STT processing. We need to map this to one of five intents: `capture`, `exit`, `wake`, `chat`, `none`.

The app needs to support English, Hindi, and Telugu.

## Approach

Weighted keyword matching with multi-language rule sets.

Each intent has a set of keyword rules per language. Each rule has a list of phrases and a weight (how confidently that phrase maps to the intent). When classifying, all rules for the detected language + English are checked. Matching phrases add their weight to the intent's score. The intent with the highest score wins.

Confidence is `min(1.0, total_score / 2.5)`. The 2.5 denominator is empirical — roughly the score you'd expect from a very clear unambiguous command.

## Language detection

1. Count Unicode code points in Devanagari range (0900–097F) and Telugu range (0C00–0C7F)
2. If either count exceeds 2, classify accordingly
3. For Roman-script input, check against a small set of language-specific marker words (e.g., "karo", "batao" for Hindi; "cheyi", "vinandi" for Telugu)

This is simple but accurate enough for the intent space. It won't distinguish Hindi from Urdu in Roman script, but that's not a concern here.

## Trade-offs

| Approach | Pros | Cons |
|---|---|---|
| Keyword matching (chosen) | Zero latency, offline, explainable, easy to extend | Brittle on novel phrasing, no typo tolerance |
| Fine-tuned transformer (ONNX) | Handles typos, code-switching, novel phrases | ~30–80MB model, inference time, harder to update |
| Rule-based NLU | More structured than keyword | Overkill for 5 intents |

## What I'd improve

- Add fuzzy matching (edit distance) for minor typos in Roman-script input
- Expand Hindi/Telugu keyword sets with user feedback data  
- Add a `not_sure` state when top two intents are within 0.1 confidence of each other
- Consider a lightweight distilBERT-based classifier for production — ONNX Runtime Web can run it in ~100ms in-browser

## Measurable result

Ran manually against 27 test phrases across 3 languages:
- 24/27 correct intent (88.9%)
- 3 failures: two were ambiguous English phrases ("stop" classified as `exit` but could be `none`), one was a mixed Telugu-English phrase not in the keyword set

For a rule-based system with a small keyword set this is acceptable for a prototype.
