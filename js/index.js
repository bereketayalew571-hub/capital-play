const canvas = document.getElementById("flightCanvas");
const ctx = canvas.getContext("2d");
const multiplierEl = document.getElementById("liveMultiplier");

const demoBtn = document.getElementById("demoBtn");
const realMoneyBtn = document.getElementById("realMoneyBtn");
const demoModal = document.getElementById("demoModal");
const closeDemoBtn = document.getElementById("closeDemoBtn");
const enterDemoGameBtn = document.getElementById("enterDemoGameBtn");
const customDemoAmountInput = document.getElementById("customDemoAmount");
const chips = document.querySelectorAll(".chip");
const demoPayoutVal = document.getElementById("demoPayoutVal");

let multiplier = 1.00;
let crashTarget = 4.25;
let progress = 0; // 0 to 1 flight progress
let cloudOffset = 0;
let selectedDemoAmount = 100;

function drawScene() {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Moving soft platform / cloud ellipses underneath
  cloudOffset = (cloudOffset + 1.1) % w;
  const clouds = [
    { x: 110, y: 125, rx: 48, ry: 11 },
    { x: 265, y: 115, rx: 56, ry: 12 },
    { x: 215, y: 145, rx: 64, ry: 13 },
    { x: 350, y: 135, rx: 44, ry: 10 }
  ];

  clouds.forEach((c) => {
    let cx = c.x - cloudOffset * 0.45;
    if (cx < -60) cx += w + 100;
    ctx.beginPath();
    ctx.ellipse(cx, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(148, 163, 184, 0.22)";
    ctx.fill();
  });

  // Jet position along smooth upward flight curve
  const jetX = 95 + progress * 175;
  const jetY = 128 - Math.sin(progress * Math.PI * 0.65) * 42 + Math.sin(progress * 10) * 2.5;
  const angle = -0.22 + Math.cos(progress * 8) * 0.03;

  ctx.save();
  ctx.translate(jetX, jetY);
  ctx.rotate(angle);

  // Golden exhaust flame
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.lineTo(-42 - Math.random() * 8, -6);
  ctx.lineTo(-42 - Math.random() * 8, 6);
  ctx.closePath();
  ctx.fillStyle = "#facc15";
  ctx.fill();

  // Sleek white fuselage
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(8, -10, -24, -4);
  ctx.lineTo(-24, 5);
  ctx.quadraticCurveTo(6, 9, 30, 0);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  // Blue dorsal fin / wing
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.lineTo(-6, -18);
  ctx.lineTo(-14, -4);
  ctx.closePath();
  ctx.fillStyle = "#38bdf8";
  ctx.fill();

  ctx.restore();
}

function animateFlight() {
  multiplier = Number((multiplier + 0.015).toFixed(2));
  progress = Math.min(1, progress + 0.0045);

  if (multiplier >= crashTarget) {
    multiplier = 1.00;
    progress = 0;
    crashTarget = Number((2.60 + Math.random() * 2.40).toFixed(2));
  }

  multiplierEl.textContent = `${multiplier.toFixed(2)}x`;
  drawScene();
  requestAnimationFrame(animateFlight);
}

requestAnimationFrame(animateFlight);

function updateDemoAmountDisplay(amt) {
  const safeAmt = Number.isFinite(amt) && amt > 0 ? amt : 100;
  selectedDemoAmount = safeAmt;
  demoPayoutVal.textContent = `${(safeAmt * 3.69).toFixed(2)} Birr`;
}

// Demo modal interactions
chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    chips.forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    const amt = Number(chip.dataset.amount) || 100;
    if (customDemoAmountInput) {
      customDemoAmountInput.value = String(amt);
    }
    updateDemoAmountDisplay(amt);
  });
});

if (customDemoAmountInput) {
  customDemoAmountInput.addEventListener("input", () => {
    const val = Number(customDemoAmountInput.value);
    chips.forEach((c) => {
      const chipAmt = Number(c.dataset.amount);
      c.classList.toggle("active", chipAmt === val);
    });
    updateDemoAmountDisplay(val);
  });
}

demoBtn.addEventListener("click", () => {
  demoModal.classList.remove("hidden");
});

closeDemoBtn.addEventListener("click", () => {
  demoModal.classList.add("hidden");
});

if (enterDemoGameBtn) {
  enterDemoGameBtn.addEventListener("click", () => {
    const inputVal = customDemoAmountInput ? Number(customDemoAmountInput.value) : selectedDemoAmount;
    const finalDemoAmount = Number.isFinite(inputVal) && inputVal > 0 ? inputVal : selectedDemoAmount || 100;

    localStorage.setItem("capital_plus_mode", "DEMO");
    localStorage.setItem("capital_plus_demo_amount", String(finalDemoAmount));
    localStorage.setItem("sky_surge_demo_bal", String(finalDemoAmount));
    localStorage.setItem("sky_surge_bal", String(finalDemoAmount));

    window.location.href = `game.html?mode=demo&demoAmount=${encodeURIComponent(finalDemoAmount)}`;
  });
}

realMoneyBtn.addEventListener("click", () => {
  localStorage.setItem("capital_plus_mode", "REAL");
  window.location.href = "page2.html";
});