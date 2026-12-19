# Stage 1: Resolve and collect wheels outside the runtime image
FROM python:3.12-slim AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /build
COPY requirements.txt .
RUN pip wheel --no-cache-dir --wheel-dir /wheels -r requirements.txt

# Stage 2: Minimal non-root Cloud Run runtime
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOST=0.0.0.0 \
    PORT=8080 \
    DEBUG=false \
    APP_ENV=production \
    ALLOW_DEMO_AUTH=false \
    OMP_NUM_THREADS=1 \
    ORT_INTRA_OP_NUM_THREADS=1 \
    MALLOC_ARENA_MAX=2

WORKDIR /app

# Runtime OS packages required by pytesseract, video analysis (ffmpeg/ffprobe), and OpenCV/ONNX
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    ffmpeg \
    libglib2.0-0 \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 --shell /usr/sbin/nologin appuser

COPY requirements.txt .
COPY --from=builder /wheels /wheels
RUN pip install --no-cache-dir --no-index --find-links=/wheels -r requirements.txt \
    && rm -rf /wheels /root/.cache

COPY main.py .
COPY app/ ./app/

# Writable ephemeral directories for temporary media/OCR scratch and startup defaults
RUN mkdir -p data/uploads data/audit data/synthetic_samples \
    && chown -R appuser:appuser /app

USER appuser
EXPOSE 8080

CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080} --workers 1 --proxy-headers --forwarded-allow-ips='*'"]
