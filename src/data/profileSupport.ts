import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface SupportTopicItem {
  id: string;
  icon: IconName;
  title: string;
  subtitle: string;
  keywords: string[];
  paragraphs: string[];
}

export interface LegalDocItem {
  id: 'tos' | 'privacy';
  icon: IconName;
  title: string;
  updatedLabel: string;
  paragraphs: string[];
}

export const SUPPORT_TOPICS: SupportTopicItem[] = [
  {
    id: 'akun-profil',
    icon: 'account-outline',
    title: 'Akun & Profil Warung',
    subtitle: 'Ubah nama depot, bio, kontak, dan foto profil',
    keywords: ['akun', 'profil', 'nama', 'warung', 'foto', 'bio', 'telepon', 'email'],
    paragraphs: [
      'Gunakan tombol Edit Profil untuk memperbarui nama warung, bio usaha, wilayah Surabaya, nomor WhatsApp, dan email.',
      'Ketuk ikon kamera pada foto profil atau tombol Ganti Foto untuk memilih logo atau foto depot langsung dari galeri perangkat.',
      'Seluruh perubahan profil langsung tersimpan otomatis di penyimpanan lokal aplikasi sehingga tetap aman meski dipakai offline.',
    ],
  },
  {
    id: 'pos-ojol',
    icon: 'receipt-text-outline',
    title: 'Kasir POS & Harga Ojol',
    subtitle: 'Atur harga terpisah warung, GoFood, GrabFood, dan ShopeeFood',
    keywords: ['pos', 'kasir', 'struk', 'harga', 'ojol', 'gofood', 'grabfood', 'shopeefood', 'komisi', 'bayar'],
    paragraphs: [
      'Di menu Produk & Upload Menu, setiap menu dapat memiliki 4 harga jual berbeda: harga makan di tempat/warung, GoFood, GrabFood, dan ShopeeFood.',
      'Saat mencatat transaksi di Kasir POS, sistem otomatis menghitung potongan komisi platform agar laba bersih dan HPP langsung tercatat akurat.',
      'Setelah transaksi selesai, gunakan tombol Cetak Struk untuk mencetak struk thermal 58mm/80mm atau Bagikan struk digital ke pelanggan.',
    ],
  },
  {
    id: 'privasi-data',
    icon: 'shield-check-outline',
    title: 'Privasi & Data Lokal',
    subtitle: 'Keamanan resep, catatan belanja, dan server AI',
    keywords: ['privasi', 'keamanan', 'data', 'lokal', 'api', 'server', 'ai', 'pin', 'offline'],
    paragraphs: [
      'LabaJaga dirancang local-first: daftar menu, resep, riwayat harga bahan, dan transaksi kasir tersimpan di perangkat Anda (AsyncStorage).',
      'Fitur Catat Suara dan Foto Nota hanya mengirim audio atau foto nota sementara ke endpoint AI yang Anda konfigurasi untuk diubah menjadi teks terstruktur.',
      'Aktifkan opsi Kunci Pengaturan (PIN) di halaman Pengaturan untuk memberi tanda pengamanan tambahan saat perangkat dipakai bersama karyawan kasir.',
    ],
  },
  {
    id: 'faq-umum',
    icon: 'chat-question-outline',
    title: 'Panduan & FAQ Umum',
    subtitle: 'Tips hitung HPP, Radar Margin, dan Radar Pasar',
    keywords: ['faq', 'panduan', 'hpp', 'margin', 'boncos', 'waspada', 'aman', 'pasar', 'suara', 'resep'],
    paragraphs: [
      'Gunakan tab Catatan untuk merekam belanja subuh dalam bahasa Indonesia biasa, misalnya "cabai rawit 2 kilo 180 ribu di Pasar Wonokromo".',
      'Zona Boncos menandakan margin bersih di bawah 0%, Zona Waspada berada di margin tipis (< 15%), dan Zona Aman sudah memenuhi target laba sehat.',
      'Cek tab Pasar secara berkala untuk membandingkan harga kulakan di Pasar Keputran, Wonokromo, Soponyono, dan Pabean agar modal tetap hemat.',
    ],
  },
];

export const LEGAL_DOCS: LegalDocItem[] = [
  {
    id: 'tos',
    icon: 'file-document-outline',
    title: 'Syarat & Ketentuan',
    updatedLabel: 'Diperbarui Desember 2026',
    paragraphs: [
      'LabaJaga Surabaya adalah alat bantu pencatatan modal, kalkulasi HPP, simulasi komisi pesan-antar, dan kasir POS ringan bagi pelaku UMKM kuliner.',
      'Angka rekomendasi harga, estimasi komisi platform, dan patokan harga pasar induk bersifat referensi bantu. Pemilik usaha tetap berwenang penuh menentukan harga jual akhir.',
      'Dengan menekan Reset Data Demo, seluruh data simulasi dan perubahan lokal akan dikembalikan ke data awal contoh depot Surabaya.',
    ],
  },
  {
    id: 'privacy',
    icon: 'shield-check-outline',
    title: 'Kebijakan Privasi',
    updatedLabel: 'Diperbarui Desember 2026',
    paragraphs: [
      'Data usaha Anda (nama warung, resep, daftar menu, transaksi kasir, serta preferensi tampilan) disimpan secara lokal di perangkat dan tidak diperjualbelikan ke pihak ketiga.',
      'Jika Anda menggunakan fitur Server AI Kustom, pastikan URL endpoint berasal dari server tepercaya milik Anda sendiri.',
      'Kunci API rahasia tidak pernah disimpan di dalam aplikasi maupun repositori publik. Untuk menghapus seluruh data lokal sewaktu-waktu, gunakan tombol Reset Data Demo.',
    ],
  },
];
