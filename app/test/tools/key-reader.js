// Raw stdin byte logger run inside an Orca terminal: appends each received byte (decimal) to a file.
// node key-reader.js <outfile>    exits on "q"
const fs = require("fs");
const out = process.argv[2];
process.stdin.setRawMode(true);
process.stdin.resume();
process.stdout.write("key-reader ready\r\n");
process.stdin.on("data", (buf) => {
  fs.appendFileSync(out, [...buf].join(",") + "\n");
  if (buf.includes(0x71)) process.exit(0);
});
