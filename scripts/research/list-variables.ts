// Lists the dynamic-table variables of the subjects used by relations R1–R13.
// Usage: node --env-file=.env.local --experimental-strip-types scripts/research/list-variables.ts

import { bpsListAll, saveRaw, saveRawText } from "../../etl/lib/bps-client.ts";

const NATIONAL_DOMAIN = "0000";

// Subject id -> subject name (from /list/model/subject, domain 0000).
const SUBJECTS: Record<number, string> = {
  6: "Tenaga Kerja",
  28: "Pendidikan",
  23: "Kemiskinan dan Ketimpangan",
  12: "Kependudukan",
  26: "Indeks Pembangunan Manusia",
  5: "Konsumsi dan Pengeluaran",
  3: "Inflasi",
  19: "Upah Buruh",
  22: "Nilai Tukar Petani",
  36: "Harga Produsen",
  53: "Tanaman Pangan",
  16: "Pariwisata",
  52: "PDRB (Lapangan Usaha)",
  171: "PDRB (Pengeluaran)",
};

type Variable = {
  var_id: number;
  title: string;
  sub_id: number;
  sub_name: string;
  unit: string;
  vertical: number;
};

const summaryLines = ["sub_id\tvar_id\tunit\tvertical\ttitle"];

for (const [subjectId, subjectName] of Object.entries(SUBJECTS)) {
  const variables = await bpsListAll<Variable>(`/list/model/var/domain/${NATIONAL_DOMAIN}`, {
    subject: subjectId,
    lang: "ind",
  });
  await saveRaw(`research/vars/subject-${subjectId}.json`, variables);
  for (const v of variables) {
    summaryLines.push(`${subjectId}\t${v.var_id}\t${v.unit}\t${v.vertical}\t${v.title}`);
  }
  console.log(`subject ${subjectId.padStart(3)} ${subjectName}: ${variables.length} variables`);
}

const summaryPath = await saveRawText("research/vars-summary.tsv", `${summaryLines.join("\n")}\n`);
console.log(`\nTotal variables: ${summaryLines.length - 1}`);
console.log(`Summary: ${summaryPath}`);
