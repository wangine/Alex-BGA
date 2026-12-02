const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../../hmi/macros/PC410_MAIN_v0_6.txt'), 'utf8');
const routine = source.match(/^sub redraw_graph\([^\r\n]+\)\r?\n([\s\S]*?)^end sub/m);
assert.ok(routine, 'The macro must publish synchronized XY channels');

const block = routine[1].split(/\r?\n/).map((line) => {
  const code = line.replace(/\/\/.*$/, '').trim();
  if (!code) return '';
  if (code.startsWith('short ')) return `let ${code.slice(6)};`;
  if (code === 'end if' || code.startsWith('next ')) return '}';
  if (code.startsWith('if ')) return `if (${code.slice(3, -5)}) {`;
  const loop = code.match(/^for (\w+) = (.+) to (.+)$/);
  if (loop) return `for (${loop[1]} = ${loop[2]}; ${loop[1]} <= ${loop[3]}; ${loop[1]}++) {`;
  const read = code.match(/^GetData\((\w+)\[(\d+)\], "Local HMI", LW, (\d+), (\d+)\)$/);
  if (read) return `read(${read[1]}, ${read[2]}, ${read[3]}, ${read[4]});`;
  const write = code.match(/^SetData\((\w+)\[(\d+)\], "Local HMI", LW, (\d+), (\w+)\)$/);
  if (write) return `write(${write[3]}, ${write[1]}.slice(${write[2]}, ${write[2]} + ${write[4]}));`;
  const word = code.match(/^SetData\((\w+), "Local HMI", LW, (\d+), 1\)$/);
  if (word) return `write(${word[2]}, [${word[1]}]);`;
  if (code.includes(' = ')) return `${code};`;
  throw new Error(`Unsupported macro statement: ${code}`);
}).join('\n');

const planned = [0, 20, 45, 80, 700, 160];
const actual = [0, 20, 3, 21, 6, 22, 9, 23];
function render(planWords, actualWords, total, lastPoint) {
  const writes = [];
  runInNewContext(block, {
    plannedCount: planWords.length / 2, actualCount: actualWords.length / 2,
    total, lastPoint, gplanPlot: Array(604).fill(0), gactualPlot: Array(604).fill(0),
    read(buffer, offset, address, count) {
      assert.ok(address === 600 || address === 700);
      const words = address === 600 ? planWords : actualWords;
      for (let i = 0; i < count; i++) buffer[offset + i] = words[i] ?? 999;
    },
    write(address, words) { writes.push([address, Array.from(words)]); },
  }, { timeout: 1000 });
  const visibleWords = 4 + 2 * writes[2][1][0];
  assert.equal(writes[0][1].length, 604);
  assert.equal(writes[1][1].length, 604);
  return writes.map(([address, words], index) => [address, index < 2 ? words.slice(0, visibleWords) : words]);
}

assert.deepEqual(render(planned, [], 700, 0), [
  [1396, [0, 700, 0, 300, ...planned]],
  [1996, [0, 700, 0, 300, 32767, 32767, 32767, 32767, 32767, 32767]],
  [1395, [3]], [1394, [3]],
], 'With a verified profile and no samples, the plan must be visible and the PV off plot');
assert.deepEqual(render(planned, actual.slice(0, 2), 700, 0), [
  [1396, [0, 700, 0, 300, ...planned]],
  [1996, [0, 700, 0, 300, 0, 20, 0, 20, 0, 20]],
  [1395, [3]], [1394, [3]],
]);
assert.deepEqual(render(planned, actual, 500, 9), [
  [1396, [0, 600, 0, 300, ...planned, 700, 160]],
  [1996, [0, 600, 0, 300, ...actual]],
  [1395, [4]], [1394, [3]],
]);
const long = render(planned, actual, 700, 735);
assert.equal(long[0][1][1], 735);
assert.equal(long[1][1][1], 735);
console.log('PASS XY channels share axes and point count, without extending measured data');
