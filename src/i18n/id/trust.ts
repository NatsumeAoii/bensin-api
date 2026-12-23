export const idTrust = {
  "notFound.title": "Halaman Tidak Ditemukan",
  "notFound.heading": "Halaman tidak ditemukan",
  "notFound.description":
    "Halaman yang Anda cari tidak tersedia atau sudah dipindahkan.",
  "notFound.backHome": "Kembali ke Beranda",
  "notFound.provinceTitle": "Provinsi tidak ditemukan",
  "notFound.provinceDesc": "Data untuk provinsi ini tidak tersedia.",
  "notFound.backToList": "Kembali ke daftar provinsi",
  "meta.defaultTitle": "Harga BBM Terkini",
  "meta.defaultDescription":
    "Harga BBM terkini dan direktori SPBU, LPG, EV, serta Bright seluruh Indonesia. Data 40 provinsi dan 9 produk, diperbarui berkala.",
  "notFound.searchLabel": "Cari provinsi",
  "notFound.searchPlaceholder": "Ketik nama provinsi…",
  "notFound.searchSubmit": "Cari",
  "notFound.searchNoMatch":
    "Tidak ada provinsi yang cocok. Coba nama lain atau pilih tujuan populer di bawah ini.",
  "notFound.popularTitle": "Tujuan populer",
  "notFound.reportBrokenLink": "Laporkan tautan rusak",
  "footer.navLabel": "Jelajahi Pertamindex",
  "footer.aboutData": "Tentang data",
  "footer.data": "Unduh data",
  "footer.changelog": "Catatan rilis",
  "aboutData.title": "Tentang data kami",
  "aboutData.lede":
    "Bagaimana harga ditetapkan, bagaimana snapshot dibuat, dan apa yang tidak bisa diklaim dari data ini — semua dirangkum di satu halaman.",
  "aboutData.priceSettingTitle": "Siapa yang menetapkan harga?",
  "aboutData.priceSettingBody":
    "Harga BBM eceran ditetapkan oleh Pertamina dan diterbitkan lewat feed MyPertamina. Pertamindex hanya menyalin snapshot itu ke JSON statis; kami tidak menetapkan, mengubah, atau menebak harga. Jika harga di sini berbeda dengan harga di SPBU, harga di SPBU yang berlaku.",
  "aboutData.effectiveTitle": "Tanggal berlaku vs terakhir diperiksa",
  "aboutData.effectiveBody":
    "Dua waktu berbeda jangan dicampur: pertamina_updated_at adalah tanggal berlaku dari penerbit, dan bisa berminggu-minggu tidak berubah. synced_at dan generated_at adalah waktu pipeline kami memeriksa sumber dan membuat snapshot — periksa kedua waktu itu sebelum menyimpulkan data basi.",
  "aboutData.ftzTitle": "FTZ Sabang dan Batam",
  "aboutData.ftzBody":
    "Free Trade Zone (FTZ) Sabang dan FTZ Batam tercantum sebagai entri setingkat provinsi karena harga di zona perdagangan bebas itu memang ditetapkan terpisah. Keduanya bukan provinsi, dan tidak digabung ke provinsi induknya.",
  "aboutData.coverageTitle": "Gerbang cakupan pipeline",
  "aboutData.coverageBody":
    "Snapshot baru hanya diterbitkan jika lolos pemeriksaan: minimal 38 provinsi, dan sekurang-kurangnya 50% entri produk harus berisi harga. Produk yang memang tidak dijual di suatu provinsi tetap ditampilkan sebagai “tidak dijual di sini”, bukan dihilangkan.",
  "aboutData.noCoordsTitle": "Tanpa koordinat, tanpa jarak",
  "aboutData.noCoordsBody":
    "Feed sumber tidak menyediakan latitude/longitude. Karena itu direktori lokasi berbasis teks: alamat membuka pencarian Google Maps, dan kami tidak menghitung jarak, rute, atau titik terdekat. Kami tidak mengarang pin.",
  "aboutData.staleTitle": "Kapan data dianggap basi?",
  "aboutData.staleBody":
    "Sinkronisasi terjadwal berjalan setiap 6 jam. Halaman harga menampilkan waktu relatif untuk data di bawah 7 hari dan tanggal absolut setelahnya. Halaman Status menampilkan umur snapshot secara eksplisit per komponen.",
  "aboutData.correctionsTitle": "Koreksi dan laporan",
  "aboutData.correctionsBody":
    "Jangan sunting JSON hasil generate secara manual — perubahan akan tertimpa pada sinkronisasi berikutnya. Laporkan harga yang salah, tautan rusak, atau data hilang lewat issue GitHub dengan menyertakan provinsi, produk, harga teramati, dan waktu pengamatan.",
  "aboutData.sourcesTitle": "Sumber dan dokumen terkait",
  "aboutData.readmeDataShape": "Bagian Data Shape di README",
  "aboutData.readmeApi": "Bagian Public API di README",
  "aboutData.pipelineConfig": "Kode konfigurasi pipeline",
  "aboutData.viewStatus": "Lihat status data terkini",
  "aboutData.viewPrices": "Lihat harga terkini",
  "status.title": "Status data",
  "status.lede":
    "Kesehatan snapshot yang sedang disajikan, per komponen. Halaman ini membaca file yang sama dengan halaman harga dan lokasi.",
  "status.overallOperational": "Semua komponen operasional",
  "status.overallDegraded": "Sebagian komponen terbatas",
  "status.overallDown": "Ada komponen yang tidak tersedia",
  "status.pricesTitle": "Harga BBM",
  "status.historyTitle": "Riwayat harga",
  "status.locationsTitle": "Direktori lokasi",
  "status.stateOperational": "Operasional",
  "status.stateDegraded": "Terbatas — snapshot cadangan",
  "status.stateDown": "Tidak tersedia",
  "status.lastSync": "Sinkronisasi terakhir: {time}",
  "status.effectiveSince": "Berlaku sejak: {time}",
  "status.sourceStatus": "Status sumber: {status}",
  "status.provincesProducts": "{provinces} provinsi · {products} produk",
  "status.historyPoints": "{count} titik perubahan tercatat",
  "status.historyPoints_one": "{count} titik perubahan tercatat",
  "status.historyPoints_other": "{count} titik perubahan tercatat",
  "status.locationsNote":
    "Katalog lokasi tidak membawa cap waktu tersendiri, jadi waktu sinkronisasi di bawah adalah synced_at snapshot harga dari ringkasan yang sama.",
  "status.familyCounts": "SPBU {spbu} · LPG {lpg} · EV {ev} · Bright {bright}",
  "status.validationOk": "Validasi silang lokasi: semua cocok",
  "status.validationBad": "Validasi silang lokasi: ada selisih",
  "status.last90Title": "Perubahan tercatat — 90 hari terakhir",
  "status.last90Hint":
    "Dihitung dari tanggal kejadian terbaru di feed riwayat, bukan dari hari ini, agar rentang selalu berisi data.",
  "status.noHistory90": "Tidak ada perubahan tercatat dalam rentang ini.",
  "status.incidentsTitle": "Log kejadian",
  "status.incidentsEmpty":
    "Tidak ada kejadian pada snapshot yang sedang ditampilkan. Log ini hanya mencerminkan snapshot terpasang, bukan arsip insiden hosting.",
  "status.incidentFallback":
    "Snapshot harga memakai cadangan terakhir karena pengambilan sumber gagal ({time}).",
  "status.incidentValidation":
    "Validasi silang lokasi menunjukkan selisih pada snapshot ini.",
  "status.incidentFetchFailed":
    "{component} tidak dapat dimuat saat halaman ini dibuka.",
  "status.componentPrices": "Harga",
  "status.componentHistory": "Riwayat",
  "status.componentLocations": "Lokasi",
  "status.rss": "Berlangganan umpan RSS status",
  "status.rssHint":
    "Umpan statis yang dihasilkan bersama situs. Tidak ada email, akun, atau pelacakan.",
  "status.viewAboutData": "Cara data ini dibuat",
  "apiRef.title": "Dokumentasi API",
  "apiRef.lede":
    "Endpoint JSON publik yang sama yang dipakai dashboard ini. Pilih endpoint, coba langsung, atau salin perintah curl-nya.",
  "apiRef.endpointsTitle": "Endpoint",
  "apiRef.groupPrices": "Harga",
  "apiRef.groupHistory": "Riwayat",
  "apiRef.groupLocations": "Lokasi",
  "apiRef.tryIt": "Coba langsung",
  "apiRef.tryButton": "Kirim permintaan",
  "apiRef.copyCurl": "Salin perintah curl",
  "apiRef.copied": "Perintah curl disalin",
  "apiRef.copyFailed": "Gagal menyalin perintah",
  "apiRef.paramLabel": "Slug / parameter",
  "apiRef.responseTitle": "Respons",
  "apiRef.loading": "Memuat…",
  "apiRef.errorHttp": "Permintaan gagal (HTTP {status}).",
  "apiRef.openJson": "Buka JSON contoh",
  "apiRef.cacheTitle": "Cache dan pembaruan",
  "apiRef.cacheBody":
    "Semua respons adalah file JSON statis di URL yang sama. Pipeline memperbarui isinya setiap 6 jam; bandingkan generated_at atau synced_at untuk mengetahui kebaruan. Header cache dikendalikan host (GitHub Pages), bukan proyek, jadi jangan anggap URL tidak berubah berarti isi tidak berubah.",
  "apiRef.snippetCurl": "curl",
  "apiRef.snippetFetch": "fetch (JS)",
  "apiRef.copySnippet": "Salin contoh",
  "apiRef.snippetCopied": "Contoh disalin",
  "apiRef.presetTitle": "Preset cepat",
  "apiRef.presetProvince": "Harga provinsi",
  "apiRef.presetProduct": "Peringkat produk nasional",
  "apiRef.presetHistory": "Riwayat provinsi",
  "dataDownloads.presetsTitle": "Preset unduhan",
  "dataDownloads.presetsHint": "Pilih provinsi/produk, lalu unduh file JSON yang relevan.",
  "dataDownloads.presetProvinceLabel": "Provinsi",
  "dataDownloads.presetProductLabel": "Produk",
  "dataDownloads.presetDownloadProvince": "Unduh JSON provinsi",
  "dataDownloads.presetDownloadHistory": "Unduh riwayat provinsi",
  "dataDownloads.presetDownloadNational": "Unduh snapshot nasional",
  "dataDownloads.presetOpenProduct": "Buka halaman produk",
  "dataDownloads.presetAllProvinceHistory": "Semua riwayat provinsi (ZIP tidak tersedia - unduh per file)",
  "apiRef.contractNote":
    "Kontrak endpoint adalah file JSON itu sendiri — contoh di halaman ini adalah respons asli dari deployment yang sama.",
  "apiRef.epIndex":
    "Indeks provinsi, jumlah produk, ukuran file, dan metadata freshness.",
  "apiRef.epNational":
    "Payload nasional lengkap untuk semua provinsi dalam satu file.",
  "apiRef.epProvince": "Harga BBM untuk satu provinsi.",
  "apiRef.epHistoryIndex":
    "Indeks provinsi yang memiliki riwayat perubahan harga.",
  "apiRef.epHistoryFeed":
    "Feed agregat semua perubahan harga untuk halaman /perubahan.",
  "apiRef.epHistoryProvince":
    "Riwayat perubahan harga satu provinsi, per produk.",
  "apiRef.epCatalog": "Katalog keluarga lokasi beserta totalnya.",
  "apiRef.epSummary":
    "Ringkasan lokasi dan hasil validasi silang terhadap sumber.",
  "apiRef.epSpbuIndex": "Indeks SPBU per provinsi dan kota.",
  "apiRef.epLpgIndex": "Indeks agen/outlet LPG per provinsi.",
  "apiRef.epEvIndex": "Indeks stasiun EV per provinsi.",
  "apiRef.epBrightIndex": "Indeks Bright Store & Cafe per kota.",
  "apiRef.epSpbuCity": "Daftar SPBU di satu kota/kabupaten.",
  "apiRef.epLpgProvince": "Daftar LPG di satu provinsi.",
  "apiRef.epEvProvince": "Daftar stasiun EV di satu provinsi.",
  "apiRef.epBrightCity": "Daftar Bright di satu kota.",
  "dataDownloads.title": "Unduh data",
  "dataDownloads.lede":
    "File JSON yang sama yang disajikan situs ini, beserta ukuran dan SHA-256 yang dihitung saat situs dibangun.",
  "dataDownloads.tableFile": "File",
  "dataDownloads.tableSize": "Ukuran",
  "dataDownloads.tableSha": "SHA-256",
  "dataDownloads.tableDownload": "Unduh",
  "dataDownloads.manifestNote":
    "Checksum dihitung dari berkas yang disajikan pada build ini (data-manifest.json), jadi cocok dengan berkas terpasang.",
  "dataDownloads.manifestUnavailable":
    "Manifest checksum tidak tersedia di lingkungan ini; ukuran tetap dibaca dari indeks API bila ada.",
  "dataDownloads.copySha": "Salin SHA-256",
  "dataDownloads.copied": "Checksum disalin",
  "dataDownloads.licenseTitle": "Lisensi dan atribusi",
  "dataDownloads.licenseBody":
    "Kode proyek berlisensi MIT. Data harga dan lokasi bersumber dari feed MyPertamina dan disajikan apa adanya; Pertamindex adalah proyek independen dan tidak berafiliasi dengan PT Pertamina. Sebutkan sumber saat memakai ulang data.",
  "dataDownloads.builtWith": "Snapshot dibuat pada {time}",
  "dataDownloads.viewApi": "Dokumentasi API",
  "accessibility.title": "Aksesibilitas",
  "accessibility.lede":
    "Target, fitur yang tersedia, dan kesenjangan yang masih terbuka — ditulis sejujurnya.",
  "accessibility.targetTitle": "Target kami",
  "accessibility.targetBody":
    "Kami menargetkan WCAG 2.2 AA untuk halaman publik: navigasi keyboard yang lengkap, fokus yang terlihat, target sentuh yang memadai, teks alternatif untuk grafik, dan kontras yang memenuhi syarat.",
  "accessibility.featuresTitle": "Yang sudah tersedia",
  "accessibility.featureKeyboard":
    "Tautan lewati-ke-konten, urutan tab yang masuk akal, cincin fokus yang terlihat, dan pengelolaan fokus pada lembar lokasi.",
  "accessibility.featureChart":
    "Grafik riwayat memiliki label ringkas dan tabel data pendamping yang dapat dibuka per seri.",
  "accessibility.featureMotion":
    "Animasi mengikuti prefers-reduced-motion, dan status pemuatan serta kesalahan diumumkan dengan benar.",
  "accessibility.knownTitle": "Kesenjangan yang diketahui",
  "accessibility.gapChart":
    "Setiap tanggal pada grafik masih menjadi tab stop tersendiri, dan tabel pendamping saat ini hanya menampilkan seri produk pertama yang dipilih.",
  "accessibility.gapLocale":
    "Bahasa Inggris adalah tampilan klien melalui ?lang=en di atas shell berbahasa Indonesia, jadi pembaca layar berbahasa Inggris mendengar shell awal dalam bahasa Indonesia sebelum aplikasi dimuat.",
  "accessibility.gapMap":
    "Tidak ada peta atau jarak: data sumber tidak memiliki koordinat, sehingga lokasi hanya tersedia sebagai teks. Ini keputusan data, bukan fitur yang terlewat.",
  "accessibility.contactTitle": "Hubungi kami",
  "accessibility.contactBody":
    "Temukan hambatan aksesibilitas di halaman mana pun? Laporkan lewat GitHub issue — sertakan halaman, perangkat/teknologi bantu, dan langkah untuk menemukannya.",
  "accessibility.reportIssue": "Laporkan masalah aksesibilitas",
  "accessibility.reviewed": "Terakhir ditinjau: 14 Desember 2026",
  "changelog.title": "Catatan rilis",
  "changelog.lede":
    "Rilis aplikasi terpasang dan perubahan skema/API yang tercatat. Entri teratas selalu cocok dengan versi yang sedang disajikan.",
  "changelog.currentTitle": "Rilis terpasang",
  "changelog.versionLabel": "Versi aplikasi {version}",
  "changelog.apiVersion": "Versi API {version}",
  "changelog.snapshotAt": "Snapshot data {time}",
  "changelog.sourceHash": "Hash sumber {hash}",
  "changelog.historyTitle": "Riwayat perubahan",
  "changelog.entryRebrandTitle": "Merek menjadi Pertamindex",
  "changelog.entryRebrandBody":
    "Slug repositori bensin-api dipertahankan agar URL API lama tetap stabil; nama publik proyek berubah.",
  "changelog.entryAssuranceTitle": "Tanggal berlaku vs terakhir diperiksa",
  "changelog.entryAssuranceBody":
    "Metadata freshness (source_status, generated_at, source_hash) ditampilkan apa adanya dan pertamina_updated_at dijelaskan sebagai tanggal berlaku.",
  "changelog.entryRelayTitle": "Sinkronisasi lewat relay Indonesia",
  "changelog.entryRelayBody":
    "Alur terjadwal mengambil feed lewat relay karena feed asal menolak akses dari luar Indonesia; snapshot terakhir tetap disajikan saat relay turun.",
  "changelog.entryInitialTitle": "API v1 diterbitkan",
  "changelog.entryInitialBody":
    "Snapshot harga statis untuk 40 provinsi dan direktori lokasi teks diterbitkan dari payload MyPertamina.",
  "changelog.manifestUnavailable":
    "Manifest rilis tidak tersedia di lingkungan ini; tanggal snapshot tetap dibaca dari indeks API.",
  "aboutData.privacyTitle": "Privasi di perangkat Anda",
  "aboutData.privacyBody":
    "Tidak ada akun, analitik, atau pelacak. Tema, bahasa, bookmark, dan tampilan tersimpan hanya disimpan di localStorage perangkat ini (kunci bbm-*). Alamat atau perintah hanya disalin saat Anda menekan tombolnya. Tautan Maps membuka pencarian Google Maps di tab baru, jadi teks alamat dikirim ke Google hanya saat Anda mengetuknya. Harga dan lokasi diambil dari file JSON statis satu origin yang sama dengan situs ini.",
} as const;
