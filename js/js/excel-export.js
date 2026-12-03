export function downloadExcelKeuangan(rows, periodeLabel = 'Semua') {
  let html = `
    <table border="1">
      <thead>
        <tr style="background:#dc2626;color:#ffffff;font-weight:bold;">
          <th>Tanggal</th>
          <th>Nama Barang / Transaksi</th>
          <th>Qty</th>
          <th>Satuan</th>
          <th>Harga Satuan</th>
          <th>Debet (Pemasukan)</th>
          <th>Kredit (Pengeluaran)</th>
          <th>Metode Bayar</th>
          <th>Keterangan</th>
        </tr>
      </thead>
      <tbody>
  `;

  rows.forEach((r) => {
    html += `
      <tr>
        <td>${r.tanggal}</td>
        <td>${r.nama_barang}</td>
        <td>${r.qty}</td>
        <td>${r.satuan}</td>
        <td>${r.harga_satuan}</td>
        <td>${r.debet}</td>
        <td>${r.kredit}</td>
        <td>${r.metode_bayar}</td>
        <td>${r.keterangan}</td>
      </tr>
    `;
  });

  html += '</tbody></table>';
  triggerDownloadXLS(html, `Laporan-Keuangan-KDMP-${periodeLabel}.xls`);
}

export function downloadExcelAnggota(anggotaList) {
  let html = `
    <table border="1">
      <thead>
        <tr style="background:#dc2626;color:#ffffff;font-weight:bold;">
          <th>No. Anggota</th>
          <th>Nama Lengkap</th>
          <th>NIK</th>
          <th>No. HP</th>
          <th>Alamat</th>
          <th>Saldo Poin</th>
          <th>Tanggal Gabung</th>
          <th>Status Kartu</th>
        </tr>
      </thead>
      <tbody>
  `;

  anggotaList.forEach((a) => {
    html += `
      <tr>
        <td>${a.nomor_anggota || '-'}</td>
        <td>${a.nama}</td>
        <td>'${a.nik}</td>
        <td>'${a.no_hp || '-'}</td>
        <td>${a.alamat || '-'}</td>
        <td>${a.poin || 0}</td>
        <td>${a.tanggal_gabung || '-'}</td>
        <td>${a.kartu_tercetak ? 'Sudah Cetak' : 'Virtual'}</td>
      </tr>
    `;
  });

  html += '</tbody></table>';
  triggerDownloadXLS(html, `Daftar-Anggota-KDMP-Karangcegak.xls`);
}

function triggerDownloadXLS(tableHtml, filename) {
  const blob = new Blob(['\ufeff', tableHtml], { type: 'application/vnd.ms-excel' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
