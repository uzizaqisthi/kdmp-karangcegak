import { supabase, formatRupiah } from './config.js';
import { downloadCardPNG } from './card-studio.js';
import { downloadExcelKeuangan, downloadExcelAnggota } from './excel-export.js';

let state = {
  role: 'guest', // 'guest' | 'member' | 'owner'
  currentUser: null,
  profil: {},
  produk: [],
  anggota: [],
  calonAnggota: [],
  hadiahPoin: [],
  pesanan: [],
  pengeluaran: [],
  keranjang: []
};

// Muat seluruh data awal dari Supabase
export async function initApp() {
  const [
    { data: profil },
    { data: produk },
    { data: anggota },
    { data: calon },
    { data: hadiah },
    { data: pesanan },
    { data: pengeluaran }
  ] = await Promise.all([
    supabase.from('profil_koperasi').select('*').eq('id', 1).single(),
    supabase.from('produk').select('*').order('nama', { ascending: true }),
    supabase.from('anggota').select('*').order('id', { ascending: true }),
    supabase.from('calon_anggota').select('*').order('created_at', { ascending: false }),
    supabase.from('hadiah_poin').select('*').order('poin_dibutuhkan', { ascending: true }),
    supabase.from('pesanan').select('*').order('created_at', { ascending: false }),
    supabase.from('pengeluaran_operasional').select('*').order('tanggal', { ascending: false })
  ]);

  state.profil = profil || {};
  state.produk = produk || [];
  state.anggota = anggota || [];
  state.calonAnggota = calon || [];
  state.hadiahPoin = hadiah || [];
  state.pesanan = pesanan || [];
  state.pengeluaran = pengeluaran || [];

  renderAll();
}

// Login Anggota atau Owner menggunakan tabel anggota & profil_koperasi
window.loginKDMP = async () => {
  const userInput = document.getElementById('login-id').value.trim();
  const passInput = document.getElementById('login-pass').value.trim();

  if (userInput.toLowerCase() === 'owner' && passInput === (state.profil.password_owner || 'admin123')) {
    state.role = 'owner';
    state.currentUser = { nama: 'Pengurus / Owner KDMP' };
    renderAll();
    return;
  }

  const found = state.anggota.find(
    (a) => (a.nomor_anggota === userInput || a.no_hp === userInput) && a.password === passInput
  );

  if (found) {
    state.role = 'member';
    state.currentUser = found;
    renderAll();
  } else {
    alert('Nomor Anggota / No. HP atau Password tidak sesuai.');
  }
};

window.logoutKDMP = () => {
  state.role = 'guest';
  state.currentUser = null;
  state.keranjang = [];
  renderAll();
};

// Simpan pengaturan Profil, Jam Operasional & Tarif Cetak Kartu
window.simpanProfilKDMP = async (e) => {
  e.preventDefault();
  const payload = {
    nama_gerai: document.getElementById('set-nama').value,
    tagline: document.getElementById('set-tagline').value,
    alamat: document.getElementById('set-alamat').value,
    jam_operasional: document.getElementById('set-jam').value,
    kontak_wa: document.getElementById('set-wa').value,
    deskripsi: document.getElementById('set-deskripsi').value,
    tarif_ongkir: Number(document.getElementById('set-ongkir').value || 0),
    tarif_cetak_kartu: Number(document.getElementById('set-tarif-kartu').value || 15000),
    bonus_poin_cetak_kartu: Number(document.getElementById('set-bonus-kartu').value || 50)
  };

  const { error } = await supabase.from('profil_koperasi').update(payload).eq('id', 1);
  if (error) return alert('Gagal menyimpan profil: ' + error.message);

  alert('Profil KDMP & Jam Operasional berhasil diperbarui!');
  await initApp();
};

// Tambah Item Penukaran Poin Baru
window.tambahHadiahPoin = async (e) => {
  e.preventDefault();
  const payload = {
    nama_hadiah: document.getElementById('hadiah-nama').value,
    poin_dibutuhkan: Number(document.getElementById('hadiah-poin').value),
    stok: Number(document.getElementById('hadiah-stok').value),
    deskripsi: document.getElementById('hadiah-desk').value,
    aktif: true
  };

  const { error } = await supabase.from('hadiah_poin').insert([payload]);
  if (error) return alert('Gagal menambah hadiah: ' + error.message);

  e.target.reset();
  await initApp();
};

// Cetak Kartu PNG + Catat Pemasukan Cetak Kartu ke Pembukuan
window.prosesCetakKartu = async (anggotaId, catatPemasukan = false) => {
  const member = state.anggota.find((a) => a.id === anggotaId);
  if (!member) return;

  downloadCardPNG(member, state.profil.nama_gerai);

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
        daftar_barang: [{ nama: 'Cetak Kartu Anggota Fisik', qty: 1, satuan: 'Kartu', harga: tarif }],
        total_harga: tarif,
        metode_ambil: 'ambil_langsung',
        status: 'selesai',
        metode_bayar: 'Tunai',
        poin_didapat: bonusPoin
      }
    ]);

    alert(`Kartu terunduh! Pemasukan Rp ${tarif.toLocaleString('id-ID')} & +${bonusPoin} poin berhasil dicatat.`);
    await initApp();
  }
};

window.eksporAnggota = () => downloadExcelAnggota(state.anggota);

window.eksporKeuangan = () => {
  const rows = [];
  state.pesanan.forEach((p) => {
    const items = Array.isArray(p.daftar_barang) ? p.daftar_barang : [];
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
        keterangan: `${p.nama_anggota || 'Umum'} (${p.nomor_anggota || 'Non-Member'})`
      });
    });
  });

  state.pengeluaran.forEach((k) => {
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

  downloadExcelKeuangan(rows, new Date().toISOString().slice(0, 7));
};

function renderAll() {
  const app = document.getElementById('app-root');
  const p = state.profil;

  // Isolasi ketat: Owner UI hanya dirender jika role === 'owner'
  if (state.role === 'owner') {
    app.innerHTML = `
      <header class="bg-red-700 text-white p-4 shadow flex justify-between items-center">
        <div>
          <h1 class="font-bold text-lg">Dashboard Owner — ${p.nama_gerai || 'KDMP Karangcegak'}</h1>
          <p class="text-xs text-red-100">Mode Pengurus Aktif</p>
        </div>
        <button onclick="logoutKDMP()" class="bg-white text-red-700 px-3 py-1.5 rounded-lg text-sm font-semibold">Keluar Owner</button>
      </header>

      <main class="max-w-6xl mx-auto p-4 space-y-6">
        <section class="bg-white p-5 rounded-2xl shadow-sm border">
          <div class="flex flex-wrap justify-between items-center gap-3 mb-4">
            <h2 class="font-bold text-gray-800 text-lg">Daftar Anggota & Cetak Kartu (CR80)</h2>
            <div class="flex gap-2">
              <button onclick="eksporAnggota()" class="bg-emerald-600 text-white px-3 py-2 rounded-lg text-sm font-medium">Download List Anggota (.xls)</button>
              <button onclick="eksporKeuangan()" class="bg-blue-600 text-white px-3 py-2 rounded-lg text-sm font-medium">Download Keuangan (.xls)</button>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left border-collapse">
              <thead>
                <tr class="bg-gray-100 border-b">
                  <th class="p-2.5">No. Anggota</th>
                  <th class="p-2.5">Nama</th>
                  <th class="p-2.5">Poin</th>
                  <th class="p-2.5">Aksi Kartu PNG</th>
                </tr>
              </thead>
              <tbody>
                ${state.anggota.map((a) => `
                  <tr class="border-b hover:bg-gray-50">
                    <td class="p-2.5 font-mono font-bold text-red-700">${a.nomor_anggota || '-'}</td>
                    <td class="p-2.5">${a.nama}</td>
                    <td class="p-2.5 font-semibold">${a.poin || 0} Poin</td>
                    <td class="p-2.5 flex flex-wrap gap-2">
                      <button onclick="prosesCetakKartu(${a.id}, false)" class="border border-red-600 text-red-600 px-2.5 py-1 rounded text-xs font-medium">Unduh PNG</button>
                      <button onclick="prosesCetakKartu(${a.id}, true)" class="bg-red-600 text-white px-2.5 py-1 rounded text-xs font-medium">Cetak & Catat (${formatRupiah(p.tarif_cetak_kartu || 15000)})</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>

        <div class="grid md:grid-cols-2 gap-6">
          <form onsubmit="simpanProfilKDMP(event)" class="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
            <h2 class="font-bold text-gray-800 text-lg">Edit Profil KDMP & Jam Operasional</h2>
            <input id="set-nama" value="${p.nama_gerai || ''}" placeholder="Nama Koperasi" class="w-full border rounded-lg p-2 text-sm" required />
            <input id="set-tagline" value="${p.tagline || ''}" placeholder="Tagline" class="w-full border rounded-lg p-2 text-sm" />
            <input id="set-alamat" value="${p.alamat || ''}" placeholder="Alamat Gerai" class="w-full border rounded-lg p-2 text-sm" required />
            <input id="set-jam" value="${p.jam_operasional || ''}" placeholder="Jam Operasional (misal: 07.30 - 20.00 WIB)" class="w-full border rounded-lg p-2 text-sm" required />
            <input id="set-wa" value="${p.kontak_wa || ''}" placeholder="No. WA Admin (628...)" class="w-full border rounded-lg p-2 text-sm" />
            <textarea id="set-deskripsi" rows="2" placeholder="Deskripsi Koperasi" class="w-full border rounded-lg p-2 text-sm">${p.deskripsi || ''}</textarea>
            <div class="grid grid-cols-3 gap-2">
              <div><label class="text-xs text-gray-500">Ongkir Desa</label><input id="set-ongkir" type="number" value="${p.tarif_ongkir || 3000}" class="w-full border rounded-lg p-2 text-sm" /></div>
              <div><label class="text-xs text-gray-500">Tarif Kartu</label><input id="set-tarif-kartu" type="number" value="${p.tarif_cetak_kartu || 15000}" class="w-full border rounded-lg p-2 text-sm" /></div>
              <div><label class="text-xs text-gray-500">Bonus Poin</label><input id="set-bonus-kartu" type="number" value="${p.bonus_poin_cetak_kartu || 50}" class="w-full border rounded-lg p-2 text-sm" /></div>
            </div>
            <button type="submit" class="w-full bg-red-600 text-white py-2 rounded-lg font-semibold text-sm">Simpan Pengaturan</button>
          </form>

          <div class="bg-white p-5 rounded-2xl shadow-sm border space-y-3">
            <h2 class="font-bold text-gray-800 text-lg">Pengaturan Tukar Barang dengan Poin</h2>
            <form onsubmit="tambahHadiahPoin(event)" class="grid grid-cols-2 gap-2">
              <input id="hadiah-nama" placeholder="Nama Barang (cth: Gula 1 Kg)" class="border rounded-lg p-2 text-sm col-span-2" required />
              <input id="hadiah-poin" type="number" placeholder="Syarat Poin (cth: 50)" class="border rounded-lg p-2 text-sm" required />
              <input id="hadiah-stok" type="number" placeholder="Stok Hadiah" class="border rounded-lg p-2 text-sm" required />
              <input id="hadiah-desk" placeholder="Keterangan singkat" class="border rounded-lg p-2 text-sm col-span-2" />
              <button type="submit" class="col-span-2 bg-amber-600 text-white py-2 rounded-lg font-semibold text-sm">+ Tambah Item Hadiah Poin</button>
            </form>
            <ul class="divide-y text-sm pt-2">
              ${state.hadiahPoin.map((h) => `
                <li class="py-2 flex justify-between">
                  <span><strong>${h.nama_hadiah}</strong> (Stok: ${h.stok})</span>
                  <span class="bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-semibold">${h.poin_dibutuhkan} Poin</span>
                </li>
              `).join('')}
            </ul>
          </div>
        </div>
      </main>
    `;
    return;
  }

  // Tampilan Tamu & Anggota (Menu Owner tidak pernah dirender)
  app.innerHTML = `
    <header class="bg-red-600 text-white p-4 shadow">
      <div class="max-w-5xl mx-auto flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 class="font-bold text-lg">${p.nama_gerai || 'Koperasi Desa Merah Putih Karangcegak'}</h1>
          <p class="text-xs text-red-100">${p.tagline || 'Dari Warga, Oleh Warga, Untuk Kesejahteraan Karangcegak'} • Jam Buka: ${p.jam_operasional || '07.30 - 20.00 WIB'}</p>
        </div>
        ${state.role === 'member'
          ? `<div class="flex items-center gap-3">
               <span class="bg-white/20 px-3 py-1 rounded-full text-xs font-semibold">${state.currentUser.nama} (${state.currentUser.poin || 0} Poin)</span>
               <button onclick="logoutKDMP()" class="bg-white text-red-600 px-3 py-1 rounded-lg text-xs font-bold">Keluar</button>
             </div>`
          : `<div class="flex gap-2">
               <input id="login-id" placeholder="No. Anggota / HP" class="text-gray-800 px-2.5 py-1 rounded text-xs" />
               <input id="login-pass" type="password" placeholder="Password" class="text-gray-800 px-2.5 py-1 rounded text-xs" />
               <button onclick="loginKDMP()" class="bg-amber-400 text-gray-900 px-3 py-1 rounded text-xs font-bold">Masuk</button>
             </div>`
        }
      </div>
    </header>

    <main class="max-w-5xl mx-auto p-4 space-y-6">
      ${state.role === 'member' ? `
        <section class="bg-gradient-to-r from-red-600 to-red-700 text-white p-5 rounded-2xl shadow flex flex-wrap justify-between items-center gap-4">
          <div>
            <p class="text-xs uppercase tracking-wider text-yellow-200 font-semibold">Kartu Anggota Virtual</p>
            <h2 class="text-2xl font-mono font-bold mt-1">${state.currentUser.nomor_anggota}</h2>
            <p class="font-semibold mt-1">${state.currentUser.nama}</p>
            <p class="text-xs text-red-100">${state.currentUser.alamat || 'Desa Karangcegak'}</p>
          </div>
          <button onclick="prosesCetakKartu(${state.currentUser.id}, false)" class="bg-white text-red-700 px-4 py-2 rounded-xl text-sm font-bold shadow">Unduh Kartu PNG</button>
        </section>
      ` : ''}

      <section>
        <h2 class="font-bold text-gray-800 text-lg mb-3">Katalog Produk Gerai (${state.produk.filter(x => !x.sembunyikan_katalog).length} Item)</h2>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
          ${state.produk.filter((item) => !item.sembunyikan_katalog).map((item) => `
            <div class="bg-white border rounded-xl overflow-hidden shadow-sm flex flex-col">
              <img src="${item.foto_url || 'https://placehold.co/400x400?text=KDMP'}" class="w-full aspect-square object-cover bg-gray-100" />
              <div class="p-3 flex-1 flex flex-col justify-between">
                <div>
                  <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-red-50 text-red-700">${item.kategori || 'Umum'}</span>
                  <h3 class="font-semibold text-gray-800 text-sm mt-1">${item.nama}</h3>
                </div>
                <div class="mt-2">
                  <p class="font-bold text-red-600 text-sm">${formatRupiah(item.harga)} <span class="text-xs text-gray-400 font-normal">/ ${item.satuan}</span></p>
                  <p class="text-xs text-gray-500">Stok Display: ${item.stok_display ?? item.stok ?? 0}</p>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </section>
    </main>
  `;
}

initApp();
