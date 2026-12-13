(function (root) {
  "use strict";
  /**
   * NetFit ramp-and-staircase - Step 10 geometry handover.
   * Reconstructed from the approved conversational specification, not recovered
   * from the original visualisation's source code. Units: cm. +y = screen south.
   * This is 2D geometry only, not a code-compliance or 3D ramp-grade check.
   * Adapted for offline browser scripts and CommonJS tests.
   */
  const defaults = Object.freeze({ surfaceWidth: 30, rampLength: 1250, sideOffset: 150 });

  function buildRampStaircase({ surfaceWidth = defaults.surfaceWidth,
    rampLength = defaults.rampLength, sideOffset = defaults.sideOffset } = {}) {
    const S = surfaceWidth, L = rampLength, O = sideOffset, N = 5;
    if (![S,L,O].every(Number.isFinite) || S <= 0 || O < 0 || L <= N*S) {
      throw new RangeError('Require finite values, surfaceWidth > 0, sideOffset >= 0, and rampLength > 5 * surfaceWidth.');
    }
    const D = N*S, W = Math.sqrt((L-D)*(L+D));
    const theta = Math.atan2(D,W), R = D/Math.cos(theta), A = R*Math.sin(theta);
    const xMin = -A-O, xMax = W+O, yMax = 4*D;
    const eps = 1e-9 * Math.max(1, L, D, A, O);
    const P = (x,y) => ({x,y});
    const reflect = p => P(p.x, yMax-p.y);
    const a = P(0,0), b = P(W,D), c = P(-A,D), d = P(W-A,2*D);
    const polygon = [a,b,d,c];
    const ramps = [
      {id:'H', left:[a,b], right:[c,d], footprint:polygon},
      {id:'S', left:[a,b].map(reflect), right:[c,d].map(reflect), footprint:polygon.map(reflect)}
    ];
    const segments = [], stairLines = [], horizontal = [];
    const add = (p,q,role,linetype='solid',labels=[]) => {
      if (Math.hypot(p.x-q.x,p.y-q.y)>eps) segments.push({start:p,end:q,role,linetype,labels});
    };
    // Retain original line names independently of de-duplicated drawing geometry.
    for (let i=0;i<=N;i++) {
      const h = {label:`H${i+1}`, y:i*S, x1:i===N?-A:0, x2:xMax};
      const hp = {label:`H${i+1}'`, y:D+i*S, x1:xMin, x2:W-A};
      stairLines.push(h,hp,{...h,label:`S${i+1}`,y:yMax-h.y},{...hp,label:`S${i+1}'`,y:yMax-hp.y});
    }
    // Clip each stair line against the finite footprint, not infinite ramp edges.
    function polygonInterval(poly,y) {
      const xs=[];
      for (let i=0;i<poly.length;i++) {
        const p=poly[i], q=poly[(i+1)%poly.length];
        if (Math.abs(q.y-p.y)<=eps) {
          if (Math.abs(y-p.y)<=eps) xs.push(p.x,q.x);
        } else if (y>=Math.min(p.y,q.y)-eps && y<=Math.max(p.y,q.y)+eps) {
          const t=Math.max(0,Math.min(1,(y-p.y)/(q.y-p.y)));
          xs.push(p.x+t*(q.x-p.x));
        }
      }
      return xs.length ? [Math.min(...xs),Math.max(...xs)] : null;
    }
    const horiz = (y,x1,x2,role,linetype,labels=[],priority=0) => {
      if (Math.abs(x2-x1)>eps) horizontal.push({y,lo:Math.min(x1,x2),hi:Math.max(x1,x2),role,linetype,labels,priority});
    };
    for (const {label,y,x1,x2} of stairLines) {
      const cuts=[x1,x2], intervals=[];
      for (const ramp of ramps) {
        const interval=polygonInterval(ramp.footprint,y);
        if (!interval) continue;
        const lo=Math.max(x1,interval[0]), hi=Math.min(x2,interval[1]);
        if (hi-lo>eps) { cuts.push(lo,hi); intervals.push([lo,hi]); }
      }
      cuts.sort((p,q)=>p-q);
      for (let i=1;i<cuts.length;i++) {
        const lo=cuts[i-1],hi=cuts[i],mid=(lo+hi)/2;
        const inside=intervals.some(([p,q])=>mid>=p && mid<=q);
        horiz(y,lo,hi,'stair',inside?'dashed':'solid',[label],inside?3:1);
      }
    }
    for (const ramp of ramps) {
      for (const edge of [ramp.left,ramp.right]) add(...edge,'ramp_edge');
      // The central shared endpoint d intentionally has NO rightward extension.
      for (const [p,target] of [[ramp.left[0],xMin],[ramp.left[1],xMax],[ramp.right[0],xMin]]) {
        horiz(p.y,p.x,target,'ramp_extension','solid',[],2);
      }
    }
    // Rectangular outline; shared top/bottom linework is emitted only once.
    horiz(0,xMin,xMax,'boundary','solid',[],0);
    horiz(yMax,xMin,xMax,'boundary','solid',[],0);
    add(P(xMin,0),P(xMin,yMax),'boundary');
    add(P(xMax,0),P(xMax,yMax),'boundary');
    // Split at all endpoints, remove overlaps; dashed stairs take priority over
    // solid extensions, which take priority over solid stairs and outline.
    const levels=[];
    for (const h of horizontal.sort((p,q)=>p.y-q.y)) {
      let level=levels[levels.length-1];
      if (!level || Math.abs(level.y-h.y)>eps) {level={y:h.y,items:[]};levels.push(level);}
      level.items.push(h);
    }
    for (const {y,items} of levels) {
      const cuts=[];
      for (const x of items.flatMap(h=>[h.lo,h.hi]).sort((p,q)=>p-q)) {
        if (!cuts.length || x-cuts[cuts.length-1]>eps) cuts.push(x);
      }
      for (let i=1;i<cuts.length;i++) {
        const lo=cuts[i-1],hi=cuts[i],mid=(lo+hi)/2;
        const active=items.filter(h=>mid>=h.lo && mid<=h.hi);
        if (!active.length) continue;
        const chosen=active.reduce((p,q)=>q.priority>p.priority?q:p);
        const labels=[...new Set(active.flatMap(h=>h.labels))].sort();
        add(P(lo,y),P(hi,y),chosen.role,chosen.linetype,labels);
      }
    }
    return {
      units:'cm', inputs:{surfaceWidth:S,rampLength:L,sideOffset:O},
      dimensions:{stairSurfacesPerGroup:N,stairGroups:4,totalStairSurfaces:4*N,
        groupDepth:D,horizontalProjection:W,rampWidth:R,rampOffsetX:A,
        rampAngleDegrees:theta*180/Math.PI,coreWidth:W+A,
        overallWidth:xMax-xMin,overallDepth:yMax,turningZoneDepth:2*D,
        combinedDiagonalLength:2*L,footprintSquareMetres:(xMax-xMin)*yMax/10000},
      bounds:{xMin,xMax,yMin:0,yMax}, mirrorAxisY:2*D,
      ramps, stairLines, segments
    };
  }

  const api = {defaults, buildRampStaircase};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.NetFitRamp = api;
})(globalThis);
