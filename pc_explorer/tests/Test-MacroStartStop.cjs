const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = readFileSync(
  join(__dirname, "../../hmi/macros/PC410_MAIN_v0_3.txt"),
  "utf8",
).replace(/\r\n/g, "\n");

// Execute the real macro's two state-command blocks. Serial I/O and local
// register operations are the only stubs. The EBPro compiler covers syntax.
function compileBlock(startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert.ok(start >= 0 && end > start, `Missing macro block: ${startMarker}`);
  const expression = (code) => code.replaceAll("<>", "!==")
    .replace(/\band\b/g, "&&").replace(/\bor\b/g, "||");
  return source.slice(source.indexOf("\n", start) + 1, end).split("\n").map((line) => {
    const code = line.replace(/\/\/.*$/, "").trim();
    if (!code) return "";
    let match = code.match(/^for (\w+) = (\d+) to (\d+)$/);
    if (match) return `for (${match[1]}=${match[2]}; ${match[1]}<=${match[3]}; ${match[1]}++) {`;
    if (/^next \w+$/.test(code) || code === "end if") return "}";
    match = code.match(/^(if|else if) (.+) then$/);
    if (match) {
      const keyword = match[1] === "if" ? "if" : "} else if";
      return `${keyword} (${expression(match[2])}) {`;
    }
    if (code === "else") return "} else {";
    match = code.match(/^GetData\((\w+), "Local HMI", LW, (\d+), 1\)$/);
    if (match) return `${match[1]} = registers[${match[2]}] ?? 0;`;
    match = code.match(/^SetData\((\w+), "Local HMI", LW, (\d+), 1\)$/);
    if (match) return `registers[${match[2]}] = ${match[1]};`;
    if (/^(?:\w+(?:\[\d+\])? = .+|DELAY\(\d+\))$/.test(code)) return expression(code) + ";";
    throw new Error(`Unsupported macro statement: ${code}`);
  }).join("\n");
}

const critical = compileBlock(
  "// ---- critical temperature stop (only while running/hold) ----",
  "// ---- commands ----",
);
const manual = compileBlock(
  "// -- inline setstate(dost):",
  "// START from STANDBY succeeded:",
) + "\n}";

function run(block, { states = [], ack = 0, ...before } = {}) {
  const writes = [];
  const context = {
    wd: [], registers: {}, valid: 1, stateValid: 1, state: 1, dstate: 1,
    pv: 2600, crit: 250, res: 1, dost: 1, ...before,
    DELAY() {},
    wr(first, second) {
      assert.deepEqual([first, second], [0x23, 0x33]);
      writes.push(String.fromCharCode(...context.wd.slice(0, context.wlen)));
      return ack;
    },
    xact(first, second) {
      assert.deepEqual([first, second], [0x23, 0x33]);
      const state = states.shift();
      if (state === undefined) return 1;
      context.gval = state * 100;
      return 0;
    },
  };
  runInNewContext(block, context, { timeout: 1000 });
  return { writes, context };
}

const scenarios = {
  "START sends once when HOLD precedes RUN"() {
    const { writes, context } = run(manual, { states: [2, 2, 1] });
    assert.deepEqual(writes, ["0001"]);
    assert.equal(context.res, 2);
  },
  "START with a lost ACK checks state without resending"() {
    const { writes, context } = run(manual, { states: [1], ack: 1 });
    assert.deepEqual(writes, ["0001"]);
    assert.equal(context.res, 2);
  },
  "START with neither ACK nor state confirmation fails without resending"() {
    const { writes, context } = run(manual, { ack: 1 });
    assert.deepEqual(writes, ["0001"]);
    assert.equal(context.res, 4);
  },
  "manual STOP may be repeated after missing readback"() {
    const { writes, context } = run(manual, { dost: 0, ack: 1, states: [1, 1, 1, 0] });
    assert.deepEqual(writes, ["0000", "0000"]);
    assert.equal(context.res, 2);
  },
  "critical STOP without confirmation preserves RUN and reports failure"() {
    const { writes, context } = run(critical);
    assert.equal(writes.length, 3);
    assert.equal(context.state, 1);
    assert.equal(context.registers[28], 2);
  },
  "critical STOP with IDLE readback publishes confirmed stop"() {
    const { writes, context } = run(critical, { states: [0] });
    assert.deepEqual(writes, ["0000"]);
    assert.equal(context.state, 0);
    assert.equal(context.registers[6], 0);
    assert.equal(context.registers[28], 1);
  },
  "critical STOP also confirms IDLE when its ACK was lost"() {
    const { writes, context } = run(critical, { states: [0], ack: 1 });
    assert.deepEqual(writes, ["0000"]);
    assert.equal(context.registers[28], 1);
  },
};

let failures = 0;
for (const [name, check] of Object.entries(scenarios)) {
  try {
    check();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures++;
    console.error(`FAIL ${name}: ${error.message}`);
  }
}
process.exitCode = failures ? 1 : 0;
