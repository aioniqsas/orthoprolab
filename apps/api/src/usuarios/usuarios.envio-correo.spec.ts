import { UsuariosService } from './usuarios.service.js';

function montar(sendWelcome: ReturnType<typeof vi.fn>) {
  const usuario = {
    id: 'u-1',
    nombres: 'Ana',
    apellidos: 'Pérez',
    correo: 'ana@x.co',
    passwordHash: 'old',
  };
  const usuarioRepo = {
    findOneBy: vi.fn().mockResolvedValue(usuario),
    save: vi.fn().mockResolvedValue(usuario),
  };
  const service = new UsuariosService(
    {} as never,
    usuarioRepo as never,
    {} as never,
    { hash: vi.fn().mockResolvedValue('hashed') } as never,
    { sendWelcome } as never,
  );
  return service;
}

describe('UsuariosService.regenerarCredenciales · envioCorreo', () => {
  it('keeps ok:true and reports a queued mail', async () => {
    const service = montar(vi.fn().mockResolvedValue({ sent: true }));
    await expect(service.regenerarCredenciales('u-1')).resolves.toEqual({
      ok: true,
      envioCorreo: { enviado: true },
    });
  });

  it('keeps ok:true but tells the caller the mail was skipped', async () => {
    const service = montar(
      vi.fn().mockResolvedValue({ sent: false, error: 'SMTP not configured' }),
    );
    await expect(service.regenerarCredenciales('u-1')).resolves.toEqual({
      ok: true,
      envioCorreo: { enviado: false, motivo: 'smtp_no_configurado' },
    });
  });
});
