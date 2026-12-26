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
- `components/ActivityShareDialog/` — 活動分享圖 Dialog（模板輪播／標題／顏色／照片背景／預覽底色、下載、系統分享、複製）；部分程式與 [Trail Recap](trail-recap.md) 共用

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
- `lib/shareImage/` — 分享圖純函式（`extract.ts` 取資料、`projection.ts` 投影、`format.ts`、`resolveStyle.ts` 讀 CSS 變數／字型）與 `renderers/`（每個模板一個 Canvas 2D draw 函式）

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

### 活動分享圖（Share Image）
類 Strava 的透明背景分享圖，入口為頁面內標題列右側的分享 icon（`app/[locale]/fit-file-viewer/components/ActivityTitleBar.tsx`）。header 的桌機導覽在 `lg` 以上才顯示，header CTA 的文字 label 在 `md`~`lg` 之間隱藏、`xl` 以上顯示，避免 850px 左右時被擠出 header。

- **輸出**：預設 1080×1920 透明 PNG（橫式模板 `bottomBarLandscape` 為 1920×1080），背景選「透明」時**完全不填背景**，使用者自行疊在照片上；選「照片」時照片畫進 PNG（操作見 [Trail Recap 的照片背景](trail-recap.md#照片背景)，影片模式相同）
- **缺資料的數據不顯示**：沒有距離、海拔、時間或心率時，該項目略過、版面收攏；下列各模板的數據項目是資料完整時的內容
- **數據標籤**：圖片與影片上預設全大寫英文，可勾選改用介面語言（見 [Trail Recap 的數據標籤](trail-recap.md#數據標籤)）
- **影片預覽不自動播放**，按播放後循環
- **模板**（`ShareTemplateId`，輪播呈現，不可用的不放進輪播）：
  - `trackStats`：軌跡＋橫列三數據（距離／總爬升／時間）；需 GPS
  - `trackStatsColumn`：軌跡＋直列三數據；需 GPS
  - `trackStatsGrid`：軌跡＋2×2 四數據，第四格依序用平均心率→最高海拔→平均配速；需 GPS
  - `trackOverlay`（軌跡疊字）：軌跡放大成底（960×1700 內等比置中），文字整組水平、垂直置中於畫面中央（標題→距離→總爬升→時間→平均速度（km/h，無法計算時省略）→平均心率／配速，label 在上、數值在下，皆置中對齊；數值字級基準 96（最小 48，較其他模板小）、粗體 700，項目間距 36），文字加對比色陰影以維持可讀；需 GPS
  - `statsColumn`：無軌跡，四數據直列（第四項為平均心率，缺則平均配速）；需有距離或時間
  - `bigNumber`：超大距離數字＋一行總爬升與時間；需有距離（只有時間會顯示 0.00 km，故不提供）
  - `bottomBarLandscape`（底部資訊條・橫式）：1920×1080，版面同 `bottomBar`（共用 `drawBar`，以 `BarLayout` 參數化），整體放大：左右邊界 80、距底 80、縮圖 300、標題 72、數據行 64；可用條件同 `bottomBar`；匯出檔名加 `-landscape`
  - `bottomBar`（底部資訊條）：上方全空，內容集中在底部（距底 120px 安全邊距）：左側 180px 軌跡縮圖（有 GPS 時）、右側標題＋一行 `12.00 km · +1,200 m · 6:00:00`（單位較小，以 fit 避免超寬）；無 GPS 時文字置中；需距離或時間
  - `elevation`：海拔剖面（標最高點）＋總爬升／距離；需海拔
  - `trackElevation`：上軌跡、中剖面、下三數據；需 GPS 與海拔
  - `trackOnly`：純軌跡＋標題；需 GPS
  - **順序**：`SHARE_TEMPLATE_IDS` 即輪播順序：trackOnly、trackStatsColumn、trackStats、trackStatsGrid、trackOverlay、statsColumn、bigNumber、bottomBar、bottomBarLandscape、elevation、trackElevation；預設選第一個可用模板
  - **模板尺寸**：`templates.ts` 的 `getTemplateSize(id)`（未宣告者為 1080×1920）；`renderShareImage`、預覽 canvas、預產 File 與輪播卡片皆依模板尺寸。輪播橫式卡片高度依寬度 `min(slide-h×16/9, 640px, 80vw)` 保持 16:9，首尾 spacer 依首／尾卡寬度計算
  - 新增模板：在 `renderers/` 加 draw 函式、登記於 `renderers/index.ts`，並在 `templates.ts` 定義可用條件
- **標題**：Dialog 內可開關「顯示活動名稱」（預設關閉）並自訂文字（預設為去副檔名的檔名）；標題是堆疊的一個區塊（trackOnly／elevation／bigNumber 在最下，其餘在最上），過長截斷加 …；不畫任何浮水印
- **版面（依實際高度堆疊）**：每個模板由多個區塊（標題、軌跡、剖面、數據列）組成，`renderers/common.ts` 的 `drawStack` 用 `layout.ts` 的 `stackBlocks(heights, gap, canvasHeight)` 依實際高度排列並**整組垂直置中**（超過畫布高度時從 0 開始）。軌跡以 `projection.ts` 的 `measureTrack` 量出等比縮放後的真實高寬（含 32px padding），區塊高度即軌跡實際高度，數據列因此緊貼軌跡下方；各模板有軌跡最大高度上限（約 800–1500）避免極窄長軌跡擠掉數據。區塊預設間距 60
- **邊界與字級**：左右邊界 60（內容寬 960）；數值基準字級 104（直列模板 120／140、bigNumber 300），由 `fitStatValueSize` 依欄寬縮小且單位也計入寬度；單位字級 = 數值 × 0.5、不小於 30；標籤 34；標題 52（trackOnly 64）
- **預覽與效能**：輪播每張卡以 0.5 倍解析度繪製（同一套 1080×1920 座標，`renderShareImage` 的 `scale` 參數）；匯出時只對目前選中模板以全尺寸渲染並預產 PNG File（維持 iOS 分享的 user activation）
- **底色**（只在背景為「透明」時可選）：預覽底色預設透明（棋盤格）；底色為透明時切換文字顏色不會改底色，手動改成深色／淺色後，切換文字顏色才會自動配對（白字→深、黑字→淺）；透明棋盤格依文字顏色切換（白字→黑＋灰、黑字→白＋灰）
- **顏色拆分**：「軌跡顏色」只控制圖形（軌跡線、起點圓點、海拔剖面描邊與填色、峰值圓點）；「文字顏色」只能選白或黑，控制所有文字（標題、數值、單位、label、峰值數字）。文字預設白、軌跡預設品牌黃。預覽底色為深色／淺色時**依文字顏色**自動配對（白字→深底、黑字→淺底），透明時不變；改軌跡色不影響底色。renderer options 為 `trackColor`／`textColor`／`shadowColor`（與文字色對比，僅 `trackOverlay` 用來畫文字陰影，shadow blur 不隨 canvas scale，故手動乘上 scale）
- **軌跡顏色**：選項由左至右：自訂、品牌黃、白、黑（`SHARE_COLOR_IDS` 順序為 brand、white、black，自訂在最前；白、黑與下方文字色的白、黑對齊在同一欄，兩列 swatch wrapper 尺寸與間距一致且靠右）。自訂為（Popover 內 Mantine `ColorPicker`，hex、不透明；色值經 `parseOpaqueColor` 驗證，失敗不套用；打開時初始值為目前選中色，不寫死預設；picker 下方有 `TextInput` 色碼輸入框，顯示大寫 `#RRGGBB` 並隨拖曳同步，可手動輸入 `#RGB`／`#RRGGBB`（`#` 可省略、不分大小寫、容許前後空白，經 `normalizeHexInput` 正規化，帶 alpha 的 8 位拒絕）；輸入合法即套用（走既有 debounce），不合法不套用並顯示 error 訊息，blur 或 Enter 後合法者正規化顯示、不合法者還原為目前色。輸入框用 `draft` state（null 表示未編輯、顯示目前色），避免輸入中被同步覆蓋）。狀態為 `ShareColor`（preset id 或 custom 值）。預覽背景由文字色決定（`getBackdropForText`）；拖曳時輪播預覽以 60ms debounce 重繪（字型載入結果以 `loadShareFonts` 快取共用）、全尺寸 PNG 預產（軌跡色與文字色皆）debounce 250ms，期間下載／分享／複製維持 loading。Popover 開啟時按 Escape 只關 Popover：`ShareColorPicker` 經 `onOpenChange` 把開關狀態回報給 `ActivityShareDialog`，Modal 設 `closeOnEscape={!pickerOpened}`，第一次 Escape 關 Popover、第二次才關 Modal（Mantine Modal 在 window capture 監聽 Escape，無法用 `stopPropagation` 攔）。自訂色 swatch 因 Popover 受控，需自行掛 `onClick` 切換；虛線框畫在外層 wrapper（Mantine ColorSwatch 根節點 `border: none` 會蓋掉 Tailwind border）。預設色執行時從 Mantine CSS 變數（`--mantine-color-*`）讀值
- **字型**：從 `<body>` 的 next/font 變數讀出實際 family，繪製前以 `document.fonts.load` 預載；next/font 的 `* Fallback` 面在沒有該系統字型的平台（Linux、多數 Android）會 reject，`loadShareFonts` 用 `Promise.allSettled`，失敗不阻斷繪製（canvas 退回下一個 family），整個頁面生命週期只 `console.warn` 一次
- **Dialog 佈局**：Modal 以 `ActivityShareDialog.module.scss`（`classNames`）改為 flex column：header 與底部按鈕列固定，中間內容區 `overflow-y-auto`，手機全螢幕時提示文字也能完整捲出
- **匯出**：下載 PNG、複製到剪貼簿（`ClipboardItem` 可用時）；三顆按鈕固定在 Dialog 底部；`navigator.canShare({ files })` 為 true 時才顯示系統分享，使用者取消（AbortError）不視為錯誤
- **單位陷阱**：parser 以 km 解析，`distance`、`altitude`、`total_ascent` 等皆為 km；`extractShareStats` 內以 `convertFitDataLength(v, 'm')` 轉公尺
- **可用性**：軌跡點 < 2 不提供軌跡模板；海拔樣本 < 2 不提供海拔模板；都不可用時顯示說明
- **降採樣**：軌跡超過 2000 點以等間隔取樣（保留首尾，維持 2D 形狀）；海拔用 `downsample` 的 LTTB
- **測試**：`lib/shareImage/` 下的 `shareImage`、`shareTemplates`、`color`、`layoutBlocks`（`stackBlocks`／`measureTrack`）、`loadShareFonts` 各 `*.vitest.test.ts`
- **CSS 注意**：Mantine styles 未包在 cascade layer，Tailwind utilities 在 `@layer utilities`；Mantine 元件根節點上的 Tailwind 版面 class（position、display、white-space 等）會被蓋掉。對 Mantine 元件改用 props（`visibleFrom`、`lineClamp`），或把 Tailwind class 放在外層普通 `div`
