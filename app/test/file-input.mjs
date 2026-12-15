// File picker primitive: fills an <input type=file multiple> with real files through CDP and reads them back.
//   node test/file-input.mjs <file> [<file>...] [--port 9333]
import { Cdp, listTargets } from "./cdp.mjs";
const opt = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const files = process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && !(all[i - 1] || "").startsWith("--"));
const t = (await listTargets(Number(opt("port", "9333")))).find((p) => p.type === "page" && p.url.includes("web-index"));
const cdp = await new Cdp(t.webSocketDebuggerUrl).open();
await cdp.send("DOM.enable");
await cdp.eval(`(()=>{const i=document.createElement('input'); i.type='file'; i.multiple=true; i.id='owc-fi'; i.style.display='none'; document.body.appendChild(i); return 1})()`);
const { root } = await cdp.send("DOM.getDocument", { depth: 1 });
const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: "#owc-fi" });
await cdp.send("DOM.setFileInputFiles", { nodeId, files });
console.log(await cdp.eval(`(async()=>{const i=document.getElementById('owc-fi'); const r=await Promise.all([...i.files].map(async f=>({name:f.name,size:f.size,type:f.type,head:(await f.slice(0,8).arrayBuffer()).byteLength}))); i.remove(); return JSON.stringify(r)})()`));
cdp.close();
