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
  // Tolerant readers can reconstruct missing R2000 records and mask a broken export.
  assert.deepEqual(named("SECTION").map(s => s[2][0]),
    ["HEADER", "CLASSES", "TABLES", "BLOCKS", "ENTITIES", "OBJECTS"]);
  assert.equal(named("ENDSEC").length, 6);
  assert.deepEqual(named("TABLE").map(t => t[2][0]),
    ["VPORT", "LTYPE", "LAYER", "STYLE", "VIEW", "UCS", "APPID", "DIMSTYLE", "BLOCK_RECORD"]);
  assert.equal(named("ENDTAB").length, 9);
  assert.equal(named("STYLE")[0][2][0], "STANDARD");
  assert.equal(named("APPID")[0][2][0], "ACAD");
  const dim = named("DIMSTYLE")[0];
  assert.equal(dim[2][0], "STANDARD");
  assert.ok(dim[105] && !dim[5]);
  assert.deepEqual(dim[340], named("STYLE")[0][5]);
  assert.deepEqual(named("$ACADVER")[0][1], ["AC1015"]);
  assert.deepEqual(named("$INSUNITS")[0][70], ["5"]);
  assert.deepEqual(named("$MEASUREMENT")[0][70], ["1"]);
  const dashed = named("LTYPE").find(t => t[2][0] === "DASHED");
  assert.deepEqual(dashed[49], ["12", "-8"]);
  const handles = data.filter(r => r.name !== "$HANDSEED").flatMap(r => r.fields[5] || r.fields[105] || []);
  assert.equal(new Set(handles).size, handles.length);
  assert.ok(parseInt(named("$HANDSEED")[0][5][0], 16) > Math.max(...handles.map(h => parseInt(h, 16))));
  for (const {fields} of data) {
    for (const code of [330, 340, 350, 390]) {
      for (const ref of fields[code] || []) {
        assert.ok((code === 330 && ref === "0") || handles.includes(ref), "Missing reference " + ref);
      }
    }
  }
  const root = named("DICTIONARY")[0];
  const groupIndex = root[3].indexOf("ACAD_GROUP");
  assert.ok(named("DICTIONARY").some(d => d[5][0] === root[350][groupIndex] && d[330][0] === root[5][0]));
  assert.equal(named("BLOCK_RECORD").length, 2);
  for (const block of named("BLOCK_RECORD")) {
    const layout = named("LAYOUT").find(l => l[5][0] === block[340][0]);
    assert.equal(layout[330].at(-1), block[5][0]);
  }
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
