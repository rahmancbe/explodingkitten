// Coordinates are in a 200 × 280 design space. Order pairs each illustration with its clipping bounds.
export const motionKeys = [
  "defuse",
  "nope",
  "skip",
  "attack",
  "exploding",
  "favor",
  "shuffle",
  "future",
  "taco",
  "melon",
  "potato",
  "rainbow",
  "beard",
  "alter",
  "bottom",
  "feral",
  "targeted",
  "attackDead",
  "lantern",
  "decat",
  "electro",
  "vampire",
  "clairvoyance",
  "clone",
  "dig",
  "feed",
  "grave",
  "shuffleNow",
  "superSkip",
  "zombie",
  "alterNow",
  "barking",
  "bury",
  "zombiecat",
  "catomic",
  "garbage",
  "takeThat",
  "imploding",
  "mark",
  "personal",
  "reverse",
  "future5",
  "share",
  "streaking",
  "swap",
  "explodingZombie",
];
const sin = Math.sin,
  cos = Math.cos,
  P = Math.PI,
  T = 2 * P,
  cl = (x) => Math.max(0, Math.min(1, x)),
  smooth = (x) => ((x = cl(x)), x * x * (3 - 2 * x));
const make = (w, h) => {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d", { willReadFrequently: true });
};
export function animator(i, img, target) {
  const w = target.canvas.width,
    h = target.canvas.height,
    s = w / 200,
    r = h / 280,
    o = make(w, h),
    c = target;
  o.drawImage(img, 0, 0, w, h);
  const orig = o.getImageData(0, 0, w, h),
    d = orig.data,
    out = o.getImageData(0, 0, w, h),
    v = out.data;
  const U = new Float32Array(w * h),
    V = new Float32Array(w * h);
  const bounds = [
    [23, 47, 181, 199],
    [18, 44, 180, 198],
    [17, 47, 182, 190],
    [13, 51, 187, 207],
    [14, 56, 186, 212],
    [14, 51, 187, 199],
    [14, 83, 186, 203],
    [12, 45, 189, 196],
    [20, 91, 178, 201],
    [20, 66, 180, 200],
    [21, 46, 179, 199],
    [20, 65, 185, 199],
    [12, 40, 188, 200],
    [16, 53, 184, 187],
    [14, 58, 186, 179],
    [20, 80, 180, 196],
    [16, 40, 184, 186],
    [19, 45, 180, 180],
    [18, 39, 181, 185],
    [19, 45, 181, 180],
    [13, 37, 187, 184],
    [14, 40, 186, 184],
    [19, 43, 182, 186],
    [19, 40, 181, 178],
    [16, 50, 184, 182],
    [16, 53, 184, 170],
    [20, 48, 180, 184],
    [20, 51, 181, 176],
    [22, 47, 179, 181],
    [17, 49, 182, 182],
    [14, 81, 182, 188],
    [22, 62, 181, 170],
    [18, 57, 182, 175],
    [20, 42, 179, 184],
    [17, 44, 181, 170],
    [18, 53, 182, 175],
    [18, 47, 182, 175],
    [15, 48, 185, 174],
    [16, 47, 185, 179],
    [14, 46, 186, 172],
    [17, 49, 183, 182],
    [14, 43, 186, 181],
    [18, 47, 181, 188],
    [16, 47, 183, 153],
    [18, 73, 184, 174],
    [13, 57, 187, 193],
  ][motionKeys.indexOf(i)];
  let fx = [],
    G;
  // Independent joints. Each control has a rigid core with a smooth transition to fixed ink.
  function joint(
    x,
    y,
    a,
    b,
    dx,
    dy,
    angle = 0,
    zoom = 0,
    core = 0.49,
    ax = x,
    ay = y,
  ) {
    const rot = angle * G,
      scale = zoom * G;
    for (
      let j = Math.max(0, Math.floor((y - b) * r));
      j < Math.min(h, (y + b) * r);
      j++
    ) {
      let Y = j / r,
        yy = ((Y - y) / b) ** 2;
      if (yy >= 1) continue;
      let m = a * Math.sqrt(1 - yy),
        end = Math.min(w, (x + m) * s);
      for (let k = Math.max(0, Math.ceil((x - m) * s)); k < end; k++) {
        let X = k / s,
          f = smooth((1 - Math.sqrt(yy + ((X - x) / a) ** 2)) / (1 - core)),
          l = j * w + k,
          z = 1 / (1 + scale * f),
          A = cos(rot * f) * z - 1,
          B = sin(rot * f) * z;
        U[l] += A * (X - ax) + B * (Y - ay) - dx * G * f * s;
        V[l] += A * (Y - ay) - B * (X - ax) - dy * G * f * r;
      }
    }
  }
  function line(x, y, X, Y, color, width = 1) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  }
  function dot(x, y, a, col) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, Math.max(0.01, a), 0, T);
    c.fill();
  }
  function shine(x, y, a, col = "#ffed78") {
    fx.push(() => {
      let g = c.createRadialGradient(x, y, 0, x, y, a + 0.01);
      g.addColorStop(0, col);
      g.addColorStop(1, col + "00");
      dot(x, y, a, g);
      c.fillStyle = "#fffde9";
      c.beginPath();
      for (let j = 0; j < 8; j++) {
        let b = (j * P) / 4,
          L = a * (j % 2 ? 0.095 : 0.61);
        c.lineTo(x + cos(b) * L, y + sin(b) * L);
      }
      c.fill();
    });
  }
  function burst(x, y, u, dir, spread, len, num, col, gravity = 12, shape = 0) {
    fx.push(() => {
      for (let j = 0; j < num; j++) {
        let z = cl((u - (0.18 * (j % 4)) / 3) * 1.25),
          b = dir + spread * (j / (num - 1) - 0.5),
          l = len * (0.68 + 0.32 * cos(j * 19.7)),
          X = x + cos(b) * z * l,
          Y = y + sin(b) * l * z + gravity * z * z,
          a = sin(P * z),
          color = col[j % col.length];
        if (shape === 1)
          line(
            X,
            Y,
            X - 5 * cos(b) * a,
            Y - 5 * sin(b) * a,
            color,
            1.6 * a + 0.01,
          );
        else if (shape === 2) {
          c.strokeStyle = color;
          c.lineWidth = 0.9;
          c.beginPath();
          c.arc(X, Y, 3 * a, 0, T);
          c.stroke();
          dot(X - a, Y - a, 0.7 * a, "white");
        } else dot(X, Y, (1.1 + (j % 3) * 0.44) * a, color);
      }
    });
  }
  // Only cover the illustration. Keep the card's printed edges and text at native resolution.
  const [left, top, right, bottom] = bounds;
  if (c.canvas.style)
    c.canvas.style.clipPath =
      "inset(" +
      [top / 2.8, 100 - right / 2, 100 - bottom / 2.8, left / 2].join("% ") +
      "%)";
  return function frame(t, g = 1) {
    if (t <= 0 || t >= 1) {
      c.putImageData(orig, 0, 0);
      return;
    }
    G = g;
    fx = [];
    U.fill(0);
    V.fill(0);
    let e = sin(P * t),
      p = e * e,
      b = sin(2 * T * t) * e,
      f = sin(3 * T * t) * e,
      q = sin(T * t) * e,
      hp = sin(T * t) ** 2,
      j = joint,
      S = shine,
      B = burst,
      gold = ["#fff387", "#ffaf21", "#fff"],
      blue = ["#fff", "#80faff", "#0ac7fc"],
      pink = ["#ff4488", "#fff", "#ffcf4a", "#41cefa"],
      a = cl((t - 0.24) / 0.7);
    switch (i) {
      case "defuse":
        j(38, 136, 27, 27, 6 * p, -4 * hp, -0.29 * p);
        j(159, 111, 24, 23, -6 * p, 4 * hp, 0.38 * p);
        j(91, 155, 43, 34, 0, 2.7 * f, 0.05 * b, 0.065 * f);
        j(163, 146, 26, 21, 1 * b, 4 * b, 0.24 * b);
        B(91, 149, t, -P / 2, 3, 26, 9, gold, 23);
        break;
      case "nope":
        j(117, 108, 65, 64, 3 * p, -4 * p, 0.065 * q, 0.03 * p);
        j(41, 132, 34, 28, 0, 0, -0.05 * b, 0.23 * p + 0.09 * b);
        B(43, 131, t, -P / 2, 1.2, 44, 4, ["white"], 0, 1);
        break;
      case "skip":
        j(104, 127, 82, 83, 3 * b, -8 * hp, 0.085 * b, -0.025 * hp, 0.58);
        j(129, 72, 35, 23, -3 * b, 3 * b, 0.14 * b);
        B(85, 186, (t * 2) % 1, -2.4, 1, 24, 5, blue, 13, 1);
        break;
      case "attack":
        for (let k of [-1, 1]) {
          j(
            100 + k * 54,
            99,
            39,
            44,
            0,
            -5 * hp,
            0.095 * k * b,
            0.025 * p,
            0.48,
            100 + k * 27,
            100,
          );
          j(100 + k * 54, 168, 41, 43, 4 * k * p, -4 * hp, k * 0.075 * b);
        }
        j(107, 72, 24, 22, 1 * b, -2 * p, -0.09 * p);
        break;
      case "exploding":
      case "explodingZombie": {
        let y = i === "exploding" ? 166 : 152;
        j(113, 102, 26, 20, 4 * b, 1 * f);
        j(142, 101, 27, 27, -2 * f, 0, 0.09 * b);
        j(100, y, 51, 23, 9 * q, 4 * p, 0.18 * q, 0, 0.57);
        B(88, y, t, 3, 0.6, 28, 6, ["#ddd", "#fff"], 5, 1);
        break;
      }
      case "favor":
        j(102, 126, 58, 48, 0, 3 * f, 0.08 * f);
        j(158, 104, 32, 34, 2 * f, -4 * hp, 0.1 * f);
        j(146, 151, 37, 29, -4 * b, -3 * b);
        B(104, 132, t, -1.2, 2, 36, 7, gold, 11);
        break;
      case "shuffle":
        j(86, 140, 77, 60, 5 * b, -4 * hp, 0.12 * b);
        j(40, 146, 27, 28, 2 * f, -5 * f);
        j(152, 133, 31, 37, -3 * f, 6 * f);
        B(92, 153, t, -1.55, 2.6, 63, 16, blue, 30, 1);
        break;
      case "future":
        j(99, 78, 30, 34, 2 * b, -3 * hp, 0.09 * b);
        j(145, 129, 44, 53, 2 * q, 0, 0.055 * b);
        S(96, 61, 16 * hp);
        break;
      case "taco":
        j(100, 147, 82, 55, 3 * b, -6 * hp, 0.105 * b, 0.045 * hp, 0.68);
        j(101, 125, 33, 21, 0, 1 * f, 0, 0.095 * f);
        break;
      case "melon":
        j(96, 136, 75, 64, -4 * q, 2 * b, -0.21 * q, 0, 0.78);
        j(109, 94, 23, 20, 2 * f, 0, 0, 0.12 * b);
        B(119, 92, a, -0.39, 0.24, 50, 3, ["#20191c"], 12);
        break;
      case "potato":
        j(102, 122, 67, 80, 4 * b, -3 * hp, 0.135 * b, 0, 0.73, 108, 161);
        B(100, 180, t, -1.65, 2.85, 39, 8, ["#ad712e", "#693814"], 20);
        break;
      case "rainbow":
        for (let k = 0; k < 4; k++)
          j(
            88 + k * 27,
            103 - (k === 0 ? 0 : 11),
            23,
            45,
            0,
            3.7 * sin(T * 2 * t - k) * e,
          );
        S(91, 82, 9 * hp);
        B(102, 105, t, -0.32, 0.7, 78, 14, pink, 18, 1);
        break;
      case "beard":
        j(102, 154, 65, 45, 5 * b, -2 * p, 0.11 * b);
        j(138, 135, 28, 26, 2 * q, -6 * hp, 0.09 * q);
        j(101, 87, 44, 18, 0, 2 * b);
        break;
      case "alter":
        j(132, 86, 53, 35, 3 * b, -4 * hp, 0.18 * b);
        j(142, 137, 38, 37, 1 * b, 4 * f, 0.08 * b);
        S(53, 140, 16 * hp);
        B(115, 83, t, -1.85, 2.5, 34, 7, gold, 10, 1);
        break;
      case "bottom":
        j(126, 143, 48, 40, -6 * hp, -4 * hp, -0.08 * b);
        j(93, 101, 44, 33, 0, 3 * f, 0, 0.05 * f);
        B(99, 111, t, -1.75, 2.3, 30, 7, gold, 19);
        break;
      case "feral":
        j(129, 111, 18, 18, 0, 0, 0.85 * b, 0, 0.7);
        j(79, 112, 19, 18, 0, 0, 0, 0.26 * hp);
        j(100, 146, 59, 42, 3 * f, 2 * b);
        break;
      case "targeted":
        j(130, 126, 53, 55, 7 * p, -4 * p, -0.11 * p);
        j(157, 96, 32, 47, 4 * p, -3 * hp, 0.1 * p);
        B(121, 123, t, -1.5, 2, 34, 7, gold, 3, 1);
        break;
      case "attackDead":
        j(84, 95, 66, 55, 4 * b, -5 * p, 0.08 * b, 0.07 * p);
        j(63, 132, 27, 28, 4 * f, -1 * p);
        S(67, 162, 10 * hp);
        break;
      case "lantern":
        j(100, 91, 54, 38, 0, -5 * hp, 0.09 * b);
        for (let x of [70, 130]) S(x, 124, 19 * hp, "#ffe20b");
        S(99, 146, 22 * hp);
        break;
      case "decat":
        j(154, 149, 41, 34, -6 * p, -4 * hp, -0.24 * p, 0, 0.49);
        j(86, 109, 55, 66, 4 * b, -2 * hp, 0.085 * b);
        break;
      case "electro":
        j(99, 119, 65, 60, 2 * sin(T * t * 8) * p, -3 * hp, 0, 0.08 * hp);
        for (let x of [80, 124]) S(x, 105, 26 * hp, "#83f9ff");
        B(99, 106, t, 0, T, 79, 17, blue, 0, 1);
        break;
      case "vampire":
        for (let k of [-1, 1])
          j(100 + 60 * k, 84, 36, 40, 0, 8 * b, 0.24 * k * b);
        j(103, 102, 40, 62, 0, -6 * hp, 0.07 * q);
        break;
      case "clairvoyance":
        j(136, 95, 27, 47, 6 * b, 1 * f, 0.12 * b);
        j(99, 72, 31, 31, 3 * b, 0, 0.1 * b);
        B(102, 138, t, -1.5, 1.5, 51, 10, pink, -3, 2);
        break;
      case "clone":
        for (let k of [-1, 1]) {
          j(100 + 31 * k, 109, 34, 46, 4 * k * b, -5 * hp, k * 0.15 * b);
          S(100 + 33 * k, 104, 12 * hp);
        }
        break;
      case "dig":
        j(88, 97, 30, 24, 0, 4 * b, 0.13 * b);
        j(102, 148, 62, 32, 2 * f, -4 * hp, 0, 0.052 * f);
        S(105, 112, 15 * hp);
        B(105, 112, t, -1.6, 2, 23, 6, gold, 12, 1);
        break;
      case "feed":
        j(103, 123, 79, 50, 4 * q, 6 * b, 0.085 * b);
        j(158, 86, 29, 28, -3 * b, 4 * b);
        B(103, 115, t, -1.7, 1.7, 54, 6, ["#bae446", "#edff75"], 17, 2);
        break;
      case "grave":
        j(107, 86, 55, 45, 3 * b, -8 * hp, 0.12 * b);
        j(108, 133, 32, 41, 0, -5 * hp);
        B(103, 163, t, -1.55, 2.6, 37, 12, ["#80621a", "#595515"], 29);
        break;
      case "shuffleNow":
        j(144, 113, 40, 65, 3 * f, 0, 0.17 * f);
        j(66, 139, 23, 15, 0, 0, 0.85 * b);
        B(70, 136, t, -1.6, 1.9, 26, 8, blue, 20, 2);
        break;
      case "superSkip":
        j(99, 113, 77, 68, 3 * b, -6 * hp, 0.09 * b, -0.03 * hp, 0.65);
        j(110, 148, 33, 28, 4 * b, 1 * b, 0.15 * b);
        B(76, 167, t, 3, 0.9, 36, 6, blue, -8, 1);
        break;
      case "zombie":
        j(111, 93, 62, 47, 1 * q, 5 * b, 0.06 * b);
        for (let k = 0; k < 3; k++)
          j(87 + 23 * k, 162, 14, 19, 0, -5 * e * sin(T * t * 2 + k));
        S(156, 83, 12 * hp);
        break;
      case "alterNow":
        j(77, 105, 25, 28, 3 * hp, 1 * b, 0.21 * f);
        j(126, 131, 45, 48, 2 * b, 3 * f, 0.05 * b);
        B(93, 107, t, -0.6, 1.9, 39, 8, ["#ff9a32", "#ba5c11"], 39, 1);
        break;
      case "barking":
        j(119, 134, 32, 32, 4 * hp, -2 * hp, 0.1 * b, 0.08 * hp);
        j(157, 84, 30, 36, 0, 1 * b, 0, 0.09 * hp);
        B(138, 125, (t * 2) % 1, -0.38, 1.2, 37, 4, ["white"], 0, 1);
        break;
      case "bury":
        j(66, 103, 49, 31, 3 * b, 6 * b, 0.16 * b);
        j(100, 142, 51, 23, 0, 4 * p);
        B(95, 115, t, -0.9, 1.2, 65, 13, ["#4d362a", "#996642"], 47);
        break;
      case "zombiecat":
        j(119, 110, 48, 42, 2 * b, 4 * f, 0.09 * b);
        j(42, 137, 25, 28, 1 * q, 5 * b, 0.19 * b);
        B(139, 113, t, -0.35, 1.15, 40, 7, gold, 19);
        break;
      case "catomic":
        j(102, 91, 76, 49, 1 * f, -4 * p, 0, 0.13 * p, 0.55);
        j(102, 137, 36, 36, 4 * b, 0);
        S(99, 117, 31 * hp);
        B(103, 97, t, 0, T, 78, 18, gold, 15, 1);
        break;
      case "garbage":
        j(95, 137, 83, 36, 4 * b, -4 * hp, 0.045 * b);
        for (let k = 0; k < 3; k++)
          j(99 + 26 * k, 82, 24, 31, 3 * b, -5 * hp, (k - 1) * 0.2 * b);
        break;
      case "takeThat":
        j(59, 110, 37, 40, 0, 3 * b, 0.1 * q);
        j(142, 101, 42, 41, -4 * hp, 1 * b, 0.09 * q);
        j(126, 141, 39, 21, 3 * b, 0);
        break;
      case "imploding":
        j(121, 131, 36, 29, 0, 0, 0.74 * q, -0.12 * p, 0.58);
        j(92, 79, 33, 30, 5 * p, 5 * p, 0.18 * q, -0.26 * p);
        S(120, 132, 22 * p, "#8bddff");
        break;
      case "mark":
        j(146, 99, 36, 36, -4 * p, 2 * b, 0.18 * q);
        j(79, 119, 28, 34, -3 * b, -3 * hp, 0.14 * b);
        B(81, 125, t, 2.73, 0.24, 35, 5, gold, 13);
        break;
      case "personal":
        j(84, 100, 46, 43, -4 * hp, 2 * f, -0.12 * hp);
        j(138, 89, 48, 34, 6 * b, 3 * f);
        B(93, 95, t, -0.25, 1, 86, 24, pink, 17, 1);
        break;
      case "reverse":
        j(105, 122, 83, 56, 6 * q, -3 * hp, 0.08 * b);
        j(101, 85, 25, 25, 6 * q, -6 * hp, 0.24 * b);
        j(63, 139, 38, 34, -6 * b, 0);
        break;
      case "future5":
        j(101, 131, 74, 56, 0, -6 * p, 0.08 * q, 0.06 * p);
        S(144, 69, 21 * hp, "#ff99de");
        B(145, 70, t, 0, T, 31, 11, pink, 9);
        break;
      case "share":
        j(129, 85, 24, 41, 4 * b, -1 * hp, 0.16 * b);
        j(92, 137, 58, 39, 3 * q, -3 * b);
        B(151, 87, t, -0.32, 1.4, 28, 5, ["#ffde85"], 0, 1);
        break;
      case "streaking":
        j(110, 110, 76, 43, 7 * q, -4 * hp, 0.065 * b, 0.01 * b, 0.65);
        j(56, 70, 33, 25, 4 * b, -4 * b, 0.25 * b);
        B(90, 133, t, 3.2, 0.45, 58, 7, ["#fff"], 1, 1);
        break;
      case "swap":
        j(98, 134, 66, 41, 1 * b, -5 * hp, 0.22 * b);
        for (let k of [-1, 1]) {
          j(98 + 55 * k, 102, 29, 32, 0, 7 * k * b, 0.26 * q);
          j(98 + 55 * k, 149, 30, 23, 0, -6 * k * b, 0.22 * q);
        }
        break;
    }
    const [L, A, R, D] = bounds;
    for (let y = Math.floor(r * A); y <= r * D; y++) {
      let fy = smooth(Math.min(y / r - A, D - y / r) / 7);
      for (let x = Math.floor(s * L); x <= s * R; x++) {
        let k = y * w + x,
          z = fy * smooth(Math.min(x / s - L, R - x / s) / 7),
          X = x + U[k] * z,
          Y = y + V[k] * z;
        let xx = X | 0,
          yy = Y | 0,
          l = (yy * w + xx) * 4,
          tx = X - xx,
          ty = Y - yy;
        for (let j = 0; j < 3; j++, l++)
          v[k * 4 + j] =
            (1 - ty) * ((1 - tx) * d[l] + tx * d[l + 4]) +
            ty * ((1 - tx) * d[l + w * 4] + tx * d[l + w * 4 + 4]);
      }
    }
    c.putImageData(out, 0, 0);
    c.save();
    c.scale(s, r);
    c.beginPath();
    c.rect(L, A, R - L, D - A);
    c.clip();
    c.globalAlpha = g * Math.min(1, e * 5);
    fx.forEach((f) => f());
    c.restore();
  };
}

// A redraw (including a poll or chat update) can replace the discard DOM mid-flight.
// Follow the current host without restarting the animation or delaying input.
export function newDiscard(before, after) {
  if (
    before?.phase !== "playing" ||
    after?.phase !== "playing" ||
    before.code !== after.code ||
    before.round !== after.round
  )
    return null;
  const card = after.discard;
  return card?.id && card.id !== before.discard?.id ? card.type : null;
}
export function cardMotion(designs, enabled) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const active = new Map();
  function cancel(slot) {
    const current = active.get(slot);
    if (!current) return;
    cancelAnimationFrame(current.raf);
    current.canvas?.remove();
    active.delete(slot);
  }
  async function play(slot, type, mode, host) {
    cancel(slot);
    const key =
      type === "exploding" && mode === "zombie" ? "explodingZombie" : type;
    const art = designs[key];
    const allowed = () => enabled() && !document.hidden && !reduced.matches;
    if (!art || !motionKeys.includes(key) || !allowed()) return;
    const task = {};
    active.set(slot, task);
    const valid = () => active.get(slot) === task && allowed();
    try {
      const image = new Image();
      image.src = art.sheet;
      await image.decode();
      if (!valid() || !host()) return;
      const w = slot === "detail" ? 448 : 224,
        h = slot === "detail" ? 624 : 312;
      const crop = make(w, h),
        ctx = make(w, h);
      crop.drawImage(image, ...art.rect, 0, 0, w, h);
      const paint = animator(key, crop.canvas, ctx);
      task.canvas = ctx.canvas;
      task.canvas.className = "ink-motion";
      task.canvas.setAttribute("aria-hidden", "true");
      const start = performance.now(),
        duration = 1320;
      let last = -Infinity;
      function tick(now) {
        const face = valid() && host();
        if (!face || now - start >= duration) {
          if (active.get(slot) === task) cancel(slot);
          return;
        }
        if (now - last >= 30) {
          paint((now - start) / duration);
          last = now;
        }
        if (task.canvas.parentNode !== face) face.append(task.canvas);
        task.raf = requestAnimationFrame(tick);
      }
      task.raf = requestAnimationFrame(tick);
    } catch {
      if (active.get(slot) === task) cancel(slot);
    } finally {
      if (!task.raf && active.get(slot) === task) cancel(slot);
    }
  }
  return {
    play,
    cancel,
    destroy() {
      for (const slot of active.keys()) cancel(slot);
    },
  };
}
