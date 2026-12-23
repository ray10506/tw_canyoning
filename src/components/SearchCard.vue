<template>
  <div class="search-card">
    <div class="card-header">
      <span class="card-title">{{ locale === 'en' ? 'Search & Filter' : '搜尋篩選' }}</span>
      <button class="close-btn" :aria-label="locale === 'en' ? 'Close' : '關閉'" @click="$emit('close')">✕</button>
    </div>

    <div v-if="NZ_ENABLED" class="scope-row country-row" role="group" :aria-label="tr('搜尋國家', 'Search country')">
      <button class="scope-btn" :class="{ active: country === 'tw' }" :aria-pressed="country === 'tw'" @click="emit('changeCountry', 'tw')">{{ tr('台灣', 'Taiwan') }}</button>
      <button class="scope-btn" :class="{ active: country === 'nz' }" :aria-pressed="country === 'nz'" @click="emit('changeCountry', 'nz')">{{ tr('紐西蘭', 'New Zealand') }}</button>
    </div>
    <div class="search-label">{{ locale === 'en' ? 'Search in' : '搜尋範圍' }}</div>
    <div class="scope-row">
      <button
        v-for="scope in scopes"
        :key="scope.value"
        :class="['scope-btn', { active: isScopeActive(scope.value) }]"
        :aria-pressed="isScopeActive(scope.value)"
        @click="toggleScope(scope.value)"
      >
        {{ locale === 'en' ? scope.en : scope.zh }}
      </button>
    </div>

    <!-- Region filter -->
    <div v-if="country === 'tw'" class="search-label">{{ locale === 'en' ? 'Region' : '區域' }}</div>
    <div v-if="country === 'tw'" class="region-row">
      <button :class="['region-btn', { active: selectedRegion.length === 0 }]" @click="emit('clearRegion')">{{ locale === 'en' ? 'All' : '全部' }}</button>
      <button
        v-for="r in regions"
        :key="r.value"
        :class="['region-btn', { active: selectedRegion.includes(r.value) }]"
        @click="emit('filterRegion', r.value)"
      >{{ localeRegion(r.value) }}</button>
    </div>

    <!-- Text search -->
    <div class="search-wrap">
      <input
        ref="inputRef"
        v-model="search"
        class="search-input"
        :placeholder="searchPlaceholder"
        :aria-label="searchPlaceholder"
        @keydown.enter.prevent="resultCount > 0 && emit('confirm')"
      />
      <button v-if="search" class="search-clear" :aria-label="locale === 'en' ? 'Clear search' : '清除搜尋'" @click="search = ''">✕</button>
    </div>

    <div v-if="suggestions.length" class="quick-suggestions">
      <button
        v-for="suggestion in suggestions"
        :key="`${suggestion.kind}-${suggestion.id}`"
        class="quick-suggestion"
        @click="emit('selectSuggestion', suggestion)"
      >
        <span class="suggestion-icon" aria-hidden="true">
          <img v-if="suggestion.kind === 'route'" src="/favicon-sidebar.png" alt="" />
          <img v-else-if="suggestion.kind === 'water'" src="/water-level.svg" alt="" />
          <img v-else src="/rainfall.svg" alt="" />
        </span>
        <span class="suggestion-copy">
          <strong :class="{ matched: matchesQuery(suggestion.name) }">{{ suggestion.name }}</strong>
          <small :class="{ matched: matchesQuery(suggestion.location) }">{{ suggestion.location }}</small>
        </span>
      </button>
    </div>

    <div class="result-summary" aria-live="polite">
      {{ locale === 'en' ? `${resultCount} results` : `找到 ${resultCount} 筆結果` }}
      <span v-if="suggestions.length">{{ locale === 'en' ? ' · Quick suggestions' : ' · 快速建議' }}</span>
    </div>

    <details v-if="hasRouteScope" class="advanced-search">
      <summary>{{ tr('進階搜尋', 'Advanced search') }}<span v-if="advancedCount"> · {{ tr(`已套用 ${advancedCount} 項`, `${advancedCount} applied`) }}</span></summary>
    <div class="filter-grid">
      <select v-model="v" class="filter-select" :aria-label="tr('垂降難度 V', 'Vertical difficulty V')">
        <option value="">{{ locale === 'en' ? 'V All' : 'V 全部' }}</option>
        <option v-for="opt in vOptions" :key="opt" :value="opt">{{ opt }}</option>
      </select>
      <select v-model="a" class="filter-select" :aria-label="tr('水域難度 A', 'Aquatic difficulty A')">
        <option value="">{{ locale === 'en' ? 'A All' : 'A 全部' }}</option>
        <option v-for="opt in aOptions" :key="opt" :value="opt">{{ opt }}</option>
      </select>
      <select v-model="t" class="filter-select" :aria-label="tr('整體等級 T', 'Commitment grade T')">
        <option value="">{{ locale === 'en' ? 'T All' : 'T 全部' }}</option>
        <option v-for="opt in tOptions" :key="opt" :value="opt">{{ opt }}</option>
      </select>
      <select v-model="drop" class="filter-select" :aria-label="tr('最高落差', 'Maximum drop')">
        <option value="">{{ locale === 'en' ? 'Drop All' : '落差 全部' }}</option>
        <option value="≤20">≤ 20m</option>
        <option value="21-40">21–40m</option>
        <option value="41-60">41–60m</option>
        <option value=">60">> 60m</option>
      </select>
    </div>

    <!-- GPX filter -->
    <label v-if="hasRouteScope" class="gpx-toggle">
      <input type="checkbox" v-model="gpx" />
      <span class="gpx-label">{{ locale === 'en' ? 'Has GPX track' : '有完整 GPX 路線' }}</span>
    </label>
    </details>

    <div class="search-actions">
    <button class="clear-btn" @click="emit('clearAll')">
      {{ locale === 'en' ? 'Clear All Filters' : '清除全部篩選' }}
    </button>
    <button class="confirm-btn" :disabled="resultCount === 0" @click="emit('confirm')">
      {{ locale === 'en' ? `Show ${resultCount} results` : `顯示 ${resultCount} 筆結果` }}
    </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { NZ_ENABLED, searchTypesFor } from "../lib/browse"
import { ref, nextTick, onMounted, computed } from 'vue'
import { locale, localeRegion, t as tr } from '../lib/locale'

type SearchType = 'route' | 'hotSpring' | 'water' | 'rainfall'
type SearchSuggestion = {
  kind: SearchType
  id: string
  name: string
  location: string
}

const props = defineProps<{
  country: 'tw' | 'nz'
  selectedRegion: string[]
  suggestions: SearchSuggestion[]
  resultCount: number
}>()

const emit = defineEmits<{
  changeCountry: [country: 'tw' | 'nz']
  close: []
  confirm: []
  filterRegion: [region: string]
  clearRegion: []
  clearAll: []
  selectSuggestion: [suggestion: SearchSuggestion]
}>()

const regions = [
  { value: '北部' },
  { value: '中部' },
  { value: '南部' },
  { value: '東部' },
]

// Bound straight to the parent's state — no local mirror to keep in sync.
const search = defineModel<string>('searchQuery', { required: true })
const v = defineModel<string>('v', { required: true })
const a = defineModel<string>('a', { required: true })
const t = defineModel<string>('t', { required: true })
const drop = defineModel<string>('drop', { required: true })
const gpx = defineModel<boolean>('gpx', { required: true })
const advancedCount = computed(() => [v.value, a.value, t.value, drop.value, gpx.value].filter(Boolean).length)
type SearchScope = 'all' | SearchType
const searchTypes = defineModel<SearchType[]>('searchTypes', { required: true })

const inputRef = ref<HTMLInputElement | null>(null)
onMounted(() => nextTick(() => inputRef.value?.focus()))

function matchesQuery(value: string): boolean {
  const q = search.value.trim().toLowerCase().replace(/臺/g, '台')
  return !!q && value.toLowerCase().replace(/臺/g, '台').includes(q)
}

const vOptions = ['V1','V2','V3','V4','V5','V6','V7']
const aOptions = ['A1','A2','A3','A4','A5','A6','A7']
const tOptions = ['I','II','III','IV','V','VI']

const scopeOptions = [
  { value: 'all' as const, zh: '全部', en: 'All' },
  { value: 'route' as const, zh: '溪降', en: 'Canyons' },
  { value: 'hotSpring' as const, zh: '野溪溫泉', en: 'Hot springs' },
  { value: 'water' as const, zh: '水位站', en: 'Water' },
  { value: 'rainfall' as const, zh: '雨量站', en: 'Rain' },
]

const availableTypes = computed<readonly SearchType[]>(() => searchTypesFor(props.country))
const scopes = computed(() => scopeOptions.filter(s => s.value === 'all' || availableTypes.value.includes(s.value)))
const allSelected = computed(() => availableTypes.value.every(type => searchTypes.value.includes(type)))
const hasRouteScope = computed(() => searchTypes.value.includes('route'))

function isScopeActive(scope: SearchScope) {
  return scope === 'all' ? allSelected.value : !allSelected.value && searchTypes.value.includes(scope)
}

function toggleScope(scope: SearchScope) {
  if (scope === 'all') {
    searchTypes.value = [...availableTypes.value]
    return
  }
  if (allSelected.value) {
    searchTypes.value = [scope]
    return
  }
  if (searchTypes.value.includes(scope)) {
    if (searchTypes.value.length > 1) searchTypes.value = searchTypes.value.filter(type => type !== scope)
  } else {
    searchTypes.value = [...searchTypes.value, scope]
  }
}

const searchPlaceholder = computed(() => {
  if (allSelected.value) return locale.value === 'en' ? 'Route, place, river or station...' : '搜尋路線、地名、溪名或測站...'
  if (searchTypes.value.length > 1) return locale.value === 'en' ? 'Search selected categories...' : '搜尋所選範圍...'
  const scope = searchTypes.value[0]
  if (scope === 'route') return locale.value === 'en' ? 'Route, canyon or place...' : '搜尋路線、溪名或地名...'
  if (scope === 'hotSpring') return locale.value === 'en' ? 'Hot spring or place...' : '搜尋野溪溫泉或地名...'
  if (scope === 'water') return locale.value === 'en' ? 'Water station, river or ID...' : '搜尋水位站、溪名或站號...'
  return locale.value === 'en' ? 'Rainfall station, place or ID...' : '搜尋雨量站、地名或站號...'
})
</script>

<style scoped>

.search-card {
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 1101;
  width: 280px;
  background: #1a1a2e;
  border: 1px solid #2a2a4a;
  border-radius: 14px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.5);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
}

.search-card > * { flex-shrink: 0; }

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.card-title {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--color-text-strong);
}

.close-btn {
  background: none;
  border: none;
  color: var(--color-text-muted);
  min-width: 44px;
  min-height: 44px;
  font-size: 0.8rem;
  cursor: pointer;
  padding: 8px;
  border-radius: 4px;
  transition: color 0.15s;
}
.close-btn:hover { color: #aaa; }

.search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.search-input {
  width: 100%;
  min-height: 44px;
  padding: 8px 44px 8px 12px;
  border-radius: 8px;
  border: 1px solid #3a3a5a;
  background: #12122a;
  color: #e0e0e0;
  font-size: 0.875rem;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.15s;
}
.search-input::placeholder { color: var(--color-text-muted); }
.search-input:focus { border-color: #6c8ef5; }

.search-hint {
  margin: 4px 0 0;
  font-size: 0.7rem;
  color: #555;
}

.search-clear {
  position: absolute;
  right: 0;
  background: none;
  border: none;
  color: var(--color-text-muted);
  min-width: 44px;
  min-height: 44px;
  font-size: 0.75rem;
  cursor: pointer;
  padding: 2px 4px;
  transition: color 0.15s;
}
.search-clear:hover { color: #aaa; }

.quick-suggestions {
  display: grid;
  gap: 4px;
}

.quick-suggestion {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 8px;
  border: 1px solid #2a2a4a;
  border-radius: 6px;
  background: #12122a;
  color: #ddd;
  text-align: left;
  cursor: pointer;
}

.quick-suggestion:hover { border-color: #6c8ef5; }
.quick-suggestion:focus-visible { outline: 2px solid #6c8ef5; outline-offset: 2px; }
.suggestion-icon { width: 22px; display: grid; place-items: center; flex-shrink: 0; }
.suggestion-icon img { width: 20px; height: 20px; object-fit: contain; }
.suggestion-copy { min-width: 0; display: grid; gap: 1px; }
.suggestion-copy strong { overflow-wrap: anywhere; font-size: 0.78rem; }
.suggestion-copy small { color: #888; font-size: 0.68rem; overflow-wrap: anywhere; }
.suggestion-copy .matched { color: #b5c6ff; font-weight: 700; }
.suggestion-copy .matched { color: #b5c6ff; font-weight: 700; }

.result-summary {
  color: #aaa;
  font-size: 0.72rem;
}

.search-label {
  color: #888;
  font-size: 0.7rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.scope-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
}
.country-row { grid-template-columns: 1fr 1fr; }
.scope-row:has(> :nth-child(4):last-child) { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.country-row .scope-btn { min-height: 44px; }
.advanced-search { color: var(--color-text); }
.advanced-search summary { min-height: 44px; align-content: center; cursor: pointer; font-size: 0.875rem; }
.advanced-search summary:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
.advanced-search .filter-grid { margin: 8px 0; }
.advanced-search .filter-select { min-height: 44px; min-width: 0; }
.advanced-search .gpx-toggle { min-height: 44px; }

.scope-btn {
  min-height: 34px;
  border: 1px solid #3a3a5a;
  border-radius: 6px;
  background: #12122a;
  color: #999;
  font-size: 0.72rem;
  cursor: pointer;
}
.scope-btn:hover { border-color: #6c8ef5; color: #ddd; }
.scope-btn.active { border-color: #6c8ef5; background: #1e2d6b; color: #fff; font-weight: 600; }

.filter-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.filter-select {
  padding: 5px 8px;
  border-radius: 6px;
  border: 1px solid #3a3a5a;
  background: #12122a;
  color: #ccc;
  font-size: 0.75rem;
  cursor: pointer;
  outline: none;
}
.filter-select:focus { border-color: #6c8ef5; }

.region-row {
  display: flex;
  gap: 6px;
}

.region-btn {
  flex: 1;
  padding: 5px 4px;
  border: 1px solid #3a3a5a;
  border-radius: 6px;
  background: transparent;
  color: #888;
  font-size: 0.75rem;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s, color 0.15s;
}
.region-btn:hover { border-color: #6c8ef5; color: #ccc; }
.region-btn.active { background: #6c8ef5; border-color: #6c8ef5; color: #fff; font-weight: 600; }


.gpx-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 2px 0;
}

.gpx-toggle input[type="checkbox"] {
  width: 15px;
  height: 15px;
  accent-color: #6c8ef5;
  cursor: pointer;
  flex-shrink: 0;
}

.gpx-label {
  font-size: 0.8rem;
  color: #aaa;
  user-select: none;
}

.gpx-toggle:hover .gpx-label { color: #ddd; }

.clear-btn {
  width: 100%;
  padding: 8px;
  border-radius: 8px;
  border: 1px solid #3a3a5a;
  background: transparent;
  color: var(--color-text);
  font-size: 0.8rem;
  cursor: pointer;
  transition: border-color 0.15s, color 0.15s;
}
.clear-btn:hover { border-color: #e05c5c; color: #e05c5c; }

.search-actions { display: flex; gap: 8px; flex-shrink: 0; }
.search-actions .clear-btn { flex: 1; width: auto; }
.confirm-btn { padding: 8px 20px; min-height: 40px; border: 1px solid #6c8ef5; border-radius: 8px; background: #6c8ef5; color: #12122a; font-weight: 700; cursor: pointer; }
.confirm-btn:hover { background: #8aa5ff; }
.confirm-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.search-actions button:focus-visible { outline: 2px solid #b5c6ff; outline-offset: 2px; }

@media (max-width: 640px) {
  .search-card {
    top: 8px;
    right: 8px;
    left: 8px;
    width: auto;
  }
}
</style>
