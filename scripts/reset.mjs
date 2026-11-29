import fs from "node:fs";
import path from "node:path";

const dir = path.join(process.cwd(), "data");
fs.rmSync(dir, { recursive: true, force: true });
console.log("Demo data cleared. It will be reseeded on the next page load (restart `npm run dev` if it's running).");
