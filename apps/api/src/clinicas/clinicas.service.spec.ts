import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ClinicasService } from './clinicas.service.js';
import { CreateClinicaDto } from './dto/create-clinica.dto.js';
import { UpdateClinicaDto } from './dto/update-clinica.dto.js';
import { Clinica } from '../usuarios/clinica.entity.js';
import { Doctor } from '../usuarios/doctor.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { CuentaCobro } from '../cuentas-cobro/cuenta-cobro.entity.js';

/** Servicio sobre un repositorio de clínicas falso. */
function montar(
  clinica: {
    id: string;
    nombre: string;
    correo: string | null;
    direccion: string | null;
    activo?: boolean;
    usuarioBotId?: string | null;
  },
  opciones: {
    doctores?: number;
    cuentas?: number;
    usuarios?: Array<{ id: string }>;
    existe?: boolean;
  } = {},
) {
  const guardadas: typeof clinica[] = [];
  const clinicaRepo = {
    findOneBy: vi.fn(async () => (opciones.existe === false ? null : { ...clinica })),
    delete: vi.fn(),
    save: vi.fn(async (guardada: typeof clinica) => {
      guardadas.push(guardada);
      return guardada;
    }),
  };

  const manager = {
    count: vi.fn(async (entidad: unknown) => {
      if (entidad === Doctor) return opciones.doctores ?? 0;
      if (entidad === CuentaCobro) return opciones.cuentas ?? 0;
      return 0;
    }),
    find: vi.fn(async () => opciones.usuarios ?? []),
    update: vi.fn(async () => ({ affected: 1 })),
    delete: vi.fn(async () => ({ affected: 1 })),
  };

  const service = new ClinicasService(
    { transaction: (cb: (m: unknown) => unknown) => cb(manager) } as never,
    clinicaRepo as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );

  return { service, guardadas, clinicaRepo, manager };
}

const clinicaBase = {
  id: '2',
  activo: true,
  nombre: 'Clinica Muelas Flojas',
  correo: 'correo-mal-escrito@proton.me',
  direccion: null,
  usuarioBotId: 'u-auto',
};

describe('ClinicasService.remove', () => {
  it('elimina la clínica de verdad y desvincula al usuario auto-creado', async () => {
    const { service, guardadas, manager } = montar(clinicaBase, {
      usuarios: [{ id: 'u-auto' }],
    });

    await expect(service.remove('2')).resolves.toBeUndefined();

    // Sin guardado silencioso: el registro debe borrarse, no desactivarse.
    expect(guardadas).toEqual([]);
    expect(manager.delete).toHaveBeenCalledWith(Clinica, '2');
    // El bot apuntaba al usuario auto-creado: se nulifica antes de borrar.
    expect(manager.update).toHaveBeenCalledWith(Clinica, { id: '2' }, { usuarioBotId: null });
    // El usuario auto-creado queda desvinculado y desactivado.
    expect(manager.update).toHaveBeenCalledWith(
      Usuario,
      { id: 'u-auto' },
      { clinicaId: null, activo: false },
    );
  });

  it('con doctores falla con conflicto claro y no borra nada', async () => {
    const { service, manager } = montar(clinicaBase, { doctores: 1 });

    await expect(service.remove('2')).rejects.toBeInstanceOf(ConflictException);
    await expect(service.remove('2')).rejects.toThrow(/doctores/);
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('con cuentas de cobro falla con conflicto claro y no borra nada', async () => {
    const { service, manager } = montar(clinicaBase, { cuentas: 1 });

    await expect(service.remove('2')).rejects.toBeInstanceOf(ConflictException);
    await expect(service.remove('2')).rejects.toThrow(/cuentas de cobro/);
    expect(manager.delete).not.toHaveBeenCalled();
  });

  it('inexistente da 404', async () => {
    const { service } = montar(clinicaBase, { existe: false });

    await expect(service.remove('2')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('CreateClinicaDto · mensajes en español', () => {
  const valido = {
    nombre: 'Clínica Muelas Flojas',
    correo: 'clinica@prueba.co',
    adminNombres: 'María',
    adminApellidos: 'Pérez',
    adminCedula: '1234567890',
  };

  const mensajesDe = async (parcial: Record<string, unknown>) => {
    const dto = plainToInstance(CreateClinicaDto, { ...valido, ...parcial });
    const errores = await validate(dto, { whitelist: true });
    return errores.flatMap((e) => Object.values(e.constraints ?? {}));
  };

  it('apellido con dígitos: mensaje claro en español, no regex en inglés', async () => {
    const mensajes = await mensajesDe({ adminApellidos: 'Per3z' });
    expect(mensajes).toContain(
      'Los apellidos solo pueden contener letras, espacios, guiones y apóstrofes.',
    );
  });

  it('nombre con dígitos: mensaje claro en español', async () => {
    const mensajes = await mensajesDe({ adminNombres: 'Mar1a' });
    expect(mensajes).toContain(
      'Los nombres solo pueden contener letras, espacios, guiones y apóstrofes.',
    );
  });

  it('correo inválido: mensaje claro en español', async () => {
    const mensajes = await mensajesDe({ correo: 'no-es-correo' });
    expect(mensajes).toContain('El correo no es válido.');
  });

  it('cédula inválida: mensaje claro en español', async () => {
    const mensajes = await mensajesDe({ adminCedula: '12A' });
    expect(mensajes).toContain('La cédula debe tener entre 5 y 12 dígitos.');
  });
});

describe('ClinicasService.update · correo', () => {
  it('permite corregir el correo de la clínica', async () => {
    const { service, guardadas } = montar(clinicaBase);

    await service.update('2', { correo: 'santiago.aristizbalh@proton.me' });

    expect(guardadas[0]?.correo).toBe('santiago.aristizbalh@proton.me');
  });

  it('permite borrar el correo', async () => {
    const { service, guardadas } = montar(clinicaBase);

    await service.update('2', { correo: null });

    expect(guardadas[0]?.correo).toBeNull();
  });

  it('no toca el correo cuando el DTO no lo trae', async () => {
    const { service, guardadas } = montar(clinicaBase);

    await service.update('2', { nombre: 'Otro nombre' });

    expect(guardadas[0]?.correo).toBe(clinicaBase.correo);
  });
});

describe('UpdateClinicaDto · correo en el límite de confianza', () => {
  const validar = async (correo: unknown) => {
    const dto = plainToInstance(UpdateClinicaDto, { correo });
    const errores = await validate(dto, { whitelist: true });
    return { correo: dto.correo, errores: errores.map((e) => e.property) };
  };

  it('normaliza a minúsculas y sin espacios', async () => {
    const { correo } = await validar('  Santiago.Aristizbalh@Proton.ME ');
    expect(correo).toBe('santiago.aristizbalh@proton.me');
  });

  it('convierte el vacío en null para poder borrarlo', async () => {
    const { correo, errores } = await validar('   ');
    expect(correo).toBeNull();
    expect(errores).toEqual([]);
  });

  it('rechaza un correo inválido', async () => {
    const { errores } = await validar('correo-mal-escrito');
    expect(errores).toContain('correo');
  });
});
