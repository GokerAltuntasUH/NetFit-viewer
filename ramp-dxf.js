(function (root) {
  "use strict";

  // ASCII DXF R2000. One model-space unit is one centimetre.
  function writeRampDxf({bounds, dimensions, segments}) {
    const tags = [];
    const put = (...pairs) => tags.push(...pairs);
    const section = name => put(0, "SECTION", 2, name);
    const endSection = () => put(0, "ENDSEC");
    let next = 1;
    const handle = () => (next++).toString(16).toUpperCase();
    const {xMin, xMax, yMax} = bounds;

    section("HEADER");
    put(9, "$ACADVER", 1, "AC1015", 9, "$INSUNITS", 70, 5,
        9, "$MEASUREMENT", 70, 1, 9, "$LTSCALE", 40, 1,
        9, "$EXTMIN", 10, xMin, 20, 0, 30, 0,
        9, "$EXTMAX", 10, xMax, 20, yMax, 30, 0);
    put(9, "$HANDSEED", 5, "");
    const seedIndex = tags.length - 1;
    endSection();

    // Each table owns its records. Block records in turn own the drawing entities.
    function table(type, subclass, records) {
      const owner = handle();
      put(0, "TABLE", 2, type, 5, owner, 330, "0", 100, "AcDbSymbolTable", 70, records.length);
      const ids = records.map(([name, ...data]) => {
        const id = handle();
        put(0, type, 5, id, 330, owner, 100, "AcDbSymbolTableRecord",
            100, subclass, 2, name, ...data);
        return id;
      });
      put(0, "ENDTAB");
      return ids;
    }

    section("TABLES");
    const viewHeight = 1.1 * Math.max(yMax, dimensions.overallWidth / 1.5);
    table("VPORT", "AcDbViewportTableRecord", [
      ["*ACTIVE", 70, 0, 10, 0, 20, 0, 11, 1, 21, 1,
       12, (xMin + xMax) / 2, 22, yMax / 2, 16, 0, 26, 0, 36, 1,
       40, viewHeight, 41, 1.5]
    ]);
    table("LTYPE", "AcDbLinetypeTableRecord", [
      ...["BYBLOCK", "BYLAYER", "CONTINUOUS"].map(name =>
        [name, 70, 0, 3, name, 72, 65, 73, 0, 40, 0]),
      ["DASHED", 70, 0, 3, "Stairs inside ramp", 72, 65, 73, 2, 40, 20,
       49, 12, 74, 0, 49, -8, 74, 0]
    ]);
    table("LAYER", "AcDbLayerTableRecord", ["0", "RAMP", "STAIRS", "BOUNDARY"].map(
      name => [name, 70, 0, 62, name === "RAMP" ? 4 : 7, 6, "CONTINUOUS", 390, "0"]));
    const spaces = ["*Model_Space", "*Paper_Space"];
    const owners = table("BLOCK_RECORD", "AcDbBlockTableRecord", spaces.map(name => [name]));
    endSection();

    section("BLOCKS");
    spaces.forEach((name, i) => {
      put(0, "BLOCK", 5, handle(), 330, owners[i], 100, "AcDbEntity", 8, "0",
          100, "AcDbBlockBegin", 2, name, 70, 0, 10, 0, 20, 0, 30, 0, 3, name, 1, "",
          0, "ENDBLK", 5, handle(), 330, owners[i], 100, "AcDbEntity", 8, "0",
          100, "AcDbBlockEnd");
    });
    endSection();

    section("ENTITIES");
    const layers = {ramp_edge:"RAMP", ramp_extension:"RAMP", stair:"STAIRS", boundary:"BOUNDARY"};
    for (const {start, end, role, linetype} of segments) {
      const dashed = linetype === "dashed";
      put(0, "LINE", 5, handle(), 330, owners[0], 100, "AcDbEntity",
          8, layers[role], 6, dashed ? "DASHED" : "CONTINUOUS");
      // Fit at least two dash periods on short clipped horizontal portions.
      if (dashed) put(48, Math.min(1, (end.x - start.x) / 40));
      // Convert screen-down Y to CAD-up Y. Keep full precision and the original X origin.
      put(100, "AcDbLine", 10, start.x, 20, yMax - start.y, 30, 0,
          11, end.x, 21, yMax - end.y, 31, 0);
    }
    endSection();
    tags[seedIndex] = handle();
    put(0, "EOF");
    return tags.join("\r\n") + "\r\n";
  }

  if (typeof module !== "undefined" && module.exports) module.exports = writeRampDxf;
  else root.writeRampDxf = writeRampDxf;
})(globalThis);
