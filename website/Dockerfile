FROM python:3.10-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
RUN useradd --system --create-home hazeguard
COPY . .
RUN mkdir -p assets/07/runtime && chown hazeguard assets/07/runtime
USER hazeguard
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
CMD exec python src/07_web_preview.py --host 0.0.0.0 --port "${PORT:-8080}"
