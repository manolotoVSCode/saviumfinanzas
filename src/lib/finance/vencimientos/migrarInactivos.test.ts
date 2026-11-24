import { describe, expect, it, vi } from 'vitest';
import { migrarInactivos } from './migrarInactivos';

const dep = (over: Partial<Parameters<typeof migrarInactivos>[0]> = {}) => ({
  soloLectura: false, leer: () => JSON.stringify(['a', 'b']), guardar: vi.fn(async () => {}), limpiar: vi.fn(), ...over,
});

describe('migrarInactivos', () => {
  it('sube lo guardado y limpia', async () => {
    const d = dep();
    expect(await migrarInactivos(d)).toBe(true);
    expect(d.guardar).toHaveBeenCalledWith(['a', 'b']);
    expect(d.limpiar).toHaveBeenCalledOnce();
  });
  it('sin repetidos ni valores que no sean texto', async () => {
    const d = dep({ leer: () => JSON.stringify(['a', 'a', 3, null, '']) });
    await migrarInactivos(d);
    expect(d.guardar).toHaveBeenCalledWith(['a']);
  });
  it('si guardar falla no limpia', async () => {
    const d = dep({ guardar: vi.fn(async () => { throw new Error('red'); }) });
    expect(await migrarInactivos(d)).toBe(false);
    expect(d.limpiar).not.toHaveBeenCalled();
  });
  it.each([['corrupto', () => '{no'], ['no es lista', () => '{}'], ['vacío', () => null], ['inaccesible', () => { throw new Error('SecurityError'); }]])('%s: no lanza, ni guarda, ni limpia', async (_n, leer) => {
    const d = dep({ leer: leer as () => string | null });
    expect(await migrarInactivos(d)).toBe(false);
    expect(d.guardar).not.toHaveBeenCalled();
    expect(d.limpiar).not.toHaveBeenCalled();
  });
  it('si limpiar falla, lo subido vale igual', async () => {
    expect(await migrarInactivos(dep({ limpiar: () => { throw new Error('x'); } }))).toBe(true);
  });
  it('la lectora no migra', async () => {
    const d = dep({ soloLectura: true });
    expect(await migrarInactivos(d)).toBe(false);
    expect(d.guardar).not.toHaveBeenCalled();
  });
});
