// Behringer Crave front-panel layout + read-only renderer.
//
// Connector/knob/toggle coordinates and drawing approach are vendored from
// github.com/zwippie/patch-library (MIT licensed), js/behringer-crave.js and
// js/front-panel.js, trimmed down to read-only rendering (no drag/turn
// interaction) since we're just displaying already-captured patch data.

const CANVAS_WIDTH = 1500;
const CANVAS_HEIGHT = 776;
const CABLE_WIDTH = 6;

const CONNECTORS = [
  {idx: 0, x: 325, y: 110, name: "OSC CV", input: true},
  {idx: 1, x: 390, y: 110, name: "OSC FM", input: true},
  {idx: 2, x: 457, y: 110, name: "OSC MOD", input: true},
  {idx: 3, x: 525, y: 110, name: "VCF CUTOFF", input: true},
  {idx: 4, x: 590, y: 110, name: "VCF RES", input: true},
  {idx: 5, x: 655, y: 110, name: "MIX 1", input: true},
  {idx: 6, x: 720, y: 110, name: "MIX 2", input: true},
  {idx: 7, x: 785, y: 110, name: "VC MIX", input: true},
  {idx: 8, x: 850, y: 110, name: "MULTIPLE", input: true},
  {idx: 9, x: 325, y: 175, name: "MIX CV", input: true},
  {idx: 10, x: 390, y: 175, name: "EXT AUDIO", input: true},
  {idx: 11, x: 457, y: 175, name: "TEMPO", input: true},
  {idx: 12, x: 525, y: 175, name: "PLAY/STOP", input: true},
  {idx: 13, x: 590, y: 175, name: "RESET", input: true},
  {idx: 14, x: 655, y: 175, name: "HOLD", input: true},
  {idx: 15, x: 720, y: 175, name: "ENV GATE", input: true},
  {idx: 16, x: 785, y: 175, name: "VCA CV", input: true},
  {idx: 17, x: 850, y: 175, name: "LFO RATE", input: true},
  {idx: 18, x: 915, y: 110, name: "MULTIPLE 1", input: false},
  {idx: 19, x: 980, y: 110, name: "MULTIPLE 2", input: false},
  {idx: 20, x: 1045, y: 110, name: "OSC PULSE", input: false},
  {idx: 21, x: 1110, y: 110, name: "OSC SAW", input: false},
  {idx: 22, x: 1177, y: 110, name: "ENV", input: false},
  {idx: 23, x: 1245, y: 110, name: "NOISE", input: false},
  {idx: 24, x: 1310, y: 110, name: "VCA/LINE", input: false},
  {idx: 25, x: 915, y: 175, name: "LFO TRI", input: false},
  {idx: 26, x: 980, y: 175, name: "LFO SQU", input: false},
  {idx: 27, x: 1045, y: 175, name: "VC MIX", input: false},
  {idx: 28, x: 1110, y: 175, name: "ASSIGN", input: false},
  {idx: 29, x: 1177, y: 175, name: "KB CV", input: false},
  {idx: 30, x: 1247, y: 175, name: "GATE", input: false},
  {idx: 31, x: 1310, y: 175, name: "VCF", input: false},
  {idx: 32, x: 1373, y: 110, name: "PHONES", input: false},
];

const KNOBS = [
  {idx: 0, x: 140, y: 293, name: "FREQUENCY"},
  {idx: 1, x: 315, y: 293, name: "PULSE WIDTH"},
  {idx: 2, x: 486, y: 293, name: "OSC MOD"},
  {idx: 3, x: 660, y: 293, name: "MIX"},
  {idx: 4, x: 840, y: 293, name: "CUTOFF"},
  {idx: 5, x: 1012, y: 293, name: "RESONANCE"},
  {idx: 6, x: 1185, y: 293, name: "VCF MOD"},
  {idx: 7, x: 1360, y: 293, name: "VOLUME"},
  {idx: 8, x: 140, y: 487, name: "ATTACK"},
  {idx: 9, x: 315, y: 487, name: "DECAY"},
  {idx: 10, x: 486, y: 487, name: "SUSTAIN"},
  {idx: 11, x: 840, y: 487, name: "LFO RATE"},
  {idx: 12, x: 1185, y: 487, name: "GLIDE"},
  {idx: 13, x: 1360, y: 487, name: "VC MIX"},
  {idx: 14, x: 140, y: 645, name: "TEMPO/GATE LENGTH"},
];

const TOGGLES = [
  {idx: 0, x: 300, y: 375, name: "VCO SHAPE"},
  {idx: 1, x: 473, y: 375, name: "VCO MOD SOURCE"},
  {idx: 2, x: 645, y: 375, name: "VCO MOD DEST"},
  {idx: 3, x: 998, y: 475, name: "LFO SHAPE"},
  {idx: 4, x: 825, y: 375, name: "VCF MODE"},
  {idx: 5, x: 998, y: 375, name: "VCF MOD SOURCE"},
  {idx: 6, x: 645, y: 475, name: "ENV SUSTAIN"},
  {idx: 7, x: 1344, y: 375, name: "VCA MODE"},
  {idx: 8, x: 1170, y: 375, name: "VCF MOD POLARITY"},
];
const TOGGLE_VALUES = ["left", "right"];

const images = {};
function loadImage(src) {
  if (images[src]) return images[src];
  const img = new Image();
  img.src = src;
  images[src] = img;
  return img;
}

const IMG_PANEL = "images/crave/crave-front.png";
const IMG_KNOB = "images/crave/crave-knob.png";
const IMG_TOGGLE_LEFT = "images/crave/crave-switch-left.png";
const IMG_TOGGLE_RIGHT = "images/crave/crave-switch-right.png";

function drawKnob(ctx, knob, value, knobImage) {
  if (!knobImage.complete || !knobImage.naturalWidth) return;
  ctx.save();
  ctx.translate(knob.x, knob.y);
  ctx.rotate((value || 0) * Math.PI / 180);
  ctx.drawImage(knobImage, -knobImage.width / 2, -knobImage.height / 2);
  ctx.restore();
}

function drawToggle(ctx, toggle, value, leftImage, rightImage) {
  const image = value ? rightImage : leftImage;
  if (!image.complete || !image.naturalWidth) return;
  ctx.drawImage(image, toggle.x, toggle.y);
}

function drawCable(ctx, from, to, color) {
  ctx.save();
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = CABLE_WIDTH;
  ctx.moveTo(from.x, from.y);
  const dx = Math.abs(from.x - to.x);
  const cx = Math.min(from.x, to.x) + dx / 2;
  const cy = Math.max(from.y, to.y) + 160;
  ctx.quadraticCurveTo(cx, cy, to.x, to.y);
  ctx.stroke();
  ctx.restore();
}

// Renders `patchData` ({connections, knobValues, toggleValues}) onto
// `canvas`. Safe to call repeatedly (e.g. on every patch selection) and
// before images finish loading — it redraws once each image loads.
function renderCravePanel(canvas, patchData) {
  const ctx = canvas.getContext("2d");
  const panelImg = loadImage(IMG_PANEL);
  const knobImg = loadImage(IMG_KNOB);
  const toggleLeftImg = loadImage(IMG_TOGGLE_LEFT);
  const toggleRightImg = loadImage(IMG_TOGGLE_RIGHT);

  const data = patchData || {};
  const knobValues = data.knobValues || [];
  const toggleValues = data.toggleValues || [];
  const connections = data.connections || [];

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (panelImg.complete && panelImg.naturalWidth) {
      ctx.drawImage(panelImg, 0, 0, canvas.width, canvas.height);
    }
    KNOBS.forEach((knob) => drawKnob(ctx, knob, knobValues[knob.idx], knobImg));
    TOGGLES.forEach((toggle) => drawToggle(ctx, toggle, toggleValues[toggle.idx], toggleLeftImg, toggleRightImg));
    connections.forEach((connection) => {
      const from = CONNECTORS[connection.from];
      const to = CONNECTORS[connection.to];
      if (from && to) drawCable(ctx, from, to, connection.color);
    });
  }

  [panelImg, knobImg, toggleLeftImg, toggleRightImg].forEach((img) => {
    if (!img.complete) img.addEventListener("load", draw, { once: true });
  });
  draw();
}

window.CravePanel = { render: renderCravePanel, CANVAS_WIDTH, CANVAS_HEIGHT };
