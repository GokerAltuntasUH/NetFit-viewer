(function () {
  "use strict";
  const {defaults, buildRampStaircase} = globalThis.NetFitRamp;
  const get = id => document.getElementById("ramp-" + id);
  const fields = {surfaceWidth:get("s"), rampLength:get("l"), sideOffset:get("o")};
  const canvas = get("canvas"), error = get("error");
  const exportButton = get("export");
  let currentPlan;
  const format = new Intl.NumberFormat("tr-TR", {maximumFractionDigits:2});

  // Keep the shared page controls in Turkish only while Viewer 5 is active.
  const viewer = document.getElementById("viewer-select");
  const sharedLabels = Array.from(document.querySelectorAll("[data-tr]"),
    element => ({element, english:element.textContent}));
  function updateLanguage() {
    const turkish = viewer.value === "ramp";
    document.documentElement.lang = turkish ? "tr" : "en";
    for (const {element, english} of sharedLabels) {
      element.textContent = turkish ? element.dataset.tr : english;
    }
  }
  viewer.addEventListener("change", updateLanguage);
  updateLanguage();

  function render({bounds, dimensions:d, segments}) {
    canvas.setAttribute("viewBox", [bounds.xMin, bounds.yMin, d.overallWidth, d.overallDepth].join(" "));
    const lines = segments.map(({start, end, role, linetype, labels}) => {
      const line = document.createElementNS(canvas.namespaceURI, "line");
      line.setAttribute("x1", start.x);
      line.setAttribute("y1", start.y);
      line.setAttribute("x2", end.x);
      line.setAttribute("y2", end.y);
      line.setAttribute("class", role + " " + linetype);
      if (labels.length) {
        const title = document.createElementNS(canvas.namespaceURI, "title");
        title.textContent = labels.join(", ");
        line.appendChild(title);
      }
      return line;
    });
    canvas.replaceChildren(...lines);
    const lengths = {width:d.overallWidth, depth:d.overallDepth, d:d.groupDepth,
      w:d.horizontalProjection, r:d.rampWidth};
    for (const [id, length] of Object.entries(lengths)) {
      get(id).textContent = format.format(length) + " cm";
    }
    get("angle").textContent = format.format(d.rampAngleDegrees) + "\u00b0";
  }

  function update() {
    const inputs = {};
    for (const [name, field] of Object.entries(fields)) inputs[name] = field.valueAsNumber;
    let plan;
    try {
      plan = buildRampStaircase(inputs);
      if (!Object.values(plan.dimensions).every(Number.isFinite) || !plan.segments.length) {
        throw new RangeError();
      }
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      currentPlan = null;
      exportButton.disabled = true;
      error.textContent = "Basamak geni\u015fli\u011fi s\u0131f\u0131rdan, rampa uzunlu\u011fu ise basamak geni\u015fli\u011finin be\u015f kat\u0131ndan b\u00fcy\u00fck olmal\u0131d\u0131r. Sahanl\u0131k geni\u015fli\u011fi negatif olamaz. Son ge\u00e7erli plan g\u00f6steriliyor.";
      error.hidden = false;
      return;
    }
    error.hidden = true;
    render(plan);
    currentPlan = plan;
    exportButton.disabled = false;
  }

  exportButton.addEventListener("click", () => {
    if (!currentPlan) return;
    const data = globalThis.writeRampDxf(currentPlan);
    const url = URL.createObjectURL(new Blob([data], {type:"image/vnd.dxf"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "netfit-ramp-staircase.dxf";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  function reset() {
    for (const [name, field] of Object.entries(fields)) field.value = defaults[name];
    update();
  }
  for (const field of Object.values(fields)) field.addEventListener("input", update);
  get("reset").addEventListener("click", reset);
  reset();
})();
