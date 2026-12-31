// Run with: node tests/project-lab.test.cjs
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const vm = require("node:vm");

const script = fs.readFileSync(path.join(__dirname, "../static/js/project-lab.js"), "utf8");

function fixture(variant) {
  const makeNode = (key) => ({
    hidden: key === "projectLabCanvas",
    disabled: false,
    textContent: "",
    className: "",
    tabIndex: 0,
    dataset: {},
    attrs: {},
    listeners: {},
    classSet: new Set(key === "projectLabFallback" ? ["visible"] : []),
    get classList() {
      return {
        add: (s) => this.classSet.add(s),
        remove: (s) => this.classSet.delete(s),
        toggle: (s, selected) => selected ? this.classSet.add(s) : this.classSet.delete(s)
      };
    },
    addEventListener(event, handler) { this.listeners[event] = handler; },
    removeEventListener(event) { delete this.listeners[event]; },
    setAttribute(k, v) { this.attrs[k] = v; },
    querySelector() { return this.label || (this.label = makeNode("label")); },
    replaceChildren(...children) { this.children = children; },
    remove() {}
  });
  const ids = [
    "projectLabCanvas", "projectLabStage", "projectLabFallback", "labTitle", "labCategory",
    "labNumber", "labDescription", "labTech", "labLiveLink", "labCodeLink",
    "labSceneStatus", "labFallbackIcon", "labFallbackTitle", "labFallbackCopy",
    "labEnable3D", "labInstruction"
  ];
  const nodes = Object.fromEntries(ids.map((id) => [id, makeNode(id)]));
  const selectors = ["flowpilot", "isl", "spotsaver", "exowaste"].map((key) => ({
    ...makeNode(key), dataset: { projectSelect: key }
  }));
  let requests = 0;
  const document = {
    readyState: "complete",
    createElement: makeNode,
    getElementById: (key) => nodes[key],
    querySelectorAll: () => selectors,
    head: {
      appendChild(script) {
        requests++;
        if (variant === "cdn-fail") script.onerror();
      }
    }
  };
  const window = { matchMedia: () => ({ matches: false }), setTimeout: () => 1, clearTimeout() {} };
  if (variant === "webgl-fail") {
    window.THREE = { WebGLRenderer: class { constructor() { throw new Error("WebGL unavailable"); } } };
  }
  vm.runInNewContext(script, { window, document });
  return { nodes, selectors, requests: () => requests };
}

(async () => {
  for (const variant of ["cdn-fail", "webgl-fail"]) {
    const f = fixture(variant);
    const n = f.nodes;
    assert.equal(f.requests(), 0, "No CDN requests before opt-in");
    assert.equal(n.labTitle.textContent, "FlowPilot");
    f.selectors[2].listeners.click();
    assert.equal(n.labTitle.textContent, "SpotSaver");
    assert.equal(n.labCodeLink.href, "https://github.com/Hafiz-alt/spotsaver");
    assert.equal(n.labLiveLink.hidden, true);
    assert.equal(f.selectors[2].attrs["aria-pressed"], "true");

    await n.labEnable3D.listeners.click();
    assert.equal(n.labFallbackTitle.textContent, "Project selector ready");
    assert.equal(n.labFallbackIcon.className, "fas fa-cubes", "Spinner must stop");
    assert.equal(n.projectLabCanvas.hidden, true);
    assert.equal(n.labSceneStatus.textContent, "PROJECT SELECTOR READY");
    assert.equal(f.requests(), variant === "cdn-fail" ? 3 : 0);

    f.selectors[3].listeners.click();
    assert.equal(n.labTitle.textContent, "ExoWaste");
    assert.equal(n.labLiveLink.hidden, false);
    assert.equal(n.labLiveLink.href, "https://exowaste.vercel.app/");
    console.log(variant + " passed");
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
