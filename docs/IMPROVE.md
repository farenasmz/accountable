# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change. Start with the review's findings, then the person's messages that corrected something, then what the checks caught, and last the branch's commit log.
2. For a mistake that has happened twice in this change, or that the review already named in an earlier change, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Leave a mistake that happened once alone, and say in your report which ones you left and why.
3. Remove anything out of date. Read docs/STATUS.md, AGENTS.md, docs/REVIEW.md and docs/STANDARDS.md for statements this change made untrue (test counts, colors, what has been committed), and fix or delete them.
4. Report what you changed in each file and what you chose not to change, in a few lines.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
