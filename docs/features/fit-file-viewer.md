# FIT File Viewer

## 功能概述

解析 Garmin FIT 與 GPX 檔案，在瀏覽器端顯示心率區間、海拔曲線、GPS 軌跡地圖與詳細記錄。所有解析皆在客戶端完成（架構約束，見下方）。

- **路由**：`/fit-file-viewer`

---

## 關鍵檔案

### Pages
- `app/fit-file-viewer/page.tsx` — 主頁面
- `app/fit-file-viewer/layout.tsx` — 頁面 layout
- `app/fit-file-viewer/components/Banner.tsx` — 說明橫幅
- `app/fit-file-viewer/components/SummarySection.tsx` — 活動摘要區塊

### Components
- `components/FitFileUploader.tsx` — 拖放上傳；依副檔名（大小寫不敏感）分流 `.fit`（fit-file-parser）/ `.gpx`（`parseGPX` → `gpxToParsedFit`）
- `components/FitTrackMap/FitTrackMap.tsx` — Leaflet 軌跡地圖（含距離標記）
- `components/HeartRateZoneCard.tsx` — 心率區間甜甜圈圖
- `components/HeartRateTrendGraph/` — 心率時間序列折線圖
- `components/AltitudeTrendCard/` — 海拔曲線圖
- `components/RecordsCard/` — 可搜尋的記錄資料表

### Store
- `store/app/fitDataSlice.ts` — Slice 定義（`fileName`, `fitData`）
- `store/app/useFitDataStore.ts` — 使用 `createSelectors` 增強的 store

### Models
- `model/fitParser.ts` — `fit-file-parser` 型別修正（`ParsedFit` 為 Partial，`timestamp` 可選；見下方注意事項）
- `model/heartRate.ts` — 心率相關型別
- `model/map.ts` — 地圖資料型別

### Constants
- `constants/fitData.ts` — FIT 資料常數
- `constants/heartRate.ts` — 心率區間定義

### Hooks
- `hooks/useFitDataSummary.ts` — 計算活動摘要統計
- `hooks/useTrackFitBounds.ts` — 由軌跡計算地圖邊界

### Lib
- `lib/gpxToParsedFit.ts` — 純函式 adapter：`@we-gold/gpxjs` 的 `ParsedGPX` → `ParsedFit`（單元測試：`gpxToParsedFit.vitest.test.ts`）
- `lib/fitDataFormatter.ts` — 格式化 FIT 資料供顯示用
- `lib/heartRateZoneAnalyzer.ts` — 分析心率區間分佈
- `lib/elevationUtils.ts` — 海拔計算工具
- `lib/converter.ts` — 單位換算

---

## 注意事項

### 客戶端解析（重要）
- 所有解析在**客戶端**完成，不要改成 server-side 處理
- 這是既有架構約束（沒有後端），不是品牌訴求

### `fit-file-parser` 型別修正
`fit-file-parser` v2.1.0 的 `timestamp` 欄位型別宣告為 `string`，實際回傳 `Date`。已在 `model/fitParser.ts` 以 `Omit` + 重新定義的方式修正：

```typescript
// model/fitParser.ts
export type ParsedRecord = Omit<OriginalRecord, 'timestamp'> & { timestamp: Date }
```

新增或修改與 `fit-file-parser` 型別相關的程式碼時，優先參考 `model/fitParser.ts` 的現有修正模式。

### GPX 支援（`lib/gpxToParsedFit.ts`）
- 輸出單位須與 FitParser 設定一致：距離／海拔／爬升為 **km**、`enhanced_speed` 為 **km/h**、`total_timer_time` 為秒
- 軌跡點來源優先序：tracks → routes → waypoints；全部沒有點時丟出 `GpxNoPointsError`，uploader 顯示通知
- 累計距離以 haversine 計算（多 track 接續累加）；心率 `hr`、步頻 `cad` 從 extensions 以 local name 遞迴比對（不受 `gpxtpx:`／`ns3:` 等 prefix 影響）
- **無時間 GPX（規劃路線）照樣接受**：`timestamp`、速度、`total_timer_time`、`avg_heart_rate` 皆留 `undefined`（UI 顯示 `-`）；不補假時間
  - 因此 `ParsedRecord.timestamp` 為可選；使用處必須防呆（RecordsCard 顯示 `-`、HeartRateTrendGraph 略過無 timestamp 的點）
  - `HeartRateZoneCard` 在沒有任何心率資料時整張不渲染（FIT 與 GPX 相同）
- **不可信輸入防護**
  - 解析：`parseGpxSource` 以 DOMParser 檢查 `parsererror`，格式錯誤丟 `GpxMalformedError`（uploader 顯示 `gpxInvalid`）
  - 無效座標點（非有限數、lat/lon 超出範圍、(0,0)）直接排除，不進 records
  - 單段距離 > 100 km 視為 GPS 跳點，不計入累計距離（不沿用地圖用的 `MAX_SEGMENT_DISTANCE_KM` = 1 km，因為規劃路線／低頻紀錄的點間距可能數 km）
  - **已知限制：不移除 100 km 以內的 GPS 跳點**，這類跳點會讓距離虛增（例如 4.7 km 軌跡中一個 60 km 外的跳點會算成約 125 km）。曾嘗試自動過濾，但真實資料（無時間路線的長距離往返、waypoint 清單、網路定位卡在錯誤位置時夾在中間的真實 GPS 點）在幾何與時間上都無法和跳點可靠區分，任何版本都會誤刪真實資料，因此刻意不處理
  - 數值範圍外視為缺值：海拔 -500–9000 m、心率 (0, 300]、踏頻 [0, 300]
  - `AltitudeTrendCard` 的 X 軸刻度最多約 20 個（`lib/distanceTicks.ts`，超過時間隔放大為 1/2/5×10ⁿ）
  - `HeartRateZoneCard` 無有效時間點時只顯示區間甜甜圈、不渲染趨勢圖
- `useGpxParser` / `GpxFileUploader` 屬於 `/map` 與 demo（輸出 `ParsedTrack`），viewer 不使用

### 大型檔案降採樣
大型 FIT 檔（記錄點過多）需先以 `downsample` 函式庫降採樣，再傳給圖表元件，避免渲染效能問題。

### 地圖（Leaflet）
- `FitTrackMap` 為 client-only，須透過 `dynamic(() => ..., { ssr: false })` 載入
- 詳見 [Trail Map](trail-map.md) 了解 Leaflet 與 MapLibre GL 的差異
