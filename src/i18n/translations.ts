export type Locale = "id" | "en";

export type TranslationKey = keyof typeof translations.id;

const translations = {
  id: {
    // Navigation
    "nav.provinces": "Provinsi",
    "nav.national": "Nasional",
    "nav.changes": "Perubahan",
    "nav.locations": "Lokasi",
    "nav.map": "Peta",
    "nav.more": "Lainnya",
    "nav.home": "Beranda",
    "locale.switchToEnglish": "Ganti ke Bahasa Inggris",
    "locale.switchToIndonesian": "Ganti ke Bahasa Indonesia",

    // Layout
    "layout.skipToMain": "Lewati ke konten utama",
    "layout.mainNav": "Navigasi utama",
    "layout.breadcrumb": "Breadcrumb",
    "layout.mobileNav": "Navigasi mobile",

    // Province List Page
    "home.title": "Harga BBM Indonesia",
    "home.subtitle": "Data terbaru dari Pertamina",
    "home.provinceCount": "{count} Provinsi",
    "home.updated": "Diperbarui {time}",

    // Search
    "search.placeholder": "Cari provinsi...",
    "search.label": "Cari provinsi",
    "search.noResults": "Tidak ada provinsi yang cocok dengan pencarian.",
    "search.clearFilter": "Hapus filter",

    // Location directory
    "location.title": "Direktori Lokasi",
    "location.navOverview": "Ringkasan",
    "location.familyNavLabel": "Navigasi direktori lokasi",
    "location.subtitle":
      "SPBU, LPG, EV, dan Bright Store dari data MyPertamina",
    "location.heroLede":
      "Telusuri layanan energi di seluruh Indonesia lewat direktori teks. Setiap alamat bisa dibuka sebagai pencarian di Google Maps; tidak ada koordinat, jarak, atau pin yang dikarang.",
    "location.totalLocations": "{count} lokasi",
    "location.familyCount": "{count} kategori lokasi",
    "location.noCoordinates": "Tanpa koordinat",
    "location.exploreTitle": "Jelajahi direktori",
    "location.exploreHint": "Pilih kategori, lalu provinsi atau kota.",
    "location.family.spbu.blurb": "Stasiun pengisian bahan bakar",
    "location.family.lpg.blurb": "Agen dan outlet LPG NPSO",
    "location.family.ev.blurb": "SPKLU dan SPBKLU",
    "location.family.bright.blurb": "Bright Store dan Bright Cafe per kota",
    "location.family.spbu.unit": "stasiun",
    "location.family.lpg.unit": "outlet",
    "location.family.ev.unit": "stasiun",
    "location.family.bright.unit": "outlet",
    "location.partitionCity": "per kota",
    "location.partitionProvince": "per provinsi",
    "location.provinceCount": "{count} provinsi",
    "location.validationTitle": "Validasi silang data lokasi",
    "location.validationOk": "Semua cocok",
    "location.validationCheck": "Perlu diperiksa",
    "location.excluded": "{count} tak teratribusi",
    "location.noteTitle": "Cara membaca",
    "location.noteNoMap":
      "Tidak ada latitude/longitude di data. Tautan Maps adalah pencarian alamat, bukan pin terverifikasi.",
    "location.noteAddress":
      "Alamat adalah tautan tindakan. Tombol Detail membuka lembar lokasi untuk menyalin alamat, membuka rute, atau membagikan tautan.",
    "location.noteSource":
      "Data lokasi berasal dari feed MyPertamina. Harga BBM tetap dibaca dari snapshot v1 yang sudah berjalan.",
    "location.viewFuelPrices": "Lihat harga BBM",
    "location.noAddress": "Tanpa alamat",
    "location.mapsTitle":
      "Pencarian alamat di Google Maps, bukan pin terverifikasi",
    "location.mapsAction": "Cari di Maps",
    "location.addressUnavailable": "Alamat tidak tersedia",
    "location.detailAria": "Detail — {name}",
    "location.openDetail": "Detail",
    "location.city": "Kota",
    "location.province": "Provinsi",
    "location.type": "Jenis",
    "location.id": "ID",
    "location.status": "Status",
    "location.notAvailable": "Tidak ada",
    "location.sheetKicker": "Lembar lokasi · {kind}",
    "location.closeSheet": "Tutup lembar lokasi",
    "location.sheetLede":
      "Alamat lengkap dari rekaman. Pencarian Maps adalah handoff teks, bukan pin terverifikasi.",
    "location.sheetAddressMissing": "Alamat tidak tersedia di rekaman ini.",
    "location.route": "Buka rute",
    "location.copyAddress": "Salin alamat",
    "location.share": "Bagikan lokasi",
    "location.addressCopied": "Alamat disalin.",
    "location.addressCopyFailed": "Tidak dapat menyalin alamat.",
    "location.linkCopied": "Tautan lokasi disalin.",
    "location.linkCopyFailed": "Tidak dapat menyalin tautan lokasi.",
    "location.sheetSource":
      "Sumber: {source} · Rute dan pencarian dibuka di Google Maps; tidak ada jarak atau titik awal yang dihitung di sini.",
    "location.noteEv":
      "Status fasilitas diambil dari flag isSPKLU/isSPBKLU. Nama merek hanya tersedia untuk sebagian stasiun.",
    "location.noteBright":
      "Data sumber Bright tidak memuat provinsi; lokasi dikelompokkan per kota.",
    "location.searchRecords": "Cari lokasi",
    "location.searchRecordsPlaceholder": "Cari nama, nomor, atau alamat...",
    "location.clearSearch": "Hapus pencarian",
    "location.filterAddress": "Alamat",
    "location.addressAll": "Semua alamat",
    "location.addressWith": "Ada alamat",
    "location.addressWithout": "Tanpa alamat",
    "location.sort": "Urutkan",
    "location.sortName": "Nama",
    "location.sortCity": "Kota",
    "location.sortAddress": "Alamat",
    "location.showing": "Menampilkan {from}–{to} dari {total} lokasi",
    "location.page": "Halaman {page} dari {total}",
    "location.noResults": "Tidak ada lokasi yang cocok.",
    "location.clearFilters": "Hapus filter",
    "location.prev": "Sebelumnya",
    "location.next": "Berikutnya",
    "location.notFoundTitle": "Lokasi tidak ditemukan",
    "location.notFoundDesc": "Data lokasi untuk halaman ini tidak tersedia.",
    "location.backToDirectory": "Kembali ke direktori",
    "location.breadcrumbLabel": "Breadcrumb direktori lokasi",
    "location.directoryKicker": "Direktori lokasi",
    "location.familyTotal": "{count} {unit}",
    "location.pickGrouping": "Pilih {noun}",
    "location.cityWord": "kota",
    "location.provinceWord": "provinsi",
    "location.searchFamily": "Cari provinsi atau kota...",
    "location.sortCount": "Jumlah",
    "location.itemCount": "{count} {unit}",
    "location.spbuMeta": "Kota {cities}",
    "location.lpgMeta": "Agen {agents} · Outlet {outlets}",
    "location.evMeta": "SPKLU {spklu} · SPBKLU {spbklu}",
    "location.brightMeta": "Toko {stores} · Kafe {cafes}",
    "location.directoryNote":
      "Direktori ini berbasis teks. Data sumber tidak memiliki koordinat, jadi tidak ada peta atau perkiraan jarak.",

    "location.spbuProvinceKicker": "Direktori SPBU",
    "location.spbuProvinceLede":
      "{count} SPBU tersebar di {cities} kota/kabupaten.",
    "location.cityCount": "{count} kota",
    "location.priceTitle": "Harga BBM di {province}",
    "location.cityTitle": "Kota & kabupaten",
    "location.cityHint": "Pilih kota untuk melihat daftar SPBU.",
    "location.searchCities": "Cari kota...",
    "location.spbuProvinceNote":
      "Daftar SPBU berasal dari feed MyPertamina. Alamat tidak selalu tersedia; baris tanpa alamat tetap ditampilkan.",
    "location.metaDescription":
      "Direktori {family} di {place} dari data MyPertamina.",
    "location.spbuMetaDescription":
      "Daftar SPBU di {province} dari data MyPertamina.",
    "location.back": "Kembali",
    "location.recordsNote":
      "Klik alamat untuk mencari di Google Maps, atau buka Detail untuk menyalin alamat, membuka rute, dan membagikan tautan lokasi.",
    "location.backToFamily": "Kembali ke {family}",
    "location.backToProvince": "Kembali ke {province}",
    "location.unitOutlet": "outlet",
    "location.unitOutletOne": "outlet",
    "location.unitLocation": "lokasi",
    "location.unitLocationOne": "lokasi",
    "location.unitStation": "stasiun",
    "location.unitStationOne": "stasiun",
    "location.agentOutlet": "Agen {agents} · Outlet {outlets}",
    "location.evBreakdown": "SPKLU {spklu} · SPBKLU {spbklu}",
    "location.brightBreakdown": "Toko {stores} · Kafe {cafes}",
    "location.spbuCityLede": "{count} SPBU di {city}, {province}.",
    "location.lpgLede": "{count} agen/outlet LPG di {province}.",
    "location.evLede": "{count} stasiun EV di {province}.",
    "location.brightLede": "{count} outlet Bright di {city}.",

    // Province Detail
    "detail.updated": "Diperbarui {time}",
    "detail.productCount": "{count} produk",
    "detail.lede": "Harga resmi Pertamina untuk {count} produk di {province}.",
    "detail.noData": "Tidak ada data harga untuk provinsi ini",
    "detail.breadcrumb": "Provinsi",

    // National Page
    "national.title": "Perbandingan Nasional",
    "national.lede":
      "Bandingkan harga satu produk BBM di seluruh provinsi, tandai provinsi untuk perbandingan berdampingan, dan ekspor hasilnya.",
    "national.matrixLink": "Lihat matriks harga",
    "national.provinceCount": "{count} provinsi",
    "national.updated": "Diperbarui {time}",
    "national.selectProduct": "Pilih produk BBM",
    "national.products": "Produk BBM",
    "national.pricePerProvince": "Harga {product} per provinsi",
    "national.cheapest": "Termurah",
    "national.mostExpensive": "Termahal",
    "national.cheapestPrice": "Termurah: {price}",
    "national.mostExpensivePrice": "Termahal: {price}",
    "national.sortDesc": "Urutkan mahal ke murah",
    "national.sortAsc": "Urutkan murah ke mahal",
    "national.groupByRegion": "Kelompokkan per pulau",
    "national.averagePrice": "Rata-rata: {price}",
    "national.filterAll": "Semua",
    "national.filterAvailable": "Tersedia",
    "national.filterUnavailable": "Tidak Tersedia",
    "national.compareTitle": "Bandingkan provinsi",
    "national.compareCount": "{count} dipilih, maksimum {max}",
    "national.compareShareText": "Lihat perbandingan harga BBM ini",
    "national.exportComparison": "Ekspor CSV",
    "national.clearComparison": "Hapus pilihan",
    "national.minimum": "Minimum",
    "national.maximum": "Maksimum",
    "national.average": "Rata-rata",
    "national.spread": "Rentang",
    "national.csvProvince": "Provinsi",
    "national.csvPrice": "Harga",
    "national.csvDifference": "Selisih dari rata-rata",
    "national.csvPercent": "Selisih persen",

    // Price / Availability
    "price.available": "Tersedia",
    "price.unavailable": "Tidak Tersedia",
    "price.unknown": "Tidak Diketahui",
    "price.unavailable_short": "Tidak Tersedia",

    // Theme
    "theme.switchToDark": "Ganti ke mode gelap",
    "theme.switchToLight": "Ganti ke mode terang",

    // Refresh
    "refresh.label": "Perbarui data",

    // Share
    "share.label": "Bagikan",
    "share.copied": "Disalin",
    "share.linkCopied": "Link disalin",
    "share.copyFailed": "Gagal menyalin",
    "share.copyLinkFailed": "Gagal menyalin link",
    "share.title": "Harga BBM {province}",
    "share.text": "Lihat harga BBM terbaru di {province}",

    // Error
    "error.title": "Terjadi Kesalahan",
    "error.retry": "Coba Lagi",
    "error.retryLater": "Coba lagi nanti",
    "error.loadFailed": "Gagal memuat data",
    "error.appProblem": "Aplikasi mengalami masalah",
    "error.unexpected":
      "Terjadi kesalahan tak terduga. Muat ulang halaman untuk melanjutkan.",
    "error.reload": "Muat Ulang",
    "error.loadHistory": "Gagal memuat riwayat harga",
    "error.timeout": "Permintaan terlalu lama. Coba lagi.",
    "error.network":
      "Koneksi bermasalah. Periksa jaringan Anda lalu coba lagi.",
    "error.invalidData": "Data yang diterima tidak dapat digunakan.",
    "error.invalidInput": "Permintaan tidak valid.",
    "error.notFound": "Data yang diminta tidak ditemukan.",
    "changes.partial": "Sebagian riwayat tidak tersedia ({count} provinsi).",

    // Stale / Warning
    "stale.lastUpdated": "Data terakhir diperbarui {time}",
    "stale.warning":
      "Data mungkin sudah tidak terbaru. Periksa koneksi internet Anda.",
    "stale.retry": "Coba lagi",
    "freshness.fresh": "Data berhasil diperbarui dari sumber",
    "freshness.fallback": "Menampilkan snapshot sebelumnya dari {time}",
    "freshness.unknownTime": "waktu yang tidak diketahui",

    // Loading
    "loading.provinceList": "Memuat daftar provinsi",
    "loading.data": "Memuat data...",

    // Empty
    "empty.noResults": "Tidak ada data",

    // Not Found
    "notFound.title": "Halaman Tidak Ditemukan",
    "notFound.heading": "Halaman tidak ditemukan",
    "notFound.description":
      "Halaman yang Anda cari tidak tersedia atau sudah dipindahkan.",
    "notFound.backHome": "Kembali ke Beranda",
    "notFound.provinceTitle": "Provinsi tidak ditemukan",
    "notFound.provinceDesc": "Data untuk provinsi ini tidak tersedia.",
    "notFound.backToList": "Kembali ke daftar provinsi",

    // History
    "history.title": "Riwayat Harga",
    "history.timeRange": "Rentang waktu",
    "history.selectProduct": "Pilih produk",
    "history.notAvailable": "Riwayat harga belum tersedia",
    "history.notAvailableDesc":
      "Data riwayat mulai terkumpul sejak fitur ini aktif dan akan bertambah setiap kali harga berubah.",
    "history.1month": "1 Bulan",
    "history.3months": "3 Bulan",
    "history.1year": "1 Tahun",
    "history.all": "Semua",
    "history.dataPoints": "{count} titik perubahan",
    "history.singlePoint": "1 titik — harga belum berubah",
    "history.startPrice": "Harga awal",
    "history.endPrice": "Harga terakhir",
    "history.export": "Unduh CSV",
    "history.showTable": "Tampilkan data dalam tabel",
    "history.hideTable": "Sembunyikan tabel",
    "history.date": "Tanggal",
    "history.price": "Harga",
    "history.change": "Perubahan",

    // Changes feed
    "changes.title": "Riwayat Perubahan Harga",
    "changes.lede":
      "Setiap perubahan harga yang tercatat, dari penyimpanan berbasis perubahan — satu titik per revisi, bukan per sinkronisasi.",
    "changes.totalChanges": "{count} perubahan",
    "changes.dateRange": "Rentang waktu",
    "changes.7days": "7 Hari",
    "changes.30days": "30 Hari",
    "changes.allTime": "Semua",
    "changes.searchProvince": "Cari provinsi...",
    "changes.empty": "Belum ada perubahan harga yang tercatat",

    // Footer
    "footer.description":
      "Data harga BBM bersumber dari MyPertamina dan diperbarui otomatis setiap 6 jam. Proyek open-source independen, tidak berafiliasi dengan PT Pertamina.",
    "footer.viewGithub": "Lihat di GitHub",
    "footer.dataSource": "Sumber data: MyPertamina \u00b7 API publik gratis",

    // Stats
    "stats.provinces": "{count} Provinsi",
    "stats.provinceCount": "{count} provinsi",

    // Data change announcer
    "announce.provinceUpdated": "Data harga {province} telah diperbarui",
    "announce.nationalUpdated": "Data diperbarui. {count} provinsi tersedia.",

    // Chart
    "chart.noChanges": "Tidak ada perubahan harga pada rentang ini.",
    "chart.ariaLabel":
      "Grafik riwayat harga {product}. {count} titik perubahan, dari {min} hingga {max}.",
    "chart.latestPrice": "Harga terkini: {price}",

    // Province navigation
    "nav.prevProvince": "Provinsi sebelumnya: {name}",
    "nav.nextProvince": "Provinsi berikutnya: {name}",
    "nav.provinceCounter": "{current} / {total}",

    // Bookmarks
    "bookmark.save": "Simpan provinsi",
    "bookmark.remove": "Hapus dari simpanan",
    "bookmark.section": "Provinsi Tersimpan",
    "bookmark.clearAll": "Hapus semua",
    "bookmark.clearConfirm": "Hapus semua provinsi tersimpan?",
    "bookmark.count": "{count} tersimpan",
    "bookmark.shareLabel": "Bagikan tersimpan",

    // Prototype overview, matrix, and page headers
    "nav.overview": "Ringkasan",
    "nav.prices": "Harga",
    "layout.brandSub": "Harga & Lokasi",
    "overview.title": "Pertamindex — harga & lokasi",
    "overview.metaTitle": "Harga & lokasi",
    "overview.lede":
      "Produk yang sudah berjalan (harga BBM per provinsi + riwayat perubahan) berdampingan dengan perluasan baru: direktori SPBU, agen/outlet LPG, stasiun EV, dan Bright Store — semuanya dari feed MyPertamina yang sama.",
    "overview.productsPill": "{count} produk BBM",
    "overview.outletsPill": "{count} outlet",
    "overview.validationOkPill": "4/4 validasi silang cocok",
    "overview.validationWarnPill": "validasi perlu diperiksa",
    "overview.noMapPill": "Tanpa koordinat — direktori teks",
    "overview.runningTitle": "Produk yang sudah berjalan",
    "overview.runningHint": "data harga dari v1/ yang sudah dipublikasikan",
    "overview.expansionTitle": "Perluasan: direktori lokasi",
    "overview.expansionHint": "klik untuk menelusuri per provinsi",
    "overview.validationTitle": "Validasi silang data lokasi",
    "overview.validationHint":
      "dibandingkan dengan endpoint statistik MyPertamina",
    "overview.validationAllOk": "Semua cocok",
    "overview.validationMismatch": "Ada selisih",
    "overview.validationSource": "Sumber: {source}",
    "overview.noteTitle": "Catatan desain",
    "overview.noteFuel":
      "Harga BBM tidak diubah — halaman baru membaca snapshot v1/ yang sama dengan situs produksi.",
    "overview.notePartition":
      "SPBU dipartisi per kota; LPG, EV, dan Bright dipartisi per provinsi karena jumlahnya lebih kecil.",
    "overview.noteProvince":
      "Label provinsi dinormalisasi lewat peta alias; baris agregat seperti “Sumbagut (Aceh & Sumut)” dibuang, bukan ditebak.",
    "overview.noteNoMap":
      "Tidak ada fitur peta: seluruh dataset tidak memiliki latitude/longitude.",
    "overview.fuelCardTitle": "Harga BBM",
    "overview.fuelCardUnit": "matriks {products} produk × {provinces} provinsi",
    "overview.historyCardTitle": "Riwayat Harga",
    "overview.historyCardUnit": "perubahan per produk",
    "overview.statOutlets": "Total outlet",
    "overview.statProductsFoot": "produk × {count} provinsi",
    "overview.statHistoryFoot": "perubahan tercatat",
    "overview.runningTag": "sudah berjalan",
    "overview.provinceLink": "Lihat daftar provinsi",
    "matrix.title": "Harga BBM Indonesia",
    "matrix.lede":
      "Harga resmi Pertamina per provinsi untuk {count} produk. Ini adalah API yang sudah berjalan — bukan bagian dari perluasan direktori lokasi.",
    "matrix.provincesPill": "{count} provinsi",
    "matrix.productsPill": "{count} produk",
    "matrix.coverageTitle": "Cakupan produk",
    "matrix.coverageHint": "provinsi yang punya harga untuk produk tersebut",
    "matrix.coverageNote":
      "Produk dengan cakupan rendah bukan berarti data hilang — produk tersebut memang tidak dijual di semua provinsi.",
    "matrix.matrixTitle": "Matriks harga",
    "matrix.matrixHint": "klik nama provinsi untuk detail",
    "matrix.sourcePill": "Sumber: {status}",
    "matrix.pertaminaPill": "Harga berlaku sejak: {date}",
    "matrix.checkedPill": "Terakhir diperiksa: {date}",
    "matrix.sourceNoteTitle": "Status sumber: {status}",
    "matrix.sourceNote":
      "Snapshot ini masih {status}. Harga berlaku sejak {pertamina}; data diperiksa {synced}.",
    "matrix.compareLink": "Bandingkan provinsi",
    "matrix.provinceIndexLink": "Cari provinsi",
    "matrix.empty": "Data harga tidak ditemukan.",
    "matrix.notSold": "Tidak dijual di sini",
    "matrix.unknown": "Tidak diketahui",
    "provinceList.title": "Harga BBM per provinsi",
    "provinceList.lede":
      "Pilih provinsi untuk melihat seluruh produk, riwayat perubahan, dan tautan ke direktori SPBU.",
    "provinceList.crumb": "Provinsi",
    "provinceList.productsPill": "{count} produk",
    "provinceList.updatedPill": "Diperbarui {time}",
    "detail.spbuLink": "Lihat SPBU di provinsi ini",
    "detail.noteTitle": "Hubungan dengan direktori lokasi",
    "detail.noteBody":
      "Halaman ini adalah produk lama. Tautan “Lihat SPBU” menunjukkan nilai tambah perluasan: harga per provinsi kini bisa ditelusuri sampai daftar stasiun di kota Anda.",
    "changes.allProducts": "Semua produk",
    "changes.totalPill": "{count} perubahan",
    "changes.provincesPill": "{count} provinsi",
    "changes.downPill": "{count} turun",
    "changes.upPill": "{count} naik",
    "changes.searchPlaceholder": "Cari produk atau provinsi...",
    "changes.noteTitle": "Cara membaca",
    "changes.noteBody":
      "Harga BBM Pertamina bersifat step function: datar berhari-hari, lalu berubah. Karena itu hanya perubahan yang disimpan, sehingga grafik tetap bermakna.",
    "price.notSoldHere": "Tidak dijual di sini",

    // Price unavailable label
    "price.unavailableLabel": "Tidak Tersedia",
  },
  en: {
    // Navigation
    "nav.provinces": "Provinces",
    "nav.national": "National",
    "nav.changes": "Changes",
    "nav.locations": "Locations",
    "nav.map": "Map",
    "nav.more": "More",
    "nav.home": "Home",
    "locale.switchToEnglish": "Switch to English",
    "locale.switchToIndonesian": "Switch to Indonesian",

    // Layout
    "layout.skipToMain": "Skip to main content",
    "layout.mainNav": "Main navigation",
    "layout.breadcrumb": "Breadcrumb",
    "layout.mobileNav": "Mobile navigation",

    // Province List Page
    "home.title": "Indonesian Fuel Prices",
    "home.subtitle": "Latest data from Pertamina",
    "home.provinceCount": "{count} Provinces",
    "home.updated": "Updated {time}",

    // Search
    "search.placeholder": "Search province...",
    "search.label": "Search province",
    "search.noResults": "No provinces match your search.",
    "search.clearFilter": "Clear filter",

    // Location directory
    "location.title": "Location Directory",
    "location.navOverview": "Overview",
    "location.familyNavLabel": "Location directory navigation",
    "location.subtitle": "SPBU, LPG, EV, and Bright Store from MyPertamina",
    "location.heroLede":
      "Browse energy services across Indonesia through a text directory. Every address can be opened as a Google Maps search; there are no coordinates, distances, or invented pins.",
    "location.totalLocations": "{count} locations",
    "location.familyCount": "{count} location categories",
    "location.noCoordinates": "No coordinates",
    "location.exploreTitle": "Explore the directory",
    "location.exploreHint": "Pick a category, then a province or city.",
    "location.family.spbu.blurb": "Fuel filling stations",
    "location.family.lpg.blurb": "LPG NPSO agents and outlets",
    "location.family.ev.blurb": "SPKLU and SPBKLU",
    "location.family.bright.blurb": "Bright Store and Bright Cafe by city",
    "location.family.spbu.unit": "stations",
    "location.family.lpg.unit": "outlets",
    "location.family.ev.unit": "stations",
    "location.family.bright.unit": "outlets",
    "location.partitionCity": "by city",
    "location.partitionProvince": "by province",
    "location.provinceCount": "{count} provinces",
    "location.validationTitle": "Location data cross-check",
    "location.validationOk": "All match",
    "location.validationCheck": "Needs review",
    "location.excluded": "{count} unattributed",
    "location.noteTitle": "How to read this",
    "location.noteNoMap":
      "There is no latitude/longitude in the data. Maps links are address searches, not verified pins.",
    "location.noteAddress":
      "The address is the action. Detail opens the location sheet to copy the address, open a route, or share the record.",
    "location.noteSource":
      "Location data comes from MyPertamina feeds. Fuel prices still come from the existing v1 snapshot.",
    "location.viewFuelPrices": "View fuel prices",
    "location.noAddress": "No address",
    "location.mapsTitle": "Google Maps address search, not a verified pin",
    "location.mapsAction": "Search Maps",
    "location.addressUnavailable": "Address unavailable",
    "location.detailAria": "Detail — {name}",
    "location.openDetail": "Detail",
    "location.city": "City",
    "location.province": "Province",
    "location.type": "Type",
    "location.id": "ID",
    "location.status": "Status",
    "location.notAvailable": "Not available",
    "location.sheetKicker": "Location sheet · {kind}",
    "location.closeSheet": "Close location sheet",
    "location.sheetLede":
      "The full address from the record. Maps search is a text handoff, not a verified pin.",
    "location.sheetAddressMissing": "No address in this record.",
    "location.route": "Open route",
    "location.copyAddress": "Copy address",
    "location.share": "Share location",
    "location.addressCopied": "Address copied.",
    "location.addressCopyFailed": "Could not copy the address.",
    "location.linkCopied": "Location link copied.",
    "location.linkCopyFailed": "Could not copy the location link.",
    "location.sheetSource":
      "Source: {source} · Routes and searches open in Google Maps; no distance or starting point is calculated here.",
    "location.noteEv":
      "Facility status comes from the isSPKLU/isSPBKLU flags. Brand names are only available for some stations.",
    "location.noteBright":
      "The Bright source data has no province; locations are grouped by city.",
    "location.searchRecords": "Search locations",
    "location.searchRecordsPlaceholder": "Search name, number, or address...",
    "location.clearSearch": "Clear search",
    "location.filterAddress": "Address",
    "location.addressAll": "All addresses",
    "location.addressWith": "Has address",
    "location.addressWithout": "No address",
    "location.sort": "Sort",
    "location.sortName": "Name",
    "location.sortCity": "City",
    "location.sortAddress": "Address",
    "location.showing": "Showing {from}–{to} of {total} locations",
    "location.page": "Page {page} of {total}",
    "location.noResults": "No matching locations.",
    "location.clearFilters": "Clear filters",
    "location.prev": "Previous",
    "location.next": "Next",
    "location.notFoundTitle": "Location not found",
    "location.notFoundDesc": "Location data for this page is unavailable.",
    "location.backToDirectory": "Back to directory",
    "location.breadcrumbLabel": "Location directory breadcrumb",
    "location.directoryKicker": "Location directory",
    "location.familyTotal": "{count} {unit}",
    "location.pickGrouping": "Choose a {noun}",
    "location.cityWord": "city",
    "location.provinceWord": "province",
    "location.searchFamily": "Search province or city...",
    "location.sortCount": "Count",
    "location.itemCount": "{count} {unit}",
    "location.spbuMeta": "Cities {cities}",
    "location.lpgMeta": "Agent {agents} · Outlet {outlets}",
    "location.evMeta": "SPKLU {spklu} · SPBKLU {spbklu}",
    "location.brightMeta": "Store {stores} · Cafe {cafes}",
    "location.directoryNote":
      "This directory is text-first. The source data has no coordinates, so there is no map or distance estimate.",

    "location.spbuProvinceKicker": "SPBU directory",
    "location.spbuProvinceLede":
      "{count} SPBU across {cities} cities/regencies.",
    "location.cityCount": "{count} cities",
    "location.priceTitle": "Fuel prices in {province}",
    "location.cityTitle": "Cities & regencies",
    "location.cityHint": "Pick a city to see its SPBU list.",
    "location.searchCities": "Search cities...",
    "location.spbuProvinceNote":
      "The SPBU list comes from MyPertamina feeds. Addresses are not always available; rows without an address remain visible.",
    "location.metaDescription":
      "Directory of {family} in {place} from MyPertamina data.",
    "location.spbuMetaDescription":
      "SPBU list in {province} from MyPertamina data.",
    "location.back": "Back",
    "location.recordsNote":
      "Click an address to search Google Maps, or open Detail to copy the address, open a route, and share the location link.",
    "location.backToFamily": "Back to {family}",
    "location.backToProvince": "Back to {province}",
    "location.unitOutlet": "outlets",
    "location.unitOutletOne": "outlet",
    "location.unitLocation": "locations",
    "location.unitLocationOne": "location",
    "location.unitStation": "stations",
    "location.unitStationOne": "station",
    "location.agentOutlet": "Agent {agents} · Outlet {outlets}",
    "location.evBreakdown": "SPKLU {spklu} · SPBKLU {spbklu}",
    "location.brightBreakdown": "Store {stores} · Cafe {cafes}",
    "location.spbuCityLede": "{count} SPBU in {city}, {province}.",
    "location.lpgLede": "{count} LPG agents/outlets in {province}.",
    "location.evLede": "{count} EV stations in {province}.",
    "location.brightLede": "{count} Bright outlets in {city}.",

    // Province Detail
    "detail.updated": "Updated {time}",
    "detail.productCount": "{count} products",
    "detail.lede":
      "Official Pertamina prices for {count} products in {province}.",
    "detail.noData": "No price data available for this province",
    "detail.breadcrumb": "Provinces",

    // National Page
    "national.title": "National Comparison",
    "national.lede":
      "Compare one fuel product across every province, mark provinces for a side-by-side comparison, and export the result.",
    "national.matrixLink": "View price matrix",
    "national.provinceCount": "{count} provinces",
    "national.updated": "Updated {time}",
    "national.selectProduct": "Select fuel product",
    "national.products": "Fuel Products",
    "national.pricePerProvince": "{product} price per province",
    "national.cheapest": "Cheapest",
    "national.mostExpensive": "Most Expensive",
    "national.cheapestPrice": "Cheapest: {price}",
    "national.mostExpensivePrice": "Most Expensive: {price}",
    "national.sortDesc": "Sort expensive to cheap",
    "national.sortAsc": "Sort cheap to expensive",
    "national.groupByRegion": "Group by island",
    "national.averagePrice": "Average: {price}",
    "national.filterAll": "All",
    "national.filterAvailable": "Available",
    "national.filterUnavailable": "Unavailable",
    "national.compareTitle": "Compare provinces",
    "national.compareCount": "{count} selected, maximum {max}",
    "national.compareShareText": "View this fuel price comparison",
    "national.exportComparison": "Export CSV",
    "national.clearComparison": "Clear selection",
    "national.minimum": "Minimum",
    "national.maximum": "Maximum",
    "national.average": "Average",
    "national.spread": "Spread",
    "national.csvProvince": "Province",
    "national.csvPrice": "Price",
    "national.csvDifference": "Difference from average",
    "national.csvPercent": "Percentage difference",

    // Price / Availability
    "price.available": "Available",
    "price.unavailable": "Unavailable",
    "price.unknown": "Unknown",
    "price.unavailable_short": "Unavailable",

    // Theme
    "theme.switchToDark": "Switch to dark mode",
    "theme.switchToLight": "Switch to light mode",

    // Refresh
    "refresh.label": "Refresh data",

    // Share
    "share.label": "Share",
    "share.copied": "Copied",
    "share.linkCopied": "Link copied",
    "share.copyFailed": "Copy failed",
    "share.copyLinkFailed": "Failed to copy link",
    "share.title": "Fuel Prices in {province}",
    "share.text": "See latest fuel prices in {province}",

    // Error
    "error.title": "An Error Occurred",
    "error.retry": "Try Again",
    "error.retryLater": "Try again later",
    "error.loadFailed": "Failed to load data",
    "error.appProblem": "Application encountered a problem",
    "error.unexpected":
      "An unexpected error occurred. Reload the page to continue.",
    "error.reload": "Reload",
    "error.loadHistory": "Failed to load price history",
    "error.timeout": "The request took too long. Try again.",
    "error.network":
      "There is a connection problem. Check your network and try again.",
    "error.invalidData": "The received data could not be used.",
    "error.invalidInput": "The request is invalid.",
    "error.notFound": "The requested data was not found.",
    "changes.partial": "Some history is unavailable ({count} provinces).",

    // Stale / Warning
    "stale.lastUpdated": "Data last updated {time}",
    "stale.warning": "Data may be outdated. Check your internet connection.",
    "stale.retry": "Retry",
    "freshness.fresh": "Data was refreshed from the source",
    "freshness.fallback": "Showing the previous snapshot from {time}",
    "freshness.unknownTime": "an unknown time",

    // Loading
    "loading.provinceList": "Loading province list",
    "loading.data": "Loading data...",

    // Empty
    "empty.noResults": "No data",

    // Not Found
    "notFound.title": "Page Not Found",
    "notFound.heading": "Page not found",
    "notFound.description":
      "The page you are looking for is not available or has been moved.",
    "notFound.backHome": "Back to Home",
    "notFound.provinceTitle": "Province not found",
    "notFound.provinceDesc": "Data for this province is not available.",
    "notFound.backToList": "Back to province list",

    // History
    "history.title": "Price History",
    "history.timeRange": "Time range",
    "history.selectProduct": "Select product",
    "history.notAvailable": "Price history not yet available",
    "history.notAvailableDesc":
      "History data has been collected since this feature was activated and will grow each time prices change.",
    "history.1month": "1 Month",
    "history.3months": "3 Months",
    "history.1year": "1 Year",
    "history.all": "All",
    "history.dataPoints": "{count} data points",
    "history.singlePoint": "1 data point — price hasn't changed",
    "history.startPrice": "Start price",
    "history.endPrice": "End price",
    "history.export": "Download CSV",
    "history.showTable": "Show data in table",
    "history.hideTable": "Hide table",
    "history.date": "Date",
    "history.price": "Price",
    "history.change": "Change",

    // Changes feed
    "changes.title": "Price Change History",
    "changes.lede":
      "Every recorded price change, from change-based storage — one point per revision, not per sync.",
    "changes.totalChanges": "{count} changes",
    "changes.dateRange": "Date range",
    "changes.7days": "7 Days",
    "changes.30days": "30 Days",
    "changes.allTime": "All",
    "changes.searchProvince": "Search province...",
    "changes.empty": "No price changes recorded yet",

    // Footer
    "footer.description":
      "Fuel price data sourced from MyPertamina and updated automatically every 6 hours. An independent open-source project, not affiliated with PT Pertamina.",
    "footer.viewGithub": "View on GitHub",
    "footer.dataSource": "Data source: MyPertamina \u00b7 Free public API",

    // Stats
    "stats.provinces": "{count} Provinces",
    "stats.provinceCount": "{count} provinces",

    // Data change announcer
    "announce.provinceUpdated": "{province} price data has been updated",
    "announce.nationalUpdated": "Data updated. {count} provinces available.",

    // Chart
    "chart.noChanges": "No price changes in this range.",
    "chart.ariaLabel":
      "Price history chart for {product}. {count} data points, from {min} to {max}.",
    "chart.latestPrice": "Latest price: {price}",

    // Province navigation
    "nav.prevProvince": "Previous province: {name}",
    "nav.nextProvince": "Next province: {name}",
    "nav.provinceCounter": "{current} / {total}",

    // Bookmarks
    "bookmark.save": "Save province",
    "bookmark.remove": "Remove from saved",
    "bookmark.section": "Saved Provinces",
    "bookmark.clearAll": "Clear all",
    "bookmark.clearConfirm": "Remove all saved provinces?",
    "bookmark.count": "{count} saved",
    "bookmark.shareLabel": "Share saved",

    // Prototype overview, matrix, and page headers
    "nav.overview": "Overview",
    "nav.prices": "Prices",
    "layout.brandSub": "Prices & Locations",
    "overview.title": "Pertamindex — prices & locations",
    "overview.metaTitle": "Prices & locations",
    "overview.lede":
      "The running product (province fuel prices + change history) sits beside the new expansion: SPBU stations, LPG agents/outlets, EV charging, and Bright Store — all from the same MyPertamina feed.",
    "overview.productsPill": "{count} fuel products",
    "overview.outletsPill": "{count} outlets",
    "overview.validationOkPill": "4/4 cross-checks match",
    "overview.validationWarnPill": "validation needs review",
    "overview.noMapPill": "No coordinates — text directory",
    "overview.runningTitle": "Running product",
    "overview.runningHint": "price data from the published v1/ snapshot",
    "overview.expansionTitle": "Expansion: location directory",
    "overview.expansionHint": "click to browse by province",
    "overview.validationTitle": "Location data cross-check",
    "overview.validationHint": "compared with MyPertamina statistics endpoints",
    "overview.validationAllOk": "Everything matches",
    "overview.validationMismatch": "Differences found",
    "overview.validationSource": "Source: {source}",
    "overview.noteTitle": "Design notes",
    "overview.noteFuel":
      "Fuel prices are unchanged — the new pages read the same v1/ snapshot as the production site.",
    "overview.notePartition":
      "SPBU is partitioned per city; LPG, EV, and Bright per province because they are smaller.",
    "overview.noteProvince":
      "Province labels are normalised through an alias map; aggregate rows such as “Sumbagut (Aceh & Sumut)” are dropped, never guessed.",
    "overview.noteNoMap":
      "No map feature: the entire dataset has no latitude/longitude.",
    "overview.fuelCardTitle": "Fuel Prices",
    "overview.fuelCardUnit":
      "matrix of {products} products × {provinces} provinces",
    "overview.historyCardTitle": "Price History",
    "overview.historyCardUnit": "change per product",
    "overview.statOutlets": "Total outlets",
    "overview.statProductsFoot": "products × {count} provinces",
    "overview.statHistoryFoot": "recorded changes",
    "overview.runningTag": "running",
    "overview.provinceLink": "View province list",
    "matrix.title": "Indonesian Fuel Prices",
    "matrix.lede":
      "Official Pertamina prices per province for {count} products. This is the API that is already running — not part of the location-directory expansion.",
    "matrix.provincesPill": "{count} provinces",
    "matrix.productsPill": "{count} products",
    "matrix.coverageTitle": "Product coverage",
    "matrix.coverageHint": "provinces that have a price for each product",
    "matrix.coverageNote":
      "Low coverage does not mean missing data — the product simply is not sold in every province.",
    "matrix.matrixTitle": "Price matrix",
    "matrix.matrixHint": "click a province name for detail",
    "matrix.sourcePill": "Source: {status}",
    "matrix.pertaminaPill": "Prices effective since: {date}",
    "matrix.checkedPill": "Last checked: {date}",
    "matrix.sourceNoteTitle": "Source status: {status}",
    "matrix.sourceNote":
      "This snapshot is still {status}. Prices effective since {pertamina}; data checked {synced}.",
    "matrix.compareLink": "Compare provinces",
    "matrix.provinceIndexLink": "Search provinces",
    "matrix.empty": "Price data not found.",
    "matrix.notSold": "Not sold here",
    "matrix.unknown": "Unknown",
    "provinceList.title": "Fuel prices by province",
    "provinceList.lede":
      "Pick a province to see every product, its price history, and a link into the SPBU directory.",
    "provinceList.crumb": "Provinces",
    "provinceList.productsPill": "{count} products",
    "provinceList.updatedPill": "Updated {time}",
    "detail.spbuLink": "View SPBU in this province",
    "detail.noteTitle": "Connection to the location directory",
    "detail.noteBody":
      "This page is the existing product. The “View SPBU” link shows the value of the expansion: province-level prices can now be traced down to stations in your city.",
    "changes.allProducts": "All products",
    "changes.totalPill": "{count} changes",
    "changes.provincesPill": "{count} provinces",
    "changes.downPill": "{count} down",
    "changes.upPill": "{count} up",
    "changes.searchPlaceholder": "Search product or province...",
    "changes.noteTitle": "How to read this",
    "changes.noteBody":
      "Pertamina fuel prices behave as a step function: flat for days, then a revision. Only changes are stored, which keeps the chart meaningful.",
    "price.notSoldHere": "Not sold here",

    // Price unavailable label
    "price.unavailableLabel": "Unavailable",
  },
} as const;

export { translations };

/**
 * Resolves a translation key with optional interpolation parameters.
 * Falls back to Indonesian if key is missing in the target locale.
 */
export function resolveTranslation(
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  const value =
    (translations[locale] as Record<string, string>)[key] ??
    (translations.id as Record<string, string>)[key] ??
    key;

  if (!params) return value;

  return value.replace(/\{(\w+)\}/g, (_, name: string) =>
    params[name] !== undefined ? String(params[name]) : `{${name}}`
  );
}
