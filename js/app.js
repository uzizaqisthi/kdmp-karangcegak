import { supabase, formatRupiah } from './config.js';

const isOwnerPortal = () => window.location.pathname.toLowerCase().startsWith('/owner');

const JENIS_BARANG_LIST = [
  'Sembako',
  'Pupuk',
  'Bahan Makanan',
  'Peralatan Rumah Tangga',
  'Snack',
  'Kebutuhan Rumah Tangga',
  'Lain-lain',
  'Kemasan'
];

// Logo Kopdes Merah Putih Karangcegak untuk Header
function renderLogoKopdes(sizeClass = 'w-10 h-10') {
  return `
    <div class="${sizeClass} bg-white rounded-xl p-1 shadow-sm border border-red-200 flex items-center justify-center shrink-0 overflow-hidden">
      <img src="/logo-kdmp.jpg.jpe" alt="Logo KDMP Karangcegak" class="w-full h-full object-contain" />
    </div>
  `;
}

let state = {
  role: 'guest', // 'guest' | 'member' | 'owner'
  ownerViewMode: 'owner', // 'owner' | 'preview_guest' | 'preview_member'
  previewMemberId: null,
  currentUser: null,
  activeTab: 'katalog',
  profil: {},
  produk: [],
  anggota: [],
  calonAnggota: [],
  hadiahPoin: [],
  riwayatTukar: [],
  pesanan: [],
  pengeluaran: [],
  riwayatOpname: [],
  keranjang: [],
  kasirCart: [],
  searchQuery: '',
  sortProduk: 'nama_asc',
  filterKelompok: 'Semua',
  filterJenis: 'Semua',
  gridSize: 'sedang',
  searchKasir: '',
  searchProdukOwner: '',
  searchAnggota: '',
  sortAnggota: 'nomor_asc',
  kasirTipePembeli: 'member',
  editingAnggotaId: null
};

// Helper gambar untuk Canvas (Logo & QR)
function loadImageSafe(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Helper membungkus teks panjang di Canvas
function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let currentY = y;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, currentY);
      line = words[n] + ' ';
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, currentY);
  return currentY;
}

// ============================================================================
// GENERATOR KARTU ANGGOTA PNG HD (DEPAN SAJA UNTUK MEMBER • DEPAN-BELAKANG OWNER)
// ============================================================================
async function downloadCardPNG(member, profilKoperasi, includeBack = false) {
  const namaGerai = profilKoperasi?.nama_gerai || 'KOPERASI DESA MERAH PUTIH KARANGCEGAK';
  const alamatGerai =
    profilKoperasi?.alamat ||
    'Jl. Raya Karangcegak - Silado RT.006/RW.001, Desa Karangcegak, Kec. Sumbang, Kab. Banyumas';

  const cardW = 1012;
  const cardH = 638;
  const gap = 46;
  const pad = 24;

  const canvas = document.createElement('canvas');
  canvas.width = cardW + pad * 2;
  canvas.height = includeBack ? cardH * 2 + gap + pad * 2 : cardH + pad * 2;
  const ctx = canvas.getContext('2d');

  // Latar belakang kanvas luar
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const logoImg = await loadImageSafe('/logo-kdmp.jpg.jpe');
  const qrData = encodeURIComponent(member.nomor_anggota || 'KDMP-KARANGCEGAK');
  const qrImg = await loadImageSafe(
    `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&data=${qrData}`
  );

  // ---------------- SISI DEPAN KARTU ----------------
  const fx = pad;
  const fy = pad;

  const bgGrad = ctx.createLinearGradient(fx, fy, fx + cardW, fy + cardH);
  bgGrad.addColorStop(0, '#ffffff');
  bgGrad.addColorStop(0.68, '#fff5f5');
  bgGrad.addColorStop(1, '#fee2e2');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(fx, fy, cardW, cardH);

  // Header Merah
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(fx, fy, cardW, 162);

  // Garis Emas
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(fx, fy + 162, cardW, 12);

  // Bingkai Emas Sisi Depan
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 8;
  ctx.strokeRect(fx + 4, fy + 4, cardW - 8, cardH - 8);

  // Kotak Logo Putih
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(fx + 38, fy + 24, 114, 114, 16);
  ctx.fill();

  if (logoImg) {
    ctx.drawImage(logoImg, fx + 44, fy + 30, 102, 102);
  } else {
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('KDMP', fx + 55, fy + 90);
  }

  // Teks Header Depan
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 29px Arial, sans-serif';
  ctx.fillText(namaGerai.toUpperCase(), fx + 172, fy + 74);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('KARTU TANDA ANGGOTA & LOYALTY MEMBER RESMI', fx + 172, fy + 114);

  // Data Anggota
  ctx.fillStyle = '#6b7280';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('NOMOR ANGGOTA', fx + 46, fy + 228);

  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 42px Courier New, monospace';
  ctx.fillText(member.nomor_anggota || 'KDMP-0000000KC', fx + 46, fy + 276);

  ctx.fillStyle = '#6b7280';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('NAMA LENGKAP', fx + 46, fy + 338);

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 33px Arial, sans-serif';
  ctx.fillText((member.nama || '-').toUpperCase(), fx + 46, fy + 380);

  ctx.fillStyle = '#6b7280';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('ALAMAT DOMISILI', fx + 46, fy + 438);

  ctx.fillStyle = '#374151';
  ctx.font = '23px Arial, sans-serif';
  ctx.fillText((member.alamat || 'Desa Karangcegak, Kec. Sumbang').slice(0, 44), fx + 46, fy + 474);

  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 19px Arial, sans-serif';
  ctx.fillText('Desa Karangcegak, Kec. Sumbang, Kab. Banyumas', fx + 46, fy + 582);

  // Kotak QR Code
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#fca5a5';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(fx + 706, fy + 218, 250, 250, 18);
  ctx.fill();
  ctx.stroke();

  if (qrImg) {
    ctx.drawImage(qrImg, fx + 721, fy + 233, 220, 220);
  } else {
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 20px Courier New, monospace';
    ctx.fillText(member.nomor_anggota || 'KDMP', fx + 738, fy + 350);
  }

  ctx.fillStyle = '#4b5563';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillText('Tunjukkan QR ke Kasir Gerai', fx + 716, fy + 502);

  // ---------------- SISI BELAKANG KARTU (KHUSUS CETAK PENGURUS) ----------------
  if (includeBack) {
    // Garis potong putus-putus di tengah
    const cutY = fy + cardH + gap / 2;
    ctx.save();
    ctx.setLineDash([12, 10]);
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, cutY);
    ctx.lineTo(pad + cardW, cutY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#6b7280';
    ctx.font = '14px Arial, sans-serif';
    ctx.fillText('✂ POTONG / LIPAT DI GARIS INI (SISI DEPAN ATAS • SISI BELAKANG BAWAH)', pad + 210, cutY - 6);

    const bx = pad;
    const by = fy + cardH + gap;

    // Latar Sisi Belakang
    const backGrad = ctx.createLinearGradient(bx, by, bx + cardW, by + cardH);
    backGrad.addColorStop(0, '#ffffff');
    backGrad.addColorStop(1, '#fff5f5');
    ctx.fillStyle = backGrad;
    ctx.fillRect(bx, by, cardW, cardH);

    // Strip Atas Merah & Emas
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(bx, by, cardW, 76);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(bx, by + 76, cardW, 8);

    // Bingkai Emas Sisi Belakang
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 8;
    ctx.strokeRect(bx + 4, by + 4, cardW - 8, cardH - 8);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 23px Arial, sans-serif';
    ctx.fillText('TATA TERTIB, MANFAAT & KETENTUAN KEANGGOTAAN KDMP', bx + 42, by + 48);

    // Bagian 1: Tata Tertib & Manfaat Keanggotaan
    ctx.fillStyle = '#991b1b';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillText('A. TATA TERTIB & MANFAAT KEANGGOTAAN', bx + 42, by + 122);

    ctx.fillStyle = '#1f2937';
    ctx.font = '18px Arial, sans-serif';
    const tataTertib = [
      '1. Kartu ini merupakan bukti sah keanggotaan Koperasi Desa Merah Putih (KDMP) Karangcegak.',
      '2. Anggota berhak memperoleh layanan belanja kebutuhan pokok, produk UMKM, dan program koperasi.',
      '3. Pembelian barang bersubsidi (LPG 3 Kg, Beras SPHP, Pupuk) wajib sesuai NIK KTP asli yang terdaftar.',
      '4. Kartu bersifat pribadi dan tidak dapat dipindahtangankan kepada pihak lain.'
    ];
    tataTertib.forEach((line, idx) => {
      ctx.fillText(line, bx + 42, by + 152 + idx * 31);
    });

    // Bagian 2: Ketentuan Penukaran Poin
    ctx.fillStyle = '#991b1b';
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.fillText('B. KETENTUAN PENUKARAN POIN LOYALITAS', bx + 42, by + 298);

    ctx.fillStyle = '#1f2937';
    ctx.font = '18px Arial, sans-serif';
    const poinRules = [
      '1. Tunjukkan QR Code kartu kepada kasir saat bertransaksi di gerai untuk mengumpulkan Poin Belanja.',
      '2. Saldo poin dapat ditukarkan dengan barang kebutuhan pokok atau potongan belanja sesuai ketentuan KDMP.',
      '3. Penukaran poin dilakukan melalui akun anggota atau langsung di kasir dengan menunjukkan kartu ini.'
    ];
    poinRules.forEach((line, idx) => {
      ctx.fillText(line, bx + 42, by + 328 + idx * 31);
    });

    // Kotak Pengembalian Kartu Jika Ditemukan
    ctx.fillStyle = '#fef2f2';
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx + 42, by + 432, cardW - 84, 72, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#7f1d1d';
    ctx.font = 'italic bold 17px Arial, sans-serif';
    drawWrappedText(
      ctx,
      'Apabila menemukan kartu ini, mohon kesediaannya untuk mengembalikan kepada pemilik sesuai alamat yang tertera atau langsung ke Gerai Koperasi Desa Merah Putih (KDMP) Karangcegak.',
      bx + 58,
      by + 461,
      cardW - 116,
      25
    );

    // Bagian Bawah: Alamat Gerai Saja
    ctx.fillStyle = '#991b1b';
    ctx.font = 'bold 17px Arial, sans-serif';
    ctx.fillText('ALAMAT GERAI KDMP KARANGCEGAK:', bx + 42, by + 544);

    ctx.fillStyle = '#374151';
    ctx.font = '18px Arial, sans-serif';
    drawWrappedText(ctx, alamatGerai, bx + 42, by + 572, cardW - 84, 24);
  }

  const link = document.createElement('a');
  link.download = `Kartu-Anggota-${includeBack ? 'Depan-Belakang-' : ''}${member.nomor_anggota || member.nama}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

// ============================================================================
// EKSPOR EXCEL (ANGGOTA & KEUANGAN)
// ============================================================================
function downloadExcelAnggota(listAnggota) {
  const rows = listAnggota
    .map(
      (a, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>${a.nomor_anggota || '-'}</td>
        <td>${a.nama || '-'}</td>
        <td>'${a.nik || '-'}</td>
        <td>${a.no_hp || '-'}</td>
        <td>${a.alamat || '-
