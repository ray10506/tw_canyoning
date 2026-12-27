# Data Model and Migration Guideline

本文件定義前端、Vercel Functions、PocketBase 與匯入腳本共用的資料契約。新增欄位或 collection 前先更新本文件，再修改程式。

## 基本規則

- 未知值使用空值或省略欄位，不使用 `0`、`false` 或「正常」代替未知。
- 距離、海拔、雨量、水位與集水區使用數值欄位；UI 負責顯示單位。
- GPS 統一使用 WGS84 十進位座標，順序為 `latitude, longitude`。
- 時間存 ISO 8601；無時區的 WRA 時間按 `Asia/Taipei` 解讀。
- JSON 欄位必須先解析驗證，再寫入資料庫；前端不可依賴無效 JSON 的容錯。
- 前端公開讀取的欄位不放 credentials、私人聯絡資料或內部審核備註。

## PocketBase collections

### `canyon_routes`

台灣正式路線。前端載入 `type = '溪降'` 或 `type = '野溪溫泉'` 的紀錄，以「溪降／野溪溫泉」分頁區分；搜尋包含兩類。分類依 type，不根據名稱猜測。

| 欄位 | 型別 | 必要性 | 說明 |
|---|---|---|---|
| `id` | text | 系統 | PocketBase record ID。 |
| `name` | text | 必填 | 中文路線名稱。 |
| `name_en` | text | 選填 | 經校對的英文名稱。 |
| `region` | text | 必填 | `縣市 鄉鎮`，供顯示、搜尋與天氣定位。 |
| `region_en` | text | 選填 | 對應英文地區。 |
| `type` | text | 必填 | `溪降` 或 `野溪溫泉`；既有 `溯溪` 不在這兩個分頁顯示。 |
| `grading` | text | 必填 | `V# A# I-VI`，有公布星等才附加。 |
| `gps` | text | 必填 | 已驗證的入溪點。 |
| `parking_gps` | text | 選填 | 停車點 GPS（WGS84 `latitude, longitude`）；獨立於路線定位與 GPX 起點，未確認時留空，不自動回填。前台行程規劃顯示導航連結。 |
| `max_drop` | text | 選填 | 最大單一落差，包含 `m`。 |
| `approach` | text | 選填 | 進場方式。 |
| `total_time` | text | 選填 | 完整行程時間。 |
| `deep_pool` | text | 選填 | `有`、`無`或`不確定`。 |
| `ab_shuttle` | text | 選填 | 接駁方式或`不需要`。 |
| `note` | text | 選填 | 補充、來源與外部連結。 |
| `shuttle_info` | json | 選填 | 接駁資訊 `{ "driver": text, "phone": text, "price": number（新台幣）, "capacity": number（人） }`，各鍵皆可省略；使用者同意公開的接駁業者聯絡方式。前台顯示於進場路線，電話為 `tel:` 連結。後台編輯尚未支援。 |
| `gpx_track` | text/JSON | 選填 | 分段後的路線軌跡。 |
| `gpx_waypoints` | text/JSON | 選填 | 導航點。 |
| `elevation` | number | 衍生 | 公尺，不附單位。 |
| `catchment_km2` | number | 衍生 | 平方公里，不附單位。 |
| `catchment_sampled` | bool | 衍生 | 完成可信取樣才為 `true`。 |
| `catchment_gps` | text | 衍生 | 實際集水區取樣座標。 |

若新增 TW 欄位，必須同步檢查 `src/App.vue` 的 `twFields`，否則資料存在 DB 仍不會傳到 UI。

### `hot_spring`

`total_distance_km` 為選填 number（最小值 0），單位公里，包含小數；未填或 0 不在前台顯示，不代表實際距離為零。顯示於行程規劃的行程時間旁。里程範圍（單程、往返或待核對）由 `distance_basis`（選填 text）標示，前台 `distanceLabel` 依此顯示標籤：`selected_track_one_way`、`source_report_one_way` 為「單程里程」；`source_report_round_trip` 為「往返里程」；含 `unconfirmed` 者為「紀錄里程（範圍待核對）」；其他值或空值為「總里程」。`source_report_round_trip_track_is_one_way` 代表數值為來源所載往返里程，但所附軌跡僅單程。`total_distance_km` 與 `distance_basis` 必須一起更新。

獨立的野溪溫泉資料表，既有 `name` 為必填。以下新增欄位均為選填 text，沿用 `canyon_routes` 的儲存格式；不改動既有紀錄與存取規則。

| 欄位 | 說明 |
|---|---|
| `region` | 中文地區。 |
| `total_time` | 完整行程時間，含單位。 |
| `note` | 補充說明。 |
| `note_en` | 附註英文版，選填 text；英文介面優先顯示，未填時回退中文。 |
| `gpx_track` | 分段軌跡 JSON 文字，最多 500000 字元。 |
| `gpx_waypoint` | 航點 JSON 文字，最多 500000 字元；此表使用單數名稱。 |
| `name_en` | 英文名稱。 |
| `region_en` | 英文地區。 |
| `catchment_gps` | 集水區取樣 WGS84 座標，`latitude, longitude`。 |
| `parking_gps` | 停車點 GPS，選填 text（最多 100 字元），WGS84 `latitude, longitude`；未確認時留空，不以 GPX 起點或溫泉位置代替。 |
| `spring_characteristics` | 溫泉特性，選填 text，最多 4000 字元；含泉質、露頭調查值、來源網址及查閱日期。快速資訊顯示，資料值不代表即時池溫。 |
| `spring_gps` | 溫泉位置 GPS，選填 text（最多 100 字元），WGS84 `latitude, longitude`。有效時優先用於地圖標誌；無 GPX 時亦作路線定位，與 `parking_gps` 分開。精英由使用者指定為 `24.0304731, 121.1974966`。 |
| `spring_characteristics_en` | 溫泉特性英文翻譯，選填 text，最多 4000 字元；英文模式優先顯示，缺少時回退中文。 |

前台讀取此表，透過 `hotSpringRoute` 轉換成共用路線詳情資料：`type` 為野溪溫泉、`gpx_waypoint` 對應前端 `gpx_waypoints`；地圖定位使用合法的 GPX 第一個軌跡點，並非溫泉所在位置。`catchment_gps` 不代表路線入口座標。沒有有效 GPX 起點時，可使用已填寫且格式有效的 `parking_gps` 作為路線入口定位；它仍代表停車點，不代表溫泉位置。兩者皆無有效座標時不顯示在地圖路線清單。

公開 list/view rules 以 ID 白名單管理：馬陵、嘎拉賀、芽丁、栗松及精英；寫入規則不變。金峰及下七股仍未公開，不自動公開整張表。2026-11-13 匯入使用者提供的三份 GPX；嘎拉賀（2023-05-28）及栗松（2020-04-16）經使用者明確同意，例外採用超過三年的紀錄。精英僅以使用者確認的停車點定位，無 GPX。

馬陵溫泉的地圖標誌依使用者指定，使用 `seq = 16` 航點座標（前端 `marker_gps`）；行程資訊的 `gps` 仍為 GPX 起點。指定航點缺漏或無效時回退至起點，其他溫泉不套用此指定。

### `nz_routes`

預設瀏覽台灣溪降。`src/lib/browse.ts` 的 `NZ_ENABLED` 控制紐西蘭路線、搜尋、水文和後台國家選項。紐西蘭分頁網址為 `?view=nz`，台灣限定的野溪溫泉分頁為 `?view=hotSpring`。

紐西蘭正式路線。共同欄位沿用 `canyon_routes`，並可包含 `location`、`subtitle`、`character`、分段時間、風險、媒體與 topo 等延伸欄位。完整契約與匯入方式見 [NZ_ROUTE_IMPORT_SOP.md](./NZ_ROUTE_IMPORT_SOP.md)。

### `water_level_observations`

| 欄位 | 型別 | 必要性 | 說明 |
|---|---|---|---|
| `station_id` | text | 必填 | 對應 `water-stations.json` 的站號。 |
| `observed_at` | date | 必填 | WRA 實際觀測時間。 |
| `collected_at` | date | 必填 | 系統抓取時間。 |
| `level_m` | number | 必填 | 水位公尺值。 |

`station_id + observed_at` 必須唯一；`observed_at` 需有索引。現行保留期為 90 日。

### 靜態測站資料

- 水位站：`src/data/water-stations.json`
- 雨量站：`src/data/rainfall-stations.json`

測站 ID 是與外部 API 對接的主鍵，不可因顯示名稱變更而修改。地址未知時留空，不得填 `0`。

## GPX JSON 契約

軌跡保留 segment，避免不同段落被畫成跳接直線：

```json
[
  [[24.1, 121.1, 800], [24.2, 121.2, 780]],
  [[24.3, 121.3], [24.4, 121.4]]
]
```

每點依序為 `[lat, lon]` 或 `[lat, lon, elevationMetres]`。Waypoint：

```json
[
  { "seq": 1, "lat": 24.1, "lon": 121.1, "ele": 800, "name": "入溪點" }
]
```

- `seq` 從 1 開始並按行程順序排列。
- `lat`、`lon` 必須是有效數字。
- `ele`、`name`、`detail` 可省略。
- 不保存心率、速度、裝置 ID 等與路線無關資訊。

## API 邊界

- `POST /api/routes/submit` 只建立待審通知，不寫正式 collection。
- 公開端點只接受 allowlist 欄位，並驗證長度、GPS 與 GPX 大小。
- WRA/CWA proxy 不回傳 API key，也不把上游錯誤偽裝成空資料。
- 管理員寫入必須由伺服器或本機受控腳本完成，不把 PocketBase 管理權限放進前端。

## Schema 變更流程

1. 說明使用者需求與現有欄位為何不足。
2. 更新本文件並列出新欄位的型別、預設值與空值語意。
3. 先做 additive change；同一版本不直接刪除或改名舊欄位。
4. 執行 backfill，記錄成功、跳過與錯誤筆數。
5. 更新前端欄位查詢、型別、API allowlist 與匯入腳本。
6. 驗證舊資料在新程式仍能讀取。
7. 經 review 後部署；確認無使用者再讀舊欄位才移除。

資料匯入 script 不應順便擴充 schema。需要新增欄位時，將 schema 變更視為獨立、可 review 的操作。

