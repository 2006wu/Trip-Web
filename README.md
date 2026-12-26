# 行旅手記

按旅程與日期整理景點、停留紀錄和照片。[開啟行旅手記](https://trip-web-jet.vercel.app/)

[site/](site/) 是靜態網站。頁面和樣式在 `index.html` 與 `styles.css`，旅程操作、本機儲存、Google 登入與 Firestore 同步由 `app.js` 處理。[docker/](docker/) 提供以 Python HTTP 伺服器提供這些靜態檔案的容器。

## 本機啟動

從儲存庫根目錄執行：

```bash
docker compose -f docker/docker-compose.yaml up -d --build
```

開啟 [localhost:8000](http://localhost:8000)，或在同一個 Wi-Fi 的裝置輸入主機區網 IP 與 `8000` 埠。停止時執行：

```bash
docker compose -f docker/docker-compose.yaml down
```
