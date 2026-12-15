// Pair the running spike app: navigate to <origin>/web-index.html#pairing=<url> using the private pairing file.
import { readFileSync } from "node:fs";
import { join } from "node:path";
export default async ({ ev, sleep }) => {
  const u = readFileSync(join(process.env.TEMP, "owc-pake", "pairing.url"), "utf8");
  await ev(`location.href = location.origin + '/web-index.html#pairing=' + encodeURIComponent(${JSON.stringify(u)}); 1`, false);
  await sleep(6000);
  return await ev(`JSON.stringify({hash: location.hash.length, title: document.title, text: document.body.innerText.slice(0,200)})`);
};
