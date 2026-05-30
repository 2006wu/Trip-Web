FROM python:3-alpine

WORKDIR /app

COPY site/ .

EXPOSE 8000

CMD ["python3", "-m", "http.server", "8000"]
