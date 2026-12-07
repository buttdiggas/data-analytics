# Data Analytics Study Guide

An interactive study guide for a university course on supervised machine learning with R and mlr3:
R & tidyverse, ML foundations, kNN/ROC/regression metrics, decision trees, mlr3, resampling,
evolutionary optimization, hyperparameter optimization (grid/random search, Bayesian optimization,
Hyperband, irace) and exam prep.

- Lesson mode: one-line summary → key points → interactive visual → analogy (food, American football, motorcycles) → quick check
- ~140 interactive visualizations, KaTeX formula cards, quizzes, a timed mock exam, spaced-repetition flashcards
- R Lab: an RStudio-style practice console (a JavaScript mini-interpreter for the course's R subset)
- Two retro skins (Ostalgie / Arcade), sound effects, and a guide character

Static site, no build step: open `study-guide/index.html` via any local web server, e.g.
`python -m http.server 8765 --directory study-guide`. Progress is stored in your browser only.

Deployed to GitHub Pages from `main` via `.github/workflows/pages.yml`.
Course slides and tutorial sheets are not included.
