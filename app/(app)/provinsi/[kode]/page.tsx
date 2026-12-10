import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FilteredProvinceSections, ProvinceSections } from "@/components/province/province-sections";
import { PageSkeleton } from "@/components/shell/page-skeleton";
import { PROVINCES } from "@/etl/config/regions";
import { getMeta } from "@/lib/data";
import { filterYears } from "@/lib/data-schema";
import { COMPARE_PARAMS, type SearchParams } from "@/lib/filters";
import { NATIONAL_ONLY_RELATIONS } from "@/lib/province-profile";
import { THEMES } from "@/lib/themes";

type ProvincePageProps = {
  params: Promise<{ kode: string }>;
  searchParams: Promise<SearchParams>;
};

function findProvince(code: string) {
  return PROVINCES.find((province) => province.code === code);
}

export function generateStaticParams() {
  return PROVINCES.map((province) => ({ kode: province.code }));
}

export async function generateMetadata({ params }: Pick<ProvincePageProps, "params">): Promise<Metadata> {
  const province = findProvince((await params).kode);
  return province
    ? {
        title: `Profil ${province.name}`,
        description: `Angka utama data BPS untuk ${province.name}, dibandingkan dengan 38 provinsi dan angka nasional.`,
      }
    : {};
}

const PROVINCE_RELATION_COUNT =
  THEMES.flatMap((theme) => theme.relations).length - NATIONAL_ONLY_RELATIONS.length;

// Province profile: the headline numbers of every relation for one province. The code is read
// inside <Suspense>, so the App Shell for client navigation is shared by every province link.
export default function ProvincePage({ params, searchParams }: ProvincePageProps) {
  const years = filterYears(getMeta());
  return (
    <Suspense fallback={<PageSkeleton eyebrow="Profil provinsi" />}>
      <ProvinceContent params={params} searchParams={searchParams} years={years} />
    </Suspense>
  );
}

// The static shell of a known code shows the latest period; ?periode is read inside <Suspense>.
async function ProvinceContent({
  params,
  searchParams,
  years,
}: ProvincePageProps & { years: readonly string[] }) {
  const province = findProvince((await params).kode);
  if (!province) notFound();

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">Profil provinsi</p>
        <h1 className="text-heading font-semibold tracking-tight">{province.name}</h1>
        <p className="max-w-prose text-muted-foreground">
          Angka utama dari {PROVINCE_RELATION_COUNT} relasi data BPS untuk {province.name}, dibandingkan
          dengan 38 provinsi dan angka nasional. Peringkat 1 berarti nilai tertinggi. Peringkat hanya
          menunjukkan posisi, bukan baik atau buruk.
        </p>
        <p>
          <Link
            href={`/bandingkan?${COMPARE_PARAMS.a}=${province.code}`}
            className="text-sm underline underline-offset-4 hover:text-muted-foreground"
          >
            Bandingkan {province.name} dengan provinsi lain
          </Link>
        </p>
      </div>
      <Suspense fallback={<ProvinceSections codes={[province.code]} year={null} />}>
        <FilteredProvinceSections codes={[province.code]} searchParams={searchParams} years={years} />
      </Suspense>
    </div>
  );
}
