// R13 Struktur Umur dan Beban Ekonomi: population pyramid (national, 2025),
// dependency ratio for 38 provinces (2025), and the labor force participation rate.
// Pyramid and dependency ratio exist only for 2025 (SUPAS); the period filter changes the TPAK period only.

import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart";
import { PopulationPyramid } from "@/components/charts/population-pyramid";
import { NATIONAL_CODE, PROVINCES, findRegion } from "@/etl/config/regions";
import { answerR13 } from "@/lib/answers";
import { getRelation } from "@/lib/data";
import type { GlobalFilters } from "@/lib/filters";
import { formatNumber, formatPercent, formatPeriod } from "@/lib/format";
import { AGE_GROUPS, SEX_LABELS, ageLabel } from "@/lib/labels";
import { periodsWithData, resolvePeriod } from "@/lib/periods";
import { relationCsv } from "@/lib/relation-csv";
import { DataTable } from "../data-table";
import { RelationCard } from "../relation-card";
import { RelationNoticeCard, sourcesOf } from "./shared";

const BAR_ROW_HEIGHT = 28;
const LFPR_DECIMALS = 2;

export function R13Card({ filters, className }: { filters: GlobalFilters; className?: string }) {
  const relation = getRelation("r13");
  const dependencyPeriod = periodsWithData(relation.rows, "dependency_ratio").at(-1) ?? null;
  const populationPeriod = periodsWithData(relation.rows, "population").at(-1) ?? null;
  if (!dependencyPeriod || !populationPeriod) {
    return (
      <RelationNoticeCard
        id="r13"
        className={className}
        message="Data struktur umur penduduk tidak tersedia."
      />
    );
  }
  // TPAK follows the period filter; when the chosen year has no TPAK, the latest period is used.
  const lfprPeriods = periodsWithData(relation.rows, "lfpr");
  const lfprPeriod = resolvePeriod(lfprPeriods, filters.year) ?? lfprPeriods.at(-1) ?? null;

  const valueAt = (region: string, period: string | null, key: string): number | null =>
    period === null
      ? null
      : (relation.rows.find((row) => row.region === region && row.period === period && !row.breakdown)
          ?.values[key] ?? null);

  // Pyramid: national, youngest to oldest.
  const populationRows = relation.rows.filter(
    (row) => row.period === populationPeriod && row.region === NATIONAL_CODE && row.breakdown?.age_group,
  );
  const populationOf = (age: string, sex: string) =>
    populationRows.find((row) => row.breakdown!.age_group === age && row.breakdown!.sex === sex)?.values
      .population ?? null;
  const pyramid = AGE_GROUPS.map((age) => ({
    key: age,
    label: ageLabel(age),
    male: populationOf(age, "male"),
    female: populationOf(age, "female"),
  }));

  // Dependency ratio: 38 provinces, highest first. Provinces without data go last.
  const provinces = PROVINCES.map((province) => ({
    key: province.code,
    label: province.name,
    value: valueAt(province.code, dependencyPeriod, "dependency_ratio"),
    lfpr: valueAt(province.code, lfprPeriod, "lfpr"),
  })).sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));

  const selected = filters.region === NATIONAL_CODE ? null : filters.region;
  const lfprLabel = lfprPeriod ? formatPeriod(lfprPeriod, "long") : null;
  const answer = answerR13({
    dependencyYear: dependencyPeriod,
    nationalDependency: valueAt(NATIONAL_CODE, dependencyPeriod, "dependency_ratio"),
    region: selected,
    regionDependency: selected ? valueAt(selected, dependencyPeriod, "dependency_ratio") : null,
    lfprPeriod,
    nationalLfpr: valueAt(NATIONAL_CODE, lfprPeriod, "lfpr"),
  });
  const selectedName = selected ? findRegion(selected)?.name : null;

  const csvRows = relation.rows.filter(
    (row) => row.period === populationPeriod || row.period === dependencyPeriod || row.period === lfprPeriod,
  );

  return (
    <RelationCard
      id="r13"
      className={className}
      question={relation.question}
      answer={answer}
      chart={
        <div className="grid gap-8 lg:grid-cols-2">
          <figure className="flex flex-col gap-3">
            <figcaption className="text-sm font-medium">
              Piramida penduduk Indonesia, {populationPeriod}
            </figcaption>
            <PopulationPyramid
              data={pyramid}
              title={`Piramida penduduk Indonesia ${populationPeriod}`}
              description={`Jumlah penduduk laki-laki (kiri) dan perempuan (kanan) per kelompok umur lima tahunan, ${populationPeriod}, dalam jiwa.`}
            />
          </figure>
          <figure className="flex flex-col gap-3">
            <figcaption className="text-sm font-medium">
              Rasio ketergantungan per provinsi, {dependencyPeriod}
              {selectedName && (
                <span className="font-normal text-muted-foreground"> · disorot: {selectedName}</span>
              )}
            </figcaption>
            <HorizontalBarChart
              data={provinces}
              title={`Rasio ketergantungan per provinsi ${dependencyPeriod}`}
              description={`Grafik batang rasio ketergantungan 38 provinsi, ${dependencyPeriod}, diurutkan dari tertinggi. Satuan: penduduk usia anak dan lanjut usia per 100 penduduk usia produktif.`}
              unit="ratio"
              decimals={2}
              rowHeight={BAR_ROW_HEIGHT}
              emphasis={selected !== null}
              highlightKey={selected}
            />
          </figure>
        </div>
      }
      table={
        <div className="grid gap-8 lg:grid-cols-2">
          <DataTable
            caption={`Jumlah penduduk Indonesia menurut kelompok umur dan jenis kelamin, ${populationPeriod}`}
            columns={[
              { key: "age", label: "Kelompok umur" },
              { key: "male", label: "Laki-laki", numeric: true },
              { key: "female", label: "Perempuan", numeric: true },
            ]}
            rows={pyramid.map((row) => ({
              key: row.key,
              cells: {
                age: row.label,
                male: row.male === null ? null : formatNumber(row.male),
                female: row.female === null ? null : formatNumber(row.female),
              },
            }))}
          />
          <DataTable
            caption={`Rasio ketergantungan ${dependencyPeriod} dan TPAK ${lfprLabel ?? ""} per provinsi`}
            columns={[
              { key: "province", label: "Provinsi" },
              { key: "ratio", label: `Rasio ketergantungan (${dependencyPeriod})`, numeric: true },
              { key: "lfpr", label: `TPAK (${lfprLabel ?? "—"})`, numeric: true },
            ]}
            rows={provinces.map((row) => ({
              key: row.key,
              cells: {
                province: row.label,
                ratio: row.value === null ? null : formatNumber(row.value, 2),
                lfpr: row.lfpr === null ? null : formatPercent(row.lfpr, LFPR_DECIMALS),
              },
            }))}
          />
        </div>
      }
      sources={sourcesOf(relation)}
      period={lfprLabel ? `${dependencyPeriod} (struktur umur); ${lfprLabel} (TPAK)` : dependencyPeriod}
      unit="jiwa (penduduk); per 100 penduduk usia produktif (rasio); persen (TPAK)"
      notes={relation.notes}
      csv={relationCsv(csvRows, {
        breakdowns: {
          sex: { header: "jenis_kelamin", label: (code) => SEX_LABELS[code] ?? code },
          age_group: { header: "kelompok_umur", label: ageLabel },
        },
        values: {
          population: "penduduk_jiwa",
          dependency_ratio: "rasio_ketergantungan",
          lfpr: "tpak_persen",
        },
      })}
    />
  );
}
