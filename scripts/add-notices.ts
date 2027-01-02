// Local stdin only. There is no public publishing endpoint.
import {prisma} from "../src/lib/db";
import {verifiedLink} from "../src/lib/albion/official-links";
import {storeLinks} from "../src/lib/albion/notice-store";
import {readFileSync} from "node:fs";

async function main(){
  const rows:unknown=JSON.parse(readFileSync(0,"utf8"));
  if(!Array.isArray(rows)||rows.length>12)throw Error("Invalid batch");
  const input=rows.map(verifiedLink);
  if(process.argv.includes("--preview"))console.log("Verified",input.length);
  else console.log("Updated",await storeLinks(input));
}
main().catch(()=>{console.error("Notice import failed");process.exitCode=1}).finally(()=>prisma.$disconnect());
