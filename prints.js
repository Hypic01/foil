// Two original demo prints. Coordinates use a 630 × 880 design surface.
function makePrint(n) {
  const g = sheet(1260, 1760);
  g.scale(2, 2);
  const dark = "#080919",
    paper = "#ebe9e1";
  let seed = 197;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function oval(x, y, r, h, angle = 0, fill = false) {
    g.beginPath();
    g.ellipse(x, y, r, h, angle, 0, Math.PI * 2);
    if (fill) g.fill();
    else g.stroke();
  }
  function line(x, y, X, Y) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(X, Y);
    g.stroke();
  }
  function star(x, y, r) {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      let a = (i * Math.PI) / 4,
        k = i % 2 ? r * 0.15 : r;
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k * 1.4);
    }
    g.closePath();
    g.fill();
  }
  function text(s, y, size) {
    g.font = "500 " + size + "px Georgia,serif";
    g.textAlign = "center";
    g.fillText(s, 315, y);
  }
  g.fillStyle = dark;
  g.fillRect(0, 0, 630, 880);
  g.fillStyle = g.strokeStyle = paper;
  for (let i = 0; i < 1850; i++) {
    let x = 26 + rand() * 578,
      y = 100 + rand() * 565,
      r = rand();
    g.globalAlpha = 0.25 + 0.75 * rand();
    if (r > 0.987) star(x, y, 3 + 5 * rand());
    else oval(x, y, r, r, 0, true);
  }
  g.globalAlpha = 1;
  g.save();
  g.beginPath();
  g.rect(23, 90, 584, 602);
  g.clip();
  if (n === 0) {
    g.translate(315, 382);
    for (let i = 0; i < 96; i++) {
      g.rotate(Math.PI / 48);
      g.globalAlpha = 0.14 + 0.39 * Math.pow(Math.cos(i * 0.26), 4);
      line(0, 204, 0, rand() * 82 + 220);
    }
    g.globalAlpha = 1;
    oval(0, 0, 216, 216);
    oval(0, 0, 220, 220);
    g.rotate(-0.54);
    function rings() {
      for (let i = 0; i < 92; i++) {
        let r = 216 + i * 1.65;
        g.globalAlpha = 0.14 + 0.76 * Math.pow(Math.sin(i * 0.13), 2);
        g.lineWidth = i % 9 === 0 ? 1.5 : 0.75;
        if (i < 42 || i > 48) oval(0, 0, r, r * 0.222);
      }
      g.globalAlpha = 1;
    }
    rings();
    const grad = g.createLinearGradient(-110, -152, 90, 120);
    grad.addColorStop(0, paper);
    grad.addColorStop(0.48, "#9594a7");
    grad.addColorStop(0.94, dark);
    g.fillStyle = grad;
    oval(0, 0, 178, 178, 0, true);
    g.save();
    g.clip();
    g.strokeStyle = dark;
    for (let j = -188; j < 188; j += 3) {
      g.lineWidth = 1.35 + 0.57 * Math.sin(j * 0.2);
      g.beginPath();
      for (let i = -181; i <= 181; i++) {
        let y =
          j +
          0.00072 * i * i +
          2 * Math.sin(i * 0.05 + j * 0.09) +
          Math.sin(i * 0.13 + j * 0.03);
        g.lineTo(i, y);
      }
      g.stroke();
    }
    g.restore();
    g.fillStyle = paper;
    g.strokeStyle = paper;
    g.lineWidth = 1.2;
    oval(0, 0, 178, 178);
    g.save();
    g.beginPath();
    g.rect(-215, 12, 430, 90);
    g.clip();
    rings();
    g.restore();
    g.fillStyle = dark;
    oval(-173, -164, 32, 32, 0, true);
    oval(-173, -164, 32, 32);
    star(168, 151, 13);
  } else {
    for (let r = 144; r < 278; r += 6) {
      g.globalAlpha = (278 - r) / 180;
      oval(315, 347, r, r);
    }
    g.globalAlpha = 1;
    oval(315, 347, 134, 134, 0, true);
    for (let j = 0; j < 8; j++) {
      g.beginPath();
      let knots = [];
      for (let i = 0; i <= 635; i += 2) {
        let y =
          402 +
          40 * j +
          61 * Math.sin(i * 0.009 + j * 1.7) +
          16 * Math.sin(i * 0.023 - j) +
          4 * Math.sin(0.12 * i + 0.94 * j);
        knots.push([i, y]);
        g.lineTo(i, y);
      }
      g.lineTo(640, 850);
      g.lineTo(0, 850);
      g.fillStyle = dark;
      g.fill();
      for (let k = 0; k < 27; k++) {
        g.globalAlpha = 1 - k / 27;
        g.beginPath();
        for (let [i, y] of knots)
          g.lineTo(i, y + 3 * k + 8 * Math.sin(k * 0.12) * Math.cos(i * 0.018));
        g.stroke();
      }
      g.globalAlpha = 1;
    }
  }
  g.restore();
  g.strokeStyle = g.fillStyle = paper;
  for (let pad of [9, 14, 22]) {
    g.beginPath();
    g.roundRect(pad, pad, 630 - pad * 2, 880 - pad * 2, 26 - pad * 0.68);
    g.stroke();
  }
  line(22, 90, 608, 90);
  line(22, 692, 608, 692);
  text("C E L E S T I A L     /     N º   0 " + (n + 1), 63, 17);
  text(n ? "SOLSTICE" : "ORBIT", 781, 76);
  text(
    n ? "3 5 °   N     /     1 3 9 °   E" : "9 . 5 8   A U     /     V I",
    827,
    16,
  );
  for (let x of [58, 572]) {
    star(x, 56, 9);
    star(x, 820, 7);
  }
  return g.canvas;
}
