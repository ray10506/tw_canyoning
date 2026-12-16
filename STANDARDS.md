# 溪降地圖 — 開發標準

> 這份文件列出專案的技術標準、架構慣例與開發規範。
> 每次新增功能或修改前先對照，避免不一致。

---

## 一、專案定位

本專案是一個以台灣為核心、並收錄紐西蘭路線的溪降地圖 Web App，整合：

- **TW／NZ 溪降路線資料** — 難度、GPS、地區、GPX、進場與接駁等
- **即時水位** — 水利署開放資料 + PocketBase 歷史紀錄
- **即時雨量** — 氣象署 (CWA) 開放資料 API
- **搜尋** — 路線 / 水位站 / 雨量站三種類型統一搜尋
- **回報系統** — 問題回報、路線新增回報（含 GPX 上傳）

目標用戶：計畫溪降的玩家，需要在手機上查看地圖、水位、雨況。

---

## 二、技術棧

| 層 | 技術 |
|---|---|
| UI 框架 | Vue 3 (Composition API + `<script setup>`) |
| 語言 | TypeScript（全 `.ts` / `.vue`，不用 `.js`） |
| 打包 | Vite 5 |
| 地圖 | Leaflet 1.x + leaflet.markercluster |
| 圖表 | Chart.js 4 |
| 壓縮 | JSZip（GPX 下載） |
| 後端資料 | PocketBase（`raych-pocketbase.fly.dev`） |
| Serverless | Vercel Functions（`api/` 目錄，`.js` 格式） |
| Email | Resend API（`onboarding@resend.dev`，免費 100 封/天） |
| 部署 | Vercel（前端 + API functions） |

---

## 三、目錄結構

```
src/
  App.vue               # 根元件：地圖、搜尋、側邊欄、URL state
  style.css             # 全域 CSS + CSS variable 主題 token
  main.ts               # 應用進入點
  components/
    Map.vue             # Leaflet 地圖、圖層、marker cluster
    CanyonList.vue      # 路線列表 + 篩選器
    RouteDetail.vue     # 路線詳情卡
    SearchCard.vue      # 搜尋與篩選編輯卡（結果確認後顯示於 Sidebar）
    WaterStationDetail.vue   # 水位站詳情 + 7/14 天圖表
    WaterLevelChart.vue      # Chart.js 折線圖元件
    RainfallStationDetail.vue # 雨量站詳情 + 歷史雨量
    DifficultyGuide.vue # 難度說明面板
    SettingsPanel.vue   # 設定：語言 / 主題 / 問題回報 / 路線回報
  lib/
    locale.ts           # i18n：locale ref + t() + localeRegion()
    theme.ts            # 主題：dark/light ref + localStorage
    pb.ts               # PocketBase 客戶端
    waterLevel.ts       # 水位站資料型別 + fetch 函式
    rainfall.ts         # 雨量站型別 + 站點列表
    rainfallData.ts     # 雨量歷史資料 fetch
    elevation.ts        # 高程查詢
    grade.ts            # 溪降難度等級工具
    chart.ts            # Chart.js 共用設定
    clamp.ts            # 數值工具
  data/
    water-stations.json     # 水位站靜態清單
    rainfall-stations.json  # 雨量站靜態清單
api/
  report.js             # POST /api/report — 問題 / 路線回報，送 Resend
  wra/[...path].js      # 水利署 API proxy（CORS）
  cwa/rainfall/[stationId].js      # CWA 即時雨量 proxy
  cwa/rainfall-history/[stationId].js # CWA 歷史雨量（Vercel + 本地 dev 共用）
```

---

## 四、環境變數

### 前端（Vite，`VITE_` prefix）

| 變數 | 用途 | 預設值 |
|---|---|---|
| `VITE_PB_URL` | PocketBase 伺服器 URL | `http://localhost:8090` |
| `VITE_CARTO_KEY` | CARTO 底圖 key（清晰模式；未設定時圖磚顯示 API KEY REQUIRED） | — |

### Serverless / 後端（Vercel env，`process.env`）

| 變數 | 用途 |
|---|---|
| `CWA_API_KEY` | 氣象署開放資料 API 金鑰 |
| `RESEND_API_KEY` | Resend Email API 金鑰 |

水位歷史收集由台灣 Cloud Run Job 執行。設定環境變數 `PB_URL`，並從 Secret Manager 的 `water-pb-email`、`water-pb-password` 注入 `PB_EMAIL`、`PB_PASSWORD`。排程帳號只能啟動該工作。原 GitHub Actions 僅供手動備援，使用同名的三個 GitHub secrets。

> **安全規則**：credentials 只能從環境變數讀取，絕對不寫死在程式碼裡。
> PocketBase 生產位址：`https://raych-pocketbase.fly.dev`

---

## 五、語言 / i18n 標準

- **預設語言**：繁體中文（`zh`）
- **切換**：`locale` ref 來自 `src/lib/locale.ts`，同步至 URL `?lang=en`
- **翻譯函式**：新增或修改 UI 文字時優先使用 `t(zh, en)`；既有以 `locale` 選擇資料欄位的邏輯可保留
  ```ts
  import { t } from '../lib/locale'
  // 正確
  t('搜尋路線', 'Search routes')
  // 禁止
  locale.value === 'en' ? 'Search routes' : '搜尋路線'
  ```
- **地區名稱**：`localeRegion(name)` 轉英文縣市名
- 錯誤訊息、placeholder、label 全部雙語

---

## 六、主題 / 樣式標準

- **預設主題**：Dark（`dark`）
- **切換**：`theme` ref 來自 `src/lib/theme.ts`，寫入 `localStorage`，同步 `document.documentElement.dataset.theme`
- **CSS variables**：定義在 `style.css` 的 `:root`，dark first
  - Light 覆蓋：`:root[data-theme="light"]` 區塊
  - 不直接用 `@media (prefers-color-scheme)`，以 `data-theme` 為主
- **不用 Tailwind**（已移除，不要重新加入）
- **Scoped CSS**：元件內部樣式用 `<style scoped>`
- **手機優先**：mobile (`max-width: 640px`) 版面要先確保可用

---

## 七、URL 狀態標準

所有可分享的狀態都要同步進 URL（`history.replaceState`），讓連結可以直接還原。

| URL 參數 | 值 | 說明 |
|---|---|---|
| `view` | `route`, `nz`, `hydrology`, `search` | 目前的瀏覽模式；TW 預設可省略 |
| `country` | `tw`, `nz` | 水文及搜尋的國家；從 TW／NZ 進入時沿用該國家 |
| `q` | 搜尋字串 | 目前的搜尋 query |
| `type` | `route,water,rainfall` 的組合 | 搜尋類型（預設 `route` 時省略） |
| `route` | route id | 目前展開的路線 |
| `lang` | `en` | 語言（zh 時省略） |
| `region` | 縣市名（可多個） | 地區篩選 |
| `v`, `a`, `t`, `drop` | 篩選值 | 路線篩選器 |
| `gpx` | `1` | 只顯示有 GPX 的路線 |

---

## 八、資料來源標準

### 路線資料
- 台灣：PocketBase `canyon_routes` collection，前端只載入 `type = '溪降'`
- 紐西蘭：PocketBase `nz_routes` collection
- TW 正式發布必填：`name`, `region`, `type`, `grading`, `gps`
- GPX 使用 `gpx_track` 與 `gpx_waypoints` JSON；不使用 `gpx_link`
- 欄位與 migration 規則見 `docs/DATA_MODEL.md`

### 水位資料
- 即時：水利署開放資料 API（WRA Realtime）→ `api/wra/` proxy
- 歷史：PocketBase `water_level_observations` collection（自動排程收集）
- 排程：每 3 小時一次；保留 90 日
- 紐西蘭西岸：WCRC 公開地圖提供最新水位／流量，JSON 圖表端點提供 7／14 天歷史；經 `/api/nz/water-level/[stationId]`，無額外蒐集排程。

### 雨量資料
- 站點清單：靜態 `src/data/rainfall-stations.json`
- 即時：CWA API → `api/cwa/rainfall/[stationId]` proxy
- 歷史：CWA API → `api/cwa/rainfall-history/[stationId]`（含本地 dev middleware）

水文時間、缺測、門檻與距離規則見 `docs/HYDROLOGY_DATA_GUIDELINE.md`。

### 文件索引

| 文件 | 用途 |
|---|---|
| `DESIGN.md` | UI 色彩、元件、行為與 RWD 規則 |
| `docs/DATA_MODEL.md` | Collection、欄位、JSON 與 schema migration |
| `docs/TW_ROUTE_IMPORT_GUIDELINE.md` | 台灣路線審核與匯入 |
| `docs/NZ_ROUTE_IMPORT_SOP.md` | 紐西蘭路線審核與匯入 |
| `docs/HYDROLOGY_DATA_GUIDELINE.md` | 水位／雨量資料與判讀 |
| `docs/SOURCE_AND_LICENSE_POLICY.md` | 外部資料、GPX、圖片與 topo 授權 |
| `docs/ADMIN_REVIEW_SOP.md` | 管理員審核、發布、修改與下架 |
| `docs/RELEASE_CHECKLIST.md` | 開發、資料、裝置與部署驗收 |

---

## 九、API Serverless 函式標準

位置：`api/` 目錄，Vercel Functions 格式。

### 部署數量限制與測試位置

- 本專案使用 Vercel Hobby 方案，每次部署最多 **12 個 Serverless Functions**（2026-10-01 部署錯誤確認）。新增 API 前必須確認部署後不超過上限。
- `api/` 只放正式 API 入口；測試檔可能被當成 Function，**不得放在 `api/` 內**。API 測試統一放在 `tests/api/`，沿用對應的子目錄結構；共用工具也應放在 `api/` 外。
- 移動測試時同步更新 import 路徑與文件中的執行指令，並重新執行測試。
- `npm run build` 通過不代表符合 Vercel 的 Functions 數量限制；部署時仍須確認 Functions 清單與部署結果。接近上限時先評估整合相關 API，再考慮升級方案。

```js
// 必須
export default async function handler(req, res) { ... }

// 需要處理大 body（如 GPX base64）時
export const config = { api: { bodyParser: { sizeLimit: '7mb' } } }
```

- Method 驗證：非 POST 回 `405`
- 缺環境變數：回 `500` + 明確訊息
- 上游錯誤：回 `502` + upstream 訊息
- 不要在 API function 裡硬編碼任何 credentials

---

## 十、元件設計標準

- `<script setup lang="ts">` — 統一使用
- Props 型別：用 `defineProps<{...}>()` interface 語法
- Emit：用 `defineEmits<{...}>()` 語法
- `ref` 命名：不加 `Ref` suffix（`const loading = ref(false)` 而非 `loadingRef`）
- Computed 放在對應 ref 旁邊
- 一個元件只做一件事；父子通訊優先 props/emit，跨層用 lib 的 ref（locale, theme）

---

## 十一、回報系統標準

兩種回報類型，都走 `POST /api/report`：

| 欄位 | 問題回報 (`feedback`) | 路線回報 (`route`) |
|---|---|---|
| `reportKind` | `"feedback"` | `"route"` |
| 必填 | `message` | `route.name`, `route.region`, `route.grading`, `route.gps` |
| 附件 | — | GPX 檔案（base64，最大 5MB） |
| 收件 | terry30136@gmail.com | terry30136@gmail.com |

GPX 上傳：僅接受 `.gpx` 格式，前端驗證 + base64 轉換後放入 `gpxFile.content`。

外部系統使用 `POST /api/routes/submit` 提交路線。此公開端點只建立待審通知並回傳 `202 pending_review`，不得直接寫入正式 `canyon_routes` collection。

---

## 十二、新功能 Checklist

加入任何新功能前確認：

- [ ] 有對應的狀態要放進 URL 嗎？（加進 watch + onMounted 讀取）
- [ ] UI 文字都用了 `t(zh, en)` 嗎？
- [ ] Dark / Light 兩種主題都測過嗎？
- [ ] 手機畫面（640px 以下）正常嗎？
- [ ] 新的 credentials 有放進環境變數（不寫死）嗎？
- [ ] 如果有新的 API proxy，有加 method 驗證和錯誤處理嗎？
- [ ] 新增 API 後是否仍在 Vercel Hobby 的 12 個 Functions 上限內，且測試檔都放在 `api/` 外？
- [ ] 元件新增了 prop 或 emit，有加型別嗎？
