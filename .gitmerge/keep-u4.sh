#!/bin/sh
# The merge driver .gitattributes names (merge=keep-u4) for Ultima IV's README and the pictures its tools draw where
# Ultima V's were. Merging Ultima V's port (`git merge ultima5/main`, `git pull ultima5 main`: the other side's label
# names ultima5) keeps ours as it is, so Ultima V's never come back over them. Any other merge (this repository's own
# branches) is git's own three-way merge, a picture's a conflict to resolve by hand, so nothing of ours is dropped.
# Set once in each clone (docs/developer-notes.md, "Merging from Ultima V"):
#   git config merge.keep-u4.driver 'sh .gitmerge/keep-u4.sh %O %A %B %L %Y'
# $1 the common ancestor's, $2 ours (the result is left here), $3 theirs, $4 the conflict markers' size, $5 their label.
case "$5" in
*ultima5*) exit 0 ;;
esac
git merge-file -L ours -L base -L theirs --marker-size="$4" "$2" "$1" "$3"
status=$?
# Over 127 is git merge-file's failure (a binary file): a conflict, not a crash.
[ "$status" -gt 127 ] && exit 1
exit "$status"
