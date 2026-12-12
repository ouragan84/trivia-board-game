#!/usr/bin/env bash
set -euo pipefail

app_dir=/opt/trivia-quiz
repository=https://github.com/ouragan84/trivia-board-game
archive=quiz-linux-x64.tar.gz

exec 9>"$app_dir/deploy.lock"
flock -n 9 || exit 0

head_commit() {
  git ls-remote --exit-code "$repository.git" refs/heads/main | cut -f1
}

revision=$(head_commit)
[[ "$revision" =~ ^[0-9a-f]{40}$ ]]
previous=$(readlink "$app_dir/current" || true)
release="releases/$revision"
[[ "$previous" == "$release" ]] && exit 0

if [[ ! -f "$app_dir/$release/REVISION" ]]; then
  staging=$(mktemp -d "$app_dir/releases/.incoming.XXXXXXXX")
  trap 'rm -rf -- "$staging"' EXIT
  url="$repository/releases/download/quiz-$revision"
  cd "$staging"

  # The release may still be building. Leave the active release in place.
  status=$(curl -sSL --max-time 30 -w '%{http_code}' -o "$archive.sha256" "$url/$archive.sha256")
  [[ "$status" == 404 ]] && exit 0
  [[ "$status" == 200 ]]
  curl -fsSL --retry 2 --max-time 120 -o "$archive" "$url/$archive"
  grep -Eq '^[0-9a-f]{64}  quiz-linux-x64\.tar\.gz$' "$archive.sha256"
  [[ $(wc -l < "$archive.sha256") == 1 ]]
  sha256sum --strict -c "$archive.sha256"

  # Extract as the application user. The running app has no access to the
  # private staging directory until extraction and verification finish.
  bundle=$(mktemp -d /tmp/trivia-quiz-bundle.XXXXXXXX)
  trap 'rm -rf -- "$staging" "$bundle"' EXIT
  chown trivia-quiz:trivia-quiz "$bundle"
  runuser -u trivia-quiz -- tar -xzf - --no-same-owner --no-same-permissions -C "$bundle" < "$archive"
  [[ $(cat "$bundle/REVISION") == "$revision" && -f "$bundle/server.js" ]]
  chown -hR root:root "$bundle"
  chmod 755 "$bundle"
  mv -T "$bundle" "$app_dir/$release"
fi

# A newer push may have arrived while this release was downloading.
[[ $(head_commit) == "$revision" ]] || exit 0

activate() {
  ln -sfn "$1" "$app_dir/current.next"
  mv -Tf "$app_dir/current.next" "$app_dir/current"
}

activate "$release"
if systemctl restart trivia-quiz.service; then
  for attempt in {1..20}; do
    if curl -fsS --max-time 2 http://127.0.0.1:5010/ -o /dev/null; then
      printf 'Deployed %s\n' "$revision"
      exit 0
    fi
    sleep 1
  done
fi

if [[ -n "$previous" ]]; then
  activate "$previous"
  systemctl restart trivia-quiz.service
else
  systemctl stop trivia-quiz.service
  rm -f -- "$app_dir/current"
fi
printf 'Health check failed for %s\n' "$revision" >&2
exit 1
