import { supabase, formatRupiah } from './config.js';

const isOwnerPortal = () => window.location.pathname.toLowerCase().startsWith('/owner');

const JENIS_BARANG_LIST = [
  'Sembako',
  'Pupuk',
  'Bahan Makanan',
  'Bumbu & Bahan Dapur',
  'Makanan',
  'Minuman',
  'Snack',
  'Sabun-sabun',
  'Self Care',
  'Baby Care',
  'Peralatan Rumah Tangga',
  'Kebutuhan Rumah Tangga',
  'Kesehatan / P3K',
  'Packaging',
  'Lain-lain'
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
  promoIklan: [],
  promoSlideIndex: 0,
  popupSlideIndex: 0,
  showPromoPopup: true,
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
  editingAnggotaId: null,
  editingPengeluaranId: null,
  editingPemasukanId: null,
  filterBulanKeuangan: ''
};

let promoAutoTimer = null;

function startPromoAutoSlide() {
  if (promoAutoTimer) clearInterval(promoAutoTimer);
  promoAutoTimer = setInterval(() => {
    const aktifList = state.promoIklan.filter((x) => x.aktif !== false);
    const popupList = aktifList.filter((x) => x.is_popup !== false);
    let changed = false;

    if (aktifList.length > 1 && state.activeTab === 'katalog') {
      state.promoSlideIndex = (state.promoSlideIndex + 1) % aktifList.length;
      changed = true;
    }
    if (state.showPromoPopup && popupList.length > 1) {
      state.popupSlideIndex = (state.popupSlideIndex + 1) % popupList.length;
      changed = true;
    }
    if (changed && (!isOwnerPortal() || state.ownerViewMode !== 'owner')) {
      renderAll();
    }
  }, 4500);
}

// Helper gambar untuk Canvas & PDF (Logo & QR)
function loadImageSafe(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function getLogoPngDataUrl() {
  const img = await loadImageSafe('/logo-kdmp.jpg.jpe');
  if (!img) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 200;
    canvas.height = img.naturalHeight || 200;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL('image/png');
  } catch (_) {
    return null;
  }
}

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
// GENERATOR KARTU ANGGOTA PNG HD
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

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const logoImg = await loadImageSafe('/logo-kdmp.jpg.jpe');
  const qrData = encodeURIComponent(member.nomor_anggota || 'KDMP-KARANGCEGAK');
  const qrImg = await loadImageSafe(
    `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&data=${qrData}`
  );

  const fx = pad;
  const fy = pad;

  const bgGrad = ctx.createLinearGradient(fx, fy, fx + cardW, fy + cardH);
  bgGrad.addColorStop(0, '#ffffff');
  bgGrad.addColorStop(0.68, '#fff5f5');
  bgGrad.addColorStop(1, '#fee2e2');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(fx, fy, cardW, cardH);

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(fx, fy, cardW, 162);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(fx, fy + 162, cardW, 12);

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 8;
  ctx.strokeRect(fx + 4, fy + 4, cardW - 8, cardH - 8);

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

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 29px Arial, sans-serif';
  ctx.fillText(namaGerai.toUpperCase(), fx + 172, fy + 74);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('KARTU TANDA ANGGOTA & LOYALTY MEMBER RESMI', fx + 172, fy + 114);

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

  if (includeBack) {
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

    const backGrad = ctx.createLinearGradient(bx, by, bx + cardW, by + cardH);
    backGrad.addColorStop(0, '#ffffff');
    backGrad.addColorStop(1, '#fff5f5');
    ctx.fillStyle = backGrad;
    ctx.fillRect(bx, by, cardW, cardH);

    ctx.fillStyle = '#991b1b';
    ctx.fillRect(bx, by, cardW, 76);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(bx, by + 76, cardW, 8);

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 8;
    ctx.strokeRect(bx + 4, by + 4, cardW - 8, cardH - 8);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 23px Arial, sans-serif';
    ctx.fillText('TATA TERTIB, MANFAAT & KETENTUAN KEANGGOTAAN KDMP', bx + 42, by + 48);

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
        <td>${a.alamat || '-'}</td>
        <td style="text-align:right;">${a.poin || 0}</td>
      </tr>
    `
    )
    .join('');

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="UTF-8" /></head>
      <body>
        <table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:11pt;">
          <thead>
            <tr><th colspan="7" style="background:#b91c1c;color:#fff;font-size:13pt;">DAFTAR ANGGOTA KOPERASI DESA MERAH PUTIH KARANGCEGAK</th></tr>
            <tr style="background:#f3f4f6;font-weight:bold;">
              <th>No</th><th>Nomor Anggota</th><th>Nama Lengkap</th><th>NIK</th><th>No. HP</th><th>Alamat</th><th>Saldo Poin</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </body>
    </html>
  `;
  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Daftar-Anggota-KDMP-${new Date().toISOString().slice(0, 10)}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadExcelKeuangan(rows, periode) {
  const bodyHtml = rows
    .map(
      (r, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>${r.tanggal || '-'}</td>
        <td>${r.nama_barang}</td>
        <td style="text-align:center;">${r.qty}</td>
        <td>${r.satuan}</td>
        <td style="text-align:right;">${Number(r.harga_satuan || 0)}</td>
        <td style="text-align:right;">${Number(r.debet || 0)}</td>
        <td style="text-align:right;">${Number(r.kredit || 0)}</td>
        <td>${r.metode_bayar || '-'}</td>
        <td>${r.keterangan || '-'}</td>
      </tr>
    `
    )
    .join('');

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="UTF-8" /></head>
      <body>
        <table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:11pt;">
          <thead>
            <tr><th colspan="10" style="background:#b91c1c;color:#fff;font-size:13pt;">LAPORAN KEUANGAN GERAI KDMP KARANGCEGAK (${periode})</th></tr>
            <tr style="background:#f3f4f6;font-weight:bold;">
              <th>No</th><th>Tanggal</th><th>Uraian / Nama Barang</th><th>Qty</th><th>Satuan</th><th>Harga Satuan</th><th>Pemasukan (Debet)</th><th>Pengeluaran (Kredit)</th><th>Metode</th><th>Keterangan</th>
            </tr>
          </thead>
          <tbody>${bodyHtml}</tbody>
        </table>
      </body>
    </html>
  `;
  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Laporan-Keuangan-KDMP-${periode}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

// ============================================================================
// HELPER KATEGORI, JENIS & URUTAN
// ============================================================================
function getKelompokProduk(item) {
  if (
    item.is_subsidi ||
    (item.kelompok_barang || '').toLowerCase() === 'subsidi' ||
    (item.kategori || '').toLowerCase() === 'subsidi'
  ) {
    return 'Subsidi';
  }
  if (
    item.is_umkm ||
    (item.kelompok_barang || '').toLowerCase() === 'umkm' ||
    (item.kategori || '').toLowerCase() === 'umkm'
  ) {
    return 'UMKM';
  }
  return 'Non-Subsidi';
}

function getJenisProduk(item) {
  if (item.jenis_barang && JENIS_BARANG_LIST.includes(item.jenis_barang)) {
    return item.jenis_barang;
  }
  const kat = (item.kategori || '').trim();
  if (JENIS_BARANG_LIST.includes(kat)) return kat;

  const nama = (item.nama || '').toLowerCase();
  if (nama.includes('pupuk') || nama.includes('urea') || nama.includes('npk') || nama.includes('phonska')) return 'Pupuk';
  if (nama.includes('plastik') || kat === 'Packaging') return 'Packaging';
  if (nama.includes('beras') || nama.includes('minyak') || nama.includes('gula') || nama.includes('terigu') || nama.includes('lpg'))
    return 'Sembako';
  return 'Lain-lain';
}

function sortListProduk(list, mode) {
  const arr = [...list];
  if (mode === 'nama_desc') return arr.sort((a, b) => (b.nama || '').localeCompare(a.nama || '', 'id'));
  if (mode === 'harga_asc') return arr.sort((a, b) => Number(a.harga || 0) - Number(b.harga || 0));
  if (mode === 'harga_desc') return arr.sort((a, b) => Number(b.harga || 0) - Number(a.harga || 0));
  return arr.sort((a, b) => (a.nama || '').localeCompare(b.nama || '', 'id'));
}

function sortListAnggota(list, mode) {
  const arr = [...list];
  if (mode === 'nama_asc') return arr.sort((a, b) => (a.nama || '').localeCompare(b.nama || '', 'id'));
  if (mode === 'nama_desc') return arr.sort((a, b) => (b.nama || '').localeCompare(a.nama || '', 'id'));
  return arr.sort((a, b) => (a.nomor_anggota || '').localeCompare(b.nomor_anggota || '', 'id'));
}

async function uploadFotoProdukSafe(file, prefix = 'produk', maxSide = 420) {
  const fileName = `${prefix}-${Date.now()}-${file.name.replace(/\s+/g, '-')}`;
  const { error: upErr } = await supabase.storage.from('produk-images').upload(fileName, file);

  if (!upErr) {
    const { data: pub } = supabase.storage.from('produk-images').getPublicUrl(fileName);
    return pub.publicUrl;
  }

  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('Gagal memproses file gambar.'));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

// ============================================================================
// DOWNLOAD PRICELIST READY STOCK: VERSI EXCEL (.XLS) & VERSI PDF BERLOGO
// ============================================================================
function getReadyStockSorted() {
  return sortListProduk(
    state.produk.filter(
      (item) =>
        !item.sembunyikan_katalog &&
        getJenisProduk(item) !== 'Packaging' &&
        (item.stok_display ?? item.stok ?? 0) > 0
    ),
    'nama_asc'
  );
}

window.downloadPricelistReadyStock = () => {
  const readyItems = getReadyStockSorted();
  if (readyItems.length === 0) {
    return alert('Belum ada produk berstatus ready stock untuk diunduh.');
  }

  const tanggalCetak = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  const rowsHtml = readyItems
    .map(
      (item, index) => `
      <tr>
        <td style="text-align:center;">${index + 1}</td>
        <td>${item.nama}</td>
        <td style="text-align:right;">${Number(item.harga || 0)}</td>
        <td style="text-align:center;">${item.satuan || 'Pcs'}</td>
        <td>${getJenisProduk(item)}</td>
        <td>${getKelompokProduk(item)}</td>
      </tr>
    `
    )
    .join('');

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="UTF-8" /></head>
      <body>
        <table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:11pt;">
          <thead>
            <tr>
              <th colspan="6" style="background:#b91c1c;color:#ffffff;font-size:13pt;text-align:left;">
                DAFTAR HARGA BARANG TERSEDIA (READY STOCK) — ${(state.profil.nama_gerai || 'KDMP KARANGCEGAK').toUpperCase()}
              </th>
            </tr>
            <tr>
              <th colspan="6" style="background:#fef2f2;color:#7f1d1d;font-size:10pt;text-align:left;">
                ${state.profil.alamat || 'Jalan Raya Karangcegak - Silado RT.006/RW.001, Desa Karangcegak, Kec. Sumbang, Kab. Banyumas'} | Dicetak: ${tanggalCetak}
              </th>
            </tr>
            <tr style="background:#f3f4f6;font-weight:bold;">
              <th>No</th>
              <th>Nama Barang</th>
              <th>Harga Barang (Rp)</th>
              <th>Satuan</th>
              <th>Jenis Barang</th>
              <th>Kelompok Barang</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
    </html>
  `;

  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Pricelist-Ready-Stock-KDMP-${new Date().toISOString().slice(0, 10)}.xls`;
  a.click();
  URL.revokeObjectURL(url);
};

window.downloadPricelistPDF = async () => {
  const readyItems = getReadyStockSorted();
  if (readyItems.length === 0) {
    return alert('Belum ada produk berstatus ready stock untuk dicetak ke PDF.');
  }

  try {
    if (!window.jspdf) {
      await new Promise((resolve, reject) => {
        const sc = document.createElement('script');
        sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
        sc.onload = resolve;
        sc.onerror = reject;
        document.head.appendChild(sc);
      });
    }
    if (!window.jspdf?.jsPDF?.API?.autoTable) {
      await new Promise((resolve, reject) => {
        const sc2 = document.createElement('script');
        sc2.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js';
        sc2.onload = resolve;
        sc2.onerror = reject;
        document.head.appendChild(sc2);
      });
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const logoDataUrl = await getLogoPngDataUrl();

    const tanggalCetak = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });

    const namaHeader = `DAFTAR HARGA BARANG TERSEDIA - ${(state.profil.nama_gerai || 'KDMP KARANGCEGAK').toUpperCase()}`;
    const alamatHeader = `${
      state.profil.alamat ||
      'Jalan Raya Karangcegak - Silado RT.006/RW.001, Desa Karangcegak, Kec. Sumbang, Kab. Banyumas, Jawa Tengah | Kode Pos 53183'
    } | Dicetak: ${tanggalCetak}`;

    let textStartX = 14;
    let textMaxW = 182;
    if (logoDataUrl) {
      doc.addImage(logoDataUrl, 'PNG', 14, 12, 16, 16);
      textStartX = 33;
      textMaxW = 163;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(185, 28, 28);
    const titleLines = doc.splitTextToSize(namaHeader, textMaxW);
    doc.text(titleLines, textStartX, 17);

    const afterTitleY = 17 + titleLines.length * 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(75, 85, 99);
    const alamatLines = doc.splitTextToSize(alamatHeader, textMaxW);
    doc.text(alamatLines, textStartX, afterTitleY);

    const startY = Math.max(logoDataUrl ? 31 : 26, afterTitleY + alamatLines.length * 4 + 3);

    const tableBody = readyItems.map((item, idx) => [
      idx + 1,
      item.nama,
      formatRupiah(item.harga),
      item.satuan || 'Pcs',
      getJenisProduk(item),
      getKelompokProduk(item) === 'Subsidi' ? 'Subsidi (Wajib KTP)' : getKelompokProduk(item)
    ]);

    doc.autoTable({
      startY,
      head: [['No', 'Nama Barang', 'Harga Barang', 'Satuan', 'Jenis Barang', 'Kelompok Barang']],
      body: tableBody,
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 2.5,
        textColor: [31, 41, 55],
        lineColor: [209, 213, 219],
        lineWidth: 0.2
      },
      headStyles: {
        fillColor: [185, 28, 28],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center'
      },
      alternateRowStyles: {
        fillColor: [254, 242, 242]
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { halign: 'left', cellWidth: 58 },
        2: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
        3: { halign: 'center', cellWidth: 20 },
        4: { halign: 'left', cellWidth: 34 },
        5: { halign: 'left', cellWidth: 32 }
      }
    });

    const finalY = (doc.lastAutoTable?.finalY || startY + 20) + 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(55, 65, 81);
    doc.text(
      `Total barang tersedia: ${readyItems.length} item. Pembelian barang subsidi wajib menunjukkan KTP asli.`,
      14,
      Math.min(finalY, 285)
    );

    doc.save(`Pricelist-Ready-Stock-KDMP-${new Date().toISOString().slice(0, 10)}.pdf`);
  } catch (err) {
    alert('Gagal membuat file PDF: ' + err.message);
  }
};

export async function initApp() {
  try {
    const [
      { data: profil },
      { data: produk },
      { data: anggota },
      { data: calon },
      { data: hadiah },
      { data: riwayatTukar },
      { data: pesanan },
      { data: pengeluaran },
      { data: opname },
      { data: promoIklan }
    ] = await Promise.all([
      supabase.from('profil_koperasi').select('*').eq('id', 1).single(),
      supabase.from('produk').select('*').order('nama', { ascending: true }),
      supabase.from('anggota').select('*').order('id', { ascending: true }),
      supabase.from('calon_anggota').select('*').order('created_at', { ascending: false }),
      supabase.from('hadiah_poin').select('*').order('poin_dibutuhkan', { ascending: true }),
      supabase.from('riwayat_tukar_poin').select('*').order('created_at', { ascending: false }),
      supabase.from('pesanan').select('*').order('created_at', { ascending: false }),
      supabase.from('pengeluaran_operasional').select('*').order('tanggal', { ascending: false }),
      supabase.from('riwayat_opname').select('*').order('created_at', { ascending: false }),
      supabase.from('promo_iklan').select('*').order('urutan', { ascending: true })
    ]);

    state.profil = profil || {};
    state.produk = produk || [];
    state.anggota = anggota || [];
    state.calonAnggota = calon || [];
    state.hadiahPoin = hadiah || [];
    state.riwayatTukar = riwayatTukar || [];
    state.pesanan = pesanan || [];
    state.pengeluaran = pengeluaran || [];
    state.riwayatOpname = opname || [];
    state.promoIklan = promoIklan || [];

    if (state.role === 'member' && state.currentUser) {
      const freshUser = state.anggota.find((a) => a.id === state.currentUser.id);
      if (freshUser) state.currentUser = freshUser;
    }

    startPromoAutoSlide();
    renderAll();
  } catch (err) {
    document.getElementById('app-root').innerHTML = `
      <div class="p-6 max-w-md mx-auto mt-10 bg-red-50 border border-red-200 rounded-xl text-red-800 text-sm">
        <strong>Gagal memuat data Supabase:</strong> ${err.message}
      </div>
    `;
  }
}

// ============================================================================
// NAVIGASI, SLIDE IKLAN, PENCARIAN, PENGURUTAN & UKURAN GRID
// ============================================================================
window.setTab = (tabName) => {
  state.activeTab = tabName;
  renderAll();
};

window.geserSlidePromo = (delta, isPopup = false) => {
  const aktifList = state.promoIklan.filter((x) => x.aktif !== false);
  const targetList = isPopup ? aktifList.filter((x) => x.is_popup !== false) : aktifList;
  if (targetList.length === 0) return;

  if (isPopup) {
    state.popupSlideIndex = (state.popupSlideIndex + delta + targetList.length) % targetList.length;
  } else {
    state.promoSlideIndex = (state.promoSlideIndex + delta + targetList.length) % targetList.length;
  }
  renderAll();
};

window.pilihSlidePromo = (idx, isPopup = false) => {
  if (isPopup) state.popupSlideIndex = idx;
  else state.promoSlideIndex = idx;
  renderAll();
};

window.tutupPopupPromo = () => {
  state.showPromoPopup = false;
  renderAll();
};

window.bukaPopupPromoLagi = () => {
  state.showPromoPopup = true;
  state.popupSlideIndex = 0;
  renderAll();
};

window.setFilterKelompok = (kelompok) => {
  state.filterKelompok = kelompok;
  renderAll();
};

window.setFilterJenis = (jenis) => {
  state.filterJenis = jenis;
  renderAll();
};

window.setGridSize = (size) => {
  state.gridSize = size;
  renderAll();
};

window.setSearchQuery = (val) => {
  state.searchQuery = val.toLowerCase();
  renderAll();
};

window.setSortProduk = (val) => {
  state.sortProduk = val;
  renderAll();
};

window.setSearchKasir = (val) => {
  state.searchKasir = val.toLowerCase();
  renderAll();
};

window.setSearchProdukOwner = (val) => {
  state.searchProdukOwner = val.toLowerCase();
  renderAll();
};

window.setSearchAnggota = (val) => {
  state.searchAnggota = val.toLowerCase();
  renderAll();
};

window.setSortAnggota = (val) => {
  state.sortAnggota = val;
  renderAll();
};

window.setKasirTipePembeli = (tipe) => {
  state.kasirTipePembeli = tipe;
  renderAll();
};

window.setFilterBulanKeuangan = (val) => {
  state.filterBulanKeuangan = val;
  renderAll();
};

window.switchOwnerView = (mode, memberId = null) => {
  if (state.role !== 'owner') return;
  state.ownerViewMode = mode;
  state.keranjang = [];

  if (mode === 'owner') {
    state.currentUser = { nama: 'Pengurus / Owner KDMP' };
    state.activeTab = 'owner_pesanan';
  } else if (mode === 'preview_guest') {
    state.currentUser = null;
    state.activeTab = 'katalog';
    state.showPromoPopup = true;
  } else if (mode === 'preview_member') {
    const target = state.anggota.find((a) => a.id === Number(memberId)) || state.anggota[0];
    if (!target) {
      alert('Belum ada data anggota untuk disimulasikan.');
      state.ownerViewMode = 'owner';
      return;
    }
    state.previewMemberId = target.id;
    state.currentUser = target;
    state.activeTab = 'katalog';
    state.showPromoPopup = true;
  }
  renderAll();
};

window.loginOwnerPortal = (e) => {
  e.preventDefault();
  const userInput = document.getElementById('owner-user').value.trim();
  const passInput = document.getElementById('owner-pass').value.trim();
  const validPass = state.profil.password_owner || 'admin123';

  if (userInput.toLowerCase() === 'owner' && passInput === validPass) {
    state.role = 'owner';
    state.ownerViewMode = 'owner';
    state.currentUser = { nama: 'Pengurus / Owner KDMP' };
    state.activeTab = 'owner_pesanan';
    renderAll();
  } else {
    alert('Username atau Password Pengurus / Owner salah.');
  }
};

window.loginMemberPublic = () => {
  const idInput = document.getElementById('login-id')?.value.trim();
  const passInput = document.getElementById('login-pass')?.value.trim();
  if (!idInput || !passInput) return alert('Masukkan Nomor Anggota / HP dan Password.');

  if (idInput.toLowerCase() === 'owner') {
    return alert('Halaman ini khusus Anggota. Pengurus silakan masuk melalui link khusus /owner.');
  }

  const found = state.anggota.find(
    (a) => (a.nomor_anggota === idInput || a.no_hp === idInput) && a.password === passInput
  );

  if (found) {
    if (found.status === 'nonaktif') return alert('Akun anggota nonaktif. Hubungi pengurus KDMP.');
    state.role = 'member';
    state.currentUser = found;
    state.activeTab = 'katalog';
    state.showPromoPopup = true;
    renderAll();
  } else {
    alert('Nomor Anggota / HP atau Password tidak cocok.');
  }
};

window.logoutKDMP = () => {
  state.role = 'guest';
  state.ownerViewMode = 'owner';
  state.currentUser = null;
  state.keranjang = [];
  state.kasirCart = [];
  state.activeTab = 'katalog';
  renderAll();
};

// ============================================================================
// AKSI TAMU & ANGGOTA
// ============================================================================
window.submitCalonAnggota = async (e) => {
  e.preventDefault();
  const nik = document.getElementById('reg-nik').value.trim();
  if (nik.length !== 16 || !/^\d+$/.test(nik)) {
    return alert('NIK harus terdiri dari 16 digit angka sesuai KTP.');
  }

  const payload = {
    nama: document.getElementById('reg-nama').value.trim(),
    nik,
    tempat_lahir: document.getElementById('reg-tmplahir').value.trim(),
    tanggal_lahir: document.getElementById('reg-tgllahir').value,
    no_hp: document.getElementById('reg-hp').value.trim(),
    alamat: document.getElementById('reg-alamat').value.trim(),
    password_pilihan: document.getElementById('reg-pass').value.trim(),
    status: 'menunggu'
  };

  const { error } = await supabase.from('calon_anggota').insert([payload]);
  if (error) return alert('Gagal mengirim pendaftaran: ' + error.message);

  alert('Pendaftaran berhasil dikirim! Pengurus KDMP akan memverifikasi data Anda.');
  e.target.reset();
  await initApp();
};

const isActingAsMember = () =>
  state.role === 'member' || (state.role === 'owner' && state.ownerViewMode === 'preview_member');

function getOpsiPlastik() {
  const dariProduk = state.produk.filter(
    (p) => getJenisProduk(p) === 'Packaging' || (p.nama || '').toLowerCase().includes('plastik')
  );
  if (dariProduk.length > 0) return dariProduk;
  return [
    { id: 'plastik-kecil', nama: 'Kantong Plastik Sedang', harga: 500, satuan: 'Lembar', isVirtual: true },
    { id: 'plastik-besar', nama: 'Kantong Plastik Besar', harga: 1000, satuan: 'Lembar', isVirtual: true }
  ];
}

function getMetodePembayaranAktif() {
  const p = state.profil;
  const list = [];
  if (p.metode_tunai_aktif !== false) list.push({ value: 'Tunai', label: 'Bayar Tunai di Gerai / COD' });
  if (p.metode_transfer_aktif !== false) list.push({ value: 'Transfer', label: 'Transfer Bank Koperasi' });
  if (p.metode_qris_aktif !== false) list.push({ value: 'QRIS', label: 'Scan QRIS Koperasi' });
  return list.length > 0 ? list : [{ value: 'Tunai', label: 'Bayar Tunai di Gerai / COD' }];
}

function hitungPoinDariNominal(nominal) {
  const p = state.profil;
  if (p.sistem_poin_aktif === false) return 0;
  const minimalBelanja = Math.max(1, Number(p.belanja_per_poin || 50000));
  return Math.floor(Math.max(0, Number(nominal || 0)) / minimalBelanja);
}

window.updateInfoMetodeBayarCheckout = () => {
  const metode = document.getElementById('co-metode-bayar')?.value || 'Tunai';
  const box = document.getElementById('co-info-pembayaran');
  if (!box) return;

  const p = state.profil;
  if (metode === 'Transfer') {
    box.className = 'bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-950 space-y-1';
    box.innerHTML = `
      <p class="font-bold">Detail Rekening Transfer Koperasi:</p>
      <p>Bank: <strong>${p.bank_nama || 'Belum diatur pengurus'}</strong></p>
      <p>No. Rekening: <strong class="font-mono text-sm select-all">${p.no_rekening || '-'}</strong></p>
      <p>Atas Nama: <strong>${p.atas_nama_rekening || p.nama_gerai || '-'}</strong></p>
      <p class="text-[11px] text-blue-700 pt-0.5">Simpan bukti transfer dan kirimkan ke WA pengurus jika diperlukan.</p>
    `;
  } else if (metode === 'QRIS') {
    box.className = 'bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 space-y-2 text-center';
    if (p.qris_url) {
      box.innerHTML = `
        <p class="font-bold text-left">Scan QRIS Pembayaran Koperasi:</p>
        <img src="${p.qris_url}" alt="QRIS Pembayaran KDMP" class="w-48 h-48 mx-auto rounded-xl border bg-white p-2 object-contain" />
        <p class="text-[11px] text-amber-800">Scan kode QRIS di atas melalui aplikasi mobile banking / e-wallet Anda.</p>
      `;
    } else {
      box.innerHTML = `<p class="text-amber-800">QRIS belum diunggah oleh pengurus. Silakan pilih metode pembayaran lain atau hubungi gerai.</p>`;
    }
  } else {
    box.className = 'hidden';
    box.innerHTML = '';
  }
};

window.hitungUlangRingkasanCheckout = () => {
  const p = state.profil;
  const subtotal = state.keranjang.reduce((s, i) => s + Number(i.harga) * i.qty, 0);
  const metodeAmbil = document.getElementById('co-metode-ambil')?.value || 'ambil_langsung';
  const ongkir = metodeAmbil === 'kurir_desa' ? Number(p.tarif_ongkir || 3000) : 0;

  const plastikSelect = document.getElementById('co-plastik-jenis');
  const plastikQty = Number(document.getElementById('co-plastik-qty')?.value || 0);
  const hargaPlastik = Number(plastikSelect?.selectedOptions?.[0]?.dataset?.harga || 0);
  const biayaPlastik = plastikSelect?.value ? hargaPlastik * plastikQty : 0;

  const pakaiPoin = document.getElementById('co-pakai-poin')?.checked || false;
  const nilaiPerPoin = Number(p.nilai_rupiah_per_poin || 1000);
  let diskonPoin = 0;
  if (pakaiPoin && (state.currentUser?.poin || 0) > 0) {
    const maksDiskon = subtotal + ongkir + biayaPlastik;
    diskonPoin = Math.min(maksDiskon, (state.currentUser.poin || 0) * nilaiPerPoin);
  }

  const totalAkhir = Math.max(0, subtotal + ongkir + biayaPlastik - diskonPoin);
  const nominalKenaPoin = state.keranjang
    .filter((i) => i.dapat_poin !== false)
    .reduce((sum, i) => sum + Number(i.harga) * i.qty, 0);
  const estimasiPoin = hitungPoinDariNominal(nominalKenaPoin);

  const elOngkir = document.getElementById('ringkasan-ongkir');
  const elPlastik = document.getElementById('ringkasan-plastik');
  const elDiskon = document.getElementById('ringkasan-diskon');
  const elTotal = document.getElementById('ringkasan-total');
  const elEstPoin = document.getElementById('ringkasan-estimasi-poin');

  if (elOngkir) elOngkir.textContent = ongkir > 0 ? formatRupiah(ongkir) : 'Gratis (Rp 0)';
  if (elPlastik) elPlastik.textContent = formatRupiah(biayaPlastik);
  if (elDiskon) elDiskon.textContent = diskonPoin > 0 ? `-${formatRupiah(diskonPoin)}` : 'Rp 0';
  if (elTotal) elTotal.textContent = formatRupiah(totalAkhir);
  if (elEstPoin) elEstPoin.textContent = `+${estimasiPoin} Poin`;
};

window.tambahKeranjang = (produkId) => {
  if (!isActingAsMember()) {
    return alert('Silakan masuk menggunakan akun Anggota KDMP terlebih dahulu untuk memesan barang.');
  }
  const item = state.produk.find((p) => p.id === produkId);
  if (!item) return;

  const stokTersedia = item.stok_display ?? item.stok ?? 0;
  const existing = state.keranjang.find((k) => k.id === produkId);

  if (existing) {
    if (existing.qty + 1 > stokTersedia) return alert('Jumlah melebihi stok display tersedia.');
    existing.qty += 1;
  } else {
    if (stokTersedia < 1) return alert('Stok display sedang habis.');
    state.keranjang.push({ ...item, qty: 1 });
  }
  renderAll();
};

window.ubahQtyKeranjang = (produkId, delta) => {
  const idx = state.keranjang.findIndex((k) => k.id === produkId);
  if (idx === -1) return;
  const item = state.keranjang[idx];
  const stokTersedia = item.stok_display ?? item.stok ?? 0;
  const nextQty = item.qty + delta;

  if (nextQty <= 0) {
    state.keranjang.splice(idx, 1);
  } else if (nextQty <= stokTersedia) {
    item.qty = nextQty;
  } else {
    alert('Jumlah sudah mencapai batas stok tersedia.');
  }
  renderAll();
};

window.checkoutMember = async (e) => {
  e.preventDefault();
  if (!isActingAsMember() || !state.currentUser) return;
  if (state.keranjang.length === 0) return alert('Keranjang belanja masih kosong.');

  const metodeAmbil = document.getElementById('co-metode-ambil').value;
  const jadwalAtauAlamat = document.getElementById('co-jadwal-alamat').value.trim();
  const metodeBayar = document.getElementById('co-metode-bayar').value;
  const pakaiPoin = document.getElementById('co-pakai-poin')?.checked || false;

  if (metodeAmbil === 'kurir_desa' && !jadwalAtauAlamat) {
    return alert('Wajib mengisi alamat lengkap (RT/RW/Dusun) untuk pengantaran Kurir Desa.');
  }

  const adaSubsidi = state.keranjang.some((k) => getKelompokProduk(k) === 'Subsidi');
  const nikSubsidi = document.getElementById('co-nik-subsidi')?.value.trim() || state.currentUser.nik || '';
  if (adaSubsidi && (nikSubsidi.length !== 16 || !/^\d+$/.test(nikSubsidi))) {
    return alert('Keranjang berisi barang Subsidi. Wajib mengisi 16 digit NIK pembeli sesuai KTP.');
  }

  const subtotal = state.keranjang.reduce((sum, i) => sum + Number(i.harga) * i.qty, 0);
  const ongkir = metodeAmbil === 'kurir_desa' ? Number(state.profil.tarif_ongkir || 3000) : 0;

  const plastikId = document.getElementById('co-plastik-jenis')?.value || '';
  const plastikQty = Number(document.getElementById('co-plastik-qty')?.value || 0);
  const opsiPlastik = getOpsiPlastik();
  const plastikDipilih =
    plastikId && plastikQty > 0 ? opsiPlastik.find((pl) => String(pl.id) === String(plastikId)) : null;
  const biayaPlastik = plastikDipilih ? Number(plastikDipilih.harga) * plastikQty : 0;

  let poinDipakai = 0;
  let diskonPoin = 0;
  const nilaiPerPoin = Number(state.profil.nilai_rupiah_per_poin || 1000);
  if (pakaiPoin && (state.currentUser.poin || 0) > 0) {
    const maksDiskon = subtotal + ongkir + biayaPlastik;
    const nilaiSaldoPoin = (state.currentUser.poin || 0) * nilaiPerPoin;
    diskonPoin = Math.min(maksDiskon, nilaiSaldoPoin);
    poinDipakai = Math.ceil(diskonPoin / nilaiPerPoin);
  }

  const totalBayar = Math.max(0, subtotal + ongkir + biayaPlastik - diskonPoin);
  const nominalKenaPoin = state.keranjang
    .filter((i) => i.dapat_poin !== false)
    .reduce((sum, i) => sum + Number(i.harga) * i.qty, 0);
  const poinDidapat = hitungPoinDariNominal(nominalKenaPoin);

  const daftarBarang = state.keranjang.map((i) => ({
    id: i.id,
    nama: i.nama,
    jenis: getJenisProduk(i),
    kelompok: getKelompokProduk(i),
    qty: i.qty,
    satuan: i.satuan,
    harga: Number(i.harga)
  }));

  if (plastikDipilih) {
    daftarBarang.push({
      id: plastikDipilih.id,
      nama: plastikDipilih.nama,
      jenis: 'Packaging',
      kelompok: 'Non-Subsidi',
      qty: plastikQty,
      satuan: plastikDipilih.satuan || 'Lembar',
      harga: Number(plastikDipilih.harga)
    });
  }

  const { error } = await supabase.from('pesanan').insert([
    {
      nomor_anggota: state.currentUser.nomor_anggota,
      nama_anggota: state.currentUser.nama,
      daftar_barang: daftarBarang,
      total_harga: totalBayar,
      metode_ambil: metodeAmbil,
      jadwal_atau_alamat: jadwalAtauAlamat || 'Ambil langsung di gerai',
      ongkir,
      status: 'menunggu_konfirmasi',
      nik_pembeli: adaSubsidi ? nikSubsidi : null,
      poin_dipakai: poinDipakai,
      diskon_poin: diskonPoin,
      metode_bayar: metodeBayar,
      poin_didapat: poinDidapat,
      unread_member: false
    }
  ]);

  if (error) return alert('Gagal membuat pesanan: ' + error.message);

  for (const item of state.keranjang) {
    const sisaDisplay = Math.max(0, (item.stok_display ?? item.stok ?? 0) - item.qty);
    await supabase.from('produk').update({ stok_display: sisaDisplay, stok: sisaDisplay }).eq('id', item.id);
  }

  if (plastikDipilih && !plastikDipilih.isVirtual) {
    const sisaPlastik = Math.max(0, (plastikDipilih.stok_display ?? plastikDipilih.stok ?? 0) - plastikQty);
    await supabase.from('produk').update({ stok_display: sisaPlastik, stok: sisaPlastik }).eq('id', plastikDipilih.id);
  }

  if (poinDipakai > 0) {
    await supabase
      .from('anggota')
      .update({ poin: Math.max(0, (state.currentUser.poin || 0) - poinDipakai) })
      .eq('id', state.currentUser.id);
  }

  state.keranjang = [];
  alert(`Pesanan berhasil dikirim! Total tagihan: ${formatRupiah(totalBayar)} • Estimasi poin: +${poinDidapat} poin.`);
  state.activeTab = 'pesanan_saya';
  await initApp();
};

window.tukarHadiahMember = async (hadiahId) => {
  const hadiah = state.hadiahPoin.find((h) => h.id === hadiahId);
  if (!hadiah || !state.currentUser) return;

  if ((state.currentUser.poin || 0) < hadiah.poin_dibutuhkan) {
    return alert('Saldo poin Anda belum mencukupi untuk hadiah ini.');
  }
  if ((hadiah.stok || 0) <= 0) {
    return alert('Stok hadiah sedang habis.');
  }

  if (!confirm(`Tukarkan ${hadiah.poin_dibutuhkan} poin untuk mendapatkan "${hadiah.nama_hadiah}"?`)) return;

  const kodeVoucher = 'VCR-' + Math.random().toString(36).substring(2, 8).toUpperCase();
  const sisaPoin = (state.currentUser.poin || 0) - hadiah.poin_dibutuhkan;

  const { error } = await supabase.from('riwayat_tukar_poin').insert([
    {
      kode_voucher: kodeVoucher,
      nomor_anggota: state.currentUser.nomor_anggota,
      nama_anggota: state.currentUser.nama,
      nama_hadiah: hadiah.nama_hadiah,
      poin_dipakai: hadiah.poin_dibutuhkan,
      status: 'menunggu_diambil'
    }
  ]);

  if (error) return alert('Gagal menukar poin: ' + error.message);

  await supabase.from('anggota').update({ poin: sisaPoin }).eq('id', state.currentUser.id);
  await supabase.from('hadiah_poin').update({ stok: hadiah.stok - 1 }).eq('id', hadiah.id);

  alert(`Berhasil! Kode Voucher Anda: ${kodeVoucher}. Tunjukkan kode ini ke kasir gerai untuk mengambil barang.`);
  await initApp();
};

// ============================================================================
// AKSI OWNER (PROMO SLIDE, PESANAN, KASIR, SINKRON POS AGRINAS, PRODUK, ANGGOTA)
// ============================================================================
window.tambahPromoIklan = async (e) => {
  e.preventDefault();
  const fileInput = document.getElementById('promo-file');
  const file = fileInput?.files?.[0];
  if (!file) return alert('Pilih gambar banner/poster promo terlebih dahulu.');

  try {
    const gambarUrl = await uploadFotoProdukSafe(file, 'promo-kdmp', 960);
    const payload = {
      judul: document.getElementById('promo-judul').value.trim(),
      gambar_url: gambarUrl,
      is_popup: document.getElementById('promo-is-popup').checked,
      aktif: true,
      urutan: state.promoIklan.length + 1
    };

    const { error } = await supabase.from('promo_iklan').insert([payload]);
    if (error) {
      return alert(
        'Gagal menyimpan iklan: ' +
          error.message +
          '\n(Pastikan tabel promo_iklan sudah dibuat di SQL Editor Supabase)'
      );
    }

    e.target.reset();
    alert('Gambar promo/info berhasil ditambahkan ke slide & popup!');
    await initApp();
  } catch (err) {
    alert(err.message);
  }
};

window.toggleStatusPromo = async (id, field, currentVal) => {
  const { error } = await supabase
    .from('promo_iklan')
    .update({ [field]: !currentVal })
    .eq('id', id);
  if (error) return alert('Gagal memperbarui status iklan: ' + error.message);
  await initApp();
};

window.hapusPromoIklan = async (id) => {
  if (!confirm('Hapus gambar promo/info ini?')) return;
  const { error } = await supabase.from('promo_iklan').delete().eq('id', id);
  if (error) return alert('Gagal menghapus iklan: ' + error.message);
  await initApp();
};

window.updateStatusPesanan = async (pesananId, statusBaru) => {
  const pesanan = state.pesanan.find((p) => p.id === pesananId);
  if (!pesanan) return;

  const { error } = await supabase
    .from('pesanan')
    .update({
      status: statusBaru,
      waktu_update: new Date().toLocaleString('id-ID'),
      unread_member: true
    })
    .eq('id', pesananId);

  if (error) return alert('Gagal memperbarui status: ' + error.message);

  if (statusBaru === 'selesai' && pesanan.nomor_anggota && (pesanan.poin_didapat || 0) > 0) {
    const member = state.anggota.find((a) => a.nomor_anggota === pesanan.nomor_anggota);
    if (member) {
      await supabase
        .from('anggota')
        .update({ poin: (member.poin || 0) + pesanan.poin_didapat })
        .eq('id', member.id);
    }
  }

  await initApp();
};

window.sinkronNikMemberKasir = (val) => {
  const input = (val || '').trim();
  const member = state.anggota.find(
    (a) => a.nomor_anggota?.toUpperCase() === input.toUpperCase() || a.no_hp === input
  );
  const nikInput = document.getElementById('kasir-nik-subsidi');
  if (member && member.nik && nikInput) {
    nikInput.value = member.nik;
  }
};

function preserveKasirInputs(fn) {
  const prevMember = document.getElementById('kasir-member-id')?.value || '';
  const prevGuestName = document.getElementById('kasir-guest-nama')?.value || '';
  const prevNik = document.getElementById('kasir-nik-subsidi')?.value || '';
  const prevAgrinas = document.getElementById('kasir-ref-agrinas')?.value || '';
  const prevMetode = document.getElementById('kasir-metode-bayar')?.value || 'Tunai';

  fn();
  renderAll();

  if (document.getElementById('kasir-member-id')) document.getElementById('kasir-member-id').value = prevMember;
  if (document.getElementById('kasir-guest-nama')) document.getElementById('kasir-guest-nama').value = prevGuestName;
  if (document.getElementById('kasir-ref-agrinas')) document.getElementById('kasir-ref-agrinas').value = prevAgrinas;
  if (document.getElementById('kasir-metode-bayar')) document.getElementById('kasir-metode-bayar').value = prevMetode;

  const nikEl = document.getElementById('kasir-nik-subsidi');
  if (nikEl) {
    if (prevNik) {
      nikEl.value = prevNik;
    } else if (prevMember && state.kasirTipePembeli === 'member') {
      window.sinkronNikMemberKasir(prevMember);
    }
  }
}

window.tambahItemKasir = (produkId) => {
  const item = state.produk.find((p) => p.id === produkId);
  if (!item) return;

  preserveKasirInputs(() => {
    const existing = state.kasirCart.find((k) => k.id === produkId);
    if (existing) {
      existing.qty += 1;
    } else {
      state.kasirCart.push({ ...item, qty: 1 });
    }
  });
};

window.ubahQtyKasir = (produkId, delta) => {
  preserveKasirInputs(() => {
    const idx = state.kasirCart.findIndex((k) => String(k.id) === String(produkId));
    if (idx === -1) return;
    const nextQty = state.kasirCart[idx].qty + delta;
    if (nextQty <= 0) {
      state.kasirCart.splice(idx, 1);
    } else {
      state.kasirCart[idx].qty = nextQty;
    }
  });
};

window.tambahPlastikVirtualKasir = (id, nama, harga) => {
  preserveKasirInputs(() => {
    const existing = state.kasirCart.find((k) => String(k.id) === String(id));
    if (existing) {
      existing.qty += 1;
    } else {
      state.kasirCart.push({ id, nama, harga: Number(harga), satuan: 'Lembar', qty: 1, kategori: 'Packaging' });
    }
  });
};

window.bacaStrukAgrinas = async (inputEl) => {
  const file = inputEl?.files?.[0];
  if (!file) return;

  const statusEl = document.getElementById('agrinas-ocr-status');
  if (statusEl) statusEl.textContent = 'Membaca struk / layar POS Agrinas...';

  try {
    if (!window.Tesseract) {
      await new Promise((resolve, reject) => {
        const sc = document.createElement('script');
        sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
        sc.onload = resolve;
        sc.onerror = reject;
        document.head.appendChild(sc);
      });
    }

    const {
      data: { text }
    } = await window.Tesseract.recognize(file, 'eng+ind');
    const cleanText = text.replace(/[|]/g, 'I');

    const matchAgrinas =
      cleanText.match(/C[O0][-\s]?(\d{6})[-\s]?([O0]3954|\d{5})[-\s]?(\d{5,7})/i) ||
      cleanText.match(/(?:INVOICE|NO\.?\s*TRANSAKSI|DETAIL\s*TRANSAKSI)[:\s#-]*([A-Z0-9-]{8,25})/i);

    let kodeInvoice = '';
    if (matchAgrinas) {
      if (matchAgrinas[3]) {
        const outletCode = matchAgrinas[2].replace(/O/gi, '0');
        kodeInvoice = `CO-${matchAgrinas[1]}-${outletCode}-${matchAgrinas[3]}`;
      } else {
        kodeInvoice = matchAgrinas[1].trim().toUpperCase();
      }
    } else {
      kodeInvoice = `CO-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-03954-${Math.floor(
        100000 + Math.random() * 900000
      )}`;
    }

    let metodeTerdeteksi = 'Tunai';
    if (/QRIS/i.test(cleanText)) metodeTerdeteksi = 'QRIS';
    else if (/DEBIT/i.test(cleanText)) metodeTerdeteksi = 'Debit';
    else if (/TRANSFER/i.test(cleanText)) metodeTerdeteksi = 'Transfer';

    const lines = cleanText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const itemTerdeteksi = [];
    for (let i = 0; i < lines.length; i++) {
      const qtyMatch = lines[i].match(/^(\d+)\s*[xX×]\s*(?:@|Rp\.?\s*)?[\d.,]+/);
      if (qtyMatch && i > 0) {
        const qty = parseInt(qtyMatch[1], 10) || 1;
        const namaBarisAtas = lines[i - 1].toLowerCase();

        const produkCocok = state.produk.find((p) => {
          const namaProd = (p.nama || '').toLowerCase();
          const kataKunci = namaProd.split(/\s+/).filter((w) => w.length >= 3);
          const jumlahCocok = kataKunci.filter((w) => namaBarisAtas.includes(w)).length;
          return (
            namaBarisAtas.includes(namaProd) ||
            (kataKunci.length > 0 && jumlahCocok >= Math.min(2, kataKunci.length))
          );
        });

        if (produkCocok) {
          itemTerdeteksi.push({ produk: produkCocok, qty });
        }
      }
    }

    preserveKasirInputs(() => {
      if (itemTerdeteksi.length > 0) {
        itemTerdeteksi.forEach(({ produk, qty }) => {
          const existing = state.kasirCart.find((k) => k.id === produk.id);
          if (existing) {
            existing.qty += qty;
          } else {
            state.kasirCart.push({ ...produk, qty });
          }
        });
      }
    });

    const refInput = document.getElementById('kasir-ref-agrinas');
    const metodeEl = document.getElementById('kasir-metode-bayar');
    if (refInput) refInput.value = kodeInvoice;
    if (metodeEl) metodeEl.value = metodeTerdeteksi;

    const statusElAfter = document.getElementById('agrinas-ocr-status');
    if (statusElAfter) {
      const infoItem =
        itemTerdeteksi.length > 0
          ? ` • ${itemTerdeteksi.map((x) => `${x.produk.nama} (${x.qty}x)`).join(', ')} masuk keranjang`
          : '';
      statusElAfter.textContent = `Tersinkron: ${kodeInvoice} (${metodeTerdeteksi})${infoItem}`;
    }
  } catch (err) {
    const statusElErr = document.getElementById('agrinas-ocr-status');
    if (statusElErr) {
      statusElErr.textContent = 'Gagal membaca otomatis, silakan ketik No. Invoice CO-... secara manual.';
    }
  }
};
window.scanFotoKtpKasir = async (inputEl) => {
  const file = inputEl?.files?.[0];
  if (!file) return;

  const statusEl = document.getElementById('ktp-ocr-status');
  if (statusEl) {
    statusEl.className = 'text-[10px] text-amber-800 font-semibold mt-1';
    statusEl.textContent = 'Memproses foto KTP & membaca NIK + Nama...';
  }

  try {
    const compressedDataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxSide = 1280;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.filter = 'contrast(1.3) grayscale(1)';
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.92));
        };
        img.onerror = () => reject(new Error('Gagal memproses foto KTP.'));
        img.src = ev.target.result;
      };
      reader.onerror = () => reject(new Error('Gagal membaca file foto KTP.'));
      reader.readAsDataURL(file);
    });

    if (!window.Tesseract) {
      await new Promise((resolve, reject) => {
        const sc = document.createElement('script');
        sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
        sc.onload = resolve;
        sc.onerror = reject;
        document.head.appendChild(sc);
      });
    }

    const {
      data: { text }
    } = await window.Tesseract.recognize(compressedDataUrl, 'ind+eng');

    // 1. Ekstrak 16 Digit NIK (normalisasi karakter yang sering tertukar)
    const normalizedForNik = text
      .replace(/[OoQD]/g, '0')
      .replace(/[Il|!]/g, '1')
      .replace(/[Zz]/g, '2')
      .replace(/[Ss]/g, '5')
      .replace(/[Bb]/g, '8');

    const nikMatch =
      normalizedForNik.match(/\b\d{16}\b/) ||
      normalizedForNik.replace(/\s+/g, '').match(/\d{16}/);

    // 2. Ekstrak Nama Lengkap dari baris "Nama ..." di KTP
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let namaTerbaca = '';
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/n\s*a\s*m\s*a/i.test(line)) {
        // Ambil teks setelah "Nama :" di baris yang sama
        let kandidat = line.replace(/.*n\s*a\s*m\s*a\s*[:;\-|\s]*/i, '').trim();
        // Jika kosong di baris yang sama, cek baris berikutnya
        if ((!kandidat || kandidat.length < 3) && lines[i + 1]) {
          kandidat = lines[i + 1].trim();
        }
        // Bersihkan simbol/angka sampah, sisakan huruf, spasi, titik, apostrof
        kandidat = kandidat
          .replace(/[^A-Za-z\s'.]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .toUpperCase();

        // Pastikan tidak salah mengambil baris "Tempat/Tgl Lahir"
        if (kandidat.length >= 3 && !/TEMPAT|LAHIR|TGL|JENIS|KELAMIN/i.test(kandidat)) {
          namaTerbaca = kandidat;
          break;
        }
      }
    }

    // Isi kolom NIK & Nama (selalu bisa diedit manual)
    const nikInput = document.getElementById('kasir-nik-subsidi');
    const namaGuestEl = document.getElementById('kasir-guest-nama');

    if (nikMatch && nikInput) {
      nikInput.value = nikMatch[0];
    }

    if (namaTerbaca && namaGuestEl) {
      namaGuestEl.value = namaTerbaca;
    }

    // Tampilkan hasil pembacaan di bawah kolom NIK
    if (statusEl) {
      if (nikMatch && namaTerbaca) {
        statusEl.className = 'text-[10px] text-emerald-700 font-bold mt-1';
        statusEl.textContent = `Terbaca — NIK: ${nikMatch[0]} • Nama: ${namaTerbaca} (bisa diedit jika perlu).`;
      } else if (nikMatch) {
        statusEl.className = 'text-[10px] text-emerald-700 font-bold mt-1';
        statusEl.textContent = `NIK terbaca: ${nikMatch[0]}. Nama kurang jelas, silakan ketik/edit manual.`;
      } else if (namaTerbaca) {
        statusEl.className = 'text-[10px] text-amber-800 font-semibold mt-1';
        statusEl.textContent = `Nama terbaca: ${namaTerbaca}. NIK 16 digit kurang jelas, silakan foto ulang atau ketik manual.`;
      } else {
        statusEl.className = 'text-[10px] text-red-700 font-semibold mt-1';
        statusEl.textContent = 'NIK & Nama kurang jelas terbaca. Foto ulang lebih dekat/terang atau ketik manual.';
      }
    }
  } catch (err) {
    if (statusEl) {
      statusEl.className = 'text-[10px] text-red-700 font-semibold mt-1';
      statusEl.textContent = 'Gagal membaca KTP: ' + err.message;
    }
  } finally {
    inputEl.value = '';
  }
};

let html5QrInstance = null;
window.bukaKameraKasir = async () => {
  const modal = document.getElementById('scanner-modal');
  if (modal) modal.classList.remove('hidden');

  try {
    if (!window.Html5Qrcode) {
      await new Promise((resolve, reject) => {
        const sc = document.createElement('script');
        sc.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
        sc.onload = resolve;
        sc.onerror = reject;
        document.head.appendChild(sc);
      });
    }
    html5QrInstance = new window.Html5Qrcode('qr-reader-box');
    await html5QrInstance.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 230, height: 230 } },
      (hasilScan) => {
        window.tutupKameraKasir();
        const member = state.anggota.find((a) => a.nomor_anggota?.toUpperCase() === hasilScan.toUpperCase());
        if (member) {
          state.kasirTipePembeli = 'member';
          renderAll();
          const inputMember = document.getElementById('kasir-member-id');
          const inputNik = document.getElementById('kasir-nik-subsidi');
          if (inputMember) inputMember.value = member.nomor_anggota;
          if (inputNik && member.nik) inputNik.value = member.nik;
          alert(`Kartu Anggota Terbaca:\n${member.nama} (${member.nomor_anggota}) • Poin: ${member.poin || 0}`);
          return;
        }
        const produkCocok = state.produk.find(
          (p) => String(p.id) === hasilScan || p.nama.toLowerCase().includes(hasilScan.toLowerCase())
        );
        if (produkCocok) {
          window.tambahItemKasir(produkCocok.id);
          return;
        }
        alert(`Kode terbaca: "${hasilScan}", belum cocok dengan data anggota/produk.`);
      },
      () => {}
    );
  } catch (err) {
    alert('Kamera tidak tersedia atau izin kamera ditolak.');
    window.tutupKameraKasir();
  }
};

window.tutupKameraKasir = async () => {
  try {
    if (html5QrInstance) {
      await html5QrInstance.stop();
      html5QrInstance = null;
    }
  } catch (_) {}
  const modal = document.getElementById('scanner-modal');
  if (modal) modal.classList.add('hidden');
};

window.simpanTransaksiKasir = async (e) => {
  e.preventDefault();
  if (state.kasirCart.length === 0) return alert('Belum ada barang di daftar kasir.');

  const isGuestMode = state.kasirTipePembeli === 'guest';
  const noAnggota = !isGuestMode ? document.getElementById('kasir-member-id')?.value.trim() || '' : '';
  const member = !isGuestMode
    ? state.anggota.find((a) => a.nomor_anggota === noAnggota || a.no_hp === noAnggota)
    : null;
  const namaGuest = isGuestMode ? document.getElementById('kasir-guest-nama')?.value.trim() || '' : '';

  const metodeBayar = document.getElementById('kasir-metode-bayar').value;
  let nikPembeli = document.getElementById('kasir-nik-subsidi').value.trim();
  const refAgrinas = document.getElementById('kasir-ref-agrinas').value.trim();

  if (!isGuestMode && !nikPembeli && member?.nik) {
    nikPembeli = member.nik;
  }

  const adaBarangSubsidi = state.kasirCart.some((item) => getKelompokProduk(item) === 'Subsidi');
  if (adaBarangSubsidi && (nikPembeli.length !== 16 || !/^\d+$/.test(nikPembeli))) {
    return alert(
      'Transaksi memuat BARANG SUBSIDI! Wajib mengisi 16 digit NIK Pembeli (baik Anggota maupun Tamu/Umum).'
    );
  }

  const totalHarga = state.kasirCart.reduce((s, i) => s + Number(i.harga) * i.qty, 0);
  const nominalKenaPoin = state.kasirCart
    .filter((i) => i.dapat_poin !== false && typeof i.id === 'number')
    .reduce((s, i) => s + Number(i.harga) * i.qty, 0);
  const poinDidapat = member ? hitungPoinDariNominal(nominalKenaPoin) : 0;

  const namaTercatat = member
    ? member.nama
    : namaGuest
    ? `${namaGuest} (Tamu / Umum)`
    : 'Pembeli Umum / Tamu (Non-Member)';

  const { error } = await supabase.from('pesanan').insert([
    {
      nomor_anggota: member ? member.nomor_anggota : 'TAMU-UMUM',
      nama_anggota: namaTercatat,
      daftar_barang: state.kasirCart.map((i) => ({
        id: i.id,
        nama: i.nama,
        jenis: getJenisProduk(i),
        kelompok: getKelompokProduk(i),
        qty: i.qty,
        satuan: i.satuan,
        harga: Number(i.harga)
      })),
      total_harga: totalHarga,
      metode_ambil: 'ambil_langsung',
      status: 'selesai',
      nik_pembeli: adaBarangSubsidi || nikPembeli ? nikPembeli : null,
      metode_bayar: metodeBayar,
      ref_agrinas: refAgrinas || null,
      poin_didapat: poinDidapat
    }
  ]);

  if (error) return alert('Gagal menyimpan transaksi kasir: ' + error.message);

  for (const item of state.kasirCart) {
    if (typeof item.id === 'number') {
      const sisaDisplay = Math.max(0, (item.stok_display ?? item.stok ?? 0) - item.qty);
      await supabase.from('produk').update({ stok_display: sisaDisplay, stok: sisaDisplay }).eq('id', item.id);
    }
  }

  if (member && poinDidapat > 0) {
    await supabase.from('anggota').update({ poin: (member.poin || 0) + poinDidapat }).eq('id', member.id);
  }

  state.kasirCart = [];
  alert(
    `Transaksi kasir (${namaTercatat}) berhasil dicatat!\nTotal: ${formatRupiah(totalHarga)}${
      adaBarangSubsidi ? `\nNIK Subsidi tercatat: ${nikPembeli}` : ''
    }`
  );
  await initApp();
};

window.tambahProdukBaru = async (e) => {
  e.preventDefault();
  const fileInput = document.getElementById('prod-foto');
  let fotoUrl = '';

  if (fileInput?.files?.[0]) {
    try {
      fotoUrl = await uploadFotoProdukSafe(fileInput.files[0], 'produk');
    } catch (err) {
      return alert(err.message);
    }
  }

  const stokGudang = Number(document.getElementById('prod-gudang').value || 0);
  const stokDisplay = Number(document.getElementById('prod-display').value || 0);
  const stokReject = Math.max(0, Number(document.getElementById('prod-reject')?.value || 0));
  const catatanReject = document.getElementById('prod-catatan-reject')?.value.trim() || null;
  const jenisBarang = document.getElementById('prod-jenis').value;
  const kelompokBarang = document.getElementById('prod-kelompok').value;

  const payload = {
    nama: document.getElementById('prod-nama').value.trim(),
    kategori: jenisBarang,
    jenis_barang: jenisBarang,
    kelompok_barang: kelompokBarang,
    harga: Number(document.getElementById('prod-harga').value),
    harga_modal: Number(document.getElementById('prod-modal').value || 0),
    satuan: document.getElementById('prod-satuan').value.trim() || 'Pcs',
    stok_gudang: stokGudang,
    stok_display: stokDisplay,
    stok: stokDisplay,
    stok_reject: stokReject,
    catatan_reject: catatanReject,
    tanggal_reject: stokReject > 0 ? new Date().toISOString() : null,
    foto_url: fotoUrl || null,
    is_subsidi: kelompokBarang === 'Subsidi',
    is_umkm: kelompokBarang === 'UMKM',
    sembunyikan_katalog: document.getElementById('prod-sembunyi').checked || jenisBarang === 'Packaging',
    dapat_poin: document.getElementById('prod-poin').checked
  };

  let { error } = await supabase.from('produk').insert([payload]);
  if (error && (error.message.includes('jenis_barang') || error.message.includes('kelompok_barang'))) {
    const fallbackPayload = { ...payload };
    delete fallbackPayload.jenis_barang;
    delete fallbackPayload.kelompok_barang;
    fallbackPayload.kategori =
      kelompokBarang === 'Subsidi' ? 'Subsidi' : kelompokBarang === 'UMKM' ? 'UMKM' : jenisBarang;
    const retry = await supabase.from('produk').insert([fallbackPayload]);
    error = retry.error;
  }

  if (error) return alert('Gagal menambah produk: ' + error.message);

  e.target.reset();
  alert('Produk berhasil ditambahkan ke katalog!');
  await initApp();
};

window.toggleTampilKatalog = async (produkId, isTampil) => {
  const { error } = await supabase
    .from('produk')
    .update({ sembunyikan_katalog: !isTampil })
    .eq('id', produkId);

  if (error) {
    alert('Gagal mengubah status tampilan katalog: ' + error.message);
  }
  await initApp();
};

window.catatBarangReject = async (produkId) => {
  const item = state.produk.find((x) => String(x.id) === String(produkId));
  if (!item) return;

  const displayNow = Number(item.stok_display ?? item.stok ?? 0);
  const gudangNow = Number(item.stok_gudang ?? 0);

  const sumber = prompt(
    `Pindahkan "${item.nama}" ke Barang Reject.\nAmbil dari mana?\n1 = Stok Display (${displayNow})\n2 = Stok Gudang (${gudangNow})`,
    '1'
  );
  if (sumber === null) return;
  const dariGudang = sumber.trim() === '2';
  if (!dariGudang && sumber.trim() !== '1') {
    return alert('Pilihan tidak valid. Ketik 1 untuk Display atau 2 untuk Gudang.');
  }

  const stokSumber = dariGudang ? gudangNow : displayNow;
  const qtyInput = prompt(
    `Jumlah "${item.nama}" yang reject (Stok ${dariGudang ? 'Gudang' : 'Display'}: ${stokSumber}):`,
    '1'
  );
  if (qtyInput === null) return;
  const qty = parseInt(qtyInput, 10);
  if (!qty || qty <= 0) return alert('Masukkan angka jumlah reject yang valid.');
  if (qty > stokSumber) {
    return alert(`Jumlah reject (${qty}) melebihi stok ${dariGudang ? 'Gudang' : 'Display'} (${stokSumber}).`);
  }

  const alasan =
    prompt('Alasan / catatan reject (contoh: bocor, sobek, expired):', item.catatan_reject || '') ?? '';

  const updateData = {
    stok_reject: Number(item.stok_reject || 0) + qty,
    catatan_reject: alasan.trim() || item.catatan_reject || null,
    tanggal_reject: new Date().toISOString()
  };

  if (dariGudang) {
    updateData.stok_gudang = gudangNow - qty;
  } else {
    updateData.stok_display = displayNow - qty;
    updateData.stok = displayNow - qty;
  }

  const { error } = await supabase.from('produk').update(updateData).eq('id', produkId);
  if (error) return alert('Gagal mencatat barang reject: ' + error.message);

  alert(
    `${qty} ${item.satuan || 'unit'} "${item.nama}" berhasil dipindahkan dari ${
      dariGudang ? 'Gudang' : 'Display'
    } ke Barang Reject.`
  );
  await initApp();
};

window.simpanEditProduk = async (produkId) => {
  const namaBaru = document.getElementById(`edit-nama-${produkId}`)?.value.trim();
  const satuanBaru = document.getElementById(`edit-satuan-${produkId}`)?.value.trim() || 'Pcs';
  const hargaBaru = Number(document.getElementById(`edit-harga-${produkId}`).value);
  const gudangBaru = Number(document.getElementById(`edit-gudang-${produkId}`).value);
  const displayBaru = Number(document.getElementById(`edit-display-${produkId}`).value);
  const rejectBaru = Math.max(0, Number(document.getElementById(`edit-reject-${produkId}`)?.value || 0));
  const catatanRejectBaru = document.getElementById(`edit-catatan-reject-${produkId}`)?.value.trim() || null;
  const jenisBaru = document.getElementById(`edit-jenis-${produkId}`).value;
  const kelompokBaru = document.getElementById(`edit-kelompok-${produkId}`).value;
  const tampilKatalog = document.getElementById(`edit-tampil-${produkId}`)?.checked ?? true;
  const fileInput = document.getElementById(`edit-foto-${produkId}`);

  if (!namaBaru) return alert('Nama barang tidak boleh kosong.');

  const produkLama = state.produk.find((x) => String(x.id) === String(produkId));
  const rejectBerubah =
    produkLama &&
    (Number(produkLama.stok_reject || 0) !== rejectBaru ||
      (produkLama.catatan_reject || null) !== catatanRejectBaru);

  const updatePayload = {
    nama: namaBaru,
    satuan: satuanBaru,
    kategori: jenisBaru,
    jenis_barang: jenisBaru,
    kelompok_barang: kelompokBaru,
    is_subsidi: kelompokBaru === 'Subsidi',
    is_umkm: kelompokBaru === 'UMKM',
    sembunyikan_katalog: !tampilKatalog,
    harga: hargaBaru,
    stok_gudang: gudangBaru,
    stok_display: displayBaru,
    stok: displayBaru,
    stok_reject: rejectBaru,
    catatan_reject: catatanRejectBaru
  };

  if (rejectBerubah) {
    updatePayload.tanggal_reject = rejectBaru > 0 ? new Date().toISOString() : null;
  }

  if (fileInput?.files?.[0]) {
    try {
      updatePayload.foto_url = await uploadFotoProdukSafe(fileInput.files[0], `produk-${produkId}`);
    } catch (err) {
      return alert('Gagal memproses foto baru: ' + err.message);
    }
  }

  let { error } = await supabase.from('produk').update(updatePayload).eq('id', produkId);
  if (error && (error.message.includes('jenis_barang') || error.message.includes('kelompok_barang'))) {
    const fallbackPayload = { ...updatePayload };
    delete fallbackPayload.jenis_barang;
    delete fallbackPayload.kelompok_barang;
    fallbackPayload.kategori =
      kelompokBaru === 'Subsidi' ? 'Subsidi' : kelompokBaru === 'UMKM' ? 'UMKM' : jenisBaru;
    const retry = await supabase.from('produk').update(fallbackPayload).eq('id', produkId);
    error = retry.error;
  }

  if (error) return alert('Gagal memperbarui produk: ' + error.message);

  alert(`Perubahan pada "${namaBaru}" berhasil disimpan!`);
  await initApp();
};

window.hapusProduk = async (produkId, namaBarang) => {
  if (!confirm(`Yakin ingin menghapus "${namaBarang}" dari katalog?\n(Riwayat transaksi lama tetap aman tersimpan)`)) {
    return;
  }

  const { error } = await supabase.from('produk').delete().eq('id', produkId);
  if (error) return alert('Gagal menghapus produk: ' + error.message);

  alert(`Produk "${namaBarang}" berhasil dihapus.`);
  await initApp();
};

window.simpanStockOpname = async (e) => {
  e.preventDefault();
  const detail = [];
  for (const p of state.produk) {
    const fisikGudang = Number(document.getElementById(`op-gudang-${p.id}`)?.value ?? p.stok_gudang ?? 0);
    const fisikDisplay = Number(document.getElementById(`op-display-${p.id}`)?.value ?? p.stok_display ?? 0);
    detail.push({
      id: p.id,
      nama: p.nama,
      sistem_gudang: p.stok_gudang || 0,
      sistem_display: p.stok_display || 0,
      fisik_gudang: fisikGudang,
      fisik_display: fisikDisplay
    });
    await supabase
      .from('produk')
      .update({ stok_gudang: fisikGudang, stok_display: fisikDisplay, stok: fisikDisplay })
      .eq('id', p.id);
  }

  await supabase.from('riwayat_opname').insert([
    {
      tanggal: new Date().toISOString().slice(0, 10),
      petugas: 'Owner KDMP',
      catatan: document.getElementById('op-catatan').value || 'Stock opname berkala',
      detail_opname: detail
    }
  ]);

  alert('Stock opname berhasil disimpan & stok sistem telah diperbarui!');
  await initApp();
};

window.setujuiCalonAnggota = async (calonId) => {
  const calon = state.calonAnggota.find((c) => c.id === calonId);
  if (!calon) return;

  const { error } = await supabase.from('anggota').insert([
    {
      nama: calon.nama,
      nik: calon.nik,
      tempat_lahir: calon.tempat_lahir,
      tanggal_lahir: calon.tanggal_lahir,
      no_hp: calon.no_hp,
      alamat: calon.alamat,
      password: calon.password_pilihan || undefined,
      poin: 0,
      tanggal_gabung: new Date().toISOString().slice(0, 10),
      status: 'aktif',
      kartu_tercetak: false
    }
  ]);

  if (error) return alert('Gagal mengaktifkan anggota: ' + error.message);

  await supabase.from('calon_anggota').update({ status: 'disetujui' }).eq('id', calonId);
  alert(`Anggota ${calon.nama} resmi terdaftar dengan Nomor Anggota KDMP otomatis!`);
  await initApp();
};

window.tambahAnggotaManual = async (e) => {
  e.preventDefault();
  const nik = document.getElementById('ang-nik').value.trim();
  if (nik.length !== 16) return alert('NIK harus 16 digit.');

  const { error } = await supabase.from('anggota').insert([
    {
      nama: document.getElementById('ang-nama').value.trim(),
      nik,
      no_hp: document.getElementById('ang-hp').value.trim(),
      alamat: document.getElementById('ang-alamat').value.trim(),
      poin: 0,
      tanggal_gabung: new Date().toISOString().slice(0, 10),
      status: 'aktif'
    }
  ]);

  if (error) return alert('Gagal mendaftarkan anggota: ' + error.message);
  e.target.reset();
  alert('Anggota baru berhasil ditambahkan dengan Nomor KDMP otomatis!');
  await initApp();
};

window.mulaiEditAnggota = (anggotaId) => {
  state.editingAnggotaId = anggotaId;
  renderAll();
};

window.batalEditAnggota = () => {
  state.editingAnggotaId = null;
  renderAll();
};

window.simpanEditAnggota = async (anggotaId) => {
  const namaBaru = document.getElementById(`edit-ang-nama-${anggotaId}`)?.value.trim();
  const hpBaru = document.getElementById(`edit-ang-hp-${anggotaId}`)?.value.trim();
  const alamatBaru = document.getElementById(`edit-ang-alamat-${anggotaId}`)?.value.trim();
  const poinBaru = Number(document.getElementById(`edit-ang-poin-${anggotaId}`)?.value || 0);

  if (!namaBaru) return alert('Nama anggota tidak boleh kosong.');

  const { error } = await supabase
    .from('anggota')
    .update({
      nama: namaBaru,
      no_hp: hpBaru,
      alamat: alamatBaru,
      poin: poinBaru
    })
    .eq('id', anggotaId);

  if (error) return alert('Gagal menyimpan perubahan data anggota: ' + error.message);

  state.editingAnggotaId = null;
  alert(`Data anggota "${namaBaru}" berhasil diperbarui!`);
  await initApp();
};

window.hapusAnggota = async (anggotaId, namaAnggota) => {
  if (
    !confirm(
      `Yakin ingin menghapus anggota "${namaAnggota}" secara permanen?\n(Riwayat transaksi lama tetap tersimpan di laporan keuangan)`
    )
  ) {
    return;
  }

  const { error } = await supabase.from('anggota').delete().eq('id', anggotaId);
  if (error) return alert('Gagal menghapus anggota: ' + error.message);

  alert(`Anggota "${namaAnggota}" berhasil dihapus.`);
  await initApp();
};

window.prosesCetakKartu = async (anggotaId, catatPemasukan = false, includeBack = false) => {
  const member = state.anggota.find((a) => a.id === anggotaId);
  if (!member) return;

  await downloadCardPNG(member, state.profil, includeBack);

  if (catatPemasukan) {
    const tarif = Number(state.profil.tarif_cetak_kartu || 15000);
    const bonusPoin = Number(state.profil.bonus_poin_cetak_kartu || 50);

    await supabase
      .from('anggota')
      .update({ kartu_tercetak: true, poin: (member.poin || 0) + bonusPoin })
      .eq('id', member.id);

    await supabase.from('pesanan').insert([
      {
        nomor_anggota: member.nomor_anggota,
        nama_anggota: member.nama,
        daftar_barang: [{ nama: 'Cetak Kartu Anggota Fisik (Depan-Belakang)', qty: 1, satuan: 'Kartu', harga: tarif }],
        total_harga: tarif,
        metode_ambil: 'ambil_langsung',
        status: 'selesai',
        metode_bayar: 'Tunai',
        poin_didapat: bonusPoin
      }
    ]);

    alert(
      `Kartu Depan & Belakang terunduh! Pemasukan Rp ${tarif.toLocaleString('id-ID')} & +${bonusPoin} poin berhasil dicatat.`
    );
    await initApp();
  }
};

window.simpanProfilKDMP = async (e) => {
  e.preventDefault();
  const kontakWaInput = document.getElementById('set-wa').value.trim();
  const payload = {
    nama_gerai: document.getElementById('set-nama').value.trim(),
    tagline: document.getElementById('set-tagline').value.trim(),
    alamat: document.getElementById('set-alamat').value.trim(),
    jam_operasional: document.getElementById('set-jam').value.trim(),
    kontak_wa: kontakWaInput,
    deskripsi: document.getElementById('set-deskripsi').value.trim(),
    tarif_ongkir: Number(document.getElementById('set-ongkir').value || 3000),
    tarif_cetak_kartu: Number(document.getElementById('set-tarif-kartu').value || 15000),
    bonus_poin_cetak_kartu: Number(document.getElementById('set-bonus-kartu').value || 50)
  };

  let { error } = await supabase.from('profil_koperasi').upsert({ id: 1, ...payload });

  if (error && error.message.includes('kontak_wa')) {
    const fallbackPayload = { ...payload };
    delete fallbackPayload.kontak_wa;
    const retry = await supabase.from('profil_koperasi').upsert({ id: 1, ...fallbackPayload });
    error = retry.error;
    if (!error) {
      alert('Profil tersimpan, tetapi kolom kontak_wa belum ditambahkan di Supabase. Jalankan ALTER TABLE di SQL Editor agar nomor WA ikut tersimpan.');
      await initApp();
      return;
    }
  }

  if (error) return alert('Gagal menyimpan profil: ' + error.message);

  alert('Profil KDMP, Kontak WA Admin & Jam Operasional berhasil diperbarui!');
  await initApp();
};

window.simpanMetodePembayaran = async (e) => {
  e.preventDefault();
  const tunaiAktif = document.getElementById('bayar-tunai-aktif').checked;
  const tfAktif = document.getElementById('bayar-tf-aktif').checked;
  const qrisAktif = document.getElementById('bayar-qris-aktif').checked;

  if (!tunaiAktif && !tfAktif && !qrisAktif) {
    return alert('Minimal harus ada 1 metode pembayaran yang diaktifkan.');
  }

  let qrisUrl = state.profil.qris_url || null;
  const qrisFile = document.getElementById('bayar-qris-file')?.files?.[0];
  if (qrisFile) {
    try {
      qrisUrl = await uploadFotoProdukSafe(qrisFile, 'qris-kdmp', 800);
    } catch (err) {
      return alert('Gagal memproses gambar QRIS: ' + err.message);
    }
  }

  const payload = {
    metode_tunai_aktif: tunaiAktif,
    metode_transfer_aktif: tfAktif,
    bank_nama: document.getElementById('bayar-bank-nama').value.trim(),
    no_rekening: document.getElementById('bayar-no-rekening').value.trim(),
    atas_nama_rekening: document.getElementById('bayar-atas-nama').value.trim(),
    metode_qris_aktif: qrisAktif,
    qris_url: qrisUrl
  };

  const { error } = await supabase.from('profil_koperasi').update(payload).eq('id', 1);
  if (error) {
    return alert('Gagal menyimpan metode pembayaran: ' + error.message);
  }

  alert('Pengaturan metode pembayaran (Tunai, Transfer Rekening & QRIS) berhasil disimpan!');
  await initApp();
};

window.simpanAturanPoin = async (e) => {
  e.preventDefault();
  const sistemPoinAktif = document.getElementById('poin-sistem-aktif').checked;
  const belanjaPerPoin = Number(document.getElementById('poin-belanja-min').value || 0);
  const nilaiRupiahPerPoin = Number(document.getElementById('poin-nilai-rp').value || 0);

  if (belanjaPerPoin <= 0 || nilaiRupiahPerPoin <= 0) {
    return alert('Minimal belanja per poin dan nilai rupiah per poin harus lebih dari 0.');
  }

  const payload = {
    sistem_poin_aktif: sistemPoinAktif,
    belanja_per_poin: belanjaPerPoin,
    nilai_rupiah_per_poin: nilaiRupiahPerPoin
  };

  const { error } = await supabase.from('profil_koperasi').update(payload).eq('id', 1);
  if (error) {
    return alert('Gagal menyimpan aturan poin: ' + error.message);
  }

  alert(
    `Aturan poin disimpan! Setiap belanja ${formatRupiah(belanjaPerPoin)} = 1 Poin, dan 1 Poin bernilai ${formatRupiah(nilaiRupiahPerPoin)}.`
  );
  await initApp();
};

window.tambahHadiahPoin = async (e) => {
  e.preventDefault();
  const payload = {
    nama_hadiah: document.getElementById('hadiah-nama').value.trim(),
    poin_dibutuhkan: Number(document.getElementById('hadiah-poin').value),
    stok: Number(document.getElementById('hadiah-stok').value),
    deskripsi: document.getElementById('hadiah-desk').value.trim(),
    aktif: true
  };

  const { error } = await supabase.from('hadiah_poin').insert([payload]);
  if (error) return alert('Gagal menambah hadiah: ' + error.message);

  e.target.reset();
  await initApp();
};

window.hapusHadiahPoin = async (id) => {
  if (!confirm('Hapus item hadiah poin ini?')) return;
  await supabase.from('hadiah_poin').delete().eq('id', id);
  await initApp();
};

// ============================================================================
// PENGELOLAAN LAPORAN KEUANGAN
// ============================================================================
window.tambahPengeluaran = async (e) => {
  e.preventDefault();
  const payload = {
    tanggal: document.getElementById('out-tgl').value || new Date().toISOString().slice(0, 10),
    kategori: document.getElementById('out-kat').value,
    keterangan: document.getElementById('out-ket').value.trim(),
    nominal: Number(document.getElementById('out-nom').value)
  };
  const { error } = await supabase.from('pengeluaran_operasional').insert([payload]);
  if (error) return alert('Gagal mencatat pengeluaran: ' + error.message);
  e.target.reset();
  await initApp();
};

window.mulaiEditPengeluaran = (id) => {
  state.editingPengeluaranId = id;
  state.editingPemasukanId = null;
  renderAll();
};

window.batalEditPengeluaran = () => {
  state.editingPengeluaranId = null;
  renderAll();
};

window.simpanEditPengeluaran = async (id) => {
  const tgl = document.getElementById(`edit-out-tgl-${id}`)?.value;
  const kat = document.getElementById(`edit-out-kat-${id}`)?.value.trim();
  const ket = document.getElementById(`edit-out-ket-${id}`)?.value.trim();
  const nom = Number(document.getElementById(`edit-out-nom-${id}`)?.value || 0);

  if (!kat || nom <= 0) return alert('Kategori dan nominal pengeluaran harus diisi dengan benar.');

  const { error } = await supabase
    .from('pengeluaran_operasional')
    .update({
      tanggal: tgl,
      kategori: kat,
      keterangan: ket,
      nominal: nom
    })
    .eq('id', id);

  if (error) return alert('Gagal menyimpan perubahan pengeluaran: ' + error.message);

  state.editingPengeluaranId = null;
  alert('Catatan pengeluaran berhasil diperbarui!');
  await initApp();
};

window.hapusPengeluaran = async (id, kategori) => {
  if (!confirm(`Yakin ingin menghapus catatan pengeluaran "${kategori}" ini dari pembukuan?`)) return;

  const { error } = await supabase.from('pengeluaran_operasional').delete().eq('id', id);
  if (error) return alert('Gagal menghapus pengeluaran: ' + error.message);

  await initApp();
};

window.mulaiEditPemasukan = (pesananId) => {
  state.editingPemasukanId = pesananId;
  state.editingPengeluaranId = null;
  renderAll();
};

window.batalEditPemasukan = () => {
  state.editingPemasukanId = null;
  renderAll();
};

window.simpanEditPemasukan = async (pesananId) => {
  const namaPembeli = document.getElementById(`edit-in-nama-${pesananId}`)?.value.trim();
  const totalBaru = Number(document.getElementById(`edit-in-total-${pesananId}`)?.value || 0);
  const metodeBaru = document.getElementById(`edit-in-metode-${pesananId}`)?.value;
  const nikBaru = document.getElementById(`edit-in-nik-${pesananId}`)?.value.trim();
  const refBaru = document.getElementById(`edit-in-ref-${pesananId}`)?.value.trim();

  if (!namaPembeli || totalBaru < 0) return alert('Nama pembeli dan nominal transaksi tidak valid.');

  const { error } = await supabase
    .from('pesanan')
    .update({
      nama_anggota: namaPembeli,
      total_harga: totalBaru,
      metode_bayar: metodeBaru,
      nik_pembeli: nikBaru || null,
      ref_agrinas: refBaru || null
    })
    .eq('id', pesananId);

  if (error) return alert('Gagal memperbarui transaksi pemasukan: ' + error.message);

  state.editingPemasukanId = null;
  alert('Catatan transaksi pemasukan berhasil diperbarui!');
  await initApp();
};

window.hapusPemasukan = async (pesananId, namaPembeli) => {
  if (
    !confirm(
      `Yakin ingin menghapus transaksi "${namaPembeli}" dari laporan keuangan?\n(Gunakan jika transaksi tercatat ganda atau batal)`
    )
  ) {
    return;
  }

  const { error } = await supabase.from('pesanan').delete().eq('id', pesananId);
  if (error) return alert('Gagal menghapus transaksi: ' + error.message);

  await initApp();
};

window.eksporAnggota = () => downloadExcelAnggota(sortListAnggota(state.anggota, state.sortAnggota));

window.eksporKeuangan = () => {
  const bulanFilter = state.filterBulanKeuangan;
  const rows = [];

  state.pesanan
    .filter((p) => p.status === 'selesai' && (!bulanFilter || (p.created_at || '').startsWith(bulanFilter)))
    .forEach((p) => {
      const items = Array.isArray(p.daftar_barang) ? p.daftar_barang : [];
      if (items.length === 0) {
        rows.push({
          tanggal: (p.created_at || '').slice(0, 10),
          nama_barang: 'Transaksi Penjualan Gerai',
          qty: 1,
          satuan: 'Paket',
          harga_satuan: p.total_harga,
          debet: p.total_harga,
          kredit: 0,
          metode_bayar: p.metode_bayar || 'Tunai',
          keterangan: `${p.nama_anggota || 'Umum'} (${p.nomor_anggota || 'TAMU-UMUM'})`
        });
      } else {
        items.forEach((it) => {
          rows.push({
            tanggal: (p.created_at || '').slice(0, 10),
            nama_barang: it.nama,
            qty: it.qty,
            satuan: it.satuan || 'Pcs',
            harga_satuan: it.harga,
            debet: it.qty * it.harga,
            kredit: 0,
            metode_bayar: p.metode_bayar || 'Tunai',
            keterangan: `${p.nama_anggota || 'Umum'} (${p.nomor_anggota || 'TAMU-UMUM'})${
              p.nik_pembeli ? ` - NIK: ${p.nik_pembeli}` : ''
            }`
          });
        });
      }
    });

  state.pengeluaran
    .filter((k) => !bulanFilter || (k.tanggal || '').startsWith(bulanFilter))
    .forEach((k) => {
      rows.push({
        tanggal: k.tanggal,
        nama_barang: `[Pengeluaran] ${k.kategori}`,
        qty: 1,
        satuan: 'Paket',
        harga_satuan: k.nominal,
        debet: 0,
        kredit: k.nominal,
        metode_bayar: 'Kas Tunai',
        keterangan: k.keterangan || '-'
      });
    });

  downloadExcelKeuangan(rows, bulanFilter || 'Semua-Periode');
};

// ============================================================================
// KOMPONEN SLIDE PROMO & POPUP INFO WAJIB TAHU
// ============================================================================
function renderPromoPopupModal() {
  const popupList = state.promoIklan.filter((x) => x.aktif !== false && x.is_popup !== false);
  if (!state.showPromoPopup || popupList.length === 0) return '';

  const idx = state.popupSlideIndex % popupList.length;
  const current = popupList[idx];

  return `
    <div class="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
      <div class="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border-2 border-amber-400 animate-fade-in">
        <div class="bg-red-700 text-white px-4 py-2.5 flex justify-between items-center">
          <div class="flex items-center gap-2">
            <span class="bg-amber-400 text-gray-900 text-[10px] font-extrabold px-2 py-0.5 rounded uppercase">Info & Promo</span>
            <span class="text-xs font-bold truncate max-w-[240px]">${current.judul || 'Pengumuman KDMP Karangcegak'}</span>
          </div>
          <button type="button" onclick="tutupPopupPromo()" class="bg-white/20 hover:bg-white/30 text-white w-7 h-7 rounded-full font-bold text-sm flex items-center justify-center">&times;</button>
        </div>

        <div class="relative bg-gray-900 flex items-center justify-center">
          <img src="${current.gambar_url}" alt="${current.judul || 'Promo KDMP'}" class="w-full max-h-[68vh] object-contain mx-auto" />
          ${
            popupList.length > 1
              ? `<button type="button" onclick="geserSlidePromo(-1, true)" class="absolute left-2 top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/80 text-white w-8 h-8 rounded-full font-bold text-base flex items-center justify-center">&lsaquo;</button>
                 <button type="button" onclick="geserSlidePromo(1, true)" class="absolute right-2 top-1/2 -translate-y-1/2 bg-black/60 hover:bg-black/80 text-white w-8 h-8 rounded-full font-bold text-base flex items-center justify-center">&rsaquo;</button>`
              : ''
          }
        </div>

        <div class="p-3 bg-gray-50 flex flex-wrap justify-between items-center gap-2 border-t">
          <div class="flex items-center gap-1.5">
            ${popupList
              .map(
                (_, i) =>
                  `<button type="button" onclick="pilihSlidePromo(${i}, true)" class="h-2 rounded-full transition-all ${
                    i === idx ? 'w-6 bg-red-600' : 'w-2 bg-gray-300'
                  }"></button>`
              )
              .join('')}
          </div>
          <button type="button" onclick="tutupPopupPromo()" class="bg-red-600 text-white px-4 py-1.5 rounded-xl text-xs font-bold hover:bg-red-700">
            Mengerti & Tutup (${idx + 1}/${popupList.length})
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderPromoBannerSlider() {
  const aktifList = state.promoIklan.filter((x) => x.aktif !== false);
  if (aktifList.length === 0) return '';

  const idx = state.promoSlideIndex % aktifList.length;
  const current = aktifList[idx];

  return `
    <div class="relative bg-white rounded-2xl border shadow-sm overflow-hidden">
      <div class="relative bg-gradient-to-r from-red-900 via-red-800 to-red-900 flex items-center justify-center">
        <img src="${current.gambar_url}" alt="${current.judul || 'Banner Promo KDMP'}" class="w-full max-h-64 sm:max-h-80 object-contain mx-auto" />
        ${
          aktifList.length > 1
            ? `<button type="button" onclick="geserSlidePromo(-1, false)" class="absolute left-3 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/80 text-white w-8 h-8 rounded-full font-bold text-lg flex items-center justify-center">&lsaquo;</button>
               <button type="button" onclick="geserSlidePromo(1, false)" class="absolute right-3 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/80 text-white w-8 h-8 rounded-full font-bold text-lg flex items-center justify-center">&rsaquo;</button>`
            : ''
        }
      </div>
      <div class="px-4 py-2 bg-red-50/80 border-t flex flex-wrap justify-between items-center gap-2 text-xs">
        <div class="flex items-center gap-2">
          <span class="bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded">PROMO & INFO</span>
          <span class="font-semibold text-gray-800">${current.judul || 'Info Resmi Koperasi Desa Merah Putih Karangcegak'}</span>
        </div>
        <div class="flex items-center gap-2">
          ${aktifList
            .map(
              (_, i) =>
                `<button type="button" onclick="pilihSlidePromo(${i}, false)" class="h-2 rounded-full transition-all ${
                  i === idx ? 'w-5 bg-red-600' : 'w-2 bg-red-200'
                }"></button>`
            )
            .join('')}
          <button type="button" onclick="bukaPopupPromoLagi()" class="text-[11px] text-red-700 font-bold underline ml-1">Perbesar</button>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// BAR PENGALIH TAMPILAN KHUSUS OWNER
// ============================================================================
function renderOwnerSwitcherBar() {
  if (state.role !== 'owner') return '';
  return `
    <div class="bg-gray-900 text-white px-4 py-2 text-xs border-b border-gray-700">
      <div class="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="bg-amber-400 text-gray-900 font-extrabold px-2 py-0.5 rounded text-[10px]">PORTAL OWNER</span>
          <span class="text-gray-300 hidden sm:inline">Ganti tampilan layar:</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button onclick="switchOwnerView('owner')" class="px-2.5 py-1 rounded font-semibold ${
            state.ownerViewMode === 'owner' ? 'bg-red-600 text-white' : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
          }">Dashboard Owner</button>
          <button onclick="switchOwnerView('preview_guest')" class="px-2.5 py-1 rounded font-semibold ${
            state.ownerViewMode === 'preview_guest'
              ? 'bg-emerald-600 text-white'
              : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
          }">Lihat Tampilan Tamu</button>
          <div class="flex items-center gap-1 bg-gray-800 rounded px-2 py-0.5">
            <span class="text-[11px] text-gray-400">Simulasi Member:</span>
            <select onchange="switchOwnerView('preview_member', this.value)" class="bg-gray-800 text-white text-xs font-semibold focus:outline-none py-0.5">
              <option value="">-- Pilih Anggota --</option>
              ${sortListAnggota(state.anggota, 'nama_asc')
                .map(
                  (a) =>
                    `<option value="${a.id}" ${
                      state.ownerViewMode === 'preview_member' && state.previewMemberId === a.id ? 'selected' : ''
                    }>${a.nama} (${a.nomor_anggota})</option>`
                )
                .join('')}
            </select>
          </div>
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// RENDER UTAMA BERDASARKAN URL (/owner VS PUBLIK)
// ============================================================================
function renderAll() {
  const app = document.getElementById('app-root');
  const p = state.profil;

  if (isOwnerPortal()) {
    if (state.role !== 'owner') {
      app.innerHTML = `
        <div class="min-h-screen bg-gray-100 flex items-center justify-center p-4">
          <form onsubmit="loginOwnerPortal(event)" class="bg-white max-w-sm w-full p-6 rounded-2xl shadow-md border space-y-4">
            <div class="flex flex-col items-center text-center space-y-2">
              ${renderLogoKopdes('w-16 h-16')}
              <span class="bg-red-600 text-white text-xs font-extrabold px-2.5 py-0.5 rounded">KHUSUS PENGURUS</span>
              <h1 class="font-bold text-lg text-gray-800">Portal Owner KDMP Karangcegak</h1>
              <p class="text-xs text-gray-500">Masuk untuk mengelola gerai, kasir, stok, anggota, dan keuangan.</p>
            </div>
            <div>
              <label class="text-xs text-gray-600 font-semibold">Username Pengurus</label>
              <input id="owner-user" placeholder="Ketik: owner" class="w-full border rounded-xl p-2.5 text-sm mt-1" required />
            </div>
            <div>
              <label class="text-xs text-gray-600 font-semibold">Password Owner</label>
              <input id="owner-pass" type="password" placeholder="Masukkan password pengurus" class="w-full border rounded-xl p-2.5 text-sm mt-1" required />
            </div>
            <button type="submit" class="w-full bg-red-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-red-700">Masuk ke Portal Owner</button>
            <div class="text-center pt-1">
              <a href="/" class="text-xs text-gray-400 hover:text-gray-600">&larr; Kembali ke Halaman Utama Warga</a>
            </div>
          </form>
        </div>
      `;
      return;
    }

    if (state.ownerViewMode === 'owner') {
      const pendingPesanan = state.pesanan.filter(
        (x) => x.status !== 'selesai' && x.status !== 'dibatalkan'
      ).length;
      app.innerHTML = `
        ${renderOwnerSwitcherBar()}
        <header class="bg-red-700 text-white shadow sticky top-0 z-30">
          <div class="max-w-6xl mx-auto px-4 py-3 flex flex-wrap justify-between items-center gap-3">
            <div class="flex items-center gap-3">
              ${renderLogoKopdes('w-11 h-11')}
              <div>
                <h1 class="font-bold text-base md:text-lg leading-tight">Dashboard Pengurus — ${p.nama_gerai || 'KDMP Karangcegak'}</h1>
                <p class="text-xs text-red-100">Koperasi Desa Merah Putih Karangcegak (/owner)</p>
              </div>
            </div>
            <button onclick="logoutKDMP()" class="bg-white text-red-700 px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-red-50">Keluar Owner</button>
          </div>
          <nav class="bg-red-800 px-4 overflow-x-auto">
            <div class="max-w-6xl mx-auto flex gap-1 text-xs font-medium py-1.5 whitespace-nowrap">
              ${[
                ['owner_pesanan', `Pesanan Online (${pendingPesanan})`],
                ['owner_kasir', 'Kasir & Catat Transaksi'],
                ['owner_produk', 'Stok & Produk'],
                ['owner_opname', 'Stock Opname'],
                ['owner_anggota', `Anggota & Kartu (${state.anggota.length})`],
                ['owner_pengaturan', 'Profil, Iklan & Poin'],
                ['owner_keuangan', 'Laporan Keuangan']
              ]
                .map(
                  ([id, label]) => `
                  <button onclick="setTab('${id}')" class="px-3 py-1.5 rounded-lg transition ${
                    state.activeTab === id ? 'bg-white text-red-800 font-bold' : 'text-red-100 hover:bg-red-700'
                  }">${label}</button>
                `
                )
                .join('')}
            </div>
          </nav>
        </header>

        <main class="max-w-6xl mx-auto p-4 space-y-6">
          ${renderOwnerTabContent()}
        </main>
      `;
      return;
    }
  }

  const effectiveMember = isActingAsMember();
  const jumlahKeranjang = state.keranjang.reduce((s, i) => s + i.qty, 0);
  const notifPesananMember =
    effectiveMember && state.currentUser
      ? state.pesanan.filter((x) => x.nomor_anggota === state.currentUser.nomor_anggota && x.unread_member).length
      : 0;

  app.innerHTML = `
    ${renderPromoPopupModal()}
    ${renderOwnerSwitcherBar()}
    <header class="bg-red-600 text-white shadow sticky top-0 z-30">
      <div class="max-w-5xl mx-auto px-4 py-3 flex flex-wrap justify-between items-center gap-3">
        <div class="flex items-center gap-3">
          ${renderLogoKopdes('w-11 h-11')}
          <div>
            <div class="flex items-center gap-2">
              <h1 class="font-bold text-base md:text-lg leading-tight">${p.nama_gerai || 'Koperasi Desa Merah Putih Karangcegak'}</h1>
            </div>
            <p class="text-xs text-red-100 mt-0.5">${p.tagline || 'Dari Warga, Oleh Warga, Untuk Kesejahteraan Karangcegak'} • Buka: ${p.jam_operasional || '07.30 - 20.00 WIB'}</p>
          </div>
        </div>

        ${
          effectiveMember && state.currentUser
            ? `<div class="flex items-center gap-2">
                 <span class="bg-red-800 px-3 py-1 rounded-full text-xs font-semibold">${state.currentUser.nama} • ${state.currentUser.poin || 0} Poin</span>
                 ${
                   state.role === 'member'
                     ? `<button onclick="logoutKDMP()" class="bg-white text-red-600 px-3 py-1.5 rounded-lg text-xs font-bold">Keluar</button>`
                     : ''
                 }
               </div>`
            : state.role === 'owner'
            ? `<span class="bg-emerald-800 px-3 py-1 rounded-full text-xs font-semibold">Mode Pratinjau Tamu</span>`
            : `<div class="flex flex-wrap gap-1.5">
                 <input id="login-id" placeholder="No. Anggota / HP" class="text-gray-800 px-2.5 py-1.5 rounded text-xs w-36" />
                 <input id="login-pass" type="password" placeholder="Password" class="text-gray-800 px-2.5 py-1.5 rounded text-xs w-28" />
                 <button onclick="loginMemberPublic()" class="bg-amber-400 text-gray-900 px-3 py-1.5 rounded text-xs font-bold hover:bg-amber-300">Masuk Anggota</button>
               </div>`
        }
      </div>

      <nav class="bg-red-700 px-4 overflow-x-auto">
        <div class="max-w-5xl mx-auto flex gap-1 text-xs font-medium py-1.5 whitespace-nowrap">
          <button onclick="setTab('katalog')" class="px-3 py-1.5 rounded-lg ${state.activeTab === 'katalog' ? 'bg-white text-red-700 font-bold' : 'text-red-100 hover:bg-red-600'}">Katalog Produk</button>
          ${
            effectiveMember
              ? `<button onclick="setTab('keranjang')" class="px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${
                  state.activeTab === 'keranjang'
                    ? 'bg-white text-red-700 font-bold'
                    : jumlahKeranjang > 0
                    ? 'bg-amber-400 text-gray-900 font-bold hover:bg-amber-300'
                    : 'text-red-100 hover:bg-red-600'
                }">Keranjang (${jumlahKeranjang})</button>`
              : ''
          }
          <button onclick="setTab('profil_kdmp')" class="px-3 py-1.5 rounded-lg ${state.activeTab === 'profil_kdmp' ? 'bg-white text-red-700 font-bold' : 'text-red-100 hover:bg-red-600'}">Profil & Anggota Kopdes (${state.anggota.length})</button>
          ${
            !effectiveMember
              ? `<button onclick="setTab('daftar_anggota')" class="px-3 py-1.5 rounded-lg ${state.activeTab === 'daftar_anggota' ? 'bg-white text-red-700 font-bold' : 'text-red-100 hover:bg-red-600'}">Daftar Jadi Anggota</button>`
              : `<button onclick="setTab('kartu_poin')" class="px-3 py-1.5 rounded-lg ${state.activeTab === 'kartu_poin' ? 'bg-white text-red-700 font-bold' : 'text-red-100 hover:bg-red-600'}">Kartu Virtual & Tukar Poin</button>
                 <button onclick="setTab('pesanan_saya')" class="px-3 py-1.5 rounded-lg ${state.activeTab === 'pesanan_saya' ? 'bg-white text-red-700 font-bold' : 'text-red-100 hover:bg-red-600'}">Pesanan Saya ${notifPesananMember > 0 ? `(${notifPesananMember} Baru)` : ''}</button>`
          }
        </div>
      </nav>
    </header>

    <main class="max-w-5xl mx-auto p-4 space-y-6">
      ${renderPublicOrMemberTab(effectiveMember)}
    </main>

    <footer class="bg-white border-t mt-12 py-6 px-4 text-center text-xs text-gray-500">
      <p class="font-semibold text-gray-700">${p.nama_gerai || 'Koperasi Desa Merah Putih Karangcegak'}</p>
      <p>${p.alamat || 'Desa Karangcegak, Kec. Sumbang, Kab. Banyumas'} • Jam Operasional: ${p.jam_operasional || '07.30 - 20.00 WIB'}</p>
    </footer>
  `;

  if (state.activeTab === 'keranjang') {
    window.updateInfoMetodeBayarCheckout();
    window.hitungUlangRingkasanCheckout();
  }
}

// ============================================================================
// KONTEN TAB TAMU & MEMBER
// ============================================================================
function renderPublicOrMemberTab(effectiveMember) {
  const p = state.profil;

  if (state.activeTab === 'profil_kdmp') {
    const anggotaTampil = sortListAnggota(
      state.anggota.filter(
        (a) =>
          !state.searchAnggota ||
          (a.nama || '').toLowerCase().includes(state.searchAnggota) ||
          (a.nomor_anggota || '').toLowerCase().includes(state.searchAnggota)
      ),
      state.sortAnggota
    );

    return `
      <section class="bg-white p-6 rounded-2xl shadow-sm border space-y-4">
        <div class="flex items-center gap-3">
          ${renderLogoKopdes('w-14 h-14')}
          <h2 class="text-xl font-bold text-gray-800">${p.nama_gerai || 'Koperasi Desa Merah Putih Karangcegak'}</h2>
        </div>
        <p class="text-sm text-gray-600 leading-relaxed">${p.deskripsi || 'Koperasi Desa Merah Putih Karangcegak hadir melayani kebutuhan pokok masyarakat desa, menyalurkan barang bersubsidi tepat sasaran, serta memasarkan produk unggulan UMKM warga Karangcegak.'}</p>
        <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm bg-gray-50 p-4 rounded-xl">
          <div><span class="text-gray-500 block text-xs">Alamat Gerai:</span><strong>${p.alamat || 'Desa Karangcegak, Kec. Sumbang'}</strong></div>
          <div><span class="text-gray-500 block text-xs">Jam Operasional:</span><strong>${p.jam_operasional || '07.30 - 20.00 WIB'}</strong></div>
          <div>
            <span class="text-gray-500 block text-xs">Kontak WA Admin / Gerai:</span>
            ${
              p.kontak_wa
                ? `<a href="https://wa.me/${p.kontak_wa.replace(/[^0-9]/g, '').replace(/^0/, '62')}" target="_blank" class="font-bold text-emerald-700 hover:underline inline-flex items-center gap-1 mt-0.5">${p.kontak_wa} (Chat WA)</a>`
                : '<strong>Belum dicantumkan</strong>'
            }
          </div>
          <div><span class="text-gray-500 block text-xs">Total Anggota Terdaftar:</span><strong>${state.anggota.length} Warga Aktif</strong></div>
        </div>
      </section>

      <section class="bg-white p-6 rounded-2xl shadow-sm border space-y-3">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <h3 class="font-bold text-gray-800">Daftar Anggota Aktif Kopdes (${anggotaTampil.length} Warga)</h3>
          <div class="flex flex-wrap gap-2">
            <input oninput="setSearchAnggota(this.value)" value="${state.searchAnggota}" placeholder="Cari nama / no. anggota..." class="border rounded-lg px-3 py-1.5 text-xs w-48" />
            <select onchange="setSortAnggota(this.value)" class="border rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold">
              <option value="nomor_asc" ${state.sortAnggota === 'nomor_asc' ? 'selected' : ''}>Urut: No. Anggota</option>
              <option value="nama_asc" ${state.sortAnggota === 'nama_asc' ? 'selected' : ''}>Urut: Nama (A - Z)</option>
              <option value="nama_desc" ${state.sortAnggota === 'nama_desc' ? 'selected' : ''}>Urut: Nama (Z - A)</option>
            </select>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 text-sm">
          ${anggotaTampil
            .map(
              (a, idx) => `
              <div class="border rounded-xl p-3 flex items-center justify-between bg-gray-50">
                <div>
                  <p class="font-semibold text-gray-800">${idx + 1}. ${a.nama}</p>
                  <p class="text-xs font-mono text-red-700">${a.nomor_anggota || '-'}</p>
                </div>
                <span class="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-semibold">Aktif</span>
              </div>
            `
            )
            .join('') || '<p class="col-span-full text-xs text-gray-500 py-4 text-center">Nama atau nomor anggota tidak ditemukan.</p>'}
        </div>
      </section>
    `;
  }

  if (state.activeTab === 'daftar_anggota') {
    return `
      <form onsubmit="submitCalonAnggota(event)" class="max-w-lg mx-auto bg-white p-6 rounded-2xl shadow-sm border space-y-4">
        <div>
          <h2 class="text-lg font-bold text-gray-800">Pendaftaran Calon Anggota KDMP</h2>
          <p class="text-xs text-gray-500">Khusus warga Desa Karangcegak. Setelah diverifikasi pengurus, Anda akan mendapatkan Nomor Anggota resmi untuk berbelanja dan mengumpulkan poin.</p>
        </div>
        <input id="reg-nama" placeholder="Nama Lengkap Sesuai KTP" class="w-full border rounded-lg p-2.5 text-sm" required />
        <input id="reg-nik" maxlength="16" placeholder="NIK (16 Digit Angka)" class="w-full border rounded-lg p-2.5 text-sm" required />
        <div class="grid grid-cols-2 gap-2">
          <input id="reg-tmplahir" placeholder="Tempat Lahir" class="border rounded-lg p-2.5 text-sm" required />
          <input id="reg-tgllahir" type="date" class="border rounded-lg p-2.5 text-sm" required />
        </div>
        <input id="reg-hp" placeholder="Nomor HP / WhatsApp Aktif" class="w-full border rounded-lg p-2.5 text-sm" required />
        <textarea id="reg-alamat" rows="2" placeholder="Alamat Lengkap (RT / RW / Dusun)" class="w-full border rounded-lg p-2.5 text-sm" required></textarea>
        <input id="reg-pass" type="password" placeholder="Buat Password Login Akun" class="w-full border rounded-lg p-2.5 text-sm" required />
        <button type="submit" class="w-full bg-red-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-red-700">Kirim Pengajuan Anggota</button>
      </form>
    `;
  }

  if (state.activeTab === 'kartu_poin' && effectiveMember && state.currentUser) {
    const u = state.currentUser;
    const minBelanja = Number(p.belanja_per_poin || 50000);
    const nilaiPoin = Number(p.nilai_rupiah_per_poin || 1000);
    const saldoRupiahPoin = (u.poin || 0) * nilaiPoin;

    return `
      <div class="grid md:grid-cols-2 gap-6 items-start">
        <div class="bg-gradient-to-br from-white via-red-50 to-red-100 border-2 border-amber-400 rounded-2xl p-5 shadow-md space-y-4">
          <div class="bg-red-700 text-white -mx-5 -mt-5 p-4 rounded-t-xl border-b-4 border-amber-400 flex items-center gap-3">
            ${renderLogoKopdes('w-11 h-11')}
            <div>
              <p class="font-bold text-sm tracking-wide">${(p.nama_gerai || 'KOPERASI DESA MERAH PUTIH KARANGCEGAK').toUpperCase()}</p>
              <p class="text-[11px] text-amber-200 font-semibold">KARTU ANGGOTA & LOYALTY MEMBER</p>
            </div>
          </div>
          <div class="flex justify-between items-center pt-2">
            <div>
              <p class="font-mono font-extrabold text-xl text-red-800">${u.nomor_anggota}</p>
              <p class="font-bold text-gray-900 text-base mt-1">${u.nama}</p>
              <p class="text-xs text-gray-600">${u.alamat || 'Desa Karangcegak'}</p>
              <p class="text-xs text-red-700 font-semibold mt-2">Saldo Poin: ${u.poin || 0} Poin (setara ${formatRupiah(saldoRupiahPoin)})</p>
              ${
                p.sistem_poin_aktif !== false
                  ? `<p class="text-[11px] text-gray-500 mt-0.5">Aturan: Belanja ${formatRupiah(minBelanja)} = 1 Poin • 1 Poin = ${formatRupiah(nilaiPoin)}</p>`
                  : ''
              }
            </div>
            <img src="https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(u.nomor_anggota)}" class="w-24 h-24 rounded-lg border bg-white p-1" />
          </div>
          <button onclick="prosesCetakKartu(${u.id}, false, false)" class="w-full bg-red-600 text-white py-2 rounded-xl text-xs font-bold hover:bg-red-700">Unduh Kartu Virtual Depan (PNG)</button>
        </div>

        <div class="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
          <h3 class="font-bold text-gray-800 text-base">Tukar Poin dengan Barang Gerai</h3>
          <p class="text-xs text-gray-500">Poin Anda saat ini: <strong class="text-red-600">${u.poin || 0} Poin</strong> (nilai potongan: <strong>${formatRupiah(saldoRupiahPoin)}</strong>)</p>
          <div class="space-y-2.5">
            ${state.hadiahPoin
              .filter((h) => h.aktif !== false)
              .map(
                (h) => `
                <div class="border rounded-xl p-3 flex justify-between items-center gap-2">
                  <div>
                    <p class="font-bold text-sm text-gray-800">${h.nama_hadiah}</p>
                    <p class="text-xs text-gray-500">${h.deskripsi || ''} • Sisa stok: ${h.stok}</p>
                  </div>
                  <button onclick="tukarHadiahMember(${h.id})" class="bg-amber-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-amber-600 whitespace-nowrap">
                    Tukar (${h.poin_dibutuhkan} Poin)
                  </button>
                </div>
              `
              )
              .join('') || '<p class="text-xs text-gray-400">Belum ada hadiah penukaran poin yang tersedia.</p>'}
          </div>
        </div>
      </div>
    `;
  }

  if (state.activeTab === 'keranjang' && effectiveMember && state.currentUser) {
    const subtotal = state.keranjang.reduce((s, i) => s + Number(i.harga) * i.qty, 0);
    const adaSubsidi = state.keranjang.some((k) => getKelompokProduk(k) === 'Subsidi');
    const opsiPlastik = getOpsiPlastik();
    const metodeBayarList = getMetodePembayaranAktif();
    const nilaiPerPoin = Number(p.nilai_rupiah_per_poin || 1000);
    const minBelanjaPoin = Number(p.belanja_per_poin || 50000);

    return `
      <div class="grid md:grid-cols-3 gap-6">
        <div class="md:col-span-2 bg-white p-5 rounded-2xl shadow-sm border space-y-3">
          <div class="flex justify-between items-center">
            <h2 class="font-bold text-gray-800 text-lg">Keranjang Belanja Anda</h2>
            <button type="button" onclick="setTab('katalog')" class="text-xs text-red-600 font-bold hover:underline">&larr; Tambah Barang Lagi</button>
          </div>
          ${
            state.keranjang.length === 0
              ? '<p class="text-sm text-gray-500 py-6 text-center">Keranjang masih kosong. Silakan pilih barang dari Katalog Produk.</p>'
              : state.keranjang
                  .map(
                    (item) => `
                  <div class="flex justify-between items-center border-b pb-3">
                    <div>
                      <div class="flex items-center gap-1.5">
                        <p class="font-semibold text-sm">${item.nama}</p>
                        <span class="text-[10px] px-1.5 py-0.5 rounded font-bold ${
                          getKelompokProduk(item) === 'Subsidi'
                            ? 'bg-red-100 text-red-700'
                            : getKelompokProduk(item) === 'UMKM'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-50 text-blue-700'
                        }">${getKelompokProduk(item)}</span>
                      </div>
                      <p class="text-xs text-gray-500">${formatRupiah(item.harga)} / ${item.satuan}</p>
                    </div>
                    <div class="flex items-center gap-2">
                      <button onclick="ubahQtyKeranjang(${item.id}, -1)" class="w-7 h-7 rounded bg-gray-100 font-bold">-</button>
                      <span class="text-sm font-bold w-6 text-center">${item.qty}</span>
                      <button onclick="ubahQtyKeranjang(${item.id}, 1)" class="w-7 h-7 rounded bg-gray-100 font-bold">+</button>
                    </div>
                  </div>
                `
                  )
                  .join('')
          }
        </div>

        <form onsubmit="checkoutMember(event)" class="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
          <h3 class="font-bold text-gray-800">Rincian Pengambilan & Packaging</h3>
          <div>
            <label class="text-xs text-gray-500">Metode Pengambilan</label>
            <select id="co-metode-ambil" onchange="hitungUlangRingkasanCheckout()" class="w-full border rounded-lg p-2 text-sm mt-1">
              <option value="ambil_langsung">Ambil Langsung ke Gerai (Gratis)</option>
              <option value="schedule">Booking Jadwal Pengambilan (Gratis)</option>
              <option value="kurir_desa">Antar Kurir Desa (+${formatRupiah(p.tarif_ongkir || 3000)})</option>
            </select>
          </div>
          <div>
            <label class="text-xs text-gray-500">Catatan Jam Ambil / Alamat Antar</label>
            <input id="co-jadwal-alamat" placeholder="Misal: Jam 16.00 / RT 02 RW 01" class="w-full border rounded-lg p-2 text-sm mt-1" />
          </div>

          <div class="bg-gray-50 p-3 rounded-xl border space-y-2">
            <label class="text-xs font-semibold text-gray-700 block">Tambah Kantong Plastik Belanja</label>
            <div class="grid grid-cols-3 gap-2">
              <select id="co-plastik-jenis" onchange="hitungUlangRingkasanCheckout()" class="col-span-2 border rounded-lg p-2 text-xs bg-white">
                <option value="" data-harga="0">Bawa Tas Sendiri (Rp 0)</option>
                ${opsiPlastik
                  .map(
                    (pl) =>
                      `<option value="${pl.id}" data-harga="${pl.harga}">${pl.nama} (${formatRupiah(pl.harga)})</option>`
                  )
                  .join('')}
              </select>
              <input id="co-plastik-qty" type="number" min="1" max="10" value="1" oninput="hitungUlangRingkasanCheckout()" class="border rounded-lg p-2 text-xs text-center bg-white" title="Jumlah lembar plastik" />
            </div>
          </div>

          ${
            adaSubsidi
              ? `<div class="bg-red-50 p-2.5 rounded-xl border border-red-200">
                   <label class="text-xs text-red-700 font-bold block">NIK Pembeli Barang Subsidi (Wajib)</label>
                   <input id="co-nik-subsidi" value="${state.currentUser.nik || ''}" maxlength="16" class="w-full border border-red-300 rounded-lg p-2 text-sm mt-1 bg-white" required />
                 </div>`
              : ''
          }
          <div>
            <label class="text-xs text-gray-500">Metode Pembayaran</label>
            <select id="co-metode-bayar" onchange="updateInfoMetodeBayarCheckout()" class="w-full border rounded-lg p-2 text-sm mt-1 bg-white">
              ${metodeBayarList
                .map((m) => `<option value="${m.value}">${m.label}</option>`)
                .join('')}
            </select>
          </div>
          <div id="co-info-pembayaran" class="hidden"></div>
          <label class="flex items-start gap-2 text-xs text-gray-700 pt-1">
            <input id="co-pakai-poin" type="checkbox" class="mt-0.5" onchange="hitungUlangRingkasanCheckout()" />
            <span>Gunakan saldo poin (${state.currentUser.poin || 0} Poin • 1 Poin = ${formatRupiah(nilaiPerPoin)})</span>
          </label>

          <div class="border-t pt-3 space-y-1.5 text-xs">
            <div class="flex justify-between text-gray-600">
              <span>Subtotal Produk:</span>
              <span>${formatRupiah(subtotal)}</span>
            </div>
            <div class="flex justify-between text-gray-600">
              <span>Ongkos Kirir Kurir Desa:</span>
              <span id="ringkasan-ongkir">Gratis (Rp 0)</span>
            </div>
            <div class="flex justify-between text-gray-600">
              <span>Kantong Plastik:</span>
              <span id="ringkasan-plastik">Rp 0</span>
            </div>
            <div class="flex justify-between text-emerald-700">
              <span>Potongan Poin:</span>
              <span id="ringkasan-diskon">Rp 0</span>
            </div>
            ${
              p.sistem_poin_aktif !== false
                ? `<div class="flex justify-between text-amber-700">
                     <span>Estimasi Poin Didapat (tiap ${formatRupiah(minBelanjaPoin)}):</span>
                     <span id="ringkasan-estimasi-poin" class="font-semibold">+${hitungPoinDariNominal(subtotal)} Poin</span>
                   </div>`
                : ''
            }
            <div class="border-t pt-2 flex justify-between font-bold text-sm text-gray-900">
              <span>Total Tagihan:</span>
              <span id="ringkasan-total" class="text-red-600">${formatRupiah(subtotal)}</span>
            </div>
          </div>

          <button type="submit" class="w-full bg-red-600 text-white py-2.5 rounded-xl font-bold text-sm hover:bg-red-700">Buat Pesanan Sekarang</button>
        </form>
      </div>
    `;
  }

  if (state.activeTab === 'pesanan_saya' && effectiveMember && state.currentUser) {
    const myOrders = state.pesanan.filter((x) => x.nomor_anggota === state.currentUser.nomor_anggota);
    const pesananAktif = myOrders.filter((x) => x.status !== 'selesai' && x.status !== 'dibatalkan');
    const pesananSelesai = myOrders.filter((x) => x.status === 'selesai' || x.status === 'dibatalkan');

    const renderOrderCard = (o, isDone) => `
      <div class="border rounded-xl p-4 space-y-2 ${isDone ? 'bg-gray-50 opacity-90' : 'bg-white border-amber-300'}">
        <div class="flex justify-between items-center">
          <span class="text-xs text-gray-500">${(o.created_at || '').slice(0, 10)} • ${o.metode_ambil}</span>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
            o.status === 'selesai'
              ? 'bg-emerald-100 text-emerald-800'
              : o.status === 'dibatalkan'
              ? 'bg-red-100 text-red-700'
              : 'bg-amber-100 text-amber-800'
          }">${o.status.replace('_', ' ')}</span>
        </div>
        <p class="text-sm font-semibold">${(o.daftar_barang || []).map((b) => `${b.nama} (${b.qty}x)`).join(', ')}</p>
        <div class="flex justify-between text-xs text-gray-600">
          <span>Total Bayar: <strong>${formatRupiah(o.total_harga)}</strong> (${o.metode_bayar})</span>
          <span class="text-emerald-700 font-semibold">+${o.poin_didapat || 0} Poin</span>
        </div>
      </div>
    `;

    return `
      <div class="space-y-6">
        <section class="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
          <h2 class="font-bold text-gray-800 text-base">Pesanan Dalam Proses / Belum Selesai (${pesananAktif.length})</h2>
          ${
            pesananAktif.length === 0
              ? '<p class="text-xs text-gray-500 py-3">Tidak ada pesanan yang sedang diproses saat ini.</p>'
              : pesananAktif.map((o) => renderOrderCard(o, false)).join('')
          }
        </section>

        <section class="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
          <h2 class="font-bold text-gray-700 text-base">Riwayat Pesanan Selesai (${pesananSelesai.length})</h2>
          ${
            pesananSelesai.length === 0
              ? '<p class="text-xs text-gray-500 py-3">Belum ada riwayat pesanan yang selesai.</p>'
              : pesananSelesai.map((o) => renderOrderCard(o, true)).join('')
          }
        </section>
      </div>
    `;
  }

  // DEFAULT TAB: KATALOG PRODUK + SLIDE BANNER PROMO + KONTROL - 1 + DI SETIAP FOTO PRODUK
  const kelompokOpsi = ['Semua', 'Subsidi', 'Non-Subsidi', 'UMKM'];
  const produkPublik = sortListProduk(
    state.produk.filter((item) => !item.sembunyikan_katalog && getJenisProduk(item) !== 'Packaging'),
    state.sortProduk
  );

  const produkTampil = produkPublik.filter((item) => {
    const kelompok = getKelompokProduk(item);
    const jenis = getJenisProduk(item);
    const matchKelompok = state.filterKelompok === 'Semua' || kelompok === state.filterKelompok;
    const matchJenis = state.filterJenis === 'Semua' || jenis === state.filterJenis;
    const matchSearch = !state.searchQuery || (item.nama || '').toLowerCase().includes(state.searchQuery);
    return matchKelompok && matchJenis && matchSearch;
  });

  const gridClass =
    state.gridSize === 'kecil'
      ? 'grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5'
      : state.gridSize === 'besar'
      ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-2 gap-5'
      : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4';

  const renderCardProduk = (item) => {
    const stok = item.stok_display ?? item.stok ?? 0;
    const kelompok = getKelompokProduk(item);
    const jenis = getJenisProduk(item);
    const isSmall = state.gridSize === 'kecil';
    const isLarge = state.gridSize === 'besar';
    const itemDiKeranjang = effectiveMember ? state.keranjang.find((k) => k.id === item.id) : null;
    const qtyDiKeranjang = itemDiKeranjang ? itemDiKeranjang.qty : 0;

    const badgeClass =
      kelompok === 'Subsidi'
        ? 'bg-red-100 text-red-700 border border-red-200'
        : kelompok === 'UMKM'
        ? 'bg-amber-100 text-amber-800 border border-amber-200'
        : 'bg-blue-50 text-blue-700 border border-blue-200';

    return `
      <div class="bg-white border ${qtyDiKeranjang > 0 ? 'border-red-500 ring-1 ring-red-200' : ''} rounded-2xl overflow-hidden shadow-sm flex flex-col">
        <div class="relative">
          <img src="${item.foto_url || 'https://placehold.co/400x400?text=KDMP'}" class="w-full ${isLarge ? 'h-56' : 'aspect-square'} object-cover bg-gray-100" />
          ${
            qtyDiKeranjang > 0
              ? `<span class="absolute top-2 right-2 bg-red-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow">Di Keranjang: ${qtyDiKeranjang}</span>`
              : ''
          }
        </div>
        <div class="${isSmall ? 'p-2 space-y-1' : isLarge ? 'p-4 space-y-2.5' : 'p-3 space-y-2'} flex-1 flex flex-col justify-between">
          <div>
            <div class="flex flex-wrap gap-1">
              <span class="${isSmall ? 'text-[9px] px-1.5' : 'text-[10px] px-2'} font-bold py-0.5 rounded ${badgeClass}">${
                kelompok === 'Subsidi' ? 'Subsidi' : kelompok === 'UMKM' ? 'UMKM' : 'Non-Subsidi'
              }</span>
              ${!isSmall ? `<span class="text-[10px] px-2 py-0.5 rounded bg-gray-100 text-gray-600 font-medium">${jenis}</span>` : ''}
            </div>
            <h3 class="font-semibold text-gray-800 ${isSmall ? 'text-xs' : isLarge ? 'text-base' : 'text-sm'} mt-1.5 leading-snug">${item.nama}</h3>
          </div>
          <div>
            <p class="font-bold text-red-600 ${isSmall ? 'text-xs' : isLarge ? 'text-base' : 'text-sm'}">${formatRupiah(item.harga)} <span class="text-[11px] text-gray-400 font-normal">/ ${item.satuan}</span></p>
            <p class="${isSmall ? 'text-[10px]' : 'text-[11px]'} text-gray-500 mt-0.5">Stok Ready: ${stok}</p>
            ${
              effectiveMember
                ? qtyDiKeranjang > 0
                  ? `<div class="mt-2 bg-red-50 border border-red-200 rounded-xl p-1 flex items-center justify-between gap-1">
                       <button type="button" onclick="ubahQtyKeranjang(${item.id}, -1)" class="${isSmall ? 'w-6 h-6 text-xs' : 'w-7 h-7 text-sm'} rounded-lg bg-white border border-red-300 text-red-700 font-extrabold hover:bg-red-100 flex items-center justify-center">-</button>
                       <div class="text-center leading-tight">
                         <span class="font-extrabold text-gray-900 ${isSmall ? 'text-xs' : 'text-sm'}">${qtyDiKeranjang}</span>
                         ${!isSmall ? `<span class="block text-[9px] text-red-700 font-semibold">${formatRupiah(qtyDiKeranjang * Number(item.harga))}</span>` : ''}
                       </div>
                       <button type="button" onclick="ubahQtyKeranjang(${item.id}, 1)" ${qtyDiKeranjang >= stok ? 'disabled' : ''} class="${isSmall ? 'w-6 h-6 text-xs' : 'w-7 h-7 text-sm'} rounded-lg font-extrabold flex items-center justify-center ${
                         qtyDiKeranjang >= stok
                           ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                           : 'bg-red-600 text-white hover:bg-red-700'
                       }">+</button>
                     </div>`
                  : `<button type="button" onclick="tambahKeranjang(${item.id})" ${stok <= 0 ? 'disabled' : ''} class="mt-2 w-full ${isSmall ? 'py-1 text-[11px]' : 'py-1.5 text-xs'} rounded-lg font-bold ${
                      stok > 0 ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    }">${stok > 0 ? '+ Keranjang' : 'Stok Habis'}</button>`
                : ''
            }
          </div>
        </div>
      </div>
    `;
  };

  return `
    <section class="space-y-4">
      ${renderPromoBannerSlider()}

      <div class="bg-white p-3.5 rounded-2xl border shadow-sm space-y-3">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <div class="flex flex-wrap gap-1.5">
            ${kelompokOpsi
              .map(
                (k) => `
                <button onclick="setFilterKelompok('${k}')" class="px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                  state.filterKelompok === k ? 'bg-red-600 text-white border-red-600 shadow-sm' : 'bg-white text-gray-700 hover:bg-gray-100'
                }">${k === 'Semua' ? 'Semua Kelompok' : k === 'Subsidi' ? 'Barang Subsidi' : k === 'UMKM' ? 'Produk UMKM' : 'Non-Subsidi'}</button>
              `
              )
              .join('')}
          </div>

          <div class="flex flex-wrap gap-1.5">
            <button onclick="downloadPricelistReadyStock()" class="bg-emerald-600 text-white px-3 py-1.5 rounded-xl text-xs font-bold hover:bg-emerald-700 shadow-sm">
              Pricelist Excel (.xls)
            </button>
            <button onclick="downloadPricelistPDF()" class="bg-red-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold hover:bg-red-800 shadow-sm">
              Pricelist PDF
            </button>
          </div>
        </div>

        <div class="flex flex-wrap justify-between items-center gap-2 pt-1 border-t">
          <div class="flex flex-wrap gap-2 flex-1">
            <input oninput="setSearchQuery(this.value)" value="${state.searchQuery}" placeholder="Cari nama barang..." class="border rounded-xl px-3 py-1.5 text-xs bg-white w-44" />
            <select onchange="setFilterJenis(this.value)" class="border rounded-xl px-2.5 py-1.5 text-xs bg-white font-semibold">
              <option value="Semua">Semua Jenis Barang</option>
              ${JENIS_BARANG_LIST.filter((j) => j !== 'Packaging')
                .map((j) => `<option value="${j}" ${state.filterJenis === j ? 'selected' : ''}>${j}</option>`)
                .join('')}
            </select>
            <select onchange="setSortProduk(this.value)" class="border rounded-xl px-2.5 py-1.5 text-xs bg-white font-semibold">
              <option value="nama_asc" ${state.sortProduk === 'nama_asc' ? 'selected' : ''}>Abjad (A - Z)</option>
              <option value="nama_desc" ${state.sortProduk === 'nama_desc' ? 'selected' : ''}>Abjad (Z - A)</option>
              <option value="harga_asc" ${state.sortProduk === 'harga_asc' ? 'selected' : ''}>Harga Terendah</option>
              <option value="harga_desc" ${state.sortProduk === 'harga_desc' ? 'selected' : ''}>Harga Tertinggi</option>
            </select>
          </div>

          <div class="flex items-center gap-1.5 bg-gray-100 p-1 rounded-xl border" title="Pilih ukuran kotak tampilan produk">
            <span class="text-[11px] text-gray-500 pl-1.5 hidden sm:inline">Tampilan:</span>
            <button onclick="setGridSize('kecil')" class="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition ${
              state.gridSize === 'kecil' ? 'bg-red-600 text-white shadow-sm' : 'text-gray-600 hover:bg-white'
            }" title="Kotak Kecil">
              <span class="inline-block w-2.5 h-2.5 border border-current rounded-[2px]"></span>
              <span>Kecil</span>
            </button>
            <button onclick="setGridSize('sedang')" class="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition ${
              state.gridSize === 'sedang' ? 'bg-red-600 text-white shadow-sm' : 'text-gray-600 hover:bg-white'
            }" title="Kotak Sedang">
              <span class="inline-block w-3.5 h-3.5 border border-current rounded-[2px]"></span>
              <span>Sedang</span>
            </button>
            <button onclick="setGridSize('besar')" class="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition ${
              state.gridSize === 'besar' ? 'bg-red-600 text-white shadow-sm' : 'text-gray-600 hover:bg-white'
            }" title="Kotak Besar">
              <span class="inline-block w-4 h-4 border-2 border-current rounded-[3px]"></span>
              <span>Besar</span>
            </button>
          </div>
        </div>
      </div>

      ${
        state.filterKelompok === 'Semua' && state.filterJenis === 'Semua' && !state.searchQuery
          ? ['Subsidi', 'Non-Subsidi', 'UMKM']
              .map((grp) => {
                const itemsGrp = produkPublik.filter((it) => getKelompokProduk(it) === grp);
                if (itemsGrp.length === 0) return '';
                return `
                  <div class="space-y-3">
                    <div class="flex items-center justify-between border-b pb-1.5">
                      <h2 class="font-bold text-gray-800 text-base">${
                        grp === 'Subsidi'
                          ? 'Barang Subsidi Pemerintah (Wajib NIK Pembeli)'
                          : grp === 'UMKM'
                          ? 'Produk UMKM Warga Karangcegak'
                          : 'Barang Non-Subsidi & Kebutuhan Pokok'
                      }</h2>
                      <span class="text-xs text-gray-500">${itemsGrp.length} item</span>
                    </div>
                    <div class="grid ${gridClass}">
                      ${itemsGrp.map(renderCardProduk).join('')}
                    </div>
                  </div>
                `;
              })
              .join('')
          : `<div class="grid ${gridClass}">
               ${produkTampil.map(renderCardProduk).join('') || '<p class="col-span-full text-center text-sm text-gray-500 py-8">Barang tidak ditemukan pada filter ini.</p>'}
             </div>`
      }
    </section>
  `;
}

// ============================================================================
// KONTEN TAB DASHBOARD OWNER
// ============================================================================
function renderOwnerTabContent() {
  const p = state.profil;

  // 1. PESANAN ONLINE ANGGOTA
  if (state.activeTab === 'owner_pesanan') {
    const pesananBelumSelesai = state.pesanan.filter(
      (o) => o.status !== 'selesai' && o.status !== 'dibatalkan'
    );
    const pesananSudahSelesai = state.pesanan.filter(
      (o) => o.status === 'selesai' || o.status === 'dibatalkan'
    );

    const renderOwnerOrderRow = (o, isDone) => `
      <div class="border rounded-xl p-4 flex flex-wrap justify-between items-center gap-3 ${
        isDone ? 'bg-gray-50 opacity-90' : 'bg-white border-amber-300'
      }">
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <p class="font-bold text-sm">${o.nama_anggota} <span class="font-mono text-xs text-red-700">(${o.nomor_anggota})</span></p>
            <span class="text-[10px] text-gray-400">${(o.created_at || '').slice(0, 10)}</span>
          </div>
          <p class="text-xs text-gray-700">${(o.daftar_barang || []).map((b) => `${b.nama} x${b.qty}`).join(', ')}</p>
          <p class="text-xs text-gray-500">Total: <strong>${formatRupiah(o.total_harga)}</strong> • ${o.metode_ambil} (${o.jadwal_atau_alamat || '-'})${o.nik_pembeli ? ` • <span class="text-red-700 font-semibold">NIK Subsidi: ${o.nik_pembeli}</span>` : ''}${o.ref_agrinas ? ` • <span class="text-blue-700 font-semibold">POS Agrinas: ${o.ref_agrinas}</span>` : ''}</p>
        </div>
        <div class="flex items-center gap-2">
          <select onchange="updateStatusPesanan(${o.id}, this.value)" class="border rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-white">
            ${['menunggu_konfirmasi', 'dikemas', 'diantar', 'selesai', 'dibatalkan']
              .map((st) => `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st.toUpperCase()}</option>`)
              .join('')}
          </select>
        </div>
      </div>
    `;

    return `
      <div class="space-y-6">
        <section class="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
          <h2 class="font-bold text-gray-800 text-lg">Pesanan Anggota Belum Selesai (${pesananBelumSelesai.length})</h2>
          <div class="space-y-2.5">
            ${
              pesananBelumSelesai.length === 0
                ? '<p class="text-xs text-gray-500 py-4 text-center">Semua pesanan online sudah selesai diproses.</p>'
                : pesananBelumSelesai.map((o) => renderOwnerOrderRow(o, false)).join('')
            }
          </div>
        </section>

        <section class="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
          <h2 class="font-bold text-gray-700 text-base">Riwayat Pesanan Selesai / Dibatalkan (${pesananSudahSelesai.length})</h2>
          <div class="space-y-2.5">
            ${
              pesananSudahSelesai.length === 0
                ? '<p class="text-xs text-gray-500 py-3">Belum ada pesanan yang berstatus selesai.</p>'
                : pesananSudahSelesai.map((o) => renderOwnerOrderRow(o, true)).join('')
            }
          </div>
        </section>
      </div>
    `;
  }

  // 2. KASIR & CATAT TRANSAKSI
  if (state.activeTab === 'owner_kasir') {
    const totalKasir = state.kasirCart.reduce((s, i) => s + Number(i.harga) * i.qty, 0);
    const adaSubsidiDiKasir = state.kasirCart.some((k) => getKelompokProduk(k) === 'Subsidi');
    const isGuestMode = state.kasirTipePembeli === 'guest';

    const produkKasirUrut = sortListProduk(
      state.produk.filter(
        (it) =>
          getJenisProduk(it) !== 'Packaging' &&
          (!state.searchKasir || (it.nama || '').toLowerCase().includes(state.searchKasir))
      ),
      state.sortProduk
    );

    return `
      <div id="scanner-modal" class="hidden fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl max-w-sm w-full p-4 space-y-3">
          <div class="flex justify-between items-center">
            <h3 class="font-bold text-sm text-gray-800">Arahkan Kamera ke QR Kartu / Barcode</h3>
            <button type="button" onclick="tutupKameraKasir()" class="text-xs bg-gray-200 px-2.5 py-1 rounded-lg font-bold">Tutup</button>
          </div>
          <div id="qr-reader-box" class="w-full rounded-xl overflow-hidden bg-black"></div>
          <p class="text-[11px] text-gray-500 text-center">Scan QR Kartu Anggota otomatis mengisi No. Anggota & NIK Pembeli.</p>
        </div>
      </div>

      <div class="grid md:grid-cols-3 gap-6">
        <div class="md:col-span-2 bg-white p-5 rounded-2xl shadow-sm border space-y-4">
          <div class="flex flex-wrap justify-between items-center gap-2">
            <h2 class="font-bold text-gray-800 text-lg">Pilih Barang Transaksi Gerai</h2>
            <button type="button" onclick="bukaKameraKasir()" class="bg-gray-900 text-white px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-gray-800">
              Scan QR Kartu / Barcode
            </button>
          </div>

          <div class="flex flex-wrap gap-2">
            <input oninput="setSearchKasir(this.value)" value="${state.searchKasir}" placeholder="Cari barang di kasir..." class="border rounded-xl px-3 py-1.5 text-xs flex-1 min-w-[180px]" />
            <select onchange="setSortProduk(this.value)" class="border rounded-xl px-2.5 py-1.5 text-xs bg-white font-semibold">
              <option value="nama_asc" ${state.sortProduk === 'nama_asc' ? 'selected' : ''}>Urut Abjad (A - Z)</option>
              <option value="nama_desc" ${state.sortProduk === 'nama_desc' ? 'selected' : ''}>Urut Abjad (Z - A)</option>
            </select>
          </div>

          <div class="flex flex-wrap items-center gap-2 bg-amber-50 border border-amber-200 p-2.5 rounded-xl text-xs">
            <span class="font-bold text-amber-900">Tambah Plastik Kasir:</span>
            ${getOpsiPlastik()
              .map((pl) =>
                pl.isVirtual
                  ? `<button type="button" onclick="tambahPlastikVirtualKasir('${pl.id}', '${pl.nama.replace(/'/g, "\\'")}', ${pl.harga})" class="bg-white border border-amber-300 px-2.5 py-1 rounded-lg font-semibold hover:bg-amber-100 active:scale-95 transition">+ ${pl.nama} (${formatRupiah(pl.harga)})</button>`
                  : `<button type="button" onclick="tambahItemKasir(${pl.id})" class="bg-white border border-amber-300 px-2.5 py-1 rounded-lg font-semibold hover:bg-amber-100 active:scale-95 transition">+ ${pl.nama} (${formatRupiah(pl.harga)})</button>`
              )
              .join('')}
          </div>

          ${['Subsidi', 'Non-Subsidi', 'UMKM']
            .map((grp) => {
              const listGrp = produkKasirUrut.filter((it) => getKelompokProduk(it) === grp);
              if (listGrp.length === 0) return '';
              return `
                <div class="space-y-2">
                  <h3 class="text-xs font-extrabold uppercase tracking-wider ${
                    grp === 'Subsidi' ? 'text-red-700' : grp === 'UMKM' ? 'text-amber-700' : 'text-blue-700'
                  }">${grp === 'Subsidi' ? 'Kelompok Barang Subsidi (Wajib NIK)' : grp === 'UMKM' ? 'Kelompok Produk UMKM' : 'Kelompok Barang Non-Subsidi'}</h3>
                  <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    ${listGrp
                      .map(
                        (item) => `
                        <button type="button" onclick="tambahItemKasir(${item.id})" class="border rounded-xl p-3 text-left hover:border-red-500 hover:bg-red-50 transition">
                          <p class="font-semibold text-xs text-gray-800 truncate">${item.nama}</p>
                          <p class="text-[10px] text-gray-500">${getJenisProduk(item)}</p>
                          <p class="text-xs font-bold text-red-600 mt-1">${formatRupiah(item.harga)}</p>
                          <p class="text-[10px] text-gray-400">Display: ${item.stok_display ?? item.stok ?? 0}</p>
                        </button>
                      `
                      )
                      .join('')}
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>

        <form onsubmit="simpanTransaksiKasir(event)" class="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
          <div class="flex justify-between items-center">
            <h3 class="font-bold text-gray-800">Struk Kasir Gerai</h3>
            <button type="button" onclick="bukaKameraKasir()" class="text-xs text-red-600 font-bold underline">Scan Kartu & NIK</button>
          </div>

          <div class="grid grid-cols-2 gap-1.5 bg-gray-100 p-1 rounded-xl text-xs">
            <button type="button" onclick="setKasirTipePembeli('member')" class="py-1.5 rounded-lg font-bold transition ${
              !isGuestMode ? 'bg-red-600 text-white shadow-sm' : 'text-gray-600 hover:bg-white'
            }">Anggota KDMP</button>
            <button type="button" onclick="setKasirTipePembeli('guest')" class="py-1.5 rounded-lg font-bold transition ${
              isGuestMode ? 'bg-amber-600 text-white shadow-sm' : 'text-gray-600 hover:bg-white'
            }">Pembeli Umum / Tamu</button>
          </div>

          <div class="divide-y text-xs max-h-44 overflow-y-auto">
            ${state.kasirCart
              .map(
                (k) => `
                <div class="py-1.5 flex justify-between items-center gap-2">
                  <span class="truncate flex-1">${k.nama}</span>
                  <div class="flex items-center gap-1 shrink-0">
                    <button type="button" onclick="ubahQtyKasir('${k.id}', -1)" class="w-5 h-5 rounded bg-gray-100 font-bold">-</button>
                    <span class="w-5 text-center font-bold">${k.qty}</span>
                    <button type="button" onclick="ubahQtyKasir('${k.id}', 1)" class="w-5 h-5 rounded bg-gray-100 font-bold">+</button>
                  </div>
                  <strong class="w-20 text-right shrink-0">${formatRupiah(k.harga * k.qty)}</strong>
                </div>
              `
              )
              .join('') || '<p class="text-gray-400 py-3">Klik barang di samping atau scan barcode untuk menambahkan.</p>'}
          </div>

          ${
            !isGuestMode
              ? `<div>
                   <label class="text-[11px] text-gray-500">No. Anggota / HP (Otomatis dari Scan QR)</label>
                   <input id="kasir-member-id" oninput="sinkronNikMemberKasir(this.value)" placeholder="KDMP-...KC atau No. HP" class="w-full border rounded-lg p-2 text-xs mt-0.5" />
                 </div>`
              : `<div class="bg-amber-50 p-2 rounded-xl border border-amber-200 space-y-1">
                   <label class="text-[11px] text-amber-900 font-bold block">Pembeli Umum / Tamu (Non-Anggota)</label>
                   <input id="kasir-guest-nama" placeholder="Nama Pembeli / Warga Luar (Opsional)" class="w-full border rounded-lg p-2 text-xs bg-white" />
                 </div>`
          }

          <div class="${adaSubsidiDiKasir ? 'bg-red-50 p-2.5 rounded-xl border border-red-200' : 'bg-gray-50 p-2.5 rounded-xl border'}">
            <div class="flex justify-between items-center gap-2 mb-1">
              <label class="text-[11px] ${adaSubsidiDiKasir ? 'text-red-700 font-bold' : 'text-gray-700 font-semibold'}">
                NIK Pembeli ${adaSubsidiDiKasir ? '(WAJIB - Barang Subsidi)' : isGuestMode ? '(Wajib jika Tamu beli subsidi)' : '(Otomatis / Scan KTP)'}
              </label>
              <label class="text-[10px] bg-red-600 text-white px-2.5 py-1 rounded-lg font-bold cursor-pointer hover:bg-red-700 shrink-0 inline-flex items-center gap-1">
                <span>Foto / Scan KTP</span>
                <input type="file" accept="image/*" capture="environment" onchange="scanFotoKtpKasir(this)" class="hidden" />
              </label>
            </div>
            <input id="kasir-nik-subsidi" maxlength="16" placeholder="16 Digit NIK KTP Pembeli" class="w-full border rounded-lg p-2 text-xs bg-white font-mono" ${adaSubsidiDiKasir ? 'required' : ''} />
            <p id="ktp-ocr-status" class="text-[10px] text-gray-500 mt-1">Klik "Foto / Scan KTP" untuk membaca 16 digit NIK otomatis dari kamera.</p>
          </div>

          <div class="bg-blue-50/70 p-2.5 rounded-xl border border-blue-200 space-y-1.5">
            <div class="flex justify-between items-center">
              <label class="text-[11px] font-bold text-blue-900">Sinkron POS Agrinas</label>
              <label class="text-[10px] bg-blue-600 text-white px-2 py-0.5 rounded font-bold cursor-pointer hover:bg-blue-700">
                Scan/Foto Struk POS
                <input type="file" accept="image/*" capture="environment" onchange="bacaStrukAgrinas(this)" class="hidden" />
              </label>
            </div>
            <input id="kasir-ref-agrinas" placeholder="No. Invoice POS Agrinas (CO-...)" class="w-full border rounded-lg p-1.5 text-xs bg-white" />
            <p id="agrinas-ocr-status" class="text-[10px] text-blue-700"></p>
          </div>

          <select id="kasir-metode-bayar" class="w-full border rounded-lg p-2 text-xs">
            <option value="Tunai">Tunai</option>
            <option value="QRIS">QRIS</option>
            <option value="Debit">Kartu Debit</option>
            <option value="Transfer">Transfer Bank</option>
          </select>

          <div class="border-t pt-2 flex justify-between font-bold text-sm">
            <span>Total Tagihan:</span>
            <span class="text-red-600">${formatRupiah(totalKasir)}</span>
          </div>
          <button type="submit" class="w-full bg-red-600 text-white py-2.5 rounded-xl font-bold text-xs">Simpan Transaksi Kasir</button>
        </form>
      </div>
    `;
  }

  // 3. STOK & PRODUK (DENGAN CEKLIS TAMPIL DI KATALOG PUBLIK)
  if (state.activeTab === 'owner_produk') {
    const produkOwnerTampil = sortListProduk(
      state.produk.filter(
        (it) => !state.searchProdukOwner || (it.nama || '').toLowerCase().includes(state.searchProdukOwner)
      ),
      state.sortProduk
    );

    return `
      <div class="grid md:grid-cols-3 gap-6">
        <form onsubmit="tambahProdukBaru(event)" class="bg-white p-5 rounded-2xl shadow-sm border space-y-3 h-fit">
          <h2 class="font-bold text-gray-800 text-base">Tambah Produk Baru</h2>
          <input id="prod-nama" placeholder="Nama Barang" class="w-full border rounded-lg p-2 text-xs" required />
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="text-[11px] text-gray-500">Jenis Barang</label>
              <select id="prod-jenis" class="w-full border rounded-lg p-2 text-xs mt-0.5">
                ${JENIS_BARANG_LIST.map((j) => `<option value="${j}">${j}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="text-[11px] text-gray-500">Kelompok Barang</label>
              <select id="prod-kelompok" class="w-full border rounded-lg p-2 text-xs mt-0.5">
                <option value="Non-Subsidi">Non-Subsidi</option>
                <option value="Subsidi">Subsidi (Wajib NIK)</option>
                <option value="UMKM">UMKM</option>
              </select>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <input id="prod-harga" type="number" placeholder="Harga Jual" class="border rounded-lg p-2 text-xs" required />
            <input id="prod-modal" type="number" placeholder="Harga Modal" class="border rounded-lg p-2 text-xs" />
          </div>
          <div class="grid grid-cols-3 gap-2">
            <input id="prod-satuan" placeholder="Satuan (Pcs/Kg)" class="border rounded-lg p-2 text-xs" required />
            <input id="prod-gudang" type="number" placeholder="Stok Gudang" class="border rounded-lg p-2 text-xs" required />
            <input id="prod-display" type="number" placeholder="Stok Display" class="border rounded-lg p-2 text-xs" required />
          </div>
          <div class="grid grid-cols-2 gap-2 bg-rose-50 border border-rose-200 p-2 rounded-lg">
            <div>
              <label class="text-[10px] font-bold text-rose-700 block">Stok Reject</label>
              <input id="prod-reject" type="number" min="0" value="0" placeholder="0" class="w-full border rounded-lg p-1.5 text-xs bg-white mt-0.5" />
            </div>
            <div>
              <label class="text-[10px] font-bold text-rose-700 block">Catatan Reject</label>
              <input id="prod-catatan-reject" placeholder="Bocor / expired" class="w-full border rounded-lg p-1.5 text-xs bg-white mt-0.5" />
            </div>
          </div>
          <div>
            <label class="text-xs text-gray-500">Foto Produk (Rasio 1:1)</label>
            <input id="prod-foto" type="file" accept="image/*" class="w-full text-xs mt-1" />
          </div>
          <label class="flex items-center gap-2 text-xs"><input id="prod-poin" type="checkbox" checked /> Pembelian item ini mendapat poin</label>
          <label class="flex items-center gap-2 text-xs"><input id="prod-sembunyi" type="checkbox" /> Sembunyikan dari katalog publik (misal: plastik)</label>
          <button type="submit" class="w-full bg-red-600 text-white py-2 rounded-xl font-bold text-xs">+ Simpan Produk</button>
        </form>

        <div class="md:col-span-2 bg-white p-5 rounded-2xl shadow-sm border space-y-3 overflow-x-auto">
          <div class="flex flex-wrap justify-between items-center gap-2">
            <h2 class="font-bold text-gray-800 text-base">Daftar Stok, Nama, Jenis & Kelompok (${produkOwnerTampil.length} Item)</h2>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" onclick="downloadPricelistReadyStock()" class="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-emerald-700">
                Pricelist Excel (.xls)
              </button>
              <button type="button" onclick="downloadPricelistPDF()" class="bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-red-800">
                Pricelist PDF
              </button>
            </div>
          </div>

          <div class="flex flex-wrap gap-2">
            <input oninput="setSearchProdukOwner(this.value)" value="${state.searchProdukOwner}" placeholder="Cari nama barang..." class="border rounded-lg px-2.5 py-1.5 text-xs flex-1 min-w-[160px]" />
            <select onchange="setSortProduk(this.value)" class="border rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold">
              <option value="nama_asc" ${state.sortProduk === 'nama_asc' ? 'selected' : ''}>Urut Abjad (A - Z)</option>
              <option value="nama_desc" ${state.sortProduk === 'nama_desc' ? 'selected' : ''}>Urut Abjad (Z - A)</option>
            </select>
          </div>

          <table class="w-full text-xs text-left border-collapse">
            <thead>
              <tr class="bg-gray-100 border-b">
                <th class="p-2">Foto, Nama Barang, Jenis & Kelompok</th>
                <th class="p-2">Katalog Publik</th>
                <th class="p-2">Harga (Rp)</th>
                <th class="p-2">Gudang</th>
                <th class="p-2">Display</th>
                <th class="p-2 text-rose-700">Reject</th>
                <th class="p-2">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${produkOwnerTampil
                .map((item) => {
                  const grp = getKelompokProduk(item);
                  const jns = getJenisProduk(item);
                  const isTampilKatalog = !item.sembunyikan_katalog && jns !== 'Packaging';
                  const safeNamaAttr = (item.nama || '').replace(/"/g, '&quot;');
                  const safeSatuanAttr = (item.satuan || 'Pcs').replace(/"/g, '&quot;');
                  const safeCatatanRejectAttr = (item.catatan_reject || '').replace(/"/g, '&quot;');
                  const tglReject = item.tanggal_reject
                    ? new Date(item.tanggal_reject).toLocaleDateString('id-ID')
                    : '';
                  return `
                  <tr class="border-b align-top ${!isTampilKatalog ? 'bg-gray-50/80' : ''}">
                    <td class="p-2 space-y-1.5 min-w-[240px]">
                      <div class="flex items-start gap-2">
                        <img src="${item.foto_url || 'https://placehold.co/80x80?text=KDMP'}" class="w-10 h-10 rounded object-cover border bg-gray-50 shrink-0" />
                        <div class="space-y-1.5 flex-1">
                          <div class="flex gap-1">
                            <input id="edit-nama-${item.id}" value="${safeNamaAttr}" placeholder="Nama Barang" class="border rounded px-2 py-1 text-xs font-semibold text-gray-800 flex-1 bg-white" title="Edit Nama Barang" />
                            <input id="edit-satuan-${item.id}" value="${safeSatuanAttr}" placeholder="Satuan" class="border rounded px-1.5 py-1 text-[11px] text-gray-600 w-16 bg-white text-center" title="Edit Satuan" />
                          </div>
                          <div class="flex flex-wrap gap-1">
                            <select id="edit-jenis-${item.id}" class="border rounded px-1.5 py-0.5 text-[10px] bg-gray-50" title="Jenis Barang">
                              ${JENIS_BARANG_LIST.map((j) => `<option value="${j}" ${jns === j ? 'selected' : ''}>${j}</option>`).join('')}
                            </select>
                            <select id="edit-kelompok-${item.id}" class="border rounded px-1.5 py-0.5 text-[10px] font-bold bg-gray-50" title="Kelompok Barang">
                              <option value="Non-Subsidi" ${grp === 'Non-Subsidi' ? 'selected' : ''}>Non-Subsidi</option>
                              <option value="Subsidi" ${grp === 'Subsidi' ? 'selected' : ''}>Subsidi</option>
                              <option value="UMKM" ${grp === 'UMKM' ? 'selected' : ''}>UMKM</option>
                            </select>
                          </div>
                        </div>
                      </div>
                      <label class="block text-[10px] text-blue-600 font-semibold cursor-pointer hover:underline">
                        Ganti Foto:
                        <input id="edit-foto-${item.id}" type="file" accept="image/*" class="block w-full text-[10px] text-gray-500 mt-0.5" />
                      </label>
                    </td>
                    <td class="p-2 min-w-[115px]">
                      <label class="inline-flex items-center gap-1.5 cursor-pointer select-none bg-white border rounded-lg px-2 py-1.5 shadow-2xs">
                        <input id="edit-tampil-${item.id}" type="checkbox" ${isTampilKatalog ? 'checked' : ''} onchange="toggleTampilKatalog(${item.id}, this.checked)" class="w-4 h-4 accent-emerald-600 rounded cursor-pointer" />
                        <span class="text-[11px] font-bold ${isTampilKatalog ? 'text-emerald-700' : 'text-gray-400'}">
                          ${isTampilKatalog ? 'Tampil' : 'Sembunyi'}
                        </span>
                      </label>
                    </td>
                    <td class="p-2">
                      <input id="edit-harga-${item.id}" type="number" value="${item.harga}" class="border rounded p-1.5 w-24 font-bold text-red-600" />
                    </td>
                    <td class="p-2">
                      <input id="edit-gudang-${item.id}" type="number" value="${item.stok_gudang ?? 0}" class="border rounded p-1.5 w-16 text-blue-700 font-bold" />
                    </td>
                    <td class="p-2">
                      <input id="edit-display-${item.id}" type="number" value="${item.stok_display ?? item.stok ?? 0}" class="border rounded p-1.5 w-16 text-emerald-700 font-bold" />
                    </td>
                    <td class="p-2 min-w-[145px] space-y-1">
                      <div class="flex items-center gap-1">
                        <input id="edit-reject-${item.id}" type="number" min="0" value="${item.stok_reject ?? 0}" class="border border-rose-300 rounded p-1.5 w-14 text-rose-700 font-bold bg-rose-50/50" title="Jumlah Barang Reject" />
                        <button type="button" onclick="catatBarangReject(${item.id})" class="bg-rose-600 text-white px-2 py-1.5 rounded text-[10px] font-bold hover:bg-rose-700 whitespace-nowrap" title="Pindahkan stok Display/Gudang ke Reject">+ Reject</button>
                      </div>
                      <input id="edit-catatan-reject-${item.id}" value="${safeCatatanRejectAttr}" placeholder="Alasan reject" class="w-full border rounded px-1.5 py-1 text-[10px] bg-white" title="Catatan / alasan reject" />
                      ${tglReject ? `<p class="text-[9px] text-gray-400">Update: ${tglReject}</p>` : ''}
                    </td>
                    <td class="p-2 space-y-1.5">
                      <button type="button" onclick="simpanEditProduk(${item.id})" class="w-full bg-emerald-600 text-white px-2.5 py-1.5 rounded font-bold hover:bg-emerald-700">Simpan</button>
                      <button type="button" onclick="hapusProduk(${item.id}, '${(item.nama || '').replace(/'/g, "\\'")}')" class="w-full bg-red-50 text-red-600 border border-red-200 px-2.5 py-1 rounded font-semibold hover:bg-red-100">Hapus</button>
                    </td>
                  </tr>
                `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // 4. STOCK OPNAME
  if (state.activeTab === 'owner_opname') {
    const produkOpnameUrut = sortListProduk(state.produk, 'nama_asc');
    return `
      <form onsubmit="simpanStockOpname(event)" class="bg-white p-5 rounded-2xl shadow-sm border space-y-4">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <h2 class="font-bold text-gray-800 text-lg">Stock Opname Fisik (Gudang vs Display)</h2>
          <button type="submit" class="bg-red-600 text-white px-4 py-2 rounded-xl text-xs font-bold">Simpan Hasil Opname</button>
        </div>
        <input id="op-catatan" placeholder="Catatan opname (misal: Opname Akhir Bulan)" class="w-full border rounded-lg p-2 text-xs" />
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left border-collapse">
            <thead>
              <tr class="bg-gray-100 border-b">
                <th class="p-2">Barang</th>
                <th class="p-2">Sistem (Gudang / Display)</th>
                <th class="p-2">Fisik Gudang</th>
                <th class="p-2">Fisik Display</th>
              </tr>
            </thead>
            <tbody>
              ${produkOpnameUrut
                .map(
                  (item) => `
                  <tr class="border-b">
                    <td class="p-2 font-semibold">${item.nama}</td>
                    <td class="p-2">${item.stok_gudang ?? 0} / ${item.stok_display ?? item.stok ?? 0}</td>
                    <td class="p-2"><input id="op-gudang-${item.id}" type="number" value="${item.stok_gudang ?? 0}" class="border rounded p-1 w-20" /></td>
                    <td class="p-2"><input id="op-display-${item.id}" type="number" value="${item.stok_display ?? item.stok ?? 0}" class="border rounded p-1 w-20" /></td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </form>
    `;
  }

  // 5. ANGGOTA & KARTU
  if (state.activeTab === 'owner_anggota') {
    const calonMenunggu = state.calonAnggota.filter((c) => c.status === 'menunggu');
    const anggotaOwnerTampil = sortListAnggota(
      state.anggota.filter(
        (a) =>
          !state.searchAnggota ||
          (a.nama || '').toLowerCase().includes(state.searchAnggota) ||
          (a.nomor_anggota || '').toLowerCase().includes(state.searchAnggota) ||
          (a.nik || '').includes(state.searchAnggota)
      ),
      state.sortAnggota
    );

    return `
      <div class="space-y-6">
        ${
          calonMenunggu.length > 0
            ? `<section class="bg-amber-50 border border-amber-200 p-5 rounded-2xl space-y-3">
                 <h3 class="font-bold text-amber-900 text-sm">Pengajuan Calon Anggota Baru (${calonMenunggu.length})</h3>
                 ${calonMenunggu
                   .map(
                     (c) => `
                     <div class="bg-white p-3 rounded-xl border flex flex-wrap justify-between items-center gap-2 text-xs">
                       <div><strong>${c.nama}</strong> • NIK: ${c.nik} • HP: ${c.no_hp} (${c.alamat})</div>
                       <button onclick="setujuiCalonAnggota(${c.id})" class="bg-emerald-600 text-white px-3 py-1.5 rounded-lg font-bold">Setujui & Terbitkan Nomor KDMP</button>
                     </div>
                   `
                   )
                   .join('')}
               </section>`
            : ''
        }

        <div class="grid md:grid-cols-3 gap-6">
          <form onsubmit="tambahAnggotaManual(event)" class="bg-white p-5 rounded-2xl shadow-sm border space-y-3 h-fit">
            <h3 class="font-bold text-gray-800 text-base">Daftarkan Anggota Manual</h3>
            <input id="ang-nama" placeholder="Nama Lengkap" class="w-full border rounded-lg p-2 text-xs" required />
            <input id="ang-nik" maxlength="16" placeholder="NIK (16 Digit)" class="w-full border rounded-lg p-2 text-xs" required />
            <input id="ang-hp" placeholder="Nomor HP" class="w-full border rounded-lg p-2 text-xs" required />
            <textarea id="ang-alamat" rows="2" placeholder="Alamat Desa Karangcegak" class="w-full border rounded-lg p-2 text-xs" required></textarea>
            <button type="submit" class="w-full bg-red-600 text-white py-2 rounded-xl font-bold text-xs">+ Terbitkan Anggota KDMP</button>
          </form>

          <div class="md:col-span-2 bg-white p-5 rounded-2xl shadow-sm border space-y-3">
            <div class="flex flex-wrap justify-between items-center gap-2">
              <div>
                <h3 class="font-bold text-gray-800 text-base">Daftar Anggota, Edit & Cetak Kartu Depan-Belakang (${anggotaOwnerTampil.length})</h3>
                <p class="text-[11px] text-gray-500">Khusus pengurus: unduhan kartu otomatis berisi sisi Depan & Belakang siap cetak.</p>
              </div>
              <button onclick="eksporAnggota()" class="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold">Download List Anggota (.xls)</button>
            </div>

            <div class="flex flex-wrap gap-2">
              <input oninput="setSearchAnggota(this.value)" value="${state.searchAnggota}" placeholder="Cari nama, no. anggota, atau NIK..." class="border rounded-lg px-3 py-1.5 text-xs flex-1 min-w-[180px]" />
              <select onchange="setSortAnggota(this.value)" class="border rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold">
                <option value="nomor_asc" ${state.sortAnggota === 'nomor_asc' ? 'selected' : ''}>Urut: No. Anggota</option>
                <option value="nama_asc" ${state.sortAnggota === 'nama_asc' ? 'selected' : ''}>Urut: Nama (A - Z)</option>
                <option value="nama_desc" ${state.sortAnggota === 'nama_desc' ? 'selected' : ''}>Urut: Nama (Z - A)</option>
              </select>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-xs text-left border-collapse">
                <thead>
                  <tr class="bg-gray-100 border-b">
                    <th class="p-2">No. Anggota & Profil</th>
                    <th class="p-2">Poin</th>
                    <th class="p-2">Kartu Depan-Belakang (PNG)</th>
                    <th class="p-2">Kelola</th>
                  </tr>
                </thead>
                <tbody>
                  ${anggotaOwnerTampil
                    .map((a) => {
                      const isEditing = state.editingAnggotaId === a.id;
                      if (isEditing) {
                        return `
                          <tr class="border-b bg-amber-50/70 align-top">
                            <td class="p-2 space-y-1.5">
                              <p class="font-mono font-bold text-red-700">${a.nomor_anggota || '-'}</p>
                              <input id="edit-ang-nama-${a.id}" value="${a.nama || ''}" placeholder="Nama Lengkap" class="w-full border rounded p-1.5 text-xs bg-white font-semibold" />
                              <input id="edit-ang-hp-${a.id}" value="${a.no_hp || ''}" placeholder="Nomor HP" class="w-full border rounded p-1.5 text-xs bg-white" />
                              <input id="edit-ang-alamat-${a.id}" value="${a.alamat || ''}" placeholder="Alamat Domisili" class="w-full border rounded p-1.5 text-xs bg-white" />
                            </td>
                            <td class="p-2">
                              <input id="edit-ang-poin-${a.id}" type="number" value="${a.poin || 0}" class="w-16 border rounded p-1.5 text-xs bg-white font-bold text-center" />
                            </td>
                            <td class="p-2 text-[11px] text-gray-500">Simpan perubahan dulu sebelum cetak kartu</td>
                            <td class="p-2 space-y-1">
                              <button type="button" onclick="simpanEditAnggota(${a.id})" class="w-full bg-emerald-600 text-white px-2.5 py-1.5 rounded font-bold hover:bg-emerald-700">Simpan</button>
                              <button type="button" onclick="batalEditAnggota()" class="w-full bg-gray-200 text-gray-700 px-2.5 py-1 rounded font-semibold">Batal</button>
                            </td>
                          </tr>
                        `;
                      }
                      return `
                        <tr class="border-b align-top">
                          <td class="p-2">
                            <p class="font-mono font-bold text-red-700">${a.nomor_anggota || '-'}</p>
                            <p class="font-bold text-gray-800">${a.nama}</p>
                            <p class="text-[11px] text-gray-500">HP: ${a.no_hp || '-'} • ${a.alamat || '-'}</p>
                          </td>
                          <td class="p-2 font-bold text-amber-700">${a.poin || 0}</td>
                          <td class="p-2 space-y-1">
                            <button onclick="prosesCetakKartu(${a.id}, false, true)" class="w-full border border-red-600 text-red-600 px-2 py-1 rounded font-semibold hover:bg-red-50">Unduh 2 Sisi (PNG)</button>
                            <button onclick="prosesCetakKartu(${a.id}, true, true)" class="w-full bg-red-600 text-white px-2 py-1 rounded font-semibold hover:bg-red-700">Cetak & Catat (${formatRupiah(p.tarif_cetak_kartu || 15000)})</button>
                          </td>
                          <td class="p-2 space-y-1">
                            <button type="button" onclick="mulaiEditAnggota(${a.id})" class="w-full bg-blue-50 text-blue-700 border border-blue-200 px-2 py-1 rounded font-semibold hover:bg-blue-100">Edit</button>
                            <button type="button" onclick="hapusAnggota(${a.id}, '${(a.nama || '').replace(/'/g, "\\'")}')" class="w-full bg-red-50 text-red-600 border border-red-200 px-2 py-1 rounded font-semibold hover:bg-red-100">Hapus</button>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // 6. PENGATURAN PROFIL, BANNER IKLAN POPUP, METODE BAYAR & ATURAN POIN
  if (state.activeTab === 'owner_pengaturan') {
    const minBelanjaVal = Number(p.belanja_per_poin ?? 50000);
    const nilaiRupiahVal = Number(p.nilai_rupiah_per_poin ?? 1000);

    return `
      <div class="space-y-6">
        <div class="bg-white p-5 rounded-2xl shadow-sm border space-y-4">
          <div>
            <h2 class="font-bold text-gray-800 text-base">Kelola Iklan Slide & Popup Info Wajib Tahu</h2>
            <p class="text-xs text-gray-500">Unggah poster promo, jadwal buka/tutup, atau info penting koperasi. Gambar akan tampil berurutan sebagai slide dan popup otomatis saat halaman dibuka.</p>
          </div>

          <form onsubmit="tambahPromoIklan(event)" class="grid sm:grid-cols-4 gap-2.5 items-end bg-red-50/60 p-3.5 rounded-xl border border-red-200">
            <div class="sm:col-span-2">
              <label class="text-[11px] font-semibold text-gray-700">Judul / Keterangan Singkat Promo</label>
              <input id="promo-judul" placeholder="Misal: Promo Paket Sembako Murah / Info Penyaluran LPG" class="w-full border rounded-lg p-2 text-xs bg-white mt-0.5" />
            </div>
            <div>
              <label class="text-[11px] font-semibold text-gray-700">Pilih File Gambar Poster</label>
              <input id="promo-file" type="file" accept="image/*" class="w-full text-xs mt-1" required />
            </div>
            <div class="space-y-1.5">
              <label class="flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                <input id="promo-is-popup" type="checkbox" checked /> Munculkan sebagai Popup
              </label>
              <button type="submit" class="w-full bg-red-600 text-white py-2 rounded-xl font-bold text-xs hover:bg-red-700">+ Tambah Slide Iklan</button>
            </div>
          </form>

          <div class="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
            ${
              state.promoIklan.length === 0
                ? '<p class="col-span-full text-xs text-gray-400 text-center py-4">Belum ada gambar promo atau pengumuman yang diunggah.</p>'
                : state.promoIklan
                    .map(
                      (pr) => `
                      <div class="border rounded-xl overflow-hidden bg-gray-50 flex flex-col justify-between">
                        <img src="${pr.gambar_url}" class="w-full h-36 object-cover bg-white border-b" />
                        <div class="p-2.5 space-y-2 text-xs">
                          <p class="font-bold text-gray-800 truncate">${pr.judul || 'Tanpa Judul'}</p>
                          <div class="flex flex-wrap gap-1">
                            <button type="button" onclick="toggleStatusPromo(${pr.id}, 'aktif', ${pr.aktif !== false})" class="px-2 py-0.5 rounded text-[10px] font-bold ${
                              pr.aktif !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'
                            }">${pr.aktif !== false ? 'Slide Aktif' : 'Nonaktif'}</button>
                            <button type="button" onclick="toggleStatusPromo(${pr.id}, 'is_popup', ${pr.is_popup !== false})" class="px-2 py-0.5 rounded text-[10px] font-bold ${
                              pr.is_popup !== false ? 'bg-amber-100 text-amber-800' : 'bg-gray-200 text-gray-600'
                            }">${pr.is_popup !== false ? 'Popup Aktif' : 'Banner Saja'}</button>
                            <button type="button" onclick="hapusPromoIklan(${pr.id})" class="ml-auto text-red-600 font-bold text-[10px] hover:underline">Hapus</button>
                          </div>
                        </div>
                      </div>
                    `
                    )
                    .join('')
            }
          </div>
        </div>

        <div class="grid md:grid-cols-2 gap-6">
          <form onsubmit="simpanProfilKDMP(event)" class="bg-white p-5 rounded-2xl shadow-sm border space-y-3 h-fit">
            <h2 class="font-bold text-gray-800 text-base">Edit Profil KDMP & Jam Operasional</h2>
            <input id="set-nama" value="${p.nama_gerai || ''}" placeholder="Nama Koperasi" class="w-full border rounded-lg p-2 text-xs" required />
            <input id="set-tagline" value="${p.tagline || ''}" placeholder="Tagline" class="w-full border rounded-lg p-2 text-xs" />
            <input id="set-alamat" value="${p.alamat || ''}" placeholder="Alamat Gerai" class="w-full border rounded-lg p-2 text-xs" required />
            <input id="set-jam" value="${p.jam_operasional || ''}" placeholder="Jam Operasional" class="w-full border rounded-lg p-2 text-xs" required />
            <input id="set-wa" value="${p.kontak_wa || ''}" placeholder="Kontak WA Admin" class="w-full border rounded-lg p-2 text-xs" />
            <textarea id="set-deskripsi" rows="2" placeholder="Deskripsi Profil KDMP" class="w-full border rounded-lg p-2 text-xs">${p.deskripsi || ''}</textarea>
            <div class="grid grid-cols-3 gap-2">
              <div><label class="text-[11px] text-gray-500">Ongkir Desa</label><input id="set-ongkir" type="number" value="${p.tarif_ongkir || 3000}" class="w-full border rounded-lg p-2 text-xs" /></div>
              <div><label class="text-[11px] text-gray-500">Tarif Kartu</label><input id="set-tarif-kartu" type="number" value="${p.tarif_cetak_kartu || 15000}" class="w-full border rounded-lg p-2 text-xs" /></div>
              <div><label class="text-[11px] text-gray-500">Bonus Poin Kartu</label><input id="set-bonus-kartu" type="number" value="${p.bonus_poin_cetak_kartu || 50}" class="w-full border rounded-lg p-2 text-xs" /></div>
            </div>
            <button type="submit" class="w-full bg-red-600 text-white py-2 rounded-xl font-bold text-xs">Simpan Profil & Pengaturan</button>
          </form>

          <div class="space-y-6">
            <form onsubmit="simpanMetodePembayaran(event)" class="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
              <h2 class="font-bold text-gray-800 text-base">Pengaturan Metode Pembayaran</h2>
              <p class="text-[11px] text-gray-500">Atur metode bayar yang aktif, nomor rekening transfer bank, dan gambar QRIS gerai.</p>

              <label class="flex items-center gap-2 text-xs font-semibold text-gray-700 pt-1">
                <input id="bayar-tunai-aktif" type="checkbox" ${p.metode_tunai_aktif !== false ? 'checked' : ''} />
                Aktifkan Pembayaran Tunai / COD
              </label>

              <div class="border rounded-xl p-3 bg-blue-50/50 space-y-2">
                <label class="flex items-center gap-2 text-xs font-bold text-blue-900">
                  <input id="bayar-tf-aktif" type="checkbox" ${p.metode_transfer_aktif !== false ? 'checked' : ''} />
                  Aktifkan Transfer Bank
                </label>
                <div class="grid sm:grid-cols-2 gap-2">
                  <input id="bayar-bank-nama" value="${p.bank_nama || ''}" placeholder="Nama Bank (cth: BRI / BPD Jateng)" class="border rounded-lg p-2 text-xs bg-white" />
                  <input id="bayar-no-rekening" value="${p.no_rekening || ''}" placeholder="Nomor Rekening" class="border rounded-lg p-2 text-xs bg-white font-mono" />
                </div>
                <input id="bayar-atas-nama" value="${p.atas_nama_rekening || ''}" placeholder="Atas Nama Rekening (cth: Kopdes Merah Putih Karangcegak)" class="w-full border rounded-lg p-2 text-xs bg-white" />
              </div>

              <div class="border rounded-xl p-3 bg-amber-50/50 space-y-2">
                <label class="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <input id="bayar-qris-aktif" type="checkbox" ${p.metode_qris_aktif !== false ? 'checked' : ''} />
                  Aktifkan Pembayaran QRIS
                </label>
                <div>
                  <label class="text-[11px] text-gray-600 block">Upload Gambar QRIS Koperasi</label>
                  <input id="bayar-qris-file" type="file" accept="image/*" class="w-full text-xs mt-1" />
                </div>
                ${
                  p.qris_url
                    ? `<div class="flex items-center gap-3 pt-1">
                         <img src="${p.qris_url}" alt="QRIS Aktif" class="w-20 h-20 rounded-lg border bg-white p-1 object-contain" />
                         <span class="text-[11px] text-emerald-700 font-semibold">QRIS aktif tersimpan. Upload file baru untuk mengganti.</span>
                       </div>`
                    : `<p class="text-[11px] text-gray-500">Belum ada gambar QRIS yang diunggah.</p>`
                }
              </div>

              <button type="submit" class="w-full bg-blue-600 text-white py-2 rounded-xl font-bold text-xs hover:bg-blue-700">Simpan Metode Pembayaran</button>
            </form>

            <form onsubmit="simpanAturanPoin(event)" class="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
              <h2 class="font-bold text-gray-800 text-base">Atur Skema & Nilai Poin Belanja</h2>
              <p class="text-[11px] text-gray-500">Atur sendiri minimal nominal belanja untuk mendapat 1 poin dan nilai tukar rupiah per poin.</p>

              <label class="flex items-center gap-2 text-xs font-semibold text-gray-700">
                <input id="poin-sistem-aktif" type="checkbox" ${p.sistem_poin_aktif !== false ? 'checked' : ''} />
                Aktifkan perolehan poin otomatis dari transaksi
              </label>

              <div class="grid sm:grid-cols-2 gap-2.5">
                <div>
                  <label class="text-[11px] text-gray-600 font-semibold block">Minimal Belanja = 1 Poin (Rp)</label>
                  <input id="poin-belanja-min" type="number" min="1" value="${minBelanjaVal}" placeholder="50000" class="w-full border rounded-lg p-2 text-xs mt-1 font-bold" required />
                </div>
                <div>
                  <label class="text-[11px] text-gray-600 font-semibold block">Nilai 1 Poin Saat Dipakai (Rp)</label>
                  <input id="poin-nilai-rp" type="number" min="1" value="${nilaiRupiahVal}" placeholder="1000" class="w-full border rounded-lg p-2 text-xs mt-1 font-bold text-emerald-700" required />
                </div>
              </div>

              <div class="bg-gray-50 border rounded-xl p-2.5 text-[11px] text-gray-600">
                Contoh berlaku: Belanja <strong>${formatRupiah(minBelanjaVal)}</strong> dapat <strong>1 Poin</strong>, dan <strong>1 Poin</strong> bernilai potongan <strong>${formatRupiah(nilaiRupiahVal)}</strong>.
              </div>

              <button type="submit" class="w-full bg-emerald-600 text-white py-2 rounded-xl font-bold text-xs hover:bg-emerald-700">Simpan Aturan Poin</button>
            </form>
          </div>
        </div>

        <div class="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
          <h2 class="font-bold text-gray-800 text-base">Pengaturan Penukaran Barang dengan Poin</h2>
          <form onsubmit="tambahHadiahPoin(event)" class="grid sm:grid-cols-4 gap-2">
            <input id="hadiah-nama" placeholder="Nama Barang (cth: Gula Pasir 1 Bungkus)" class="border rounded-lg p-2 text-xs sm:col-span-2" required />
            <input id="hadiah-poin" type="number" placeholder="Syarat Poin (cth: 50)" class="border rounded-lg p-2 text-xs" required />
            <input id="hadiah-stok" type="number" placeholder="Stok Hadiah" class="border rounded-lg p-2 text-xs" required />
            <input id="hadiah-desk" placeholder="Keterangan singkat" class="border rounded-lg p-2 text-xs sm:col-span-3" />
            <button type="submit" class="bg-amber-600 text-white py-2 rounded-xl font-bold text-xs">+ Tambah Item Tukar Poin</button>
          </form>
          <div class="divide-y text-xs pt-2">
            ${state.hadiahPoin
              .map(
                (h) => `
                <div class="py-2 flex justify-between items-center">
                  <div>
                    <strong>${h.nama_hadiah}</strong> • <span class="text-amber-700 font-bold">${h.poin_dibutuhkan} Poin</span> (Stok: ${h.stok})
                  </div>
                  <button onclick="hapusHadiahPoin(${h.id})" class="text-red-600 font-semibold">Hapus</button>
                </div>
              `
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }

  // 7. LAPORAN KEUANGAN
  const bulanFilter = state.filterBulanKeuangan;
  const pemasukanList = state.pesanan.filter(
    (x) => x.status === 'selesai' && (!bulanFilter || (x.created_at || '').startsWith(bulanFilter))
  );
  const pengeluaranList = state.pengeluaran.filter(
    (x) => !bulanFilter || (x.tanggal || '').startsWith(bulanFilter)
  );

  const totalMasuk = pemasukanList.reduce((s, x) => s + Number(x.total_harga || 0), 0);
  const totalKeluar = pengeluaranList.reduce((s, x) => s + Number(x.nominal || 0), 0);

  return `
    <div class="space-y-6">
      <div class="bg-white p-4 rounded-2xl border shadow-sm flex flex-wrap justify-between items-center gap-3">
        <div class="flex items-center gap-2">
          <label class="text-xs font-bold text-gray-700">Filter Bulan Pembukuan:</label>
          <input type="month" value="${bulanFilter}" onchange="setFilterBulanKeuangan(this.value)" class="border rounded-lg px-2.5 py-1.5 text-xs bg-white" />
          ${
            bulanFilter
              ? `<button onclick="setFilterBulanKeuangan('')" class="text-xs text-red-600 font-semibold underline">Semua Bulan</button>`
              : ''
          }
        </div>
        <button onclick="eksporKeuangan()" class="bg-emerald-600 text-white px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700">
          Download Laporan Excel (.xls)
        </button>
      </div>

      <div class="grid sm:grid-cols-3 gap-4">
        <div class="bg-white p-4 rounded-2xl border shadow-sm">
          <p class="text-xs text-gray-500">Total Pemasukan (Debet)</p>
          <p class="text-lg font-bold text-emerald-600 mt-1">${formatRupiah(totalMasuk)}</p>
        </div>
        <div class="bg-white p-4 rounded-2xl border shadow-sm">
          <p class="text-xs text-gray-500">Total Pengeluaran (Kredit)</p>
          <p class="text-lg font-bold text-red-600 mt-1">${formatRupiah(totalKeluar)}</p>
        </div>
        <div class="bg-white p-4 rounded-2xl border shadow-sm">
          <p class="text-xs text-gray-500">Saldo Bersih Operasional</p>
          <p class="text-lg font-bold text-gray-800 mt-1">${formatRupiah(totalMasuk - totalKeluar)}</p>
        </div>
      </div>

      <form onsubmit="tambahPengeluaran(event)" class="bg-white p-5 rounded-2xl border shadow-sm space-y-2">
        <h3 class="font-bold text-gray-800 text-sm">Catat Pengeluaran Baru (Kredit)</h3>
        <div class="grid sm:grid-cols-4 gap-2 items-end">
          <div><label class="text-xs text-gray-500">Tanggal</label><input id="out-tgl" type="date" value="${new Date().toISOString().slice(0, 10)}" class="w-full border rounded-lg p-2 text-xs" required /></div>
          <div><label class="text-xs text-gray-500">Kategori</label><input id="out-kat" placeholder="Listrik / Plastik / Kulakan" class="w-full border rounded-lg p-2 text-xs" required /></div>
          <div><label class="text-xs text-gray-500">Keterangan</label><input id="out-ket" placeholder="Detail pengeluaran" class="w-full border rounded-lg p-2 text-xs" /></div>
          <div class="flex gap-2">
            <input id="out-nom" type="number" placeholder="Nominal Rp" class="w-full border rounded-lg p-2 text-xs" required />
            <button type="submit" class="bg-red-600 text-white px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap">+ Catat</button>
          </div>
        </div>
      </form>

      <div class="grid lg:grid-cols-2 gap-6">
        <section class="bg-white p-5 rounded-2xl border shadow-sm space-y-3 overflow-x-auto">
          <h3 class="font-bold text-emerald-700 text-sm">Rincian Pemasukan / Penjualan (${pemasukanList.length} Transaksi)</h3>
          <table class="w-full text-xs text-left border-collapse">
            <thead>
              <tr class="bg-emerald-50 border-b">
                <th class="p-2">Tanggal & Pembeli</th>
                <th class="p-2">Rincian & Metode</th>
                <th class="p-2">Total (Rp)</th>
                <th class="p-2">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${
                pemasukanList.length === 0
                  ? '<tr><td colspan="4" class="p-4 text-center text-gray-400">Belum ada data pemasukan pada periode ini.</td></tr>'
                  : pemasukanList
                      .map((tr) => {
                        const isEdit = state.editingPemasukanId === tr.id;
                        if (isEdit) {
                          return `
                            <tr class="border-b bg-amber-50/70 align-top">
                              <td class="p-2 space-y-1">
                                <span class="text-[10px] text-gray-500">${(tr.created_at || '').slice(0, 10)}</span>
                                <input id="edit-in-nama-${tr.id}" value="${tr.nama_anggota || ''}" placeholder="Nama Pembeli" class="w-full border rounded p-1 text-xs bg-white font-semibold" />
                                <input id="edit-in-nik-${tr.id}" value="${tr.nik_pembeli || ''}" maxlength="16" placeholder="NIK Subsidi (opsional)" class="w-full border rounded p-1 text-[11px] bg-white" />
                              </td>
                              <td class="p-2 space-y-1">
                                <select id="edit-in-metode-${tr.id}" class="w-full border rounded p-1 text-xs bg-white">
                                  ${['Tunai', 'QRIS', 'Debit', 'Transfer']
                                    .map((m) => `<option value="${m}" ${tr.metode_bayar === m ? 'selected' : ''}>${m}</option>`)
                                    .join('')}
                                </select>
                                <input id="edit-in-ref-${tr.id}" value="${tr.ref_agrinas || ''}" placeholder="No. Invoice POS Agrinas" class="w-full border rounded p-1 text-[11px] bg-white" />
                              </td>
                              <td class="p-2">
                                <input id="edit-in-total-${tr.id}" type="number" value="${tr.total_harga || 0}" class="w-24 border rounded p-1 text-xs bg-white font-bold text-emerald-700" />
                              </td>
                              <td class="p-2 space-y-1">
                                <button type="button" onclick="simpanEditPemasukan(${tr.id})" class="w-full bg-emerald-600 text-white px-2 py-1 rounded font-bold">Simpan</button>
                                <button type="button" onclick="batalEditPemasukan()" class="w-full bg-gray-200 text-gray-700 px-2 py-1 rounded">Batal</button>
                              </td>
                            </tr>
                          `;
                        }
                        return `
                          <tr class="border-b align-top">
                            <td class="p-2">
                              <span class="text-[10px] text-gray-400 block">${(tr.created_at || '').slice(0, 10)}</span>
                              <strong class="text-gray-800">${tr.nama_anggota || 'Umum'}</strong>
                              ${tr.nik_pembeli ? `<span class="block text-[10px] text-red-700">NIK: ${tr.nik_pembeli}</span>` : ''}
                            </td>
                            <td class="p-2">
                              <p class="text-[11px] text-gray-700">${(tr.daftar_barang || []).map((b) => `${b.nama} (${b.qty}x)`).join(', ') || '-'}</p>
                              <span class="inline-block mt-0.5 text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">${tr.metode_bayar || 'Tunai'}</span>
                              ${tr.ref_agrinas ? `<span class="block text-[10px] text-blue-700">${tr.ref_agrinas}</span>` : ''}
                            </td>
                            <td class="p-2 font-bold text-emerald-700 whitespace-nowrap">${formatRupiah(tr.total_harga)}</td>
                            <td class="p-2 space-y-1">
                              <button type="button" onclick="mulaiEditPemasukan(${tr.id})" class="w-full bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded font-semibold hover:bg-blue-100">Edit</button>
                              <button type="button" onclick="hapusPemasukan(${tr.id}, '${(tr.nama_anggota || 'Transaksi').replace(/'/g, "\\'")}')" class="w-full bg-red-50 text-red-600 border border-red-200 px-2 py-0.5 rounded font-semibold hover:bg-red-100">Hapus</button>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </section>

        <section class="bg-white p-5 rounded-2xl border shadow-sm space-y-3 overflow-x-auto">
          <h3 class="font-bold text-red-700 text-sm">Rincian Pengeluaran Operasional (${pengeluaranList.length} Catatan)</h3>
          <table class="w-full text-xs text-left border-collapse">
            <thead>
              <tr class="bg-red-50 border-b">
                <th class="p-2">Tanggal & Kategori</th>
                <th class="p-2">Keterangan</th>
                <th class="p-2">Nominal (Rp)</th>
                <th class="p-2">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${
                pengeluaranList.length === 0
                  ? '<tr><td colspan="4" class="p-4 text-center text-gray-400">Belum ada catatan pengeluaran pada periode ini.</td></tr>'
                  : pengeluaranList
                      .map((k) => {
                        const isEdit = state.editingPengeluaranId === k.id;
                        if (isEdit) {
                          return `
                            <tr class="border-b bg-amber-50/70 align-top">
                              <td class="p-2 space-y-1">
                                <input id="edit-out-tgl-${k.id}" type="date" value="${k.tanggal || ''}" class="w-full border rounded p-1 text-xs bg-white" />
                                <input id="edit-out-kat-${k.id}" value="${k.kategori || ''}" placeholder="Kategori" class="w-full border rounded p-1 text-xs bg-white font-semibold" />
                              </td>
                              <td class="p-2">
                                <input id="edit-out-ket-${k.id}" value="${k.keterangan || ''}" placeholder="Keterangan" class="w-full border rounded p-1 text-xs bg-white" />
                              </td>
                              <td class="p-2">
                                <input id="edit-out-nom-${k.id}" type="number" value="${k.nominal || 0}" class="w-24 border rounded p-1 text-xs bg-white font-bold text-red-700" />
                              </td>
                              <td class="p-2 space-y-1">
                                <button type="button" onclick="simpanEditPengeluaran(${k.id})" class="w-full bg-emerald-600 text-white px-2 py-1 rounded font-bold">Simpan</button>
                                <button type="button" onclick="batalEditPengeluaran()" class="w-full bg-gray-200 text-gray-700 px-2 py-1 rounded">Batal</button>
                              </td>
                            </tr>
                          `;
                        }
                        return `
                          <tr class="border-b align-top">
                            <td class="p-2">
                              <span class="text-[10px] text-gray-400 block">${k.tanggal || '-'}</span>
                              <strong class="text-gray-800">${k.kategori}</strong>
                            </td>
                            <td class="p-2 text-gray-600">${k.keterangan || '-'}</td>
                            <td class="p-2 font-bold text-red-600 whitespace-nowrap">${formatRupiah(k.nominal)}</td>
                            <td class="p-2 space-y-1">
                              <button type="button" onclick="mulaiEditPengeluaran(${k.id})" class="w-full bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded font-semibold hover:bg-blue-100">Edit</button>
                              <button type="button" onclick="hapusPengeluaran(${k.id}, '${(k.kategori || '').replace(/'/g, "\\'")}')" class="w-full bg-red-50 text-red-600 border border-red-200 px-2 py-0.5 rounded font-semibold hover:bg-red-100">Hapus</button>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </section>
      </div>
    </div>
  `;
}

initApp();
