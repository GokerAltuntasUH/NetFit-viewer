(function (root) {
  "use strict";

  // ASCII DXF R2000. One model-space unit is one centimetre.
  function writeRampDxf({bounds, dimensions, segments}) {
    const tags = [];
    const put = (...pairs) => {
      for (let i = 0; i < pairs.length; i += 2) {
        tags.push(String(pairs[i]).padStart(3), pairs[i + 1]);
      }
    };
    const section = name => put(0, "SECTION", 2, name);
    const endSection = () => put(0, "ENDSEC");
    let next = 0x100;
    const handle = () => (next++).toString(16).toUpperCase();
    const {xMin, xMax, yMax} = bounds;

    section("HEADER");
    put(9, "$ACADVER", 1, "AC1015", 9, "$DWGCODEPAGE", 3, "ANSI_1252",
        9, "$INSUNITS", 70, 5, 9, "$LUNITS", 70, 2,
        9, "$MEASUREMENT", 70, 1, 9, "$LTSCALE", 40, 1,
        9, "$EXTMIN", 10, xMin, 20, 0, 30, 0,
        9, "$EXTMAX", 10, xMax, 20, yMax, 30, 0);
    put(9, "$HANDSEED", 5, "");
    const seedIndex = tags.length - 1;
    endSection();

    // R2000 needs drawing definitions even for a plan made entirely of lines.
    section("CLASSES");
    for (const [type, name] of [["ACDBDICTIONARYWDFLT", "AcDbDictionaryWithDefault"],
                                ["ACDBPLACEHOLDER", "AcDbPlaceHolder"], ["LAYOUT", "AcDbLayout"]]) {
      put(0, "CLASS", 1, type, 2, name, 3, "ObjectDBX Classes", 90, 0, 280, 0, 281, 0);
    }
    endSection();

    // Each table owns its records. Block records in turn own the drawing entities.
    function table(type, subclass, records) {
      const owner = handle();
      put(0, "TABLE", 2, type, 5, owner, 330, "0", 100, "AcDbSymbolTable", 70, records.length);
      // DIMSTYLE uses group 105 for handles because group 5 is a style property.
      if (type === "DIMSTYLE") put(100, "AcDbDimStyleTable", 71, records.length);
      const ids = records.map(([name, ...data]) => {
        const id = handle();
        put(0, type, type === "DIMSTYLE" ? 105 : 5, id, 330, owner, 100, "AcDbSymbolTableRecord",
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
       12, (xMin + xMax) / 2, 22, yMax / 2, 13, 0, 23, 0, 14, 1, 24, 1, 15, 1, 25, 1,
       16, 0, 26, 0, 36, 1, 17, 0, 27, 0, 37, 0, 40, viewHeight, 41, 1.5,
       42, 50, 43, 0, 44, 0, 50, 0, 51, 0, 71, 0, 72, 1000, 73, 1, 74, 3,
       75, 0, 76, 0, 77, 0, 78, 0]
    ]);
    table("LTYPE", "AcDbLinetypeTableRecord", [
      ...["BYBLOCK", "BYLAYER", "CONTINUOUS"].map(name =>
        [name, 70, 0, 3, name, 72, 65, 73, 0, 40, 0]),
      ["DASHED", 70, 0, 3, "Stairs inside ramp", 72, 65, 73, 2, 40, 20,
       49, 12, 74, 0, 49, -8, 74, 0]
    ]);
    const normalPlotStyle = handle();
    table("LAYER", "AcDbLayerTableRecord", ["0", "RAMP", "STAIRS", "BOUNDARY"].map(
      name => [name, 70, 0, 62, name === "RAMP" ? 4 : 7, 6, "CONTINUOUS", 370, -3, 390, normalPlotStyle]));
    const [textStyle] = table("STYLE", "AcDbTextStyleTableRecord", [
      ["STANDARD", 70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, 2.5, 3, "txt", 4, ""]
    ]);
    table("VIEW", "AcDbViewTableRecord", []);
    table("UCS", "AcDbUCSTableRecord", []);
    table("APPID", "AcDbRegAppTableRecord", [["ACAD", 70, 0]]);
    table("DIMSTYLE", "AcDbDimStyleTableRecord", [
      ["STANDARD", 70, 0, 40, 1, 41, 2.5, 42, 0.625, 43, 3.75, 44, 1.25,
       140, 2.5, 141, 2.5, 144, 1, 146, 1, 147, 0.625, 271, 2, 277, 2, 340, textStyle]
    ]);
    const spaces = ["*Model_Space", "*Paper_Space"];
    const layouts = spaces.map(() => handle());
    const owners = table("BLOCK_RECORD", "AcDbBlockTableRecord", spaces.map((name, i) => [name, 340, layouts[i]]));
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

    section("OBJECTS");
    const rootDict = handle(), groups = handle(), layoutDict = handle(), plots = handle();
    put(0, "DICTIONARY", 5, rootDict, 330, "0", 100, "AcDbDictionary", 281, 1,
        3, "ACAD_GROUP", 350, groups, 3, "ACAD_LAYOUT", 350, layoutDict,
        3, "ACAD_PLOTSTYLENAME", 350, plots);
    put(0, "DICTIONARY", 5, groups, 330, rootDict, 100, "AcDbDictionary", 281, 1);
    put(0, "ACDBDICTIONARYWDFLT", 5, plots, 330, rootDict, 100, "AcDbDictionary",
        281, 1, 3, "Normal", 350, normalPlotStyle, 100, "AcDbDictionaryWithDefault", 340, normalPlotStyle);
    put(0, "ACDBPLACEHOLDER", 5, normalPlotStyle, 330, plots);

    // Link each layout back to its block record. All linework stays in model space.
    const names = ["Model", "Layout1"];
    put(0, "DICTIONARY", 5, layoutDict, 330, rootDict, 100, "AcDbDictionary", 281, 1);
    names.forEach((name, i) => put(3, name, 350, layouts[i]));
    names.forEach((name, i) => {
      const left = i === 0 ? xMin : 0, right = i === 0 ? xMax : 420, top = i === 0 ? yMax : 297;
      put(0, "LAYOUT", 5, layouts[i], 330, layoutDict, 100, "AcDbPlotSettings",
          1, "", 4, "A3", 6, "", 40, 0, 41, 0, 42, 0, 43, 0, 44, 420, 45, 297,
          46, 0, 47, 0, 48, 0, 49, 0, 140, 0, 141, 0, 142, 1, 143, 1,
          70, i === 0 ? 1024 : 0, 72, 1, 73, 0, 74, 5, 7, "", 75, 16, 147, 1,
          100, "AcDbLayout", 1, name, 70, 1, 71, i, 10, left, 20, 0, 11, right, 21, top,
          12, 0, 22, 0, 32, 0, 14, left, 24, 0, 34, 0, 15, right, 25, top, 35, 0,
          146, 0, 13, 0, 23, 0, 33, 0, 16, 1, 26, 0, 36, 0,
          17, 0, 27, 1, 37, 0, 76, 1, 330, owners[i]);
    });
    endSection();
    tags[seedIndex] = handle();
    put(0, "EOF");
    return tags.join("\r\n") + "\r\n";
  }

  if (typeof module !== "undefined" && module.exports) module.exports = writeRampDxf;
  else root.writeRampDxf = writeRampDxf;
})(globalThis);
