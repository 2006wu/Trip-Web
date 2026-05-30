# 行旅手記 Docker 使用方式

## 專案結構

- `docker/docker-compose.yaml`：Docker Compose 設定。
- `docker/Dockerfile`：Nginx 靜態網站映像。
- `site/`：網頁檔案。

## 啟動

```bash
docker compose up -d
```

啟動後在本機打開：

```text
http://localhost:8080
```

## 停止

```bash
docker compose down
```

## 讓同一個 Wi-Fi 的其他裝置開啟

先查 Mac 的區網 IP：

```bash
ipconfig getifaddr en0
```

其他手機或平板在同一個 Wi-Fi 下打開：

```text
http://你的Mac區網IP:8080
```
