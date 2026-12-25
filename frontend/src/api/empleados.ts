import api from "./axios";
import type { DatosDeEmpleado, Empleado } from "../types/index";

/** Empleados del negocio del dueño, del más antiguo al más nuevo (NEG-036). */
export const listarEmpleados = async (): Promise<Empleado[]> => {
  const res = await api.get<Empleado[]>("/admin/empleados");
  return res.data;
};

export const crearEmpleado = async (datos: DatosDeEmpleado): Promise<Empleado> => {
  const res = await api.post<Empleado>("/admin/empleados", datos);
  return res.data;
};

/** Edita la cuenta. Sin la clave `password`, la contraseña no cambia (NEG-039). */
export const editarEmpleado = async (
  id: string,
  { password, ...datos }: DatosDeEmpleado,
): Promise<Empleado> => {
  const res = await api.put<Empleado>(
    `/admin/empleados/${id}`,
    password ? { ...datos, password } : datos,
  );
  return res.data;
};

/** Elimina la cuenta para siempre; sus reservas se conservan (NEG-040). */
export const eliminarEmpleado = async (id: string): Promise<void> => {
  await api.delete(`/admin/empleados/${id}`);
};

/** Desactiva o reactiva; desactivar cierra las sesiones del empleado (NEG-037). */
export const cambiarEstadoDeEmpleado = async (
  id: string,
  activo: boolean,
): Promise<Empleado> => {
  const res = await api.patch<Empleado>(`/admin/empleados/${id}`, { activo });
  return res.data;
};
