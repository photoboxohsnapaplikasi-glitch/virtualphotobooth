const $ = (id) => document.getElementById(id),
  v = $("video"),
  c = $("strip"),
  ctx = c.getContext("2d");
let stream,
  photos = [],
  busy = false;
function render() {
  $("download").disabled =
    $("save").disabled =
    $("reset").disabled =
      !photos.length || busy;
  $("pick").disabled = busy || photos.length >= +$("count").value;
  $("count").disabled = busy;
  $("shoot").disabled = busy || $("pick").disabled;
  $("saved").textContent = "";
  let n = +$("count").value;
  const height = 100 + n * 350;
  if (c.height !== height) c.height = height;
  ctx.fillStyle = $("frame").value;
  ctx.fillRect(0, 0, 600, c.height);
  for (let i = 0; i < n; i++) {
    let y = 20 + i * 350;
    ctx.fillStyle = photos[i] ? "#fff" : "#f7f7f8";
    ctx.fillRect(20, y, 560, 330);
    let p = photos[i];
    if (p) {
      let s = Math.min(p.width / 560, p.height / 330);
      ctx.save();
      ctx.beginPath();
      ctx.rect(20, y, 560, 330);
      ctx.clip();
      ctx.filter = $("filter").value;
      ctx.drawImage(
        p,
        20 + (560 - p.width / s) / 2,
        y + (330 - p.height / s) / 2,
        p.width / s,
        p.height / s,
      );
      ctx.restore();
    } else {
      ctx.fillStyle = "#68686f";
      ctx.font = "24px system-ui";
      ctx.textAlign = "center";
      ctx.fillText("Foto " + (i + 1), 300, y + 175);
    }
  }
  ctx.fillStyle = $("frame").value === "#19449a" ? "white" : "#1c1c1e";
  ctx.textAlign = "center";
  ctx.font = '600 30px "Helvetica Neue", Helvetica, Arial, sans-serif';
  ctx.fillText("OhSnap!", 300, c.height - 48);
  ctx.font = "18px system-ui";
  ctx.fillText($("note").value, 300, c.height - 20, 560);
  v.style.filter = $("filter").value;
}
for (const id of ["count", "filter", "frame", "note"]) $(id).oninput = render;
const statusText = (msg) => ($("status").textContent = msg);
let request = 0;
function cameraUI() {
  $("start").hidden = !!stream;
  $("stop").hidden = $("shoot").hidden = !stream;
  v.style.visibility = stream ? "visible" : "hidden";
}
function stop() {
  request++;
  stream?.getTracks().forEach((t) => t.stop());
  v.srcObject = stream = null;
  $("start").disabled = false;
  $("timer").textContent = "";
  cameraUI();
  statusText("Kamera mati. Kamu juga bisa unggah foto.");
}
$("start").onclick = async () => {
  const token = ++request;
  $("start").disabled = true;
  statusText("Menunggu izin kamera…");
  try {
    const media = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user" },
      audio: false,
    });
    if (token !== request) {
      media.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = media;
    v.srcObject = media;
    cameraUI();
    media.getVideoTracks()[0].onended = stop;
    statusText("Kamera siap.");
  } catch {
    if (token === request)
      statusText(
        "Kamera tidak tersedia. Cek izin kamera dan HTTPS atau unggah foto.",
      );
  } finally {
    if (token === request) $("start").disabled = false;
  }
};
$("stop").onclick = stop;
function progress() {
  const n = +$("count").value;
  statusText(
    photos.length >= n
      ? "Strip penuh. Unduh, simpan, atau foto ulang."
      : photos.length + " dari " + n + " foto siap.",
  );
}
$("count").onchange = () => {
  photos.splice(+$("count").value);
  render();
  progress();
};
$("shoot").onclick = async () => {
  if (busy || !v.videoWidth || !stream) return;
  const token = request;
  busy = true;
  render();
  try {
    for (let i = 3; i > 0; i--) {
      $("timer").textContent = i;
      await new Promise((r) => setTimeout(r, 1000));
      if (token !== request) return;
    }
    if (!v.videoWidth) return;
    const p = document.createElement("canvas");
    p.width = v.videoWidth;
    p.height = v.videoHeight;
    const x = p.getContext("2d");
    x.translate(p.width, 0);
    x.scale(-1, 1);
    x.drawImage(v, 0, 0);
    photos.push(p);
    progress();
  } finally {
    busy = false;
    $("timer").textContent = "";
    render();
  }
};
$("reset").onclick = () => {
  photos = [];
  render();
  progress();
};
$("pick").onclick = () => $("upload").click();
$("upload").onchange = async (e) => {
  busy = true;
  render();
  let failed = false;
  for (const file of e.target.files) {
    if (photos.length >= +$("count").value) break;
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      // Keep only the pixels needed for the 560 × 330 output slot.
      const tile = document.createElement("canvas");
      tile.width = 560;
      tile.height = 330;
      const scale = Math.max(tile.width / img.width, tile.height / img.height);
      const width = img.width * scale;
      const height = img.height * scale;
      tile.getContext("2d").drawImage(img, (560 - width) / 2, (330 - height) / 2, width, height);
      photos.push(tile);
    } catch {
      failed = true;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  e.target.value = "";
  busy = false;
  render();
  progress();
  if (failed) statusText("Ada foto yang gagal dibaca. Coba JPG atau PNG.");
};
function dl(url, name) {
  let a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
$("download").onclick = () => {
  if (!photos.length) return;
  c.toBlob((blob) => {
    if (!blob) {
      $("saved").textContent = "Unduhan gagal. Coba lagi.";
      return;
    }
    const url = URL.createObjectURL(blob);
    dl(url, "ohsnap.png");
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }, "image/png");
};
function items() {
  try {
    const data = JSON.parse(localStorage.getItem("ohsnap-gallery") || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
function gallery() {
  const saved = items();
  $("clear").hidden = !saved.length;
  $("gallery").replaceChildren();
  if (!saved.length)
    $("gallery").textContent =
      "Belum ada foto. Simpan strip pertamamu dari Booth.";
  for (const src of saved) {
    let img = new Image();
    img.loading = "lazy";
    img.decoding = "async";
    img.src = src;
    img.alt = "Foto kenangan OH SNAP";
    const a = document.createElement("a");
    a.href = src;
    a.download = "ohsnap.jpg";
    a.title = "Unduh foto";
    a.append(img);
    $("gallery").append(a);
  }
}
$("save").onclick = () => {
  if (!photos.length) return;
  try {
    localStorage.setItem(
      "ohsnap-gallery",
      JSON.stringify([c.toDataURL("image/jpeg", 0.7), ...items()].slice(0, 8)),
    );
    gallery();
    $("saved").textContent = "Tersimpan di galeri.";
  } catch {
    $("saved").textContent = "Penyimpanan penuh.";
  }
};
$("clear").onclick = () => {
  if (confirm("Hapus semua foto lokal?")) {
    localStorage.removeItem("ohsnap-gallery");
    gallery();
  }
};
$("form").onsubmit = (e) => {
  e.preventDefault();
  let url = URL.createObjectURL(
    new Blob(
      [JSON.stringify(Object.fromEntries(new FormData(e.target)), null, 2)],
      { type: "application/json" },
    ),
  );
  dl(url, "ohsnap-booking.json");
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
render();
function navigate() {
  const pages = [...document.querySelectorAll("section")];
  const page = pages.find((p) => "#" + p.id === location.hash) || $("home");
  if (page.id === "memory") gallery();
  if (page.id !== "booth" && (stream || $("start").disabled)) stop();
  pages.forEach((p) => (p.hidden = p !== page));
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.hash === "#" + page.id) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  window.scrollTo(0, 0);
}
cameraUI();
navigate();
window.addEventListener("hashchange", navigate);
window.addEventListener("pagehide", stop);
