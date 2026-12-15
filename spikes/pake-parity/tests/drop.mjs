// File drop reaching the page as HTML5 DataTransfer files (what Orca's composers read).
// CDP Input.dispatchDragEvent drives the browser-side drag path of WebView2 with real files,
// which is the path an Explorer drop takes once Tauri's own drop handler is disabled.
// Run: node cdp.mjs run tests/drop.mjs
import { writeFileSync } from "node:fs";
import { join } from "node:path";
export default async ({ send, ev, sleep }) => {
  const dir = join(process.env.TEMP, "owc-pake");
  const txt = join(dir, "drop-test.txt");
  const png = join(dir, "drop-test.png");
  writeFileSync(txt, "drop me");
  writeFileSync(png, Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a5680000000049454e44ae426082", "hex"));
  await ev(`window.__drops = []; window.addEventListener('dragover', e => e.preventDefault(), true);
    window.addEventListener('drop', e => { e.preventDefault(); window.__drops.push([...e.dataTransfer.files].map(f => f.name + ':' + f.size + ':' + f.type)); }, true); 1`);
  const data = { items: [], files: [txt, png], dragOperationsMask: 1 };
  for (const type of ["dragEnter", "dragOver", "drop"]) {
    await send("Input.dispatchDragEvent", { type, x: 600, y: 400, data, modifiers: 0 });
    await sleep(150);
  }
  await sleep(500);
  return await ev("JSON.stringify(window.__drops)");
};
