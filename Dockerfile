FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=8080 \
    DEBUG=false \
    APP_ENV=production \
    OMP_NUM_THREADS=1 \
    ORT_INTRA_OP_NUM_THREADS=1 \
    MALLOC_ARENA_MAX=2

WORKDIR /app

# Install OS dependencies required by pytesseract, video_analysis_service (ffprobe/ffmpeg), and OpenCV/ONNX
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    ffmpeg \
    libglib2.0-0 \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY main.py .
COPY app/ ./app/
COPY data/ ./data/

RUN mkdir -p data/uploads data/audit data/synthetic_samples

EXPOSE 8080

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080}"]
