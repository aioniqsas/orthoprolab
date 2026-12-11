import { Suspense } from "react";
import { notFound } from "next/navigation";
import { isAdmin } from "@/lib/auth-guard";
import { getOrden, listServiciosPage } from "@/lib/data/repository";
import { EditarOrdenForm } from "./editar-orden-form";

export default function EditarOrdenPage({ params }: PageProps<"/ordenes/[id]/editar">) {
  return (
    <Suspense fallback={null}>
      <EditarOrden params={params} />
    </Suspense>
  );
}

async function EditarOrden({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return null;
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const orden = await getOrden(Number(id));
  if (!orden) notFound();
  if (orden.estado !== "creada") notFound();
  const { data } = await listServiciosPage(undefined, 1, 100, { activo: true });
  const servicios = data.map((s) => ({
    id: s.id,
    nombre: s.nombre,
    precio: s.precio,
    material: s.descripcion,
  }));
  return <EditarOrdenForm orden={orden} servicios={servicios} />;
}
