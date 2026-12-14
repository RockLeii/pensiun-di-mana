# Pensiun di Mana?

Kalkulator biaya pensiun dan angka FIRE untuk 514 kabupaten/kota di Indonesia. Versi Indonesia dari ide [wheretoretire.app](https://wheretoretire.app).

- Biaya hidup Indonesia: BPS, *Rata-rata Pengeluaran per Kapita Sebulan Makanan dan Bukan Makanan di Daerah Perkotaan dan Perdesaan Menurut Kabupaten/Kota*, Susenas Maret 2025 (`src/data/biaya-hidup-bps-2025.json`, link tabel per provinsi ada di file itu).
- Inflasi default: BPS, inflasi y-on-y November 2026 = 3,01%.
- Angka FIRE = biaya tahunan / safe withdrawal rate (default 4%).
- "Kapan gw bisa pensiun?": simulasi bulanan, saldo tumbuh sesuai return, target naik ikut inflasi.
- Pengali gaya hidup (hemat 80%, normal 100%, nyaman 150%) dan jumlah orang adalah asumsi aplikasi, bukan data BPS.

UI mengikuti [No Slop UI](https://github.com/LeoStehlik/no-slop-ui). Halaman `/tanpa-noslop.html` adalah contoh pembanding gaya "AI generik" dengan data yang sama (sengaja jelek, tidak ada di navigasi).

```
npm install
npm run dev       # lokal
npm test          # cek hitungan
npm run build     # output ke dist/
node scripts/verify.mjs <url> [folder-screenshot]   # cek overflow 360-1440px + screenshot (butuh Playwright)
```

Statis penuh (Vite + vanilla JS), tanpa backend, tanpa AI call. Deploy: Cloudflare Pages.

## Luar negeri (Asia, Amerika, Eropa)

- 64 negara (Asia 19 + Indonesia sebagai patokan, Amerika 18, Eropa 27), data level negara.
- Sumber: World Bank WDI (CC BY 4.0), NE.CON.PRVT.CD (belanja konsumsi rumah tangga & NPISH, US$ berlaku) dibagi SP.POP.TOTL, tahun terbaru per negara (mayoritas 2025). File: `src/data/luar-negeri-wb.json`.
- Kurs: referensi ECB 11 Des 2026, US$1 = Rp18.391 (kurs pasar, bukan PPP).
- Metode beda dari Susenas BPS (neraca nasional vs survei), jadi UI menandai sumbernya (BPS/WB) dan menampilkan Indonesia versi World Bank sebagai patokan.
