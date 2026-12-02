const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../hmi/macros/PC410_MAIN_v0_5.txt'), 'utf8');

function translate(line) {
  const statement = line.replace(/\/\/.*$/, '').trim().replaceAll('<>', '!==').replace(/\band\b/g, '&&').replace(/\bor\b/g, '||');
  if (!statement) return '';
  let match = statement.match(/^(?:char|short) (\w+)\[(\d+)\]$/);
  if (match) return `let ${match[1]} = Array(${match[2]}).fill(0);`;
  if (statement.startsWith('short ')) return `let ${statement.slice(6)};`;
  if (statement === 'end if' || statement.startsWith('next ')) return '}';
  if (statement === 'else') return '} else {';
  if (statement.startsWith('if ')) return `if (${statement.slice(3, -5)}) {`;
  if (statement.startsWith('else if ')) return `} else if (${statement.slice(8, -5)}) {`;
  match = statement.match(/^for (\w+) = (.+) to (.+)$/);
  if (match) return `for (${match[1]} = ${match[2]}; ${match[1]} <= ${match[3]}; ${match[1]}++) {`;
  match = statement.match(/^FILL\((\w+)\[0\], 0, (\d+)\)$/);
  if (match) return `${match[1]}.fill(0, 0, ${match[2]});`;
  match = statement.match(/^StringCopy\(("[^"]*"), (\w+)\[0\]\)$/);
  if (match) return `${match[2]}.splice(0, ${match[1]}.length + 1, ...bytes(${match[1]}), 0);`;
  match = statement.match(/^(GetData|SetData)\((\w+)(?:\[(\d+)\])?, "Local HMI", (LW|RW), (\w+), (\d+)\)$/);
  if (!match) return `${statement};`;
  const [, op, name, offset, bank, addr, count] = match;
  const isText = ['nameText', 'labelText', 'titleText'].includes(name);
  if (op === 'GetData' && offset === undefined) return `${name} = read('${bank}', ${addr}, 1)[0];`;
  if (op === 'GetData') return `${name}.splice(${offset}, ${count}, ...${isText ? 'readBytes' : 'read'}('${bank}', ${addr}, ${count}));`;
  const data = offset === undefined ? `[${name}]` : `${name}.slice(${offset}, ${offset} + ${count})`;
  return `${isText ? 'writeBytes' : 'write'}('${bank}', ${addr}, ${data});`;
}

function sub(name, args) {
  const found = source.match(new RegExp(`^sub ${name}\\([^\\r\\n]*\\)\\r?\\n([\\s\\S]*?)^end sub`, 'm'));
  assert.ok(found, `Missing ${name}`);
  return `function ${name}(${args}) {\n${found[1].split(/\r?\n/).map(translate).join('\n')}\n}`;
}

const program = [
  sub('refresh_preset_list', ''),
  sub('remember_profile_name', 'operation, destination'),
  sub('refresh_profile_title', ''),
].join('\n');

const bytes = (value) => Array.from(Buffer.from(value, 'utf8'));
const memory = { LW: {}, RW: {} };
const read = (bank, address, count) => Array.from({ length: count }, (_, i) => memory[bank][address + i] ?? 0);
const write = (bank, address, values) => values.forEach((value, i) => { memory[bank][address + i] = value; });
const readBytes = (bank, address, count) => read(bank, address, count / 2).flatMap((value) => [value & 255, value >>> 8 & 255]);
const writeBytes = (bank, address, values) => write(bank, address, Array.from({ length: values.length / 2 }, (_, i) => values[2 * i] | values[2 * i + 1] << 8));
const readText = (bank, address, count) => Buffer.from(readBytes(bank, address, count)).toString().split('\0')[0];
const keyName = (name) => writeBytes('LW', 2800, [...bytes(name), ...Array(20 - bytes(name).length).fill(0)]);
const context = { bytes, read, write, readBytes, writeBytes };
const run = (action) => vm.runInNewContext(`${program}\n${action}`, context, { timeout: 1000 });

const selectionDispatch = source.match(/^if profilePage == 11 and cmd == 0 then\r?\n[\s\S]+?^end if(?=\r?\nif cmd <> 0 then)/m);
assert.ok(selectionDispatch, 'Missing the profile list selection handler');
const dispatch = selectionDispatch[0].split(/\r?\n/).map(translate).join('\n');
const selectItem = (item) => {
  write('LW', 2900, [item]);
  return run(`(() => {
    let profilePage = 11, cmd = 0, selectedItem, itemCount, selectedSlotAddress, slot;
    ${dispatch}
    return cmd;
  })()`);
};

run('refresh_preset_list(); remember_profile_name(9, 0); refresh_profile_title();');
assert.equal(readText('LW', 2920, 24), 'Preseturi');
assert.equal(readText('LW', 2932, 24), 'PTN-1 cu plumb');
assert.deepEqual(read('LW', 2901, 2), [1, 4]);
assert.equal(readText('LW', 2820, 32), 'PTN-1 cu plumb');
write('LW', 300, [101]);
run('refresh_profile_title();');
assert.equal(readText('LW', 2820, 32), 'PTN-1 cu plumb *');
keyName('BGA fără plumb');
run('remember_profile_name(7, 6); refresh_preset_list(); refresh_profile_title();');
assert.equal(readText('RW', 620, 20), 'BGA fără plumb');
assert.equal(readText('LW', 2968, 24), '6 - BGA fără plumb');
assert.equal(read('LW', 3154, 1)[0], 6);
assert.equal(readText('LW', 2820, 32), '6 - BGA fără plumb');
memory.LW = {};
run('refresh_preset_list(); remember_profile_name(6, 6); refresh_profile_title();');
assert.equal(readText('LW', 2968, 24), '6 - BGA fără plumb');
assert.equal(readText('LW', 2800, 20), 'BGA fără plumb');
assert.equal(readText('LW', 2820, 32), '6 - BGA fără plumb');
write('LW', 32, [8]);
assert.equal(selectItem(4), 6);
assert.deepEqual(read('LW', 36, 1), [6]);
assert.deepEqual(read('LW', 32, 1), [8], 'Selecting an HMI slot must preserve the PC410 destination');
assert.equal(selectItem(1), 9);
assert.equal(selectItem(5), 0);
assert.deepEqual(read('LW', 2900, 1), [0], 'Stale selection returns to Preseturi');
run('remember_profile_name(6, 5); refresh_profile_title();');
assert.equal(readText('LW', 2820, 32), 'Slot 5');
assert.equal(readText('LW', 2800, 20), '');
console.log('PASS unified list, selection routing, edited title, named slot 6, restart and unnamed slots');
