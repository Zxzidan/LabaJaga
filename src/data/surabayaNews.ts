import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import type { ImageProps } from 'expo-image';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface SurabayaNewsItem {
  id: string;
  handle: string;
  avatarBg: string;
  avatarInitials: string;
  shortTitle: string;
  likesCount: number;
  likesLabel: string;
  viewsLabel: string;
  image: ImageProps['source'];
  tag: string;
  area: string;
  publishedLabel: string;
  metricBadge: string;
  icon: IconName;
  accentBg: string;
  accentColor: string;
  title: string;
  summary: string;
  content: string[];
}

export const SURABAYA_NEWS: SurabayaNewsItem[] = [
  {
    id: 'gubeng-penyetan',
    handle: '@cakhendra_gubeng',
    avatarBg: '#064E3B',
    avatarInitials: 'CH',
    shortTitle: 'Cabai Naik, Laba Tetap Aman!',
    likesCount: 1200,
    likesLabel: '1.2k',
    viewsLabel: '8k',
    image: require('@/assets/images/story-gubeng.png'),
    tag: 'Kisah UMKM',
    area: 'Gubeng',
    publishedLabel: '2 jam lalu',
    metricBadge: '+18% Margin',
    icon: 'trending-up',
    accentBg: '#D1FAE5',
    accentColor: '#064E3B',
    title: 'UMKM Penyetan Gubeng Selamatkan Rp 1,8 Juta/Bln Saat Cabai Naik',
    summary: 'Cukup rekam belanja subuh dari pasar, HPP menu langsung terhitung ulang tanpa Excel.',
    content: [
      'Lonjakan harga cabai rawit di pasar tradisional Surabaya sempat membuat laba warung penyetan di kawasan Gubeng tergerus hingga minus di aplikasi pesan-antar.',
      'Dengan fitur Catat Suara di LabaJaga, pemilik warung cukup menyebutkan hasil belanja subuh dalam 10 detik. Begitu terdeteksi Zona Boncos, harga ojol langsung disesuaikan ke rekomendasi aman.',
      'Dalam satu bulan pemakaian rutin, margin bersih kembali stabil dan menghemat potensi kebocoran laba sekitar Rp 1,8 juta per bulan.',
    ],
  },
  {
    id: 'rungkut-swk',
    handle: '@swk_rungkut',
    avatarBg: '#B45309',
    avatarInitials: 'SR',
    shortTitle: 'Hemat Kulakan 16% di Keputran',
    likesCount: 950,
    likesLabel: '950',
    viewsLabel: '5.4k',
    image: require('@/assets/images/story-rungkut.png'),
    tag: 'Kulakan',
    area: 'Rungkut',
    publishedLabel: '5 jam lalu',
    metricBadge: 'Hemat 16%',
    icon: 'storefront-outline',
    accentBg: '#FEF3C7',
    accentColor: '#92400E',
    title: 'Pedagang SWK Rungkut Hemat Kulakan 16% Lewat Radar Pasar',
    summary: 'Membandingkan harga Keputran, Wonokromo, Soponyono, dan Pabean setiap pagi.',
    content: [
      'Banyak pedagang sentra wisata kuliner (SWK) sebelumnya membeli bahan baku di lapak langganan tanpa tahu selisih harga antar pasar induk di Surabaya.',
      'Melalui tab Pasar di LabaJaga, komunitas pedagang di Rungkut memantau perbandingan harga cabai, ayam, dan minyak goreng dari Keputran hingga Pabean.',
      'Hasilnya, rata-rata biaya kulakan bahan utama berhasil ditekan hingga 16% per minggu.',
    ],
  },
  {
    id: 'ampel-bebek',
    handle: '@bebek_ampel',
    avatarBg: '#047857',
    avatarInitials: 'BA',
    shortTitle: 'Lolos Boncos Promo Ojol 25%',
    likesCount: 1400,
    likesLabel: '1.4k',
    viewsLabel: '9.2k',
    image: require('@/assets/images/story-ampel.png'),
    tag: 'Tips Ojol',
    area: 'Ampel',
    publishedLabel: '1 hari lalu',
    metricBadge: 'Zona Aman',
    icon: 'calculator-variant-outline',
    accentBg: '#ECFDF5',
    accentColor: '#065F46',
    title: 'Warung Bebek Ampel Lolos Boncos Promo Ojol Pakai Bundling Es Sinom',
    summary: 'Uji diskon 25% di Simulator dulu sebelum menyetujui kampanye promo aplikasi.',
    content: [
      'Promo diskon besar di aplikasi ojol sering membuat omzet terlihat ramai namun uang cair bersih tidak cukup untuk modal belanja esok hari.',
      'Pemilik warung bebek di kawasan Ampel menggunakan Simulator Ojol untuk menguji strategi wajib bundling Es Sinom Segar bermargin tinggi.',
      'Dengan subsidi silang tersebut, menu tetap kompetitif selama kampanye diskon sekaligus aman di atas target margin 20%.',
    ],
  },
  {
    id: 'wonokromo-resep',
    handle: '@warung_wonokromo',
    avatarBg: '#166534',
    avatarInitials: 'WW',
    shortTitle: 'Hitung HPP Cuma 1 Menit!',
    likesCount: 780,
    likesLabel: '780',
    viewsLabel: '4.1k',
    image: require('@/assets/images/story-wonokromo.png'),
    tag: 'Komunitas',
    area: 'Wonokromo',
    publishedLabel: '2 hari lalu',
    metricBadge: '1 Menit',
    icon: 'auto-fix',
    accentBg: '#F0FDF4',
    accentColor: '#166534',
    title: 'Ratusan Warung Surabaya Hitung HPP dalam 1 Menit dengan Auto-Resep',
    summary: 'Foto buku menu langsung jadi draf gramasi bahan dan rekomendasi harga jual.',
    content: [
      'Menyusun tabel resep dari nol menjadi hambatan terbesar pemilik UMKM kuliner saat ingin mulai menghitung HPP dengan benar.',
      'Lewat fitur Auto-Resep AI di LabaJaga, pedagang cukup memfoto atau mengetik daftar menu khas Surabaya seperti Rawon, Bebek Madura, dan Tahu Tek.',
      'Sistem langsung menyiapkan estimasi gramasi bahan dan saran harga aman sehingga pemilik warung tinggal melakukan koreksi ringan.',
    ],
  },
];
