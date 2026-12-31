import { chromium } from 'playwright';
import fs from 'node:fs/promises';
const executable=process.env.EFFICIENT_BROWSER_EXECUTABLE??chromium.executablePath();
let browserInstalled=false; try {await fs.access(executable);browserInstalled=true;}catch{}
console.log(JSON.stringify({status:browserInstalled?'passed':'browser_missing',node:process.versions.node,browserInstalled,next:browserInstalled?'Run a fixture test.':'Run npm exec -- playwright install chromium in the skill directory.'}));
process.exitCode=browserInstalled?0:1;
