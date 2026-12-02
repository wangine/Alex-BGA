const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const macroFolder = join(__dirname, '../../hmi/macros');
const source = readFileSync(join(macroFolder, 'PC410_MAIN_v0_6.txt'), 'utf8');
const presets = JSON.parse(readFileSync(join(macroFolder, 'factory_presets.json'), 'utf8')).presets.filter((p) => p.ui_visible);
const prior = [100, 92, 81, 80, 140, 48, 100, 175, 30, -1, 200, 20, -1, 12, 12, -1, 0, 0, -1, 0, 0, -1, 0, 0];

function compile(block) {
  const expr = (value) => value.replaceAll('<>', '!==').replace(/\band\b/g, '&&').replace(/\bor\b/g, '||');
  return block.split(/\r?\n/).map((line) => {
    const statement = line.replace(/\/\/.*$/, '').trim();
    if (!statement) return '';
    const characters = statement.match(/^char (\w+)\[(\d+)\]$/);
    if (characters) return `let ${characters[1]} = [];`;
    if (statement.startsWith('short ') || statement.startsWith('int ')) return `let ${statement.replace(/^(short|int) /, '')};`;
    const copy = statement.match(/^StringCopy\(("[^"]*"), (\w+)\[0\]\)$/);
    if (copy) return `${copy[2]} = Array.from(${copy[1]}, (character) => character.charCodeAt(0));`;
    const stringWrite = statement.match(/^StringSet\((\w+)\[0\], "Local HMI", LW, (\w+), (\d+)\)$/);
    if (stringWrite) return `writeString(${stringWrite[2]}, ${stringWrite[1]}, ${stringWrite[3]});`;
    if (statement.startsWith('next ') || statement === 'end if') return '}';
    if (statement === 'else') return '} else {';
    const condition = statement.match(/^(if|else if) (.+) then$/);
    if (condition) return `${condition[1] === 'if' ? 'if' : '} else if'} (${expr(condition[2])}) {`;
    const loop = statement.match(/^for (\w+) = (.+) to (.+)$/);
    if (loop) return `for (${loop[1]}=${loop[2]}; ${loop[1]}<=${loop[3]}; ${loop[1]}++) {`;
    const io = statement.match(/^(GetData|SetData)\((\w+)(?:\[(\d+)\])?, "Local HMI", (LW|RW|LB), (\w+), (\d+)\)$/);
    if (io) {
      const [, op, name, offset, bank, addr, count] = io;
      if (op === 'GetData' && offset === undefined) return `${name} = read('${bank}', ${addr}, 1)[0];`;
      if (op === 'GetData') return `${name}.splice(${offset}, ${count}, ...read('${bank}', ${addr}, ${count}));`;
      const data = offset === undefined ? `[${name}]` : `${name}.slice(${offset}, ${offset} + ${count})`;
      return `write('${bank}', ${addr}, ${data});`;
    }
    return `${expr(statement)};`;
  }).join('\n');
}

const dispatch = compile(source.split('// ---- commands ----')[1].split('// ---- publishing the local catalog')[0]);
const presetBody = source.match(/^sub load_factory_preset\(short command\)\r?\n([\s\S]*?)^end sub/m);
assert.ok(presetBody, 'Expect a local preset loader');
const factory = `function load_factory_preset(command) {\n${compile(presetBody[1])}\n}`;
const statusBody = source.match(/^sub show_profile_result\([^\r\n]*\)\r?\n([\s\S]*?)^end sub/m);
assert.ok(statusBody, 'Expect an operator-facing status');
const statusDisplay = `function show_profile_result(operation, result, destination, isVerified) {\n${compile(statusBody[1])}\n}`;

function run({ cmd, valid = 1, state = 0, missing, failAt, mismatch, editor = presets[0].words, slot = 2,
  prg = 7, active = prg, activeReadFails = false, outstandingWrite = false }) {
  const actual = [...prior];
  const serial = [];
  const events = [];
  const memory = {
    LW: { 30: cmd, 32: prg, 36: slot },
    RW: { 250: 12345, 260: 250, [540 + active]: Number(outstandingWrite) },
    LB: {},
  };
  const read = (bank, addr, count) => Array.from({ length: count }, (_, i) => memory[bank][addr + i] ?? 0);
  const write = (bank, addr, words) => {
    events.push(`${bank}:${addr}`);
    words.forEach((value, i) => { memory[bank][addr + i] = value; });
  };
  write('LW', 300, editor);
  write('RW', slot * 24, presets[1].words);
  const field = (first, second) => (second - 0x31) * 3 + [0x72, 0x6C, 0x74].indexOf(first);
  const ctx = {
    cmd, state, stateValid: valid, valid, prg, slot, pv: 180, crit: 250, true: true, false: false,
    plottedProgram: 0, nows: 120,
    gprof: [], ed: [], lib: [], gvb: [], wd: [], gout: [], read, write,
    clear_home_plot() {
      write('LW', 599, [0]);
      write('LW', 698, [0]);
    },
    plan(start) {
      ctx.gout = [0, Math.trunc(start), 100, ctx.gprof[1]];
      return 2;
    },
    redraw_graph(...args) { events.push(['redraw', ...args]); },
    remember_profile_name() {},
    DELAY() {},
    writeString(addr, chars, count) {
      assert.equal(chars.length, count);
      write('LW', addr, Array.from({ length: count / 2 }, (_, index) => chars[2 * index] + 256 * chars[2 * index + 1]));
    },
    xact(first, second) {
      serial.push(['read', first, second]);
      if (first === 0x63) { ctx.gval = active * 100; return activeReadFails ? 1 : 0; }
      if (first === 0x23) { ctx.gval = state * 100; return 0; }
      const index = field(first, second);
      if (index === missing) return 1;
      const value = actual[index] + Number(index === mismatch && events.includes('profile-write'));
      ctx.gval = first === 0x72 ? value : value * 100;
      return 0;
    },
    fmt_rate(value) { ctx.payload = value; },
    fmt_digits(value) { ctx.payload = value; },
    wr(first, second) {
      serial.push(['write', first, second]);
      if (first === 0x63) { active = ctx.wd[0] - 0x30; return 0; }
      if (first === 0x23) {
        assert.equal(cmd, 1, 'Profile actions must never issue a state command');
        state = ctx.wd[3] - 0x30;
        return 0;
      }
      assert.equal(read('LW', 30, 1)[0], cmd, 'Mailbox stays occupied during the transfer');
      const index = field(first, second);
      events.push('profile-write');
      if (index === failAt) return 1;
      actual[index] = ctx.payload;
      return 0;
    },
  };
  runInNewContext(`${factory}\n${statusDisplay}\n${dispatch}
    show_profile_result(read('LW', 33, 1)[0], read('LW', 31, 1)[0], read('LW', 2739, 1)[0], read('LW', 2610, 1)[0]);`, ctx, { timeout: 1000 });
  const message = read('LW', 2740, 12).map((word) => String.fromCharCode(word & 255, word >> 8)).join('').trim();
  return { actual, serial, events, read, status: read('LW', 31, 1)[0], message, editor: read('LW', 300, 24) };
}

for (const [index, preset] of presets.entries()) {
  const loaded = run({ cmd: 9 + index, valid: 0 });
  assert.deepEqual(loaded.editor, preset.words, `${preset.id} must populate all 24 editor words`);
  assert.deepEqual(loaded.serial, []);
  assert.deepEqual(loaded.read('LW', 32, 1), [7]);
  assert.deepEqual(loaded.read('RW', 48, 24), presets[1].words);
  assert.deepEqual(loaded.read('RW', 250, 1), [12345]);
  assert.deepEqual(loaded.read('RW', 260, 1), [250]);
  assert.equal(loaded.status, 2);
}
const saved = run({ cmd: 7, valid: 0 });
assert.deepEqual(saved.read('RW', 48, 24), presets[0].words);
assert.deepEqual(saved.serial, []);
assert.equal(saved.message, 'SAVE HMI OK - SLOT #2');
assert.equal(run({ cmd: 7, slot: 10 }).status, 3);
assert.equal(run({ cmd: 4, prg: 10 }).status, 3);
assert.deepEqual(run({ cmd: 4, prg: 10 }).serial, []);
assert.deepEqual(run({ cmd: 6, valid: 0 }).editor, presets[1].words);
assert.deepEqual(run({ cmd: 5 }).editor, prior);
assert.deepEqual(run({ cmd: 5, missing: 1 }).editor, presets[0].words);
assert.equal(run({ cmd: 5, missing: 1 }).status, 4);
assert.deepEqual(run({ cmd: 4, valid: 0 }).serial, []);
assert.deepEqual(run({ cmd: 4, state: 1 }).serial, []);
assert.deepEqual(run({ cmd: 4, editor: Array(24).fill(0) }).serial, []);
const uploaded = run({ cmd: 4 });
assert.equal(uploaded.status, 2);
assert.equal(uploaded.message, 'UPLOAD OK - PC410 #7');
assert.deepEqual(uploaded.actual, presets[0].words);
assert.equal(uploaded.serial.filter(([op, first]) => op === 'write' && first !== 0x63).length, 24);
assert.ok(uploaded.events.indexOf('RW:468') < uploaded.events.indexOf('profile-write'));
assert.deepEqual(uploaded.read('RW', 547, 1), [0]);
assert.deepEqual(uploaded.read('LW', 24, 1), [7]);
assert.deepEqual(uploaded.read('LW', 1392, 1), [7]);
assert.deepEqual(uploaded.events.find(Array.isArray), ['redraw', 2, 0, 100, 0]);
for (const problem of [{ failAt: 3 }, { mismatch: 3 }]) {
  const corrupt = run({ cmd: 4, ...problem });
  assert.notEqual(corrupt.status, 2);
  assert.deepEqual(corrupt.read('RW', 547, 1), [1]);
  assert.deepEqual(corrupt.read('LW', 599, 1), [0]);
}
console.log('PASS presets and library remain local, DOWNLOAD commits only a complete profile, UPLOAD verifies all 24 fields');

const started = run({ cmd: 1, prg: 7, active: 3 });
assert.equal(started.status, 2);
assert.deepEqual(started.read('LW', 24, 1), [3]);
assert.deepEqual(started.read('LW', 1392, 1), [3]);
assert.deepEqual(started.read('LW', 32, 1), [7]);
assert.equal(started.serial.some(([op, first]) => op === 'write' && first === 0x63), false);
assert.equal(started.serial.filter(([op, first]) => op === 'write' && first === 0x23).length, 1);
for (const options of [{ activeReadFails: true }, { outstandingWrite: true }, { active: 10 }]) {
  const refused = run({ cmd: 1, active: 3, ...options });
  assert.notEqual(refused.status, 2);
  assert.equal(refused.serial.some(([op]) => op === 'write'), false);
}
console.log('PASS HOME starts only the confirmed active PC410 program and plots verified uploads before START');

const plan = source.match(/^sub short plan\(short t0\)\r?\n([\s\S]*?)^end sub/m);
assert.ok(plan);
for (const [index, preset] of presets.entries()) {
  const ctx = { t0: 25, gprof: preset.words, gout: [], pointCount: 0 };
  runInNewContext(`function plan() {\n${compile(plan[1])}\n}\npointCount = plan();`, ctx, { timeout: 1000 });
  assert.equal(ctx.pointCount, index === 0 ? 7 : 9);
  assert.equal(ctx.gout.at(-2), index === 0 ? 340 : 375);
  if (index === 0) {
    assert.deepEqual(ctx.gout, [0, 25, 60, 85, 140, 85, 205, 150, 260, 150, 295, 185, 340, 185]);
  }
}
console.log('PASS preset preview uses an estimated 25 °C start and stops at the first END');
