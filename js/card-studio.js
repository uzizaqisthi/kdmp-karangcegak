export function renderCardCanvas(canvas, member, namaKoperasi = 'KOPERASI DESA MERAH PUTIH KARANGCEGAK') {
  const ctx = canvas.getContext('2d');
  const w = 1011; // Standar CR80 85.6mm @ 300 DPI
  const h = 638;  // Standar CR80 53.98mm @ 300 DPI
  canvas.width = w;
  canvas.height = h;

  // Latar cerah putih-krem bersih dengan aksen merah-emas modern
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, '#ffffff');
  bgGrad.addColorStop(0.65, '#fff8f6');
  bgGrad.addColorStop(1, '#fee2e2');
  ctx.fillStyle = bgGrad;
  ctx.roundRect(0, 0, w, h, 36);
  ctx.fill();

  // Header pita merah cerah di bagian atas
  const headerGrad = ctx.createLinearGradient(0, 0, w, 0);
  headerGrad.addColorStop(0, '#dc2626');
  headerGrad.addColorStop(1, '#b91c1c');
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, w, 155);

  // Garis aksen emas pemisah header
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 155, w, 10);

  // Bingkai luar tipis warna emas
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 6;
  ctx.roundRect(14, 14, w - 28, h - 28, 28);
  ctx.stroke();

  // Judul Header Koperasi
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(namaKoperasi.toUpperCase(), 48, 72);
  ctx.fillStyle = '#fef08a';
  ctx.font = '600 20px sans-serif';
  ctx.fillText('KARTU ANGGOTA & LOYALTY MEMBER', 48, 115);

  // Chip dekoratif emas ala kartu ATM
  ctx.fillStyle = '#facc15';
  ctx.roundRect(48, 200, 88, 66, 12);
  ctx.fill();
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 2;
  ctx.strokeRect(64, 200, 56, 66);

  // Nomor Anggota & Identitas Warga
  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 40px monospace';
  ctx.fillText(member.nomor_anggota || 'KDMP-0000000KC', 48, 345);

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText((member.nama || 'NAMA ANGGOTA').toUpperCase(), 48, 425);

  ctx.fillStyle = '#4b5563';
  ctx.font = '24px sans-serif';
  ctx.fillText(member.alamat || 'Desa Karangcegak, Kec. Sumbang', 48, 475);

  ctx.fillStyle = '#b91c1c';
  ctx.font = '600 20px sans-serif';
  ctx.fillText(`Bergabung: ${member.tanggal_gabung || '-'}`, 48, 565);

  // Kotak QR Code di kanan bawah (memakai API QR image yang sudah dimuat)
  const qrImg = document.getElementById('hidden-qr-source');
  ctx.fillStyle = '#ffffff';
  ctx.roundRect(w - 260, h - 265, 210, 210, 18);
  ctx.fill();
  ctx.strokeStyle = '#fca5a5';
  ctx.lineWidth = 3;
  ctx.stroke();

  if (qrImg && qrImg.complete && qrImg.naturalWidth > 0) {
    ctx.drawImage(qrImg, w - 245, h - 250, 180, 180);
  }
}

export function downloadCardPNG(member, namaKoperasi) {
  const qrImg = document.getElementById('hidden-qr-source');
  const nomor = member.nomor_anggota || 'KDMP-0000000KC';
  qrImg.crossOrigin = 'anonymous';
  qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(nomor)}`;

  qrImg.onload = () => {
    const canvas = document.createElement('canvas');
    renderCardCanvas(canvas, member, namaKoperasi);
    const link = document.createElement('a');
    link.download = `Kartu-Anggota-${nomor}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };
}
