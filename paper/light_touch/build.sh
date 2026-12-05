#!/bin/sh
set -eu
cd "$(dirname "$0")"
tectonic --keep-logs main.tex
