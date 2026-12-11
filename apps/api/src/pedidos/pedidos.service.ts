import { aplicarBusquedaOrdenes } from './orden-busqueda.js';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { EntityManager, FindOptionsWhere, Repository } from 'typeorm';
import { DataSource, In } from 'typeorm';
import {
  normalizePagination,
  paginatedResult,
  type PaginatedResult,
} from '../common/pagination.js';
import { orderByWhitelist, type SortOrder } from '../common/list-query.js';
import { ESTADOS_POR_GRUPO, ORDEN_ORDER_COLUMNS } from './orden-grupo.js';
import type { OrdenGroup } from './dto/list-ordenes-query.dto.js';
import { EstadoOrden } from '../catalogo/estado-orden.entity.js';
import { Servicio } from '../catalogo/servicio.entity.js';
import { PacienteDoctor } from '../pacientes/paciente-doctor.entity.js';
import { Paciente } from '../pacientes/paciente.entity.js';
import { PacientesService } from '../pacientes/pacientes.service.js';
import { Doctor } from '../usuarios/doctor.entity.js';
import { DetalleOrden } from './detalle-orden.entity.js';
import { HistorialEstadoOrden } from './historial-estado-orden.entity.js';
import { Orden } from './orden.entity.js';
import { PedidosEventosService } from './pedidos-eventos.service.js';
import type { CreateDetalleOrdenDto, CreateOrdenDto } from './dto/create-orden.dto.js';
import type { UpdateOrdenDto } from './dto/update-orden.dto.js';
import { diaBogota, parseFechaEntrega } from './fecha-entrega.js';
import { veredictoEdicion } from './ventana-edicion.js';

@Injectable()
export class PedidosService {
  constructor(
    @InjectRepository(Orden)
    private readonly ordenRepo: Repository<Orden>,
    @InjectRepository(HistorialEstadoOrden)
    private readonly historialRepo: Repository<HistorialEstadoOrden>,
    @InjectRepository(EstadoOrden)
    private readonly estadoRepo: Repository<EstadoOrden>,
    @InjectRepository(Doctor)
    private readonly doctorRepo: Repository<Doctor>,
    @InjectRepository(PacienteDoctor)
    private readonly pacienteDoctorRepo: Repository<PacienteDoctor>,
    private readonly dataSource: DataSource,
    private readonly pacientesService: PacientesService,
    private readonly eventos: PedidosEventosService,
  ) {}

  async findAll(filters?: {
    estadoId?: number;
    urgente?: boolean;
    grupo?: OrdenGroup;
    q?: string;
    page?: string | number;
    size?: string | number;
    sort?: string;
    order?: SortOrder;
  }): Promise<PaginatedResult<Orden>> {
    // The patient part of the search: ids from the blind index, then SQL.
    const pacienteIds = await this.pacientesService.buscarIds(filters?.q);
    const { page, size, skip } = normalizePagination(filters?.page, filters?.size);
    const qb = this.ordenRepo
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.estado', 'estado')
      .leftJoinAndSelect('o.asignacion', 'asignacion')
      .leftJoinAndSelect('asignacion.doctor', 'doctor')
      .leftJoinAndSelect('asignacion.paciente', 'paciente');
    // Filters run in SQL, before paginating: `total` counts the filtered set.
    qb.orderBy(
      orderByWhitelist(
        ORDEN_ORDER_COLUMNS,
        'o.id',
        { sort: filters?.sort, order: filters?.order },
        'creada',
        'DESC',
      ),
    );
    if (filters?.estadoId !== undefined) {
      qb.andWhere('o.estadoId = :estadoId', { estadoId: String(filters.estadoId) });
    }
    if (filters?.grupo !== undefined) {
      qb.andWhere('estado.codigo IN (:...codigos)', {
        codigos: ESTADOS_POR_GRUPO[filters.grupo],
      });
    }
    if (filters?.urgente !== undefined) {
      qb.andWhere('o.urgente = :urgente', { urgente: filters.urgente });
    }
    aplicarBusquedaOrdenes(qb, filters?.q, pacienteIds, { conEstado: false });

    const total = await qb.getCount();
    if (skip >= total) {
      return paginatedResult([], total, page, size);
    }
    const data = await qb.skip(skip).take(size).getMany();
    return paginatedResult(data, total, page, size);
  }

  /** Returns the order with full nested relations needed by the detail view. */
  async findOne(id: string): Promise<Orden | null> {
    return this.ordenRepo.findOne({
      where: { id },
      relations: {
        estado: true,
        asignacion: { doctor: true, paciente: true },
        detalles: true,
        historial: { estadoAnterior: true, estadoNuevo: true, usuario: true },
      },
      order: { historial: { fechaCambio: 'ASC' } },
    });
  }

  /**
   * Returns a map of { estadoCodigo: count } for every state that has at
   * least one order, plus a count of zero for states with no orders.
   */
  async getStats(): Promise<Record<string, number>> {
    const rows = await this.ordenRepo
      .createQueryBuilder('orden')
      .innerJoin('orden.estado', 'estado')
      .select('estado.codigo', 'codigo')
      .addSelect('COUNT(orden.id)::int', 'total')
      .groupBy('estado.codigo')
      .getRawMany<{ codigo: string; total: number }>();

    return Object.fromEntries(rows.map(({ codigo, total }) => [codigo, total]));
  }

  /** Returns all `estado_orden` rows ordered by their display position. */
  listEstados(): Promise<EstadoOrden[]> {
    return this.estadoRepo.find({ order: { posicion: 'ASC' } });
  }

  /** Returns all active doctors (standalone entity). */
  async listDoctores(): Promise<
    { id: string; nombres: string; apellidos: string; correo: string | null }[]
  > {
    const doctors = await this.doctorRepo.find({
      where: { activo: true },
      order: { apellidos: 'ASC', nombres: 'ASC' },
    });
    return doctors.map((d) => ({
      id: d.id,
      nombres: d.nombres,
      apellidos: d.apellidos,
      correo: d.correo,
    }));
  }

  /** Returns patients assigned to a given doctor. */
  async listPacientesPorDoctor(
    doctorId: string,
  ): Promise<{ id: string; nombre: string }[]> {
    const rows = await this.pacienteDoctorRepo.find({
      where: { doctorId },
      relations: { paciente: true },
      order: { paciente: { nombre: 'ASC' } },
    });
    return rows.map((r) => ({
      id: r.pacienteId,
      nombre: r.paciente.nombre,
    }));
  }

  /**
   * Resolves each requested line to what gets stored. The free-text
   * `servicio` is ALWAYS persisted verbatim (client requirement): the
   * optional `servicioId` only enables a server-side price snapshot — never
   * an overwrite, never a 400. The snapshot is taken only when the catalog
   * service exists, is active, and its canonical name matches (normalized:
   * lowercase, no diacritics, collapsed spaces) the full text or any
   * `;`-separated segment of it; in every other case `precioUnitario` stays
   * `null` (legacy) and the order saves anyway. `cantidad` always comes
   * from the DTO, never from `dientes`.
   */
  private async resolverDetalles(
    manager: EntityManager,
    detalles: CreateDetalleOrdenDto[],
  ): Promise<
    Array<{
      servicio: string;
      cantidad: number;
      dientes: number[];
      colorDiente: string;
      observaciones: string | null;
      precioUnitario: string | null;
    }>
  > {
    const snapshots = [];
    for (const d of detalles) {
      const numeros = new Set(d.dientes);
      if (numeros.size !== d.dientes.length) {
        throw new BadRequestException(
          `El trabajo "${d.servicio}" tiene dientes repetidos.`,
        );
      }
      let precioUnitario: string | null = null;
      if (d.servicioId !== undefined) {
        const catalogo = await manager.findOne(Servicio, {
          where: { id: d.servicioId },
        });
        if (catalogo?.activo) {
          const canonico = this.normalizarNombre(catalogo.nombre);
          const coincide = d.servicio
            .split(';')
            .some((segmento) => this.normalizarNombre(segmento) === canonico);
          if (coincide) precioUnitario = catalogo.precio;
        }
      }
      snapshots.push({
        servicio: d.servicio,
        cantidad: d.cantidad,
        dientes: [...d.dientes],
        colorDiente: d.colorDiente,
        observaciones: d.observaciones ?? null,
        precioUnitario,
      });
    }
    return snapshots;
  }

  /** Normalized comparison key: lowercase, no diacritics, collapsed spaces. */
  private normalizarNombre(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** Order total from the priced lines, in cents to avoid float drift. */
  private valorDesdeDetalles(
    snapshots: Array<{ cantidad: number; precioUnitario: string | null }>,
  ): string {
    const centavos = snapshots.reduce(
      (total, s) =>
        total + (s.precioUnitario ? Math.round(Number(s.precioUnitario) * 100) * s.cantidad : 0),
      0,
    );
    return (centavos / 100).toFixed(2);
  }

  /**
   * Creates a new order inside a single transaction.
   * Validates doctor–patient assignment, active services, and seeds history.
   * Accepts either pacienteId (existing) or pacienteCedula+pacienteNombre
   * (inline patient lookup/creation).
   */
  async create(dto: CreateOrdenDto, usuarioId: string): Promise<Orden> {
    // Resolve pacienteId before entering the transaction so that
    // PacientesService uses its own connection context.
    let resolvedPacienteId: string;

    if (dto.pacienteId !== undefined) {
      resolvedPacienteId = String(dto.pacienteId);
    } else if (dto.pacienteCedula && dto.pacienteNombre) {
      const p = await this.pacientesService.findOrCreate(
        dto.pacienteCedula,
        dto.pacienteNombre,
      );
      resolvedPacienteId = p.id;
    } else {
      throw new BadRequestException(
        'Proporciona pacienteId o (pacienteCedula + pacienteNombre).',
      );
    }

    const result = await this.dataSource.transaction(async (manager) => {
      // 1. A patient may be treated by doctors of different clinics, so the
      //    doctor↔patient link is created on demand instead of being required.
      const paciente = await manager.findOne(Paciente, {
        where: { id: resolvedPacienteId },
      });
      if (!paciente) {
        throw new BadRequestException(
          `Paciente ${resolvedPacienteId} no encontrado.`,
        );
      }
      const asignacion = await manager.findOne(PacienteDoctor, {
        where: { doctorId: dto.doctorId, pacienteId: resolvedPacienteId },
        withDeleted: true,
      });
      if (!asignacion) {
        const link = manager.create(PacienteDoctor, {
          pacienteId: resolvedPacienteId,
          doctorId: dto.doctorId,
        });
        await manager.save(PacienteDoctor, link);
      } else if (asignacion.eliminadoEn) {
        await manager.restore(PacienteDoctor, {
          doctorId: dto.doctorId,
          pacienteId: resolvedPacienteId,
        });
      }

      // 2. Load the initial state.
      const estadoCreada = await manager.findOne(EstadoOrden, {
        where: { codigo: 'creada' },
      });
      if (!estadoCreada) {
        throw new BadRequestException(
          'Estado inicial "creada" no encontrado.',
        );
      }

      // 3. Snapshot the work lines; catalog lines carry the server-side
      //    price snapshot, legacy lines keep `precioUnitario: null`.
      const snapshots = await this.resolverDetalles(manager, dto.detalles);

      // 4. Insert Orden.
      const orden = manager.create(Orden, {
        doctorId: dto.doctorId,
        pacienteId: resolvedPacienteId,
        estadoId: estadoCreada.id,
        valor: this.valorDesdeDetalles(snapshots),
        urgente: dto.urgente ?? false,
        fechaEntrega: parseFechaEntrega(dto.fechaEntrega),
      });
      const savedOrden = await manager.save(Orden, orden);

      // 5. Insert DetalleOrden rows.
      for (const snap of snapshots) {
        const detalle = manager.create(DetalleOrden, {
          ordenId: savedOrden.id,
          servicio: snap.servicio,
          cantidad: snap.cantidad,
          dientes: snap.dientes,
          colorDiente: snap.colorDiente,
          observaciones: snap.observaciones,
          precioUnitario: snap.precioUnitario,
        });
        await manager.save(DetalleOrden, detalle);
      }

      // 6. Seed first HistorialEstadoOrden entry.
      const histEntry = manager.create(HistorialEstadoOrden, {
        ordenId: savedOrden.id,
        estadoAnteriorId: null,
        estadoNuevoId: estadoCreada.id,
        usuarioId,
        observaciones: null,
      });
      await manager.save(HistorialEstadoOrden, histEntry);

      // 7. Return with full relations.
      const result = await manager.findOne(Orden, {
        where: { id: savedOrden.id },
        relations: {
          estado: true,
          asignacion: { doctor: true, paciente: true },
          detalles: true,
          historial: { estadoAnterior: true, estadoNuevo: true, usuario: true },
        },
      });
      if (!result) throw new NotFoundException('Orden no encontrada tras creación.');
      return result;
    });

    const doctor = await this.doctorRepo.findOne({ where: { id: result.doctorId } });
    this.eventos.emitir('creada', String(result.id), doctor?.clinicaId);
    return result;
  }

  /** Resolves the DB id of an estado_orden by its codigo. */
  async getEstadoIdByCodigo(codigo: string): Promise<string | null> {
    const estado = await this.estadoRepo.findOne({ where: { codigo } });
    return estado ? estado.id : null;
  }

  /**
   * Transitions an order to a new state and appends a history record.
   * Runs inside a single transaction.
   */
  async cambiarEstado(
    id: string,
    estadoId: string,
    usuarioId: string,
    observaciones?: string,
  ): Promise<Orden> {
    const result = await this.dataSource.transaction(async (manager) => {
      const orden = await manager.findOne(Orden, {
        where: { id },
        relations: { estado: true },
      });
      if (!orden) throw new NotFoundException('Orden no encontrada.');
      // Los estados marcados como finales no admiten salida.
      if (orden.estado?.esFinal) {
        throw new ForbiddenException(
          `No se puede cambiar el estado de una orden en estado "${orden.estado.nombre}".`,
        );
      }

      const nuevoEstado = await manager.findOne(EstadoOrden, {
        where: { id: estadoId },
      });
      if (!nuevoEstado) {
        throw new BadRequestException('Estado de orden no válido.');
      }
      // Anular una orden exige el motivo y el flujo de cancelación.
      if (nuevoEstado.codigo === 'cancelada') {
        throw new BadRequestException('Para anular una orden usa la acción de cancelación.');
      }

      const entrada = manager.create(HistorialEstadoOrden, {
        ordenId: orden.id,
        estadoAnteriorId: orden.estadoId,
        estadoNuevoId: nuevoEstado.id,
        usuarioId,
        observaciones: observaciones ?? null,
      });
      await manager.save(HistorialEstadoOrden, entrada);

      orden.estadoId = nuevoEstado.id;
      orden.estado = nuevoEstado;
      await manager.save(Orden, orden);

      return orden;
    });

    // Reload with estado relation for callers (the transaction result only has
    // the state we set, but keep shape consistent).
    const doctor = await this.doctorRepo.findOne({ where: { id: result.doctorId } });
    this.eventos.emitir('estado', String(result.id), doctor?.clinicaId);
    return result;
  }

  /**
   * Última entrada a `en_proceso` de cada orden, que es desde donde se cuenta la
   * ventana de edición (S8). SQL equivalente:
   * `SELECT h.orden_id, h.fecha_cambio FROM historial_estado_orden h
   *  JOIN estado_orden e ON e.id = h.estado_nuevo_id
   *  WHERE h.orden_id IN (...) AND e.codigo = 'en_proceso'
   *  ORDER BY h.fecha_cambio DESC`.
   */
  async entradasEnProceso(
    ordenIds: string[],
    manager?: EntityManager,
  ): Promise<Map<string, Date>> {
    if (ordenIds.length === 0) return new Map();
    const repo = (manager ?? this.ordenRepo.manager).getRepository(
      HistorialEstadoOrden,
    );
    const filas = await repo.find({
      where: { ordenId: In(ordenIds), estadoNuevo: { codigo: 'en_proceso' } },
      relations: { estadoNuevo: true },
      order: { fechaCambio: 'DESC' },
    });
    const entradas = new Map<string, Date>();
    // Viene de lo más nuevo a lo más viejo: la primera fila de cada orden es su
    // última entrada a producción (una orden puede volver a proceso).
    for (const fila of filas) {
      if (!entradas.has(fila.ordenId)) entradas.set(fila.ordenId, fila.fechaCambio);
    }
    return entradas;
  }

  /** Anota el veredicto de la ventana de edición (S8) en cada orden. */
  async anotarEditable(ordenes: Orden[], ahora: Date = new Date()): Promise<Orden[]> {
    const enProceso = await this.entradasEnProceso(
      ordenes.filter((o) => o.estado?.codigo === 'en_proceso').map((o) => o.id),
    );
    for (const orden of ordenes) {
      const veredicto = veredictoEdicion({
        estadoCodigo: orden.estado?.codigo,
        entradaEnProceso: enProceso.get(orden.id) ?? null,
        fechaCreacion: orden.fechaCreacion,
        ahora,
      });
      orden.editable = veredicto.editable;
      orden.editableHasta = veredicto.editableHasta?.toISOString() ?? null;
    }
    return ordenes;
  }

  /**
   * Edita una orden mientras la ventana de edición esté abierta (S8):
   * `creada`, `recibida`, `devuelta_correccion`, y `en_proceso` dentro de las 5
   * horas siguientes a haber entrado a ese estado. `ahora` entra por parámetro
   * para poder probar los bordes de la ventana sin depender del reloj real.
   */
  async update(id: string, dto: UpdateOrdenDto, ahora: Date = new Date()): Promise<Orden> {
    const result = await this.dataSource.transaction(async (manager) => {
      const orden = await manager.findOne(Orden, {
        where: { id },
        relations: { estado: true },
      });
      if (!orden) throw new NotFoundException('Orden no encontrada.');
      const entradaEnProceso =
        orden.estado?.codigo === 'en_proceso'
          ? ((await this.entradasEnProceso([orden.id], manager)).get(orden.id) ?? null)
          : null;
      const veredicto = veredictoEdicion({
        estadoCodigo: orden.estado?.codigo,
        entradaEnProceso,
        fechaCreacion: orden.fechaCreacion,
        ahora,
      });
      if (!veredicto.editable) {
        throw new ForbiddenException(
          `No se puede editar esta orden: ${veredicto.motivo}.`,
        );
      }

      if (dto.urgente !== undefined) {
        orden.urgente = dto.urgente;
      }
      if (dto.fechaEntrega !== undefined) {
        orden.fechaEntrega = parseFechaEntrega(
          dto.fechaEntrega,
          diaBogota(orden.fechaCreacion),
        );
      }

      if (dto.detalles) {
        await manager.softDelete(DetalleOrden, { ordenId: orden.id });
        const snapshots = await this.resolverDetalles(manager, dto.detalles);
        for (const snap of snapshots) {
          const detalle = manager.create(DetalleOrden, {
            ordenId: orden.id,
            servicio: snap.servicio,
            cantidad: snap.cantidad,
            dientes: snap.dientes,
            colorDiente: snap.colorDiente,
            observaciones: snap.observaciones,
            precioUnitario: snap.precioUnitario,
          });
          await manager.save(DetalleOrden, detalle);
        }
        orden.valor = this.valorDesdeDetalles(snapshots);
      }

      await manager.save(Orden, orden);

      const full = await manager.findOne(Orden, {
        where: { id: orden.id },
        relations: {
          estado: true,
          asignacion: { doctor: true, paciente: true },
          detalles: true,
          historial: { estadoAnterior: true, estadoNuevo: true, usuario: true },
        },
      });
      if (!full) throw new NotFoundException('Orden no encontrada tras actualizar.');
      return full;
    });

    const doctor = await this.doctorRepo.findOne({ where: { id: result.doctorId } });
    this.eventos.emitir('actualizada', String(result.id), doctor?.clinicaId);
    return result;
  }

  /** Cancel an order from any non-final state. */
  async cancelar(id: string, usuarioId: string, observaciones?: string): Promise<Orden> {
    const estadoCancelada = await this.estadoRepo.findOne({ where: { codigo: 'cancelada' } });
    if (!estadoCancelada) {
      throw new BadRequestException('Estado cancelada no encontrado.');
    }
    const result = await this.dataSource.transaction(async (manager) => {
      const orden = await manager.findOne(Orden, {
        where: { id },
        relations: { estado: true },
      });
      if (!orden) throw new NotFoundException('Orden no encontrada.');
      if (orden.estado?.esFinal) {
        throw new ForbiddenException(
          `No se puede cancelar una orden en estado "${orden.estado.nombre}".`,
        );
      }

      const entrada = manager.create(HistorialEstadoOrden, {
        ordenId: orden.id,
        estadoAnteriorId: orden.estadoId,
        estadoNuevoId: estadoCancelada.id,
        usuarioId,
        observaciones: observaciones?.trim() || null,
      });
      await manager.save(HistorialEstadoOrden, entrada);

      orden.estadoId = estadoCancelada.id;
      // A populated relation wins over the FK on save: without this TypeORM
      // rewrites estado_id with the previous state and only the history moves.
      orden.estado = estadoCancelada;
      await manager.save(Orden, orden);

      const full = await manager.findOne(Orden, {
        where: { id: orden.id },
        relations: {
          estado: true,
          asignacion: { doctor: true, paciente: true },
          detalles: true,
          historial: { estadoAnterior: true, estadoNuevo: true, usuario: true },
        },
      });
      if (!full) throw new NotFoundException('Orden no encontrada tras cancelar.');
      return full;
    });

    const doctor = await this.doctorRepo.findOne({ where: { id: result.doctorId } });
    this.eventos.emitir('estado', String(result.id), doctor?.clinicaId);
    return result;
  }
}
