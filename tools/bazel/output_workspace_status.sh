#!/usr/bin/env bash

# Outputs mono version.
# Version is in the format [year].[week].[# commits so far that week]-g[git SHA]
# See: https://blog.aspect.dev/versioning-releases-from-a-monorepo#heading-automated
# The version is valid semver for a pre-release, see: https://semver.org/#spec-item-9

set -euo pipefail

if ! description=$(
  git describe --tags --long \
    --match="[0-9][0-9][0-9][0-9].[0-9]" \
    --match="[0-9][0-9][0-9][0-9].[0-9][0-9]"
); then
  echo "No weekly tag, such as 2026.48, is reachable from HEAD. Fetch the tags with git fetch --tags, adding --unshallow in a shallow clone." >&2
  exit 1
fi

# Git's g prefix keeps the SHA alphanumeric, because semver forbids a leading
# zero in an all-digit pre-release identifier such as 01234567.
echo "STABLE_VERSION ${description/-/.}"
