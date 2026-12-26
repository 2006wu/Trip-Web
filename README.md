# 行旅手記

按旅程與日期整理景點、停留紀錄和照片。[開啟行旅手記](https://trip-web-jet.vercel.app/)

## 專案架構

| 位置 | 內容 |
| --- | --- |
| [site/index.html](site/index.html) · [site/styles.css](site/styles.css) | 網頁結構與樣式。 |
| [site/app.js](site/app.js) | 接上畫面事件、Google 登入與 Firestore 同步。 |
| [site/itinerary.mjs](site/itinerary.mjs) | 建立旅程和景點、整理既有資料及調整景點順序。 |
| [site/trip-storage.mjs](site/trip-storage.mjs) | 瀏覽器的本機旅程儲存。 |
| [test/](test/) · [docker/](docker/) | Node.js 離線測試及靜態網站容器。 |

執行 `node --test` 可測試旅程操作和本機儲存。

## 本機啟動

從儲存庫根目錄執行：

```bash
docker compose -f docker/docker-compose.yaml up -d --build
```

開啟 [localhost:8000](http://localhost:8000)，或在同一個 Wi-Fi 的裝置輸入主機區網 IP 與 `8000` 埠。停止時執行：

```bash
docker compose -f docker/docker-compose.yaml down
```
