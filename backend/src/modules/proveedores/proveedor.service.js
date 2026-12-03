import { consultarProveedorPrincipal, guardarProveedorPrincipal } from './proveedor.repository.js';

const invalido = mensaje => Object.assign(new Error(mensaje), { status: 400 });

export function validarProveedor(datos) {
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw invalido('Ingresa los datos del proveedor.');
  const texto = (campo, nombre, maximo, obligatorio = false) => {
    const valor = datos[campo];
    if (valor != null && typeof valor !== 'string') throw invalido(`${nombre}: ingresa un texto válido.`);
    const limpio = valor?.trim() ?? '';
    if (obligatorio && !limpio) throw invalido(`Completa ${nombre.toLowerCase()}.`);
    if (limpio.length > maximo) throw invalido(`${nombre} admite hasta ${maximo} caracteres.`);
    return limpio || null;
  };
  const razon_social = texto('razon_social', 'La razón social', 160, true);
  const ruc = texto('ruc', 'El RUC', 11, true);
  if (!/^\d{11}$/.test(ruc)) throw invalido('El RUC debe tener 11 dígitos.');
  const direccion = texto('direccion', 'La dirección', 200, true);
  const telefono = texto('telefono', 'El teléfono', 20);
  const correo = texto('correo', 'El correo', 160);
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw invalido('Ingresa un correo válido.');
  return { razon_social, ruc, direccion, telefono, correo };
}

export const obtenerProveedor = () => consultarProveedorPrincipal();
export const registrarProveedor = datos => guardarProveedorPrincipal(validarProveedor(datos));
