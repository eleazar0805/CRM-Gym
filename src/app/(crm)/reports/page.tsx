import { PageHeader } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const reportSpecs = [
  ["Leads por fuente", "leads", "source"],
  ["Empresas por sector", "companies", "sector"],
  ["Oportunidades por fase", "opportunities", "stage"],
  ["Presupuestos por estado", "quotes", "status"],
  ["Oportunidades por servicio", "opportunities", "service"],
  ["Incidencias por prioridad", "support_tickets", "priority"],
  ["Incidencias por tipo", "support_tickets", "issue_type"],
  ["Proyectos por estado", "projects", "status"],
  ["Mantenimientos por estado", "maintenance_plans", "status"],
  ["Registros de tiempo por técnico", "time_entries", "technician"],
  ["Registros de tiempo por tipo de trabajo", "time_entries", "work_type"],
  ["Materiales por estado facturable", "materials", "billable_status"],
  ["Albaranes por estado", "delivery_notes", "status"],
  ["Revisiones de facturación", "billing_reviews", "status"],
  ["Supervisión diaria", "daily_supervision", "status"],
  ["Tareas por estado", "tasks", "status"],
  ["Empresas por estado", "companies", "status"]
] as const;

export default async function ReportsPage() {
  const supabase = createClient();
  const reports = await Promise.all(
    reportSpecs.map(async ([title, table, field]) => {
      // Preserve the existing query projection and row limit; never present a sample as a global total.
      const { data, error, count } = await supabase.from(table).select(field, { count: "exact" }).order("created_at", { ascending: false }).order("id", { ascending: true }).limit(500);
      if (error || !Array.isArray(data)) {
        return { title, entries: [], detail: "No disponible: no se pudo consultar este informe.", isEmpty: false };
      }
      const counts = new Map<string, number>();
      data.forEach((row) => {
        const value = String((row as Record<string, unknown>)[field] ?? "Sin dato");
        counts.set(value, (counts.get(value) ?? 0) + 1);
      });
      const totalKnown = typeof count === "number" && Number.isSafeInteger(count) && count >= data.length;
      const detail = !totalKnown
        ? `Total no verificable. Muestra de ${data.length} registros.`
        : count > data.length
          ? `Muestra de ${data.length} de ${count} registros accesibles (parcial).`
          : `${count} registros accesibles.`;
      return { title, entries: Array.from(counts.entries()), detail, isEmpty: totalKnown && count === 0 };
    })
  );

  return (
    <div>
      <PageHeader title="Reportes" subtitle="Recuentos de registros accesibles; como máximo, los 500 más recientes por informe" />
      <div className="grid gap-4 xl:grid-cols-3">
        {reports.map((report) => (
          <section className="panel p-4" key={report.title}>
            <h2 className="mb-4 font-bold">{report.title}</h2>
            <p className="mb-3 text-xs text-zinc-400">{report.detail}</p>
            {report.isEmpty ? (
              <p className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-sm text-zinc-500">Sin registros accesibles</p>
            ) : report.entries.length > 0 ? (
              <Bars entries={report.entries} />
            ) : null}
          </section>
        ))}
      </div>
    </div>
  );
}

function Bars({ entries }: { entries: [string, number][] }) {
  const max = Math.max(1, ...entries.map(([, value]) => value));
  return (
    <div className="space-y-3">
      {entries.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[minmax(100px,1fr)_2fr_36px] items-center gap-3 text-sm">
          <span className="truncate text-zinc-300">{label}</span>
          <div className="h-2 overflow-hidden rounded-full border border-slate-800 bg-black/40">
            <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-green-400" style={{ width: `${Math.max(8, (value / max) * 100)}%` }} />
          </div>
          <strong className="text-right">{value}</strong>
        </div>
      ))}
    </div>
  );
}
