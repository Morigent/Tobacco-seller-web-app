---
name: "Sentosa Kanvas"
description: "Sistem desain minimalis profesional untuk pencatatan stok kanvas rokok per slop dan laporan penjualan sales lapangan."
---

## Overview

Sentosa Kanvas adalah aplikasi pencatatan distribusi rokok harian yang dirancang untuk ketepatan hitung dan kejelasan operasional. Antarmuka mengusung gaya **Minimalis Profesional** dengan latar hangat yang bersih, hierarki angka yang tegas untuk jumlah slop dan nilai rupiah, serta pemisahan peran yang jelas antara admin kantor (desktop) dan sales lapangan (mobile).

## Colors

Palet **Terracotta Ledger** memadukan terakota tua sebagai warna utama yang berwibawa dengan hijau teal untuk status selesai/terjual, di atas kanvas krem hangat yang nyaman dibaca sepanjang hari.

- **Primary:** Terakota tua (`#781F00`) untuk aksi utama, tombol simpan, dan penanda navigasi aktif.
- **Secondary:** Hijau teal (`#006A63`) untuk indikator stok terjual, setoran selesai, dan aksen sekunder.
- **Surfaces:** Kanvas krem hangat (`#FAF8F5`) dengan kartu putih bersih (`#FFFFFF`) agar tabel laporan dan formulir kalkulasi terbaca tanpa silau.
- **Status:** Hijau (`success`), kuning keemasan (`warning`), dan merah (`error`) hanya digunakan untuk status akun, sisa stok, dan validasi.

```yaml
colors:
  primary: "#781F00"
  on-primary: "#FFFFFF"
  primary-container: "#FFDBD1"
  on-primary-container: "#5F1600"
  secondary: "#006A63"
  on-secondary: "#FFFFFF"
  secondary-container: "#D2F4EF"
  on-secondary-container: "#004D47"
  tertiary: "#004172"
  on-tertiary: "#FFFFFF"
  surface: "#FAF8F5"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#F5F1EC"
  surface-container: "#EFE9E2"
  surface-container-high: "#E8E0D7"
  on-surface: "#241916"
  on-surface-variant: "#57423C"
  outline: "#8B716A"
  outline-variant: "#E2D9D0"
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#93000A"
```

## Typography

Sistem tipografi memadukan **Manrope** untuk judul dan angka KPI agar terasa modern dan kokoh, **Source Sans 3** untuk teks fungsional dan sel tabel yang padat, serta **JetBrains Mono** untuk kode sales, SKU, dan nominal rupiah tabular.

```yaml
typography:
  display-md:
    fontFamily: "Manrope"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-md-mobile:
    fontFamily: "Manrope"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Manrope"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Manrope"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Manrope"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Manrope"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Source Sans 3"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Source Sans 3"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Source Sans 3"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Source Sans 3"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Source Sans 3"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "JetBrains Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Tata letak desktop menggunakan struktur **Two-Column Workbench** dengan sidebar navigasi tetap di kiri (`240px`) dan area kerja utama di kanan. Halaman utama admin membagi ruang 60% untuk tabel laporan stok & penjualan di kiri, dan 40% untuk panel kalkulator input slop di kanan. Halaman mobile sales menggunakan tata letak satu kolom penuh (`390px`) dengan kartu ringkasan di atas dan tombol aksi utama yang mudah dijangkau ibu jari. Skala spasi berbasis kelipatan `8px` (`4px` untuk penyesuaian mikro).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Menggunakan pendekatan **Soft Minimal**: pemisahan hierarki dicapai lewat perbedaan warna permukaan (`surface` `#FAF8F5` ke `surface-container-lowest` `#FFFFFF`) dan bayangan ambient yang sangat tipis (`shadow-sm`), dipadukan dengan garis batas halus `outline-variant` (`1px`) hanya pada tabel data dan kolom input agar tetap rapi tanpa kesan berat.

## Shapes

Sudut membulat lembut untuk menjaga kesan modern dan ramah namun tetap presisi: `12px` untuk kartu dan panel, `8px` untuk tombol dan kolom input, serta `9999px` (pill) untuk lencana status.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Animasi singkat dan fungsional tanpa dekorasi berlebihan. Perubahan status tombol dan fokus input berlangsung cepat, sementara kemunculan panel atau modal melambat halus saat masuk.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Nada bicara:** Profesional, ringkas, dan lugas dalam Bahasa Indonesia. Hindari istilah pemasaran atau basa-basi.
- **Kapitalisasi:** Sentence case untuk judul halaman, label form, dan isi tabel; huruf kapital hanya di awal kalimat atau singkatan resmi (SKU, ID, Rp).
- **Terminologi konsisten:** Gunakan istilah baku di seluruh layar: `Slop` (1 slop = 10 bungkus), `Stok Dibawa`, `Terjual`, `Sisa Stok`, `Total Nilai (Rp)`, `Sales`, dan `Admin`.
- **Label tombol:** Gunakan kata kerja spesifik hasil aksi, seperti `Simpan Stok Slop`, `Daftarkan Akun Sales`, `Catat Penjualan`, dan `Masuk ke Sistem`.
- **Format angka & mata uang:** Gunakan pemisah ribuan titik untuk rupiah (`Rp 14.520.000`) dan `tabular-nums` pada seluruh kolom angka dan metrik.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
