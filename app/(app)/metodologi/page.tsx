import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SmoothScroll } from "@/components/shell/smooth-scroll";
import { findRelation } from "@/etl/relations/registry";
import { getIndicatorCatalog, getRelation } from "@/lib/data";
import { STRENGTH_LABELS } from "@/lib/stats";
import { THEMES } from "@/lib/themes";

export const metadata: Metadata = {
  title: "Metodologi",
  description: "Sumber data, cara data BPS diolah, rumus 13 relasi, dan catatan penting tentang data.",
};

const SECTIONS = [
  { id: "alur", label: "Alur pengolahan" },
  { id: "aturan", label: "Aturan data" },
  { id: "hubungan", label: "Membaca hubungan antar data" },
  { id: "catatan", label: "Catatan penting" },
  { id: "relasi", label: "Cara hitung 13 relasi" },
  { id: "peta", label: "Peta" },
] as const;

const ETL_STEPS = [
  {
    name: "Ambil",
    text: "Program memanggil API BPS untuk setiap data, sedikit demi sedikit, dengan jeda antar permintaan.",
  },
  {
    name: "Periksa",
    text: "Program memeriksa status jawaban API dan bentuk datanya, bukan hanya kode HTTP.",
  },
  {
    name: "Urai",
    text: "Program mencari setiap nilai dengan kunci lengkap: wilayah, variabel, rincian, tahun, dan periode.",
  },
  {
    name: "Seragamkan",
    text: "Kode wilayah, periode, satuan, dan nilai kosong diubah ke satu format yang sama.",
  },
  { name: "Gabung dan hitung", text: "Data digabung per wilayah dan periode, lalu 13 relasi dihitung." },
  {
    name: "Simpan",
    text: "Hasilnya disimpan sebagai file JSON, satu file per relasi, lengkap dengan sumber dan tanggal.",
  },
];

// Thresholds of lib/stats.ts correlationStrength(), as text.
const STRENGTH_BANDS = [
  { range: "di bawah 0,1", label: STRENGTH_LABELS.none },
  { range: "0,1 sampai di bawah 0,3", label: STRENGTH_LABELS.weak },
  { range: "0,3 sampai di bawah 0,5", label: STRENGTH_LABELS.moderate },
  { range: "0,5 ke atas", label: STRENGTH_LABELS.strong },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-judul`} className="flex scroll-mt-24 flex-col gap-3">
      <h2 id={`${id}-judul`} className="text-2xl font-semibold tracking-tight">
        {title}
      </h2>
      <div className="flex max-w-prose flex-col gap-3 text-sm leading-relaxed">{children}</div>
    </section>
  );
}

export default function MethodologyPage() {
  const indicatorCount = getIndicatorCatalog().length;

  return (
    <div className="flex flex-col gap-10">
      <SmoothScroll />
      <div className="flex flex-col gap-2">
        <h1 className="text-heading font-semibold tracking-tight">Metodologi</h1>
        <p className="max-w-prose text-muted-foreground">
          Benang Merah memakai {indicatorCount} data dari Badan Pusat Statistik (BPS). Halaman ini menjelaskan
          cara data itu diambil, diolah, dan dihubungkan. Benang Merah bukan layanan resmi BPS.
        </p>
        <nav aria-label="Di halaman ini" className="pt-2">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="underline underline-offset-4 hover:text-muted-foreground"
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <Section id="alur" title="Alur pengolahan">
        <p>
          Browser Anda tidak pernah memanggil API BPS. Sebuah program (ETL) mengambil dan mengolah data lebih
          dulu, lalu website hanya membaca hasilnya. Program ini berjalan dalam 6 langkah:
        </p>
        <ol className="flex list-decimal flex-col gap-1 pl-5">
          {ETL_STEPS.map((step) => (
            <li key={step.name}>
              <span className="font-medium">{step.name}.</span> {step.text}
            </li>
          ))}
        </ol>
        <p>
          Setelah langkah 4 dan 5, program memeriksa kualitas data: persentase harus 0–100, 38 provinsi harus
          ada mulai 2022, tidak boleh ada nilai ganda, dan perubahan lebih dari 50% dari periode sebelumnya
          diberi peringatan. Jika pemeriksaan gagal, file lama tidak ditimpa. Website tetap memakai data lama
          yang benar.
        </p>
        <p>
          Daftar semua data, frekuensi terbitnya, dan tanggal pembaruan BPS ada di{" "}
          <Link href="/kalender" className="underline underline-offset-4 hover:text-muted-foreground">
            Kalender rilis
          </Link>
          .
        </p>
      </Section>

      <Section id="aturan" title="Aturan data">
        <ul className="flex list-disc flex-col gap-1 pl-5">
          <li>
            Data yang kosong tetap kosong. Benang Merah tidak pernah mengisinya dengan 0. Di grafik dan tabel,
            data kosong tampil sebagai &ldquo;—&rdquo; dengan keterangan &ldquo;Data tidak tersedia&rdquo;.
          </li>
          <li>
            Nilai disimpan dalam satuan dasar, misalnya jiwa dan rupiah. Bentuk ringkas seperti &ldquo;Rp3,2
            jt&rdquo; hanya dipakai saat tampil.
          </li>
          <li>
            Nama wilayah berasal dari daftar 38 provinsi milik Benang Merah, bukan dari teks jawaban API.
          </li>
          <li>
            Tanggal pengambilan data disimpan. BPS bisa merevisi angka, jadi angka di sini bisa berbeda dengan
            publikasi lama.
          </li>
          <li>Kalimat jawaban di setiap kartu dibuat otomatis dari data, bukan ditulis tangan.</li>
        </ul>
      </Section>

      <Section id="hubungan" title="Membaca hubungan antar data">
        <p>
          Empat kartu membandingkan dua data antar provinsi (R1, R6, R9, R11). R7 membandingkan perubahan
          bulanan harga beras dan harga pangan. Kekuatan hubungannya diukur dengan koefisien korelasi Pearson
          (r), dari −1 sampai 1. Tanda minus berarti arahnya berlawanan: saat satu naik, yang lain cenderung
          turun.
        </p>
        <p>
          Di R9, nilai antar provinsi berbeda sampai ratusan kali. Karena itu sumbunya memakai skala
          logaritma, dan r dihitung pada logaritma kedua nilai.
        </p>
        <table className="w-full max-w-md border-collapse text-sm">
          <caption className="sr-only">Arti besar koefisien korelasi</caption>
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th scope="col" className="py-2 font-medium">
                Besar r (tanpa tanda)
              </th>
              <th scope="col" className="py-2 font-medium">
                Hubungan
              </th>
            </tr>
          </thead>
          <tbody>
            {STRENGTH_BANDS.map((band) => (
              <tr key={band.range} className="border-b last:border-b-0">
                <th scope="row" className="py-2 text-left font-normal">
                  {band.range}
                </th>
                <td className="py-2">{band.label}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          <span className="font-medium">Hubungan bukan sebab-akibat.</span> Dua data yang bergerak bersama
          belum tentu saling memengaruhi. Karena itu kalimat jawaban memakai kata &ldquo;cenderung&rdquo; dan
          &ldquo;berhubungan dengan&rdquo;, bukan &ldquo;menyebabkan&rdquo;.
        </p>
        <p>
          Peringkat di profil provinsi hanya menunjukkan posisi: peringkat 1 adalah nilai tertinggi. Peringkat
          tidak menyatakan baik atau buruk.
        </p>
      </Section>

      <Section id="catatan" title="Catatan penting">
        <h3 className="font-semibold">Pemekaran Papua 2022</h3>
        <p>
          Sejak 2022 jumlah provinsi berubah dari 34 menjadi 38. Papua Selatan, Papua Tengah, dan Papua
          Pegunungan dibentuk dari Papua. Papua Barat Daya dibentuk dari Papua Barat. Sebelum 2022, keempat
          provinsi baru tidak punya angka, dan angka Papua serta Papua Barat mencakup wilayah lama yang lebih
          luas. Untuk beberapa data, BPS baru menerbitkan angka keempat provinsi baru mulai 2024. Bandingkan
          angka Papua sebelum dan sesudah 2022 secara hati-hati.
        </p>
        <h3 className="font-semibold">Tahun dasar</h3>
        <p>
          Indeks harga konsumen (IHK) memakai 2022 = 100, dan seri ini tersedia mulai Januari 2024. Karena itu
          upah riil (R4) dimulai Februari 2024: dua seri IHK dengan tahun dasar berbeda tidak disambung. Nilai
          tukar petani memakai 2018 = 100. Pertumbuhan ekonomi memakai PDRB atas dasar harga konstan 2010.
        </p>
        <h3 className="font-semibold">Wilayah</h3>
        <p>
          Semua angka provinsi adalah angka provinsi dari BPS. Inflasi memakai seri 38 provinsi, bukan seri
          kota, jadi tidak ada pemetaan kota ke provinsi. Harga beras di penggilingan (R7) hanya tersedia
          untuk tingkat nasional. Rincian per pendidikan (R2, R12) dan per umur (R13, piramida) juga hanya
          tingkat nasional.
        </p>
        <h3 className="font-semibold">Penyamaan frekuensi</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          <li>Data tahunan dipasangkan dengan kemiskinan Maret tahun yang sama (R1, R6).</li>
          <li>
            Pertumbuhan ekonomi tahun t dipasangkan dengan perubahan kemiskinan Maret t ke Maret t+1 (R11).
          </li>
          <li>Upah Februari dan Agustus dibagi IHK bulan yang sama (R4).</li>
          <li>
            Inflasi bulanan digabung berantai menjadi inflasi 12 bulan (R5) dan indeks harga pangan (R7).
          </li>
          <li>Produksi padi tahun terbaru memakai angka tahunan dari seri bulanan BPS (R8).</li>
        </ul>
        <h3 className="font-semibold">Penduduk turunan</h3>
        <p>
          Seri proyeksi penduduk per provinsi berhenti di 2020. Untuk R8 dan R10, jumlah penduduk dihitung
          dari dua angka BPS: PDRB atas dasar harga berlaku dibagi PDRB per kapita atas dasar harga berlaku.
          Hasilnya konsisten untuk 2010–2025. Angka ini adalah angka turunan, bukan angka resmi jumlah
          penduduk.
        </p>
      </Section>

      <Section id="relasi" title="Cara hitung 13 relasi">
        <p>
          Setiap relasi menjawab satu pertanyaan. Sumber dan catatan di bawah sama dengan yang tampil di
          kartu.
        </p>
      </Section>
      <div className="-mt-6 flex flex-col gap-8">
        {THEMES.map((theme) => (
          <div key={theme.slug} className="flex flex-col gap-4">
            <h3 className="text-lg font-semibold">{theme.title}</h3>
            <div className="grid gap-4 lg:grid-cols-2">
              {theme.relations.map((id) => {
                const definition = findRelation(id);
                const relation = getRelation(id);
                return (
                  <article
                    key={id}
                    id={`metode-${id}`}
                    aria-labelledby={`metode-${id}-judul`}
                    className="flex scroll-mt-24 flex-col gap-2 spotlight-card rounded-lg border bg-card p-4 text-sm sm:p-5"
                  >
                    <p className="text-xs font-medium text-muted-foreground">
                      R{Number(id.slice(1))} · {definition.title}
                      {definition.scope === "national" && " · data nasional"}
                    </p>
                    <h4 id={`metode-${id}-judul`} className="font-semibold">
                      {definition.question}
                    </h4>
                    <ul className="flex list-disc flex-col gap-1 pl-5">
                      {relation.notes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                    <p className="text-xs text-muted-foreground">
                      Sumber:{" "}
                      {relation.indicators
                        .map(
                          (indicator) =>
                            `BPS, ${indicator.title}${indicator.source.bpsVar === null ? "" : ` (var ${indicator.source.bpsVar})`}`,
                        )
                        .join("; ")}
                    </p>
                    <Link
                      href={`/tema/${theme.slug}#${id}`}
                      className="w-fit text-xs underline underline-offset-4 hover:text-muted-foreground"
                    >
                      Lihat kartu<span className="sr-only">: {definition.question}</span>
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <Section id="peta" title="Peta">
        <p>
          Peta provinsi di R8 dan R10 memakai batas provinsi dari OpenStreetMap (© kontributor OpenStreetMap,{" "}
          <a
            href="https://opendatacommons.org/licenses/odbl/1-0/"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-4 hover:text-muted-foreground"
          >
            lisensi ODbL<span className="sr-only"> (membuka tab baru)</span>
          </a>
          ) dan daratan dari Natural Earth (domain publik). Garis batas disederhanakan untuk tampilan. Peta
          ini bukan peta batas wilayah resmi.
        </p>
      </Section>
    </div>
  );
}
