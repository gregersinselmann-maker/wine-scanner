const els = {
  video: document.getElementById("video"),
  preview: document.getElementById("preview"),
  placeholder: document.getElementById("placeholder"),
  startCamera: document.getElementById("start-camera"),
  captureBtn: document.getElementById("capture-btn"),
  retakeBtn: document.getElementById("retake-btn"),
  fileInput: document.getElementById("file-input"),
  scanBtn: document.getElementById("scan-btn"),
  status: document.getElementById("status"),
  error: document.getElementById("error"),
  result: document.getElementById("result"),
  resultTitle: document.getElementById("result-title"),
  resultVintage: document.getElementById("result-vintage"),
  resultMaker: document.getElementById("result-maker"),
  resultDetails: document.getElementById("result-details"),
  resultTasting: document.getElementById("result-tasting"),
  resultConfidence: document.getElementById("result-confidence"),
  resultNotes: document.getElementById("result-notes"),
};

let stream = null;
let imageData = null;
let imageMediaType = null;

const MAX_DIMENSION = 1568;

function show(el) {
  el.hidden = false;
}
function hide(el) {
  el.hidden = true;
}

function showError(message) {
  els.error.textContent = message;
  show(els.error);
  hide(els.status);
}

function clearOutput() {
  hide(els.error);
  hide(els.result);
}

async function startCamera() {
  clearOutput();
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } },
      audio: false,
    });
    els.video.srcObject = stream;
    hide(els.preview);
    hide(els.placeholder);
    show(els.video);
    hide(els.startCamera);
    show(els.captureBtn);
    hide(els.scanBtn);
  } catch (err) {
    showError(
      "Could not access camera. You can upload a photo instead. (" +
        err.message +
        ")",
    );
  }
}

function stopCamera() {
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  els.video.srcObject = null;
  hide(els.video);
}

function downscale(sourceWidth, sourceHeight) {
  const longest = Math.max(sourceWidth, sourceHeight);
  if (longest <= MAX_DIMENSION) return { width: sourceWidth, height: sourceHeight };
  const scale = MAX_DIMENSION / longest;
  return {
    width: Math.round(sourceWidth * scale),
    height: Math.round(sourceHeight * scale),
  };
}

function capture() {
  const { width, height } = downscale(
    els.video.videoWidth,
    els.video.videoHeight,
  );
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(els.video, 0, 0, width, height);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  setPreviewFromDataUrl(dataUrl);
  stopCamera();
  hide(els.captureBtn);
  show(els.retakeBtn);
  show(els.startCamera);
  els.startCamera.textContent = "Use camera";
}

function setPreviewFromDataUrl(dataUrl) {
  els.preview.src = dataUrl;
  show(els.preview);
  hide(els.placeholder);
  const [meta, b64] = dataUrl.split(",");
  imageData = b64;
  imageMediaType = meta.match(/data:(.*?);/)[1];
  show(els.scanBtn);
}

function loadFromFile(file) {
  clearOutput();
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = downscale(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      setPreviewFromDataUrl(canvas.toDataURL("image/jpeg", 0.85));
      stopCamera();
      hide(els.captureBtn);
      show(els.startCamera);
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

async function scan() {
  if (!imageData) return;
  clearOutput();
  show(els.status);
  els.scanBtn.disabled = true;

  try {
    const res = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: imageData, mediaType: imageMediaType }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `Request failed with status ${res.status}`);
    }

    const data = await res.json();
    hide(els.status);
    renderResult(data);
  } catch (err) {
    showError(err.message);
  } finally {
    els.scanBtn.disabled = false;
  }
}

function renderResult(data) {
  if (!data.is_wine) {
    showError(
      "That doesn't look like a wine bottle. Try a clearer photo of the label.",
    );
    return;
  }

  els.resultTitle.textContent = data.wine_name || data.maker || "Unknown wine";
  els.resultVintage.textContent = data.vintage || "";
  els.resultMaker.textContent =
    data.wine_name && data.maker ? data.maker : "";
  els.resultMaker.hidden = !els.resultMaker.textContent;

  const fields = [
    ["Country", data.country],
    ["Region", data.region],
    ["Varietal", data.varietal],
    ["Type", data.wine_type && data.wine_type !== "unknown" ? data.wine_type : null],
    ["Alcohol", data.alcohol_percent],
  ];
  els.resultDetails.innerHTML = "";
  for (const [label, value] of fields) {
    if (!value) continue;
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    els.resultDetails.append(dt, dd);
  }

  els.resultTasting.textContent = data.tasting_notes || "";
  els.resultTasting.hidden = !data.tasting_notes;

  els.resultConfidence.textContent = `Confidence: ${data.confidence}`;
  els.resultConfidence.className = `confidence ${data.confidence}`;

  els.resultNotes.textContent = data.notes || "";
  els.resultNotes.hidden = !data.notes;

  show(els.result);
}

els.startCamera.addEventListener("click", startCamera);
els.captureBtn.addEventListener("click", capture);
els.retakeBtn.addEventListener("click", () => {
  hide(els.preview);
  hide(els.scanBtn);
  hide(els.retakeBtn);
  imageData = null;
  imageMediaType = null;
  startCamera();
});
els.fileInput.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (file) loadFromFile(file);
  e.target.value = "";
});
els.scanBtn.addEventListener("click", scan);
