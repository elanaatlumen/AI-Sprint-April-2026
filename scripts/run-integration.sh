#!/usr/bin/env bash
# Run all Newman collections with JUnit + htmlextra (see Postman README).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
REPORTS="${ROOT}/test_suites/API_integration_tests/postman/reports"
ENV="${ROOT}/test_suites/API_integration_tests/postman/environments/local.postman_environment.json"
mkdir -p "$REPORTS"

run() {
  local name="$1"
  shift
  npx newman run "$1" -e "$ENV" -r cli,junit,htmlextra \
    --reporter-junit-export "${REPORTS}/newman-${name}-junit.xml" \
    --reporter-htmlextra-export "${REPORTS}/newman-${name}.html"
}

run harness "${ROOT}/test_suites/API_integration_tests/postman/collections/quizmaker-harness.postman_collection.json"
run auth "${ROOT}/test_suites/API_integration_tests/postman/collections/quizmaker-auth.postman_collection.json"
run mcq "${ROOT}/test_suites/API_integration_tests/postman/collections/quizmaker-mcq.postman_collection.json"
run teks "${ROOT}/test_suites/API_integration_tests/postman/collections/quizmaker-teks.postman_collection.json"
