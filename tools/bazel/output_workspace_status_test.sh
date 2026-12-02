#!/usr/bin/env bash

set -euo pipefail

script="$PWD/tools/bazel/output_workspace_status.sh"

# Fix every input to a commit's hash, so that each commit gets the same SHA on
# every run.
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME=Test GIT_AUTHOR_EMAIL=test@example.com
export GIT_COMMITTER_NAME=Test GIT_COMMITTER_EMAIL=test@example.com
export GIT_AUTHOR_DATE=2026-11-23T00:00:00Z GIT_COMMITTER_DATE=2026-11-23T00:00:00Z

# Create a git repository in a new temporary directory and change into it, with
# one empty commit for each given message.
enter_repository_with_commits() {
  cd "$(mktemp -d "$TEST_TMPDIR/repository.XXXXXX")"
  git init -q --object-format=sha1
  for message in "$@"; do
    git commit -q --allow-empty -m "$message"
  done
}

# Run the script and keep its stdout, stderr, and exit code in variables of
# those names.
run_output_workspace_status() {
  exit_code=0
  "$script" >"$TEST_TMPDIR/stdout" 2>"$TEST_TMPDIR/stderr" || exit_code=$?
  stdout=$(<"$TEST_TMPDIR/stdout")
  stderr=$(<"$TEST_TMPDIR/stderr")
}

# Fail the calling test case when the actual value differs from the expected.
assert_equals() {
  local description="$1" expected="$2" actual="$3"
  if [[ "$actual" != "$expected" ]]; then
    printf 'FAIL %s: %s\nexpected:\n%s\nactual:\n%s\n' "${FUNCNAME[1]}" "$description" "$expected" "$actual" >&2
    exit 1
  fi
}

version_afterWeeklyTag_countsCommitsSinceTag() {
  enter_repository_with_commits "Start week" "Change 1" "Change 2"
  git tag 2026.48 HEAD~2

  run_output_workspace_status

  assert_equals "exit code" 0 "$exit_code"
  assert_equals "stdout" "STABLE_VERSION 2026.48.2-g0eb2c64" "$stdout"
}

# Change 16's SHA, 0589505, is all digits with a leading zero.
version_withAllDigitSha_keepsShaAlphanumeric() {
  enter_repository_with_commits "Start week" "Change 16"
  git tag 2026.48 HEAD~1

  run_output_workspace_status

  assert_equals "exit code" 0 "$exit_code"
  assert_equals "stdout" "STABLE_VERSION 2026.48.1-g0589505" "$stdout"
}

version_afterZeroPaddedWeeklyTag_dropsLeadingZero() {
  enter_repository_with_commits "Start week" "Change 1"
  git tag 2026.08 HEAD~1

  run_output_workspace_status

  assert_equals "exit code" 0 "$exit_code"
  assert_equals "stdout" "STABLE_VERSION 2026.8.1-g8d938f3" "$stdout"
}

version_withoutWeeklyTag_failsWithMessage() {
  enter_repository_with_commits "Start week"
  git tag v1.0

  run_output_workspace_status

  assert_equals "exit code" 1 "$exit_code"
  assert_equals "stdout" "" "$stdout"
  assert_equals "last line of stderr" "No weekly tag, such as 2026.48, is reachable from HEAD. Fetch the tags with git fetch --tags, adding --unshallow in a shallow clone." "${stderr##*$'\n'}"
}

# Run each case in a subshell, so that its directory change stays inside it.
for test_case in \
  version_afterWeeklyTag_countsCommitsSinceTag \
  version_withAllDigitSha_keepsShaAlphanumeric \
  version_afterZeroPaddedWeeklyTag_dropsLeadingZero \
  version_withoutWeeklyTag_failsWithMessage; do
  ("$test_case")
  echo "PASS $test_case"
done
