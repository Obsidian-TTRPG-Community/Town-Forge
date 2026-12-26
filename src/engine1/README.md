# Engine 1: frozen

Maps are stored as a seed and settings, and redrawn each time a note opens. Any
change here, however small, redraws every map people have already made.

So this folder does not change. Not to fix a bug, not to tidy up. `npm test`
compares it with fingerprints taken from 1.2.4 and fails if anything moves.

Fixes and new features go in `../engine2`, which reuses these functions.
