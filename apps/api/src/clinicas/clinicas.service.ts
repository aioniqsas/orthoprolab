import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, Repository } from 'typeorm';
import { patronBusqueda, sinAcentosSql } from '../common/busqueda.js';
import {
  normalizePagination,
  paginatedResult,
  type PaginatedResult,
} from '../common/pagination.js';
import { orderByWhitelist, type SortOrder } from '../common/list-query.js';

/** Whitelisted `sort` keys of `/clinicas`, mapped to their SQL column. */
const CLINICA_ORDER_COLUMNS: Record<string, string> = {
  nombre: 'c.nombre',
  creado: 'c.fechaCreacion',
};
import { CuentaCobro } from '../cuentas-cobro/cuenta-cobro.entity.js';
import { MailerAuthService } from '../auth/mailer-auth.service.js';
import { toEnvioCorreo, type EnvioCorreo } from '../queues/mail-envio.js';
import { cedulaHash } from '../crypto/cedula.js';
import { PasswordService } from '../crypto/password.service.js';
import { Clinica } from '../usuarios/clinica.entity.js';
import { Doctor } from '../usuarios/doctor.entity.js';
import { Rol } from '../usuarios/rol.entity.js';
import { Usuario } from '../usuarios/usuario.entity.js';
import { CreateClinicaDto } from './dto/create-clinica.dto.js';
import { UpdateClinicaDto } from './dto/update-clinica.dto.js';

const PASSWORD_CHARS =
  'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';

function generatePassword(): string {
  const bytes = randomBytes(12);
  return Array.from(bytes)
    .map((b) => PASSWORD_CHARS[b % PASSWORD_CHARS.length])
    .join('');
}

export type ClinicaWithCount = Clinica & { doctorCount: number };

export type ClinicaDetail = Clinica & {
  doctores: Array<{
    id: string;
    nombres: string;
    apellidos: string;
    correo: string | null;
    clinicaId: string;
  }>;
};

@Injectable()
export class ClinicasService {
  private readonly logger = new Logger(ClinicasService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(Clinica)
    private readonly clinicaRepo: Repository<Clinica>,
    @InjectRepository(Doctor)
    private readonly doctorRepo: Repository<Doctor>,
    @InjectRepository(Rol)
    private readonly rolRepo: Repository<Rol>,
    @InjectRepository(Usuario)
    private readonly usuarioRepo: Repository<Usuario>,
    private readonly passwordService: PasswordService,
    private readonly mailerAuth: MailerAuthService,
  ) {}

  async findAll(
    q?: string,
    page?: string | number,
    size?: string | number,
    opts?: { sort?: string; order?: SortOrder },
  ): Promise<PaginatedResult<ClinicaWithCount>> {
    const { page: currentPage, size: currentSize, skip } = normalizePagination(
      page,
      size,
    );
    const patron = patronBusqueda(q);
    const clinicasQb = this.clinicaRepo.createQueryBuilder('c');
    clinicasQb.orderBy(
      orderByWhitelist(
        CLINICA_ORDER_COLUMNS,
        'c.id',
        { sort: opts?.sort, order: opts?.order },
        'nombre',
        'ASC',
      ),
    );
    if (patron) {
      clinicasQb.andWhere(
        new Brackets((w) => {
          w.orWhere(`${sinAcentosSql('c.nombre')} LIKE :patron ESCAPE '\\'`, { patron });
          w.orWhere(`${sinAcentosSql('c.direccion')} LIKE :patron ESCAPE '\\'`, { patron });
          // A clinic matches when one of its doctors does.
          w.orWhere(
            `c.id IN (SELECT d.clinica_id FROM doctor d WHERE ${sinAcentosSql("d.nombres || ' ' || d.apellidos")} LIKE :patron ESCAPE '\\')`,
            { patron },
          );
        }),
      );
    }
    const total = await clinicasQb.getCount();
    if (skip >= total) return paginatedResult([], total, currentPage, currentSize);
    const clinicas = await clinicasQb.skip(skip).take(currentSize).getMany();
    const ids = clinicas.map((c) => c.id);
    const counts = ids.length
      ? await this.doctorRepo
          .createQueryBuilder('d')
          .select('d.clinicaId', 'clinicaId')
          .addSelect('COUNT(*)', 'count')
          .where('d.clinicaId IN (:...ids)', { ids })
          .groupBy('d.clinicaId')
          .getRawMany<{ clinicaId: string; count: string }>()
      : [];
    const countMap = new Map(counts.map((r) => [r.clinicaId, Number(r.count)]));
    const data = clinicas.map((c) => ({
      ...c,
      doctorCount: countMap.get(c.id) ?? 0,
    }));
    return paginatedResult(data, total, currentPage, currentSize);
  }

  async findOne(id: string): Promise<ClinicaDetail> {
    const clinica = await this.clinicaRepo.findOneBy({ id });
    if (!clinica) throw new NotFoundException(`Clínica ${id} no encontrada`);

    const doctores = await this.doctorRepo
      .createQueryBuilder('d')
      .select(['d.id', 'd.clinicaId', 'd.nombres', 'd.apellidos', 'd.correo'])
      .where('d.clinicaId = :id', { id })
      .getMany();

    return {
      ...clinica,
      doctores: doctores.map((d) => ({
        id: d.id,
        nombres: d.nombres,
        apellidos: d.apellidos,
        correo: d.correo,
        clinicaId: d.clinicaId,
      })),
    };
  }

  async create(
    dto: CreateClinicaDto,
  ): Promise<Clinica & { envioCorreo: EnvioCorreo }> {
    const rolClinica = await this.rolRepo.findOneBy({ nombre: 'clinica' });
    if (!rolClinica) {
      throw new BadRequestException("Rol 'clinica' no encontrado");
    }

    const hash = cedulaHash(dto.adminCedula);
    const exists = await this.usuarioRepo
      .createQueryBuilder('u')
      .where('lower(u.correo) = :correo', { correo: dto.correo.toLowerCase() })
      .orWhere('u.cedulaHash = :hash', { hash })
      .getExists();

    if (exists) {
      throw new ConflictException('El correo o la cédula del administrador ya está en uso');
    }

    const rawPassword = generatePassword();
    const passwordHash = await this.passwordService.hash(rawPassword);

    const clinica = await this.dataSource.transaction(async (manager) => {
      const created = await manager.save(
        manager.create(Clinica, {
          nombre: dto.nombre,
          direccion: dto.direccion ?? null,
          correo: dto.correo,
          // DB default is true, but TypeORM does not read defaults back.
          activo: true,
        }),
      );

      await manager.save(
        manager.create(Usuario, {
          cedula: dto.adminCedula,
          nombres: dto.adminNombres,
          apellidos: dto.adminApellidos,
          correo: dto.correo,
          passwordHash,
          rolId: rolClinica.id,
          clinicaId: created.id,
          activo: true,
        }),
      );

      return created;
    });

    const envio = await this.mailerAuth.sendWelcome(
      dto.correo,
      `${dto.adminNombres} ${dto.adminApellidos}`,
      dto.correo,
      rawPassword,
    );
    const { sent, error } = envio;
    if (!sent) {
      this.logger.warn(
        `Welcome email not sent for new clinic ${clinica.id}: ${error ?? 'unknown'}`,
      );
    }

    // Assign onto the entity (not a spread) so serialization stays unchanged.
    return Object.assign(clinica, { envioCorreo: toEnvioCorreo(envio) });
  }

  async update(id: string, dto: UpdateClinicaDto): Promise<Clinica> {
    const clinica = await this.clinicaRepo.findOneBy({ id });
    if (!clinica) throw new NotFoundException(`Clínica ${id} no encontrada`);
    if (dto.nombre !== undefined) clinica.nombre = dto.nombre;
    if ('direccion' in dto) clinica.direccion = dto.direccion ?? null;
    if ('correo' in dto) clinica.correo = dto.correo ?? null;
    return this.clinicaRepo.save(clinica);
  }

  /**
   * Hard-deletes the clinic in one transaction — but only when it has no
   * doctors and no cuentas de cobro; otherwise it is a clear conflict, never
   * a silent "success" that leaves the record behind (the old soft-disable
   * returned 204 while the clinic stayed in the listing).
   * Users linked by `clinica_id` (the auto-created clinic account included)
   * are detached and deactivated instead of deleted: `usuario` is referenced
   * with RESTRICT by historial/sesiones, so deleting the row would fail;
   * detaching keeps the audit trail and always unblocks the clinic delete.
   */
  async remove(id: string): Promise<void> {
    const clinica = await this.clinicaRepo.findOneBy({ id });
    if (!clinica) throw new NotFoundException(`Clínica ${id} no encontrada`);

    await this.dataSource.transaction(async (manager) => {
      const doctores = await manager.count(Doctor, { where: { clinicaId: id } });
      if (doctores > 0) {
        throw new ConflictException(
          'No se puede eliminar la clínica porque tiene doctores asociados.',
        );
      }
      const cuentas = await manager.count(CuentaCobro, { where: { clinicaId: id } });
      if (cuentas > 0) {
        throw new ConflictException(
          'No se puede eliminar la clínica porque tiene cuentas de cobro asociadas.',
        );
      }

      const usuarios = await manager.find(Usuario, { where: { clinicaId: id } });
      if (
        clinica.usuarioBotId &&
        usuarios.some((u) => u.id === clinica.usuarioBotId)
      ) {
        await manager.update(Clinica, { id }, { usuarioBotId: null });
      }
      for (const usuario of usuarios) {
        await manager.update(Usuario, { id: usuario.id }, { clinicaId: null, activo: false });
      }

      const resultado = await manager.delete(Clinica, id);
      if (!resultado.affected) {
        throw new ConflictException('La clínica no pudo eliminarse.');
      }
    });
  }
}
