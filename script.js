const camera = document.getElementById("camera");
const startCamera = document.getElementById("startCamera");
const scanFace = document.getElementById("scanFace");
const stopCamera = document.getElementById("stopCamera");

const videoUpload = document.getElementById("videoUpload");
const uploadedVideo = document.getElementById("uploadedVideo");
const analyzeVideo = document.getElementById("analyzeVideo");

const result = document.getElementById("result");
const emotionScores = document.getElementById("emotionScores");
const alertBox = document.getElementById("alertBox");
const alertMessage = document.getElementById("alertMessage");
const historyBox = document.getElementById("history");

const modelStatus = document.getElementById("modelStatus");
const message = document.getElementById("message");

const MODEL_URL =
    "https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/";

let cameraStream = null;
let modelReady = false;
let videoURL = null;
let analyzing = false;

const emotionIcons = {
    happy: "😊",
    sad: "😢",
    angry: "😡",
    neutral: "😐",
    fearful: "😨",
    surprised: "😲",
    disgusted: "🤢"
};

// LOAD AI MODELS
async function loadAI() {
    try {
        modelStatus.textContent = "Loading AI models...";
        message.textContent = "Please wait while AI models download.";

        if (typeof faceapi === "undefined") {
            throw new Error("Face API library did not load.");
        }

        const MODEL_URL =
            "https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/model/";

        await Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
            faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL)
        ]);

        modelReady = true;

        modelStatus.textContent = "AI Online ✓";
        message.textContent = "AI system ready! You can start your camera.";
        startCamera.disabled = false;

        console.log("AI models loaded successfully!");

    } catch (error) {
        console.error("AI loading error:", error);

        modelReady = false;
        modelStatus.textContent = "AI Loading Failed";
        message.textContent =
            "AI models could not load. Check your internet connection and reload.";
        startCamera.disabled = true;
    }
}

// CAMERA START
async function openCamera() {
    if (!modelReady) return;

    try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: "user"
            },
            audio: false
        });

        camera.srcObject = cameraStream;

        await camera.play();

        startCamera.disabled = true;
        scanFace.disabled = false;
        stopCamera.disabled = false;

        message.textContent = "Camera ready. Press Scan Face.";

    } catch (error) {
        console.error(error);
        message.textContent =
            "Camera permission denied or camera unavailable.";
    }
}

// CAMERA STOP
function closeCamera() {
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    camera.srcObject = null;

    startCamera.disabled = !modelReady;
    scanFace.disabled = true;
    stopCamera.disabled = true;

    message.textContent = "Camera stopped.";
}

// NOTIFICATION PERMISSION
async function prepareNotifications() {
    if (!("Notification" in window)) return false;

    if (Notification.permission === "granted") {
        return true;
    }

    if (Notification.permission === "default") {
        const permission = await Notification.requestPermission();
        return permission === "granted";
    }

    return false;
}

// SHOW ALERT
async function sendExpressionAlert() {
    alertBox.hidden = false;

    alertMessage.textContent =
        "A strong angry facial expression was detected. Please review the result.";

    const permission = await prepareNotifications();

    if (permission) {
        try {
            new Notification("AI Expression Alert", {
                body: "Angry facial expression detected. Please review.",
                icon: "https://cdn-icons-png.flaticon.com/512/1827/1827370.png"
            });
        } catch (error) {
            console.error("Notification unavailable:", error);
        }
    }
}

// DETECT ONE FACE FRAME
async function detectExpression(source) {
    const detection = await faceapi
        .detectSingleFace(
            source,
            new faceapi.TinyFaceDetectorOptions({
                inputSize: 320,
                scoreThreshold: 0.5
            })
        )
        .withFaceExpressions();

    if (!detection) {
        result.innerHTML = `
      <div class="result-icon">🔍</div>
      <h3>No Face Detected</h3>
      <p>Please make sure the face is clearly visible.</p>
    `;

        emotionScores.innerHTML = "";
        return null;
    }

    const expressions = detection.expressions;

    const sorted = Object.entries(expressions)
        .sort((a, b) => b[1] - a[1]);

    const [emotion, confidence] = sorted[0];

    showResults(sorted);

    return {
        emotion,
        confidence
    };
}

// DISPLAY RESULTS
function showResults(sorted) {
    const [emotion, confidence] = sorted[0];

    result.innerHTML = `
    <div class="result-icon">
      ${emotionIcons[emotion] || "🤖"}
    </div>
    <h3>${emotion.toUpperCase()}</h3>
    <p>Prediction confidence: ${Math.round(confidence * 100)}%</p>
  `;

    emotionScores.innerHTML = sorted.map(([name, value]) => `
    <div class="score-row">
      <div class="score-heading">
        <span>${emotionIcons[name]} ${name}</span>
        <span>${Math.round(value * 100)}%</span>
      </div>
      <div class="score-bar">
        <div class="score-fill"
          style="width:${value * 100}%">
        </div>
      </div>
    </div>
  `).join("");
}

// HISTORY
function addHistory(label, percentage) {
    const empty = historyBox.querySelector("p");

    if (empty) {
        historyBox.innerHTML = "";
    }

    const item = document.createElement("div");
    item.className = "history-item";

    const time = new Date().toLocaleTimeString();

    item.textContent =
        `${time} — ${label} (${percentage}%)`;

    historyBox.prepend(item);
}

// ONE-TIME CAMERA SCAN
async function scanCurrentFace() {
    if (!cameraStream || !modelReady) return;

    scanFace.disabled = true;
    alertBox.hidden = true;

    message.textContent = "Scanning face...";

    try {
        await prepareNotifications();

        const detected = await detectExpression(camera);

        if (detected) {
            addHistory(
                detected.emotion,
                Math.round(detected.confidence * 100)
            );

            if (
                detected.emotion === "angry" &&
                detected.confidence >= 0.65
            ) {
                await sendExpressionAlert();
            } else {
                alertBox.hidden = true;
            }

            message.textContent = "Face scan completed!";
        } else {
            message.textContent = "No face found. Try again.";
        }

    } catch (error) {
        console.error(error);
        message.textContent = "Scan failed. Please try again.";
    } finally {
        scanFace.disabled = false;
    }
}

// VIDEO UPLOAD
videoUpload.addEventListener("change", () => {
    const file = videoUpload.files[0];

    if (!file) return;

    if (!file.type.startsWith("video/")) {
        message.textContent = "Please select a valid video.";
        return;
    }

    if (videoURL) {
        URL.revokeObjectURL(videoURL);
    }

    videoURL = URL.createObjectURL(file);

    uploadedVideo.src = videoURL;
    uploadedVideo.hidden = false;
    uploadedVideo.load();

    analyzeVideo.disabled = false;

    message.textContent = "Video uploaded successfully!";
});

// VIDEO ANALYSIS
async function analyzeUploadedVideo() {
    if (!modelReady || !uploadedVideo.src || analyzing) return;

    analyzing = true;
    analyzeVideo.disabled = true;
    alertBox.hidden = true;

    const counts = {};
    let framesAnalyzed = 0;
    let alertSent = false;

    message.textContent = "Analyzing video...";

    try {
        await prepareNotifications();

        await new Promise((resolve, reject) => {
            if (uploadedVideo.readyState >= 1) {
                resolve();
            } else {
                uploadedVideo.addEventListener("loadedmetadata", resolve, {
                    once: true
                });

                uploadedVideo.addEventListener("error", reject, {
                    once: true
                });
            }
        });

        if (!uploadedVideo.duration ||
            !Number.isFinite(uploadedVideo.duration)) {
            throw new Error("Invalid video duration");
        }

        uploadedVideo.currentTime = 0;

        await uploadedVideo.play();

        while (!uploadedVideo.ended) {
            const detected = await detectExpression(uploadedVideo);

            if (detected) {
                framesAnalyzed++;

                counts[detected.emotion] =
                    (counts[detected.emotion] || 0) + 1;

                if (
                    detected.emotion === "angry" &&
                    detected.confidence >= 0.65 &&
                    !alertSent
                ) {
                    alertSent = true;
                    await sendExpressionAlert();
                }
            }

            if (uploadedVideo.ended) break;

            await new Promise(resolve => setTimeout(resolve, 900));
        }

        uploadedVideo.pause();

        const summary = Object.entries(counts)
            .sort((a, b) => b[1] - a[1]);

        if (summary.length > 0) {
            const [topEmotion, count] = summary[0];

            result.innerHTML = `
        <div class="result-icon">🎥</div>
        <h3>Video Analysis Completed</h3>
        <p>Most frequently predicted expression: ${topEmotion}</p>
        <p>Analyzed frames: ${framesAnalyzed}</p>
      `;

            summary.forEach(([name, number]) => {
                addHistory(
                    `Video: ${name}`,
                    Math.round(number / framesAnalyzed * 100)
                );
            });

        } else {
            message.textContent =
                "No faces detected in the video.";
        }

        message.textContent =
            `Video analysis complete. ${framesAnalyzed} frames analyzed.`;

    } catch (error) {
        console.error(error);
        message.textContent =
            "Video analysis failed. Try another video.";
    } finally {
        uploadedVideo.pause();
        analyzing = false;
        analyzeVideo.disabled = !videoUpload.files.length;
    }
}

// BUTTON EVENTS
startCamera.addEventListener("click", openCamera);
stopCamera.addEventListener("click", closeCamera);
scanFace.addEventListener("click", scanCurrentFace);
analyzeVideo.addEventListener("click", analyzeUploadedVideo);

// START AI
loadAI();