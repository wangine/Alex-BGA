const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../../hmi/macros/PC410_MAIN_v0_3d.txt'), 'utf8');
const block = source.match(/\/\/ -- manual PTN-1 preview and backup --\r?\n([\s\S]+?)\s*\/\/ -- end manual PTN-1 preview and backup --/);
assert.ok(block, 'The manual preset must be built from the destination slot backup');

const code = block[1].split(/\r?\n/).map((line) => {
  const statement = line.trim();
  if (!statement) return '';
  if (statement.startsWith('next ') || statement === 'end if') return '}';
  if (statement.startsWith('if ')) return `if (${statement.slice(3, -5).replace('<>', '!==')}) {`;
  const loop = statement.match(/^for (\w+) = (\d+) to (\d+)$/);
  if (loop) return `for (${loop[1]}=${loop[2]}; ${loop[1]}<=${loop[3]}; ${loop[1]}++) {`;
  const write = statement.match(/^SetData\((\w+)\[0\], "Local HMI", RW, (\w+), 24\)$/);
  if (write) return `backup(${write[2]}, ${write[1]}.slice(0, 24));`;
  if (/^\w+(?:\[\w+\])? = .+$/.test(statement)) return `${statement};`;
  throw new Error(`Unsupported macro statement: ${statement}`);
}).join('\n');

const prior = Array.from({ length: 24 }, (_, i) => 11 + i);
const expected = [100, 85, 80, 100, 150, 55, 100, 185, 45, -1, ...prior.slice(10)];
for (const [prg, pending] of [[0, 0], [9, 0], [9, 1]]) {
  const snapshots = [];
  const context = { gprof: [...prior], ed: [], prg, pending, backup(addr, words) { snapshots.push([addr, Array.from(words)]); } };
  runInNewContext(code, context, { timeout: 1000 });
  assert.deepEqual(snapshots, pending ? [] : [[300 + prg * 24, prior]]);
  assert.deepEqual(context.ed, expected);
  assert.deepEqual(context.gprof, prior);
}
console.log('PASS PTN-1 page 16 preserves the original slot and fields after END');

const commands = source.split('// ---- commands ----')[1].split('// ---- preview curve of the editor')[0];
const expr = (value) => value.replaceAll('<>', '!==').replace(/\band\b/g, '&&').replace(/\bor\b/g, '||');
const dispatch = commands.split(/\r?\n/).map((line) => {
  const statement = line.replace(/\/\/.*$/, '').trim();
  if (!statement) return '';
  if (statement.startsWith('next ') || statement === 'end if') return '}';
  if (statement === 'else') return '} else {';
  const condition = statement.match(/^(if|else if) (.+) then$/);
  if (condition) return `${condition[1] === 'if' ? 'if' : '} else if'} (${expr(condition[2])}) {`;
  const loop = statement.match(/^for (\w+) = (.+) to (.+)$/);
  if (loop) return `for (${loop[1]}=${loop[2]}; ${loop[1]}<=${loop[3]}; ${loop[1]}++) {`;
  const io = statement.match(/^(GetData|SetData)\((\w+)(?:\[(\d+)\])?, "Local HMI", (LW|RW), (\w+), (\d+)\)$/);
  if (io) {
    const [, op, name, offset, bank, addr, count] = io;
    if (op === 'GetData' && offset === undefined) return `${name} = read('${bank}', ${addr}, 1)[0];`;
    if (op === 'GetData') return `${name}.splice(${offset}, ${count}, ...read('${bank}', ${addr}, ${count}));`;
    const data = offset === undefined ? `[${name}]` : `${name}.slice(${offset}, ${offset} + ${count})`;
    return `write('${bank}', ${addr}, ${data});`;
  }
  return `${expr(statement)};`;
}).join('\n');

function transfer({ state = 0, cmd = 9, failAt, mismatch, missing, pending = 0 } = {}) {
  const actual = [...prior];
  const writes = [];
  const events = [];
  const memory = { LW: {}, RW: { 547: pending } };
  function field(first, second) {
    return (second - 0x31) * 3 + [0x72, 0x6C, 0x74].indexOf(first);
  }
  const ctx = {
    cmd, state, stateValid: 1, valid: 1, prg: 7, pv: 180, crit: 250,
    gprof: [], ed: [], lib: [], gvb: [], wd: [], gout: [],
    read(bank, addr, count) { return Array.from({ length: count }, (_, i) => memory[bank][addr + i] ?? 0); },
    write(bank, addr, words) {
      events.push(`${bank}:${addr}`);
      words.forEach((value, i) => { memory[bank][addr + i] = value; });
    },
    xact(first, second) {
      if (first === 0x63) { ctx.gval = 700; return 0; }
      if (first === 0x23) { ctx.gval = state * 100; return 0; }
      const index = field(first, second);
      if (missing === index) return 1;
      const value = actual[index] + Number(mismatch === index && writes.length > 1);
      ctx.gval = first === 0x72 ? value : value * 100;
      return 0;
    },
    fmt_rate(value) { ctx.payload = value; },
    fmt_digits(value) { ctx.payload = value; },
    wr(first, second) {
      if (first === 0x63) { writes.push('select'); return 0; }
      assert.notEqual(first, 0x23, 'transferring a profile must never start the station');
      const index = field(first, second);
      writes.push(index);
      events.push('serial-write');
      if (index === failAt) return 1;
      actual[index] = ctx.payload;
      return 0;
    },
  };
  runInNewContext(dispatch, ctx, { timeout: 1000 });
  return { actual, writes, status: memory.LW[2600], result: memory.LW[31], pending: memory.RW[547], events };
}

const success = transfer();
assert.deepEqual(success.actual, expected);
assert.deepEqual(success.writes, ['select', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
assert.ok(success.events.indexOf('RW:468') < success.events.indexOf('serial-write'));
assert.equal(success.status, 2);
assert.equal(success.pending, 0);
assert.deepEqual(transfer({ state: 1 }).writes, []);
assert.equal(transfer({ state: 1 }).status, 3);
assert.deepEqual(transfer({ missing: 2 }).writes, ['select']);
assert.equal(transfer({ missing: 2 }).pending, 0);
assert.deepEqual(transfer({ failAt: 2 }).writes, ['select', 0, 1, 2]);
assert.equal(transfer({ failAt: 2 }).pending, 1);
assert.equal(transfer({ mismatch: 2 }).status, 5);
assert.equal(transfer({ mismatch: 2 }).pending, 1);
assert.deepEqual(transfer({ cmd: 1, pending: 1 }).writes, []);
assert.equal(transfer({ cmd: 1, pending: 1 }).result, 3);
console.log('PASS preset write is verified, refused during RUN and blocks START after a partial transfer');
