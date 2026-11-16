# ---- build ----
FROM golang:1.26-trixie AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY *.go ./
RUN CGO_ENABLED=0 go build -ldflags="-s -w" -o /medicontrol .

# ---- runtime ----
FROM debian:trixie-slim
# tesseract + poppler: leitura de receitas (foto e PDF)
RUN apt-get update \
 && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-por poppler-utils ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --system --no-create-home app \
 && mkdir /data && chown app /data
WORKDIR /app
ENV APP_ENV=production PORT=3001 DB_PATH=/data/database.sqlite
COPY --from=build /medicontrol /app/medicontrol
USER app
VOLUME /data
EXPOSE 3001
CMD ["/app/medicontrol"]
