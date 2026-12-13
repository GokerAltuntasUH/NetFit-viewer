"use strict";
const assert = require("node:assert/strict");
const {buildRampStaircase} = require("../ramp-core.js");
const writeRampDxf = require("../ramp-dxf.js");

// Read the ASCII group pairs independently of the writer.
function records(text) {
  const rows = text.trimEnd().split("\r\n");
  assert.equal(rows.length % 2, 0);
  const result = [];
  for (let i = 0; i < rows.length; i += 2) {
    const code = Number(rows[i]), value = rows[i+1];
    if (code === 0 || code === 9) result.push({name:value, fields:{}});
    else (result.at(-1).fields[code] ??= []).push(value);
  }
  assert.equal(result.at(-1).name, "EOF");
  return result;
}

for (const inputs of [{}, {sideOffset:0}, {surfaceWidth:21.35, sideOffset:250.25},
                      {rampLength:151, sideOffset:0}]) {
  const plan = buildRampStaircase(inputs);
  const data = records(writeRampDxf(plan));
  const named = name => data.filter(r => r.name === name).map(r => r.fields);
  assert.deepEqual(named("$INSUNITS")[0][70], ["5"]);
  assert.deepEqual(named("$MEASUREMENT")[0][70], ["1"]);
  const dashed = named("LTYPE").find(t => t[2][0] === "DASHED");
  assert.deepEqual(dashed[49], ["12", "-8"]);
  const handles = data.flatMap(r => r.fields[5] || []);
  assert.equal(new Set(handles).size, handles.length);
  const model = named("BLOCK_RECORD").find(t => t[2][0] === "*Model_Space");
  const lines = named("LINE");
  assert.equal(lines.length, plan.segments.length);
  lines.forEach((line, i) => {
    const {start, end, linetype, role} = plan.segments[i];
    assert.deepEqual(line[330], model[5]);
    assert.deepEqual([10,20,30,11,21,31].map(code => Number(line[code][0])),
      [start.x, plan.bounds.yMax-start.y, 0, end.x, plan.bounds.yMax-end.y, 0]);
    assert.equal(line[8][0], role === "stair" ? "STAIRS" : role === "boundary" ? "BOUNDARY" : "RAMP");
    assert.equal(line[6][0], linetype === "dashed" ? "DASHED" : "CONTINUOUS");
    if (linetype === "dashed") {
      const scale = Number(line[48][0]);
      assert.ok(scale > 0 && scale * 40 <= end.x - start.x + 1e-10);
    }
  });
}
console.log("PASS: DXF centimetres, model-space coordinates, layers and solid/dashed line types.");
