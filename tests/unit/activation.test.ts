import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";

it("restores the previous image if the candidate fails health checks", () => {
  const log = execFileSync("sh", ["-c", `
    docker() { echo "$*" >&2; case "$1" in inspect) echo previous;; tag) echo "tag $2";; esac; }
    compose() { case "$1" in ps) echo existing;; up) echo up; test "$reverted" = yes || { reverted=yes; return 1; };; esac; }
    reverted=no
    . ./ops/activate-app.sh
    if activate_app; then exit 1; fi
  `], {encoding:"utf8",stdio:["ignore","pipe","pipe"]});
  expect(log.trim().split("\n")).toEqual(["up","tag previous","up"]);
});
