from flask import Flask, jsonify, send_from_directory
from pathlib import Path

app = Flask(__name__)

BASE_DIR = Path(__file__).resolve().parent

# Serve the website
@app.route("/")
def home():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/<path:filename>")
def files(filename):
    allowed_files = {
        "style.css",
        "script.js"
    }

    if filename not in allowed_files:
        return jsonify({"error": "File not found"}), 404

    return send_from_directory(BASE_DIR, filename)


# Backend health check
@app.route("/api/health")
def health():
    return jsonify({
        "status": "online",
        "project": "AI Emotion & Video Analyzer",
        "message": "Backend is running successfully"
    })


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False
    )