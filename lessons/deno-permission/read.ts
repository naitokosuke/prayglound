const response = await fetch(new URL("notes.txt", import.meta.url));
const lines = (await response.text()).trim().split("\n");

for (const line of lines) {
  console.log(`- ${line}`);
}
console.log(`lines: ${String(lines.length)}`);
