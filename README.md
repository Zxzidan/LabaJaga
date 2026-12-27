# LabaJaga

**LabaJaga Surabaya** — Aplikasi penjaga margin keuntungan dan kalkulator HPP *real-time* untuk UMKM kuliner Kota Surabaya (Android, iOS, dan Web) berbasis **Expo SDK 58** & **Expo Router**.

<p align="left">
  <img src="assets/images/labajaga-logo.png" alt="Logo LabaJaga Surabaya" width="96" />
  &nbsp;&nbsp;
  <img src="assets/images/suro-boyo-mascot.png" alt="Maskot Kartun Suro dan Boyo" width="210" />
</p>

## Fitur Utama

1. **Radar Margin & HPP Real-Time (`src/app/index.tsx`)**
   - Pemantauan kesehatan margin 3 zona (**ZONA AMAN** `>= 20%`, **ZONA WASPADA** `10%–19,9%`, **ZONA BONCOS** `< 10%`) untuk GoFood, GrabFood, dan ShopeeFood.
   - Tombol 1-klik **Terapkan Harga Aman** (dibulatkan ke atas kelipatan `Rp500`), panel **Bedah HPP & Gramasi**, serta North Star Metric *Margin Diselamatkan / Bulan*.
2. **Catat Kulakan AI 10 Detik (`src/app/kulakan.tsx`)**
   - **Suara Suroboyoan** (`Web Speech API` di Web, `expo-audio` di Android/iOS) dan **Foto Nota Kertas** (`expo-image-picker`).
   - Parser lokal **`SuroboyoanPasarNLP`** (`src/engine/suroboyoanNlp.ts`) yang memahami istilah/bilangan Jawa Timuran (`lombok`, `brambang`, `pitik`, `lengo`, `seprapat`, `rong`, `selawe ewu`) dan pasar Surabaya.
3. **Simulator Promo & Bundling Ojol (`src/app/simulator.tsx`)**
   - Simulasi potongan komisi berlapis + subsidi promo `0%–45%` + strategi subsidi silang wajib bundling minuman (**Es Sinom Segar** / **Es Teh Jumbo**).
4. **Radar Pasar Surabaya & Auto-Resep AI (`src/app/pasar.tsx`)**
   - Perbandingan harga bahan baku di Pasar **Keputran, Wonokromo, Soponyono, dan Pabean** diurutkan berdasarkan potensi penghematan tertinggi.
   - **Auto-Resep AI (1 Menit)** untuk membuat draf gramasi bahan & estimasi HPP dari daftar menu kuliner Surabaya.

## Identitas Visual (`DESIGN.md`)

- **Palet Warna:** Warm Alabaster (`#F7F6F2`), Crisp Paper (`#FFFFFF`), Soft Stone (`#FAF9F6`), Surabaya Deep Emerald (`#064E3B`), Fresh Jade (`#065F46`), Charcoal Ink (`#18181B`), Muted Zinc (`#52525B`).
- **Disiplin Angka:** `JetBrains Mono` / monospace dengan `tabular-nums` dan pemisah ribuan Indonesia (`Rp21.000`).
- **Logo & Maskot:** Emblem Suro–Boyo heraldic (`assets/images/labajaga-logo.png`) dan maskot kartun **Suro & Boyo** (`assets/images/suro-boyo-mascot.png`).

## Cara Menjalankan

```bash
# Jalankan versi Web
npx @expo/agent-cli dev --web

# Jalankan di Android / Expo Go
npx @expo/agent-cli dev --android
```

### Pemeriksaan Kode

```bash
npx @expo/agent-cli lint
npx @expo/agent-cli typecheck
npx expo export --platform web
```

### Backend AI Lokal (Opsional)

Aplikasi berjalan **100% offline (biaya API Rp0)** dengan parser lokal dan `AsyncStorage`. Jika ingin menghubungkan backend FastAPI (`Faster-Whisper` / `EasyOCR`), isi URL server di menu **Pengaturan Warung**.
