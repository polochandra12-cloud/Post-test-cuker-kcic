import type { AdminQuestion } from '../src/types.ts';

export const DEFAULT_QUESTIONS: Omit<AdminQuestion, 'id'>[] = [
  // =========================================================================
  // A. UJIAN KOMPETENSI — KATEGORI 1: K3 (10 SOAL)
  // =========================================================================
  {
    orderIndex: 1,
    section: 'Kompetensi',
    category: 'K3',
    subcategory: 'Keselamatan & Kesehatan Kerja',
    question: 'Tujuan utama penerapan Keselamatan dan Kesehatan Kerja (K3) bagi petugas kebersihan di lingkungan KAI Services dan KCIC adalah...',
    options: {
      A: 'Mempercepat waktu istirahat karyawan saat jam operasional berlangsung',
      B: 'Melindungi pekerja, penumpang, serta aset perusahaan dari risiko kecelakaan kerja dan penyakit akibat kerja',
      C: 'Mengurangi jumlah penggunaan peralatan kebersihan di stasiun maupun di dalam kereta',
      D: 'Menggantikan seluruh prosedur operasional standar dengan instruksi lisan pengawas'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 2,
    section: 'Kompetensi',
    category: 'K3',
    subcategory: 'Penggunaan APD',
    question: 'Alat Pelindung Diri (APD) wajib yang harus digunakan petugas saat membersihkan toilet dan menangani bahan kimia pembersih berbau tajam adalah...',
    options: {
      A: 'Topi kain dan sandal karet terbuka',
      B: 'Kacamata hitam dan sarung tangan kain rajut',
      C: 'Sarung tangan karet (rubber gloves), masker, dan sepatu safety/anti-slip',
      D: 'Rompi reflektif saja tanpa pelindung tangan'
    },
    correctAnswer: 'C'
  },
  {
    orderIndex: 3,
    section: 'Kompetensi',
    category: 'K3',
    subcategory: 'Identifikasi Bahaya',
    question: 'Ketika menemukan kabel listrik terkelupas di dekat area yang hendak dipel (mopping), tindakan pertama yang paling tepat sesuai prosedur K3 adalah...',
    options: {
      A: 'Tetap mengepel dengan air sedikit agar cepat selesai',
      B: 'Menutup kabel menggunakan lap basah lalu melanjutkan pekerjaan',
      C: 'Menghentikan pekerjaan di titik tersebut, memasang tanda bahaya, dan segera melaporkannya kepada teknisi/pengawas',
      D: 'Memindahkan kabel dengan tangan kosong tanpa alas kaki'
    },
    correctAnswer: 'C'
  },
  {
    orderIndex: 4,
    section: 'Kompetensi',
    category: 'K3',
    subcategory: 'Pencegahan Kecelakaan Kerja',
    question: 'Pemasangan rambu peringatan "Awas Lantai Licin / Wet Floor Sign" wajib dilakukan pada saat...',
    options: {
      A: 'Sebelum dan selama proses pengepelan berlangsung hingga lantai benar-benar kering',
      B: 'Hanya setelah ada penumpang atau petugas yang terpeleset',
      C: 'Setelah lantai kering sepenuhnya dan alat sudah disimpan',
      D: 'Hanya saat melakukan pembersihan kaca di area tertutup'
    },
    correctAnswer: 'A'
  },
  {
    orderIndex: 5,
    section: 'Kompetensi',
    category: 'K3',
    subcategory: 'Penanganan Bahan Kimia',
    question: 'Dokumen informasi keselamatan yang memuat sifat bahaya, cara penyimpanan, APD yang diperlukan, dan pertolongan pertama untuk setiap bahan kimia pembersih disebut...',
    options: {
      A: 'SOP Absensi Harian',
      B: 'MSDS (Material Safety Data Sheet) / LDKB',
      C: 'Surat Jalan Operasional Kereta',
      D: 'Kartu Kendali Jadwal Shift'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 6,
    section: 'Kompetensi',
    category: 'K3',
    subcategory: 'Penanganan Bahan Kimia',
    question: 'Mengapa petugas dilarang keras mencampurkan cairan pembersih berbahan asam (toilet bowl cleaner) dengan cairan pemutih berbahan klorin?',
    options: {
      A: 'Karena warna campuran menjadi keruh dan kurang menarik',
      B: 'Karena reaksi kimianya menghasilkan gas klorin beracun yang berbahaya bagi pernapasan dan mata',
      C: 'Karena membuat lantai keramik berubah menjadi sangat harum',
      D: 'Karena menghemat pemakaian air bilasan'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 7,
    section: 'Kompetensi',
    category: 'K3',
    subcategory: 'Prosedur Keadaan Darurat',
    question: 'Dalam prosedur penanganan kebakaran ringan menggunakan APAR (Alat Pemadam Api Ringan), metode penyemprotan yang benar dikenal dengan singkatan PASS. Huruf "A" (Aim) berarti...',
    options: {
      A: 'Mengangkat tabung tinggi di atas kepala',
      B: 'Mengarahkan selang/nozzle ke pangkal atau sumber api',
      C: 'Menyemprotkan cairan ke bagian atas asap',
      D: 'Menggoyang tabung terus-menerus selama 5 menit'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 8,
    section: 'Kompetensi',
    category: 'K3',
    subcategory: 'Ergonomi Kerja',
    question: 'Posisi tubuh yang benar secara ergonomi saat mengangkat jerigen bahan kimia atau kantong sampah berat dari lantai adalah...',
    options: {
      A: 'Membungkukkan punggung lurus dengan lutut terkunci rapat',
      B: 'Menekuk lutut (posisi jongkok), menjaga punggung tetap tegak, dan bertumpu pada kekuatan otot kaki',
      C: 'Memutar pinggang secara cepat sambil menarik beban dengan satu tangan',
      D: 'Mengangkat beban sejauh mungkin dari tubuh agar tidak menyentuh seragam'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 9,
    section: 'Kompetensi',
    category: 'K3',
    subcategory: 'Keselamatan Area Operasional',
    question: 'Saat bertugas membersihkan area peron stasiun atau jalur kereta, kewajiban keselamatan utama yang harus dipatuhi petugas adalah...',
    options: {
      A: 'Melintas di atas rel kereta untuk memperpendek jarak menuju peron seberang',
      B: 'Menggunakan earphone agar lebih fokus saat menyapu area peron',
      C: 'Selalu berada di belakang garis aman kuning (safety line), memakai rompi reflektif, dan waspada terhadap pergerakan kereta',
      D: 'Meletakkan trolley pembersih tepat di bibir peron saat kereta melintas'
    },
    correctAnswer: 'C'
  },
  {
    orderIndex: 10,
    section: 'Kompetensi',
    category: 'K3',
    subcategory: 'Penanganan Limbah & Darurat',
    question: 'Jika mata petugas secara tidak sengaja terkena percikan cairan pembersih kimia, langkah pertolongan pertama yang harus segera dilakukan adalah...',
    options: {
      A: 'Mengucek mata menggunakan kain lap kerja agar cairan terserap',
      B: 'Membilas mata dengan air bersih mengalir (eye wash) minimal 15 menit sambil membuka kelopak mata, lalu melapor untuk penanganan medis',
      C: 'Meneteskan cairan pembersih lain yang bersifat netral ke dalam mata',
      D: 'Membiarkannya tertutup sampai jam pulang kerja'
    },
    correctAnswer: 'B'
  },

  // =========================================================================
  // A. UJIAN KOMPETENSI — KATEGORI 2: PENGETAHUAN KAI SERVICES & KCIC (10 SOAL)
  // =========================================================================
  {
    orderIndex: 11,
    section: 'Kompetensi',
    category: 'Pengetahuan KAI Services & KCIC',
    subcategory: 'Profil KAI Services',
    question: 'PT Reska Multi Usaha atau yang dikenal dengan KAI Services merupakan anak perusahaan dari PT Kereta Api Indonesia (Persero) yang bergerak di bidang...',
    options: {
      A: 'Produksi lokomotif dan manufaktur baja rel kereta',
      B: 'Pelayanan di atas kereta dan stasiun seperti On-Board Services, Cleaning/Facility Care, Catering, Parking, dan Security',
      C: 'Penerbangan sipil dan pengelolaan pelabuhan laut nasional',
      D: 'Pembangunan jalan tol antarprovinsi'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 12,
    section: 'Kompetensi',
    category: 'Pengetahuan KAI Services & KCIC',
    subcategory: 'Pengetahuan Dasar KCIC',
    question: 'Layanan kereta cepat pertama di Indonesia dan Asia Tenggara yang dioperasikan oleh PT Kereta Cepat Indonesia China (KCIC) dikenal dengan merek...',
    options: {
      A: 'Argo Bromo Anggrek',
      B: 'Whoosh',
      C: 'Railink Express',
      D: 'Commuter Line'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 13,
    section: 'Kompetensi',
    category: 'Pengetahuan KAI Services & KCIC',
    subcategory: 'Pengetahuan Dasar KCIC',
    question: 'Empat stasiun utama yang dilayani pada rute operasional Kereta Cepat Whoosh Jakarta–Bandung secara berurutan adalah...',
    options: {
      A: 'Gambir – Bekasi – Purwakarta – Bandung',
      B: 'Halim – Karawang – Padalarang – Tegalluar',
      C: 'Pasar Senen – Cikarang – Cimahi – Kiaracondong',
      D: 'Manggarai – Depok – Bogor – Sukabumi'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 14,
    section: 'Kompetensi',
    category: 'Pengetahuan KAI Services & KCIC',
    subcategory: 'Pelayanan Pelanggan',
    question: 'Prinsip dasar sikap ramah petugas layanan kebersihan saat berpapasan atau berinteraksi dengan penumpang di stasiun maupun di dalam rangkaian kereta adalah...',
    options: {
      A: 'Menghindari kontak mata dan tetap diam saat ditanya',
      B: 'Menerapkan 3S (Senyum, Salam, Sapa) secara tulus, sopan, dan membantu mengarahkan jika diperlukan',
      C: 'Berbicara dengan suara keras agar terdengar dari ujung gerbong',
      D: 'Meminta penumpang menunggu di luar gerbong selama 30 menit'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 15,
    section: 'Kompetensi',
    category: 'Pengetahuan KAI Services & KCIC',
    subcategory: 'Budaya Kerja BUMN',
    question: 'Nilai utama (Core Values) budaya kerja BUMN yang wajib diinternalisasi oleh seluruh insan KAI Services dalam bekerja adalah AKHLAK, yang merupakan akronim dari...',
    options: {
      A: 'Aktif, Kreatif, Hebat, Loyal, Adaptif, Konsisten',
      B: 'Amanah, Kompeten, Harmonis, Loyal, Adaptif, Kolaboratif',
      C: 'Aman, Kuat, Handal, Lugas, Akurat, Kompak',
      D: 'Akuntabel, Kritis, Hemat, Luwes, Agresif, Kreatif'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 16,
    section: 'Kompetensi',
    category: 'Pengetahuan KAI Services & KCIC',
    subcategory: 'Standar Pelayanan',
    question: 'Dalam standar kebersihan fasilitas kereta (On-Train Cleaning & Salonisasi), aspek utama yang menjadi fokus pemeriksaan sebelum kereta berangkat adalah...',
    options: {
      A: 'Hanya bagian luar jendela masinis saja',
      B: 'Lantai bersih dan kering, kursi bebas remah/sampah, meja lipat higienis, kaca jernih, serta toilet bersih, kering, dan bebas bau',
      C: 'Penempatan alat pel di dekat pintu masuk penumpang',
      D: 'Mematikan lampu kabin agar debu tidak terlihat'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 17,
    section: 'Kompetensi',
    category: 'Pengetahuan KAI Services & KCIC',
    subcategory: 'Etika & Profesionalisme',
    question: 'Apabila seorang petugas kebersihan menemukan barang milik penumpang yang tertinggal di kursi atau bagasi kabin kereta, tindakan profesional yang sesuai SOP adalah...',
    options: {
      A: 'Menyimpannya di loker pribadi sampai pemilik datang mencari',
      B: 'Membiarkannya di kursi agar tidak dituduh mengambil',
      C: 'Tidak membuka isi barang secara sepihak, segera melaporkan dan menyerahkannya kepada kondektur/petugas keamanan (Lost & Found) dengan pencatatan resmi',
      D: 'Membawanya pulang untuk diamankan sementara'
    },
    correctAnswer: 'C'
  },
  {
    orderIndex: 18,
    section: 'Kompetensi',
    category: 'Pengetahuan KAI Services & KCIC',
    subcategory: 'Standar Grooming & Kedisiplinan',
    question: 'Standar penampilan (grooming) dan kedisiplinan petugas KAI Services saat bertugas di area pelayanan publik meliputi...',
    options: {
      A: 'Seragam bersih dan rapi sesuai ketentuan, ID card terpasang, rambut/hijab rapi, sepatu bersih, serta hadir tepat waktu untuk briefing shift',
      B: 'Mengenakan jaket pribadi di atas seragam kerja sepanjang hari',
      C: 'Boleh memakai sandal jika sedang bertugas pada shift malam',
      D: 'Menggunakan aksesori mencolok dan jam tangan besar yang mudah tersangkut'
    },
    correctAnswer: 'A'
  },
  {
    orderIndex: 19,
    section: 'Kompetensi',
    category: 'Pengetahuan KAI Services & KCIC',
    subcategory: 'Divisi Kerja Operasional',
    question: 'Dalam pembagian tugas perawatan kebersihan kereta, pekerjaan pembersihan menyeluruh dan mendalam pada bagian eksterior maupun interior bodi/kabin secara berkala di dipo dikenal dengan istilah...',
    options: {
      A: 'Ticketing',
      B: 'Salonisasi / Deep Cleaning',
      C: 'Dispatching',
      D: 'Catering Plating'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 20,
    section: 'Kompetensi',
    category: 'Pengetahuan KAI Services & KCIC',
    subcategory: 'Standar Operasional Pelayanan',
    question: 'Jika terdapat penumpang yang menanyakan arah peron atau nomor kereta, sedangkan Anda sedang membawa peralatan kerja, sikap yang paling tepat adalah...',
    options: {
      A: 'Menunjuk dengan kaki atau gagang sapu agar cepat',
      B: 'Menjawab singkat sambil terus berjalan menjauh',
      C: 'Berhenti sejenak dengan posisi aman, menyapa dengan ramah, memberikan informasi yang jelas (atau mengarahkan ke petugas Customer Service jika tidak pasti)',
      D: 'Meminta penumpang membaca papan petunjuk sendiri karena Anda sibuk'
    },
    correctAnswer: 'C'
  },

  // =========================================================================
  // A. UJIAN KOMPETENSI — KATEGORI 3: BASIC CLEANING (20 SOAL)
  // SUBKATEGORI 1: SWEEPING (5 SOAL)
  // =========================================================================
  {
    orderIndex: 21,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Sweeping',
    question: 'Alat kebersihan yang paling efektif digunakan untuk menyapu debu kering halus pada area lantai luas dan rata seperti koridor stasiun (dry sweeping) adalah...',
    options: {
      A: 'Sikat lantai kawat (wire brush)',
      B: 'Lobby duster (sapu lantai lebar berbahan katun/microfiber)',
      C: 'Window squeegee',
      D: 'Scrubbing pad kasar'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 22,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Sweeping',
    question: 'Arah dan urutan pekerjaan sweeping (menyapu) yang benar sesuai SOP pembersihan ruangan adalah...',
    options: {
      A: 'Dari pintu masuk menuju sudut ruangan terdalam',
      B: 'Dari bagian tengah ruangan didorong ke arah sudut-sudut dinding',
      C: 'Dari area terdalam dan tepi sudut ruangan menuju ke arah pintu keluar/titik pengumpulan sampah',
      D: 'Secara acak mengikuti jalur yang paling cepat selesai'
    },
    correctAnswer: 'C'
  },
  {
    orderIndex: 23,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Sweeping',
    question: 'Kesalahan umum yang harus dihindari saat melakukan sweeping dengan sapu atau lobby duster di area ramai penumpang adalah...',
    options: {
      A: 'Menggerakkan sapu secara halus menempel lantai agar debu terkumpul',
      B: 'Mengayunkan sapu terlalu tinggi dan keras sehingga debu beterbangan ke udara dan mengenai penumpang',
      C: 'Segera memasukkan kotoran yang terkumpul ke dalam dustpan bertutup',
      D: 'Membersihkan kotoran yang menempel pada kain lobby duster setelah selesai'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 24,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Sweeping',
    question: 'Mengapa teknik sweeping wajib dilakukan terlebih dahulu sebelum proses mopping (pengepelan)?',
    options: {
      A: 'Agar debu, pasir, dan sampah padat terangkat sehingga tidak berubah menjadi lumpur atau menggores lantai saat dipel',
      B: 'Agar waktu kerja petugas menjadi lebih lama',
      C: 'Supaya chemical lantai tidak perlu dicampur dengan air',
      D: 'Karena lobby duster harus selalu digunakan dalam kondisi basah'
    },
    correctAnswer: 'A'
  },
  {
    orderIndex: 25,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Sweeping',
    question: 'Standar hasil pekerjaan sweeping yang baik setelah proses pembersihan selesai adalah...',
    options: {
      A: 'Kotoran dikumpulkan dan dibiarkan di balik pintu ruang tunggu',
      B: 'Permukaan lantai, sudut dinding, dan kolong kursi bersih dari debu, pasir, serta sampah kering tanpa ada sisa kotoran tertinggal',
      C: 'Lantai tampak basah mengkilap oleh air',
      D: 'Debu hanya berkurang di bagian tengah jalur jalan'
    },
    correctAnswer: 'B'
  },

  // =========================================================================
  // SUBKATEGORI 2: MOPPING (5 SOAL)
  // =========================================================================
  {
    orderIndex: 26,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Mopping',
    question: 'Fungsi utama penggunaan sistem dua ember (Double Bucket System) berwarna biru dan merah pada pekerjaan mopping adalah...',
    options: {
      A: 'Memisahkan ember untuk air larutan pembersih bersih dan ember untuk air bilasan kotor agar kotoran tidak kembali ke lantai',
      B: 'Menampung dua jenis pewangi lantai yang berbeda sekaligus',
      C: 'Memudahkan dua petugas mengepel di dua gerbong berbeda dengan satu troli',
      D: 'Sebagai pengganti rambu peringatan lantai basah'
    },
    correctAnswer: 'A'
  },
  {
    orderIndex: 27,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Mopping',
    question: 'Pola gerakan tangan yang paling dianjurkan saat mengepel (mopping) lantai koridor agar kotoran terangkat merata tanpa terlewat adalah...',
    options: {
      A: 'Gerakan maju-mundur secara cepat tanpa tumpang tindih',
      B: 'Gerakan angka delapan (figure-eight) atau zig-zag secara berurutan dengan langkah mundur dan sedikit tumpang tindih (overlapping)',
      C: 'Gerakan memutar di satu titik dengan melangkah maju menginjak area yang baru dipel',
      D: 'Menyeret kain pel dari luar ke dalam secara lurus tanpa diperas'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 28,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Mopping',
    question: 'Apa akibat yang timbul jika petugas menggunakan dosis chemical floor cleaner secara berlebihan melebihi takaran SOP?',
    options: {
      A: 'Lantai menjadi dua kali lebih tahan terhadap goresan',
      B: 'Meninggalkan residu lengket, kusam, berbekas garis tapak sepatu, serta berisiko membuat lantai licin dan boros chemical',
      C: 'Kain pel menjadi lebih awet dan tidak perlu dibilas',
      D: 'Lantai mengering lebih cepat dalam hitungan detik'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 29,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Mopping',
    question: 'Pada pekerjaan damp mopping di lorong kereta yang sempit saat operasional, tingkat kelembapan kain mop yang ideal setelah diperas dengan wringer adalah...',
    options: {
      A: 'Sangat basah hingga air menetes di sepanjang lantai',
      B: 'Lembap (damp), tidak meneteskan air berlebih sehingga lantai cepat kering dan aman dilalui penumpang',
      C: 'Kering kerontang seperti kain baru',
      D: 'Penuh busa sabun tebal di permukaan lantai'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 30,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Mopping',
    question: 'Jika ditemukan noda minyak atau tumpahan minuman manis yang lengket di lantai sebelum pengepelan menyeluruh, tindakan yang benar adalah...',
    options: {
      A: 'Langsung mengepel seluruh ruangan dengan air yang sama',
      B: 'Melakukan spot cleaning terlebih dahulu pada titik noda dengan pembersih sesuai jenis noda, baru kemudian mengepel area secara menyeluruh',
      C: 'Menutup noda dengan kertas koran',
      D: 'Mengikis lantai keramik dengan pisau besi tajam'
    },
    correctAnswer: 'B'
  },

  // =========================================================================
  // SUBKATEGORI 3: DUSTING (5 SOAL)
  // =========================================================================
  {
    orderIndex: 31,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Dusting',
    question: 'Urutan pembersihan debu (dusting) pada permukaan perabot, panel kabin kereta, atau rak bagasi sesuai SOP adalah...',
    options: {
      A: 'Dari bagian paling bawah ke bagian paling atas',
      B: 'Dari bagian paling atas ke bagian bawah (top-to-bottom) agar debu yang jatuh dapat dibersihkan pada tahap berikutnya',
      C: 'Hanya bagian yang sejajar dengan pandangan mata',
      D: 'Dimulai dari lantai lalu naik ke rak bagasi atas'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 32,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Dusting',
    question: 'Teknik melipat kain microfiber menjadi 8 bagian permukaan (folding method) saat melakukan damp dusting bertujuan untuk...',
    options: {
      A: 'Membuat kain terlihat lebih tebal saat digenggam',
      B: 'Memastikan selalu ada sisi kain bersih yang dipakai sebelum mencuci ulang dan mencegah penyebaran debu antar permukaan',
      C: 'Mengurangi daya serap kain terhadap debu',
      D: 'Menghilangkan kebutuhan mencuci kain setelah bekerja'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 33,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Dusting',
    question: 'Mengapa penggunaan kemoceng bulu (feather duster) tidak direkomendasikan dalam standar pembersihan modern (Basic Cleaning)?',
    options: {
      A: 'Karena harganya sangat mahal di pasaran',
      B: 'Karena tidak mengikat debu, melainkan hanya menerbangkan debu ke udara yang kemudian turun kembali ke permukaan lain',
      C: 'Karena terlalu berat saat dibawa oleh petugas',
      D: 'Karena hanya bisa digunakan untuk membersihkan kaca luar'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 34,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Dusting',
    question: 'Cara aman dan benar dalam membersihkan debu pada perangkat elektronik seperti layar informasi, mesin tiket, atau stopkontak kabin adalah...',
    options: {
      A: 'Menyemprotkan cairan pembersih langsung ke layar dan lubang listrik',
      B: 'Menyemprotkan sedikit chemical netral ke kain microfiber kering/lembap tipis (bukan ke perangkat) lalu mengelap perlahan',
      C: 'Menggunakan kain basah yang meneteskan air agar noda cepat hilang',
      D: 'Menggosok layar dengan sabut hijau kasar'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 35,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Dusting',
    question: 'Kesalahan yang harus dihindari saat melakukan dusting pada permukaan kayu pelitur atau panel interior kereta adalah...',
    options: {
      A: 'Mengelap searah serat permukaan menggunakan kain microfiber',
      B: 'Menggunakan cairan berbahan pelarut keras (thinner/asam kuat) atau sabut kasar yang dapat merusak lapisan pelindung dan menggores permukaan',
      C: 'Memeriksa bagian sudut dan celah pegangan tangan',
      D: 'Mengganti sisi kain ketika sudah kotor'
    },
    correctAnswer: 'B'
  },

  // =========================================================================
  // SUBKATEGORI 4: GLASS CLEANING & TOILET CLEANING (5 SOAL)
  // =========================================================================
  {
    orderIndex: 36,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Glass Cleaning & Toilet Cleaning',
    question: 'Alat khusus yang digunakan untuk mengeringkan dan menarik cairan pembersih dari permukaan kaca jendela agar jernih tanpa meninggalkan garis air adalah...',
    options: {
      A: 'Lobby duster',
      B: 'Window squeegee (wiper kaca)',
      C: 'Mop head katun',
      D: 'Dustpan'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 37,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Glass Cleaning & Toilet Cleaning',
    question: 'Dalam teknik glass cleaning menggunakan window squeegee, hal penting yang wajib dilakukan setiap kali selesai satu tarikan sapuan pada kaca adalah...',
    options: {
      A: 'Menyemprotkan air lebih banyak ke bagian frame bawah',
      B: 'Mengeringkan bibir karet squeegee dengan kain chamois/microfiber kering dan memberi overlap tipis pada tarikan berikutnya',
      C: 'Menggerakkan squeegee secara bergetar agar air cepat jatuh',
      D: 'Membiarkan sisa air di tepi bingkai kaca mengering sendiri'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 38,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Glass Cleaning & Toilet Cleaning',
    question: 'Dalam sistem pengkodean warna (color coding) alat kebersihan untuk mencegah kontaminasi silang, kain lap/spons berwarna MERAH secara khusus diperuntukkan bagi area...',
    options: {
      A: 'Kaca jendela dan cermin',
      B: 'Area dapur / pantry penyajian makanan',
      C: 'Area berisiko kontaminasi tinggi seperti toilet bowl dan urinal',
      D: 'Meja kantor dan perangkat komputer'
    },
    correctAnswer: 'C'
  },
  {
    orderIndex: 39,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Glass Cleaning & Toilet Cleaning',
    question: 'Urutan kerja yang benar saat melakukan Toilet Cleaning di stasiun atau di dalam kereta api adalah...',
    options: {
      A: 'Membersihkan lantai dulu, kemudian kloset, lalu terakhir cermin dan wastafel',
      B: 'Mengosongkan tempat sampah dan melakukan flushing, membersihkan dari area bersih/tinggi (cermin, dinding, wastafel) menuju area kotor (urinal, kloset), dan terakhir mengepel lantai dari dalam ke pintu keluar',
      C: 'Mencuci kloset terlebih dahulu lalu menggunakan lap yang sama untuk mengeringkan keran wastafel',
      D: 'Menyemprotkan pengharum ruangan tanpa menyikat kerak kloset'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 40,
    section: 'Kompetensi',
    category: 'Basic Cleaning',
    subcategory: 'Glass Cleaning & Toilet Cleaning',
    question: 'Standar hasil pekerjaan Toilet Cleaning yang memenuhi kriteria layanan KAI Services dan KCIC adalah...',
    options: {
      A: 'Toilet berbau menyengat cairan kimia pemutih dan lantai masih tergenang air bilasan',
      B: 'Kloset, urinal, wastafel, dan cermin bersih bebas kerak dan noda, lantai kering tidak licin, tempat sampah kosong, tisu/sabun terisi, serta bebas bau tidak sedap',
      C: 'Kaca cermin berembun tetapi lantai terlihat bersih',
      D: 'Pintu toilet dikunci selama perjalanan kereta berlangsung'
    },
    correctAnswer: 'B'
  },

  // =========================================================================
  // B. PSYCHOTEST — 20 SOAL (ORDER 41–60)
  // =========================================================================
  {
    orderIndex: 41,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Logika Sederhana',
    question: 'Semua petugas kebersihan di stasiun wajib memakai sepatu anti-slip. Sebagian petugas kebersihan bertugas di shift malam. Kesimpulan yang paling tepat adalah...',
    options: {
      A: 'Hanya petugas shift malam yang wajib memakai sepatu anti-slip',
      B: 'Petugas kebersihan yang bertugas di shift malam wajib memakai sepatu anti-slip',
      C: 'Petugas shift pagi tidak perlu memakai sepatu anti-slip',
      D: 'Semua pemakai sepatu anti-slip adalah petugas shift malam'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 42,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Logika Sederhana',
    question: 'Jika lantai peron basah, maka tanda peringatan dipasang. Saat ini tanda peringatan tidak dipasang. Kesimpulan yang benar adalah...',
    options: {
      A: 'Lantai peron sedang basah',
      B: 'Lantai peron tidak basah',
      C: 'Petugas lupa membawa peralatan',
      D: 'Penumpang dilarang melewati peron'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 43,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Logika Sederhana',
    question: 'Semua karyawan divisi Boggie mengikuti pelatihan K3. Budi adalah karyawan divisi Boggie. Maka...',
    options: {
      A: 'Budi tidak perlu mengikuti pelatihan K3',
      B: 'Budi mengikuti pelatihan K3',
      C: 'Hanya Budi yang mengikuti pelatihan K3',
      D: 'Budi adalah pelatih K3'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 44,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Deret Angka',
    question: 'Tentukan angka berikutnya pada deret berikut: 4, 9, 14, 19, 24, ...',
    options: {
      A: '28',
      B: '29',
      C: '30',
      D: '31'
    },
    correctAnswer: 'B' // +5 each step: 24 + 5 = 29
  },
  {
    orderIndex: 45,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Deret Angka',
    question: 'Tentukan angka berikutnya pada deret berikut: 3, 6, 12, 24, 48, ...',
    options: {
      A: '72',
      B: '84',
      C: '96',
      D: '108'
    },
    correctAnswer: 'C' // x2 each step: 48 * 2 = 96
  },
  {
    orderIndex: 46,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Deret Angka',
    question: 'Tentukan dua angka berikutnya pada deret berikut: 2, 5, 9, 14, 20, ..., ...',
    options: {
      A: '26, 33',
      B: '27, 35',
      C: '25, 31',
      D: '28, 36'
    },
    correctAnswer: 'B' // +3, +4, +5, +6, +7 -> 27, +8 -> 35
  },
  {
    orderIndex: 47,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Analogi Kata',
    question: 'SAPU : DEBU = KAIN PEL : ...',
    options: {
      A: 'Kaca',
      B: 'Noda cair / Genangan air',
      C: 'Plafon',
      D: 'Sampah kardus'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 48,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Analogi Kata',
    question: 'MASINIS : KERETA API = PILOT : ...',
    options: {
      A: 'Bandara',
      B: 'Pesawat Terbang',
      C: 'Pelabuhan',
      D: 'Stasiun'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 49,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Analogi Kata',
    question: 'HELM : KEPALA = SARUNG TANGAN : ...',
    options: {
      A: 'Kaki',
      B: 'Tangan',
      C: 'Mata',
      D: 'Telinga'
    },
    correctAnswer: 'B'
  },
  {
    orderIndex: 50,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Kemampuan Berhitung',
    question: 'Sebuah botol cairan pembersih berkapasitas 1.000 ml dicampur air dengan perbandingan 1 bagian cairan berbanding 9 bagian air. Jika digunakan 200 ml cairan pembersih, berapa ml air yang dibutuhkan?',
    options: {
      A: '900 ml',
      B: '1.200 ml',
      C: '1.800 ml',
      D: '2.000 ml'
    },
    correctAnswer: 'C' // 200 * 9 = 1800 ml
  },
  {
    orderIndex: 51,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Kemampuan Berhitung',
    question: 'Satu tim petugas membersihkan 8 gerbong kereta dalam waktu 40 menit dengan kecepatan merata. Berapa menit waktu yang dibutuhkan tim tersebut untuk membersihkan 12 gerbong dengan kondisi yang sama?',
    options: {
      A: '50 menit',
      B: '55 menit',
      C: '60 menit',
      D: '65 menit'
    },
    correctAnswer: 'C' // 40/8 = 5 min/gerbong -> 12 * 5 = 60 menit
  },
  {
    orderIndex: 52,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Kemampuan Berhitung',
    question: 'Dari 80 karyawan yang mengikuti evaluasi kebersihan, sebanyak 85% dinyatakan memenuhi standar nilai. Berapa jumlah karyawan yang memenuhi standar nilai tersebut?',
    options: {
      A: '64 orang',
      B: '68 orang',
      C: '72 orang',
      D: '76 orang'
    },
    correctAnswer: 'B' // 0.85 * 80 = 68
  },
  {
    orderIndex: 53,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Penalaran',
    question: 'Dalam antrean pemeriksaan gerbong: Gerbong A diperiksa sebelum Gerbong C. Gerbong B diperiksa setelah Gerbong C, tetapi sebelum Gerbong D. Gerbong manakah yang diperiksa paling terakhir?',
    options: {
      A: 'Gerbong A',
      B: 'Gerbong B',
      C: 'Gerbong C',
      D: 'Gerbong D'
    },
    correctAnswer: 'D' // Urutan: A -> C -> B -> D
  },
  {
    orderIndex: 54,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Penalaran',
    question: 'Lima petugas (Rani, Sinta, Tono, Umar, dan Vino) menyelesaikan tugas secara berurutan. Tono selesai lebih cepat dari Umar, tetapi lebih lambat dari Rani. Vino selesai tepat setelah Umar. Jika Sinta selesai paling pertama, siapakah yang selesai pada urutan ketiga?',
    options: {
      A: 'Rani',
      B: 'Tono',
      C: 'Umar',
      D: 'Vino'
    },
    correctAnswer: 'B' // Urutan: 1. Sinta, 2. Rani, 3. Tono, 4. Umar, 5. Vino
  },
  {
    orderIndex: 55,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Penalaran',
    question: 'Jika hari Senin adalah jadwal pembersihan kaca eksterior, dan pembersihan ulang dilakukan setiap 3 hari sekali, maka pada hari apakah jadwal pembersihan kaca berikutnya dilakukan?',
    options: {
      A: 'Rabu',
      B: 'Kamis',
      C: 'Jumat',
      D: 'Sabtu'
    },
    correctAnswer: 'B' // Senin + 3 hari = Kamis
  },
  {
    orderIndex: 56,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Ketelitian',
    question: 'Perhatikan kode inventaris berikut: "KAI-KCIC-2026-SLN-0894". Manakah di antara pilihan di bawah ini yang SAMA PERSIS dengan kode tersebut?',
    options: {
      A: 'KAI-KCLC-2026-SLN-0894',
      B: 'KAI-KCIC-2026-SLN-0849',
      C: 'KAI-KCIC-2026-SLN-0894',
      D: 'KAI-KCIC-2025-SLN-0894'
    },
    correctAnswer: 'C'
  },
  {
    orderIndex: 57,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Ketelitian',
    question: 'Berapakah hasil dari perhitungan cepat berikut: (125 + 75) ÷ 4 × 3 - 25 = ...',
    options: {
      A: '115',
      B: '125',
      C: '135',
      D: '150'
    },
    correctAnswer: 'B' // (200) / 4 * 3 - 25 = 50 * 3 - 25 = 150 - 25 = 125
  },
  {
    orderIndex: 58,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Pemahaman Pola',
    question: 'Perhatikan pola huruf berikut: A, C, F, J, O, ... Huruf selanjutnya pada pola tersebut adalah...',
    options: {
      A: 'T',
      B: 'U',
      C: 'V',
      D: 'W'
    },
    correctAnswer: 'B' // A(1)+2=C(3)+3=F(6)+4=J(10)+5=O(15)+6=U(21)
  },
  {
    orderIndex: 59,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Pemahaman Pola',
    question: 'Perhatikan pola angka berpasangan berikut: (2 → 6), (4 → 12), (7 → 21), (11 → ...). Angka yang tepat untuk melengkapi pasangan terakhir adalah...',
    options: {
      A: '22',
      B: '31',
      C: '33',
      D: '44'
    },
    correctAnswer: 'C' // dikali 3: 11 * 3 = 33
  },
  {
    orderIndex: 60,
    section: 'Psychotest',
    category: 'Psychotest',
    subcategory: 'Pengambilan Keputusan Sederhana',
    question: 'Saat waktu transit kereta sangat singkat (10 menit), Anda melihat dua kondisi bersamaan: (1) tumpahan minuman di lorong pintu masuk penumpang dan (2) sedikit debu di bagian atas rak bagasi. Keputusan prioritas yang paling tepat adalah...',
    options: {
      A: 'Membersihkan debu di rak bagasi atas terlebih dahulu karena lebih mudah',
      B: 'Segera membersihkan dan mengeringkan tumpahan minuman di lorong pintu masuk serta memasang tanda pengaman agar penumpang tidak terpeleset, lalu melanjutkan bagian lain bila waktu tersisa',
      C: 'Menunggu hingga kereta berangkat agar tidak mengganggu penumpang',
      D: 'Meninggalkan kedua area dan langsung menuju ruang istirahat'
    },
    correctAnswer: 'B'
  }
];
