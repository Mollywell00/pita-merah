import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProvinceProfileLink } from "@/components/province/profile-link";
import { FilteredRelationCard, RelationCardFor } from "@/components/relation/cards";
import { getMeta } from "@/lib/data";
import { filterYears } from "@/lib/data-schema";
import { DEFAULT_FILTERS } from "@/lib/filters";
import { THEMES, findTheme } from "@/lib/themes";

type ThemePageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export function generateStaticParams() {
  return THEMES.map((theme) => ({ slug: theme.slug }));
}

export async function generateMetadata({ params }: Pick<ThemePageProps, "params">): Promise<Metadata> {
  const theme = findTheme((await params).slug);
  return theme ? { title: theme.title, description: theme.description } : {};
}

// Theme page: the relation cards of one theme. The static shell shows the default filters;
// each card then reads ?provinsi and ?periode inside its own <Suspense> boundary.
export default async function ThemePage({ params, searchParams }: ThemePageProps) {
  const theme = findTheme((await params).slug);
  if (!theme) notFound();
  const years = filterYears(getMeta());

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">Tema</p>
        <h1 className="text-heading font-semibold tracking-tight">{theme.title}</h1>
        <p className="max-w-prose text-muted-foreground">{theme.description}</p>
        <Suspense fallback={null}>
          <ProvinceProfileLink searchParams={searchParams} years={years} />
        </Suspense>
      </div>
      <div className="grid grid-cols-12 gap-6">
        {theme.relations.map((id) => (
          <Suspense key={id} fallback={<RelationCardFor id={id} filters={DEFAULT_FILTERS} />}>
            <FilteredRelationCard id={id} searchParams={searchParams} years={years} />
          </Suspense>
        ))}
      </div>
    </div>
  );
}
