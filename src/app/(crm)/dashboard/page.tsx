import { PageHeader } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { formatRecordCount } from "@/lib/dashboard-count";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = createClient();
  // The gym routes currently reuse legacy CRM tables. Their row counts
  // cannot establish class schedules, bookings, or business status.
  const result = await supabase.from("companies").select("id", { count: "exact", head: true });
  const kpi = formatRecordCount(result);

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Registros accesibles para esta sesión" />
      <div className="space-y-5 px-6 py-6 lg:px-8">
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <article className="panel flex min-h-[122px] flex-col justify-between p-6">
              <div className="text-sm font-black uppercase tracking-wide text-[#92939b]">Clientes · registros</div>
              <div className="flex items-end gap-3">
                <span className="text-5xl font-black leading-none text-[#17181f]">{kpi.value}</span>
                <span className="pb-1 text-sm font-extrabold text-[#92939b]">{kpi.detail}</span>
              </div>
            </article>
        </section>
        <section className="panel p-7">
          <h2 className="mb-3 text-xl font-black uppercase tracking-tight">Estadísticas de clases y reservas</h2>
          <p>La ocupación, aforo, próximas clases y reservas confirmadas aún no están conectadas a datos verificables.</p>
          <p className="mt-2 text-sm text-[#92939b]">El recuento anterior corresponde a los registros de clientes accesibles, no necesariamente a clientes activos. No se consultan presupuestos ni proyectos para inferir reservas o clases.</p>
        </section>
      </div>
    </div>
  );
}
