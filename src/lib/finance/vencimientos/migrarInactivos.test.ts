import { describe, expect, it, vi } from 'vitest';
import { migrarInactivos } from './migrarInactivos';

const dep = (over: Partial<Parameters<typeof migrarInactivos>[0]> = {}) => ({
  soloLectura: false, categorias: vi.fn(async () => new Set(['cat1', 'cat-2'])), leer: () => JSON.stringify(['cat1-a', 'cat-2-b']), guardar: vi.fn(async () => {}), limpiar: vi.fn(), ...over,
});

describe('migrarInactivos', () => {
  it('sube lo guardado y limpia', async () => {
    const d = dep();
    expect(await migrarInactivos(d)).toBe(true);
    expect(d.guardar).toHaveBeenCalledWith(['cat1-a', 'cat-2-b']);
    expect(d.limpiar).toHaveBeenCalledWith([]);
  });
  it('sin repetidos ni valores que no sean texto', async () => {
    const d = dep({ leer: () => JSON.stringify(['cat1-a', 'cat1-a', 3, null, '']) });
    await migrarInactivos(d);
    expect(d.guardar).toHaveBeenCalledWith(['cat1-a']);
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
  it('lo de otra cuenta no se sube ni se borra', async () => {
    const d = dep({ leer: () => JSON.stringify(['cat1-a', 'ajena-x', 'cat1']) });
    expect(await migrarInactivos(d)).toBe(true);
    expect(d.guardar).toHaveBeenCalledWith(['cat1-a']);
    expect(d.limpiar).toHaveBeenCalledWith(['ajena-x', 'cat1']);
  });
  it('si todo es de otra cuenta no hace nada', async () => {
    const d = dep({ leer: () => JSON.stringify(['ajena-x']) });
    expect(await migrarInactivos(d)).toBe(false);
    expect(d.limpiar).not.toHaveBeenCalled();
  });
  it('si no se saben las categorías no toca nada', async () => {
    const d = dep({ categorias: vi.fn(async () => { throw new Error('red'); }) });
    expect(await migrarInactivos(d)).toBe(false);
    expect(d.limpiar).not.toHaveBeenCalled();
  });
});
