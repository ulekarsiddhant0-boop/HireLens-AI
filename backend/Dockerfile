FROM python:3.13-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/app/backend
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY alembic.ini .
COPY backend backend
RUN useradd --create-home hirelens && mkdir /data && chown hirelens:hirelens /data
USER hirelens
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn hirelens.main:app --host 0.0.0.0 --port 8000 --no-access-log"]
