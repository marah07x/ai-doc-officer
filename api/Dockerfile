FROM python:3.12-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-ara poppler-utils && rm -rf /var/lib/apt/lists/*
# The small CPU version of torch, without gigabytes of GPU files
RUN pip install --no-cache-dir torch==2.16.0 --index-url https://download.pytorch.org/whl/cpu
# The AI model is downloaded here once and kept in a Docker volume
ENV HF_HOME=/models
RUN mkdir /models && chown nobody /models
COPY requirements.txt constraints.txt ./
RUN pip install --no-cache-dir -r requirements.txt -c constraints.txt
COPY . .
# uploaded files, kept in a Docker volume
RUN mkdir /uploads && chown nobody /uploads
USER nobody
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
