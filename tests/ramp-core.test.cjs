const assert = require("node:assert/strict");
const {buildRampStaircase:build} = require("../ramp-core.js");
const close = (a,b) => assert.ok(Math.abs(a-b)<1e-8, a+" != "+b);
for (const [S,L,O] of [[30,1250,150],[30,1250,0],[24.5,340,65],[30,160,50]]) {
  const plan = build({surfaceWidth:S,rampLength:L,sideOffset:O});
  const {dimensions:d,segments,ramps,stairLines} = plan;
  const D=5*S, W=Math.sqrt(L*L-D*D), theta=Math.asin(D/L), R=D/Math.cos(theta);
  close(d.groupDepth,D);
  close(d.horizontalProjection,W);
  close(d.rampAngleDegrees,theta*180/Math.PI);
  close(d.rampWidth,R);
  close(d.rampOffsetX,R*Math.sin(theta));
  close(d.overallWidth,W+d.rampOffsetX+2*O);
  close(d.overallDepth,4*D);
  assert.equal(new Set(stairLines.map(line=>line.label)).size,24);
  for (const edge of ["left","right"]) {
    ramps[0][edge].forEach(({x,y},i)=>{
      close(x,ramps[1][edge][i].x);
      close(y+ramps[1][edge][i].y,4*D);
    });
  }
  assert.equal(segments.filter(s=>s.role==="ramp_edge").length,4);
  const rows=segments.filter(s=>s.start.y===s.end.y);
  for (const {start:p,end:q,linetype} of rows) {
    assert.ok(q.x>p.x);
    if (p.y===2*D) assert.ok(q.x<=W-d.rampOffsetX+1e-8);
    const y=Math.min(p.y,4*D-p.y), x=(p.x+q.x)/2;
    const inside=y<D ? x>=-d.rampOffsetX*y/D && x<=W*y/D :
      x>=-d.rampOffsetX+W*(y-D)/D && x<=W-d.rampOffsetX*(y-D)/D;
    assert.equal(linetype,inside?"dashed":"solid");
    assert.ok(!rows.some(t=>t.start!==p && t.start.y===p.y && t.start.x<q.x && t.end.x>p.x));
  }
}
assert.deepEqual(build().ramps,build({sideOffset:500}).ramps);
for (const inputs of [{surfaceWidth:0},{rampLength:150},{sideOffset:-1},{surfaceWidth:NaN}]) {
  assert.throws(()=>build(inputs),RangeError);
}

console.log("PASS: ramp dimensions, reflection, offsets, clipping, turning zone and validation.");
