export interface Proveedor {
  id_proveedor: number
  razon_social: string
  ruc: string
  direccion: string | null
  telefono: string | null
  correo: string | null
}

export type DatosProveedor = Omit<Proveedor, 'id_proveedor'>
const ruta = '/api/proveedores/principal'

async function solicitar<T>(opciones?: RequestInit): Promise<T> {
  const respuesta = await fetch(ruta, { credentials: 'include', ...opciones })
  const datos = await respuesta.json().catch(() => null)
  if (!respuesta.ok || !datos) throw new Error(datos?.mensaje || 'No se pudo consultar el proveedor.')
  return datos
}

export const obtenerProveedor = () => solicitar<{ proveedor: Proveedor | null }>()
export const guardarProveedor = (datos: DatosProveedor) => solicitar<{ mensaje: string; proveedor: Proveedor }>({
  method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos),
})
