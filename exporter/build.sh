#!/usr/bin/env bash
# Builds exporter/target/amtsgedaechtnis-exporter.jar (incl. tests) inside a Maven container.
# Usage: exporter/build.sh [extra mvn args, e.g. -DskipTests]
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p "$HOME/.m2"
docker run --rm -u "$(id -u):$(id -g)" \
  -v "$PWD":/w -v "$HOME/.m2":/var/maven/.m2 -e MAVEN_CONFIG=/var/maven/.m2 \
  -w /w maven:3.9-eclipse-temurin-21 \
  mvn -q -B -Duser.home=/var/maven "$@" package 2>&1 | tail -60
test -f target/amtsgedaechtnis-exporter.jar
echo "built $(pwd)/target/amtsgedaechtnis-exporter.jar"
