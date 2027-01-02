import {expect,it} from "vitest";
import {CURATED_BUILDS} from "@/lib/albion/build-catalog";
import {buildLine, balanceUpdates, updates} from "@/lib/albion/updates";

it("links each curated balance note to its weapon family and back",()=>{
  for(const note of updates.filter(row=>row.kind==="밸런스")){
    expect(note.line).toBeTruthy();
    const guides=CURATED_BUILDS.filter(build=>buildLine(build)===note.line);
    expect(guides.length).toBeGreaterThan(0);
    for(const guide of guides) expect(balanceUpdates(buildLine(guide))).toContain(note);
  }
  expect(balanceUpdates("활")).toHaveLength(2);
  expect(balanceUpdates("석궁")).toEqual([]);
});
