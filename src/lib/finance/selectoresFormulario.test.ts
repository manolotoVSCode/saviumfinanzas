import { describe, it, expect } from 'vitest';
import type { Account, Category } from '@/types/finance';
import { agruparCategorias, categoriasFrecuentes, ordenarCuentasPorUso } from './selectoresFormulario';

const cuenta = (id: string, nombre: string) => ({ id, nombre, divisa: 'MXN', tipo: 'Banco', saldoInicial: 0, saldoActual: 0 }) as Account;
const cat = (id: string, categoria: string, subcategoria: string) => ({ id, categoria, subcategoria, tipo: 'Gastos' }) as Category;
const dia = (d: string) => new Date(`${d}T12:00:00`);

describe('ordenarCuentasPorUso', () => {
  it('pone primero la cuenta con más movimientos y desempata por nombre', () => {
    const cuentas = [cuenta('a', 'Banorte'), cuenta('b', 'Amex'), cuenta('c', 'BBVA'), cuenta('d', 'Efectivo')];
    const movs = [{ cuentaId: 'c' }, { cuentaId: 'c' }, { cuentaId: 'a' }, { cuentaId: 'd' }, { cuentaId: 'c' }];
    expect(ordenarCuentasPorUso(cuentas, movs).map(c => c.id)).toEqual(['c', 'a', 'd', 'b']);
  });

  it('no cambia el arreglo original', () => {
    const cuentas = [cuenta('a', 'B'), cuenta('b', 'A')];
    ordenarCuentasPorUso(cuentas, []);
    expect(cuentas.map(c => c.id)).toEqual(['a', 'b']);
  });
});

describe('categoriasFrecuentes', () => {
  const hoy = dia('2026-12-04');
  const permitidos = new Set(['x', 'y', 'z', 'w']);

  it('ordena por número de usos y, a igual número, por el uso más reciente', () => {
    const movs = [
      { subcategoriaId: 'x', fecha: dia('2026-11-01') },
      { subcategoriaId: 'y', fecha: dia('2026-11-20') },
      { subcategoriaId: 'z', fecha: dia('2026-12-01') },
      { subcategoriaId: 'z', fecha: dia('2026-10-01') },
    ];
    expect(categoriasFrecuentes(movs, permitidos, hoy)).toEqual(['z', 'y', 'x']);
  });

  it('ignora lo anterior a 90 días, lo futuro y las categorías de otro tipo', () => {
    const movs = [
      { subcategoriaId: 'x', fecha: dia('2026-08-01') },
      { subcategoriaId: 'y', fecha: dia('2027-01-01') },
      { subcategoriaId: 'otra', fecha: dia('2026-12-01') },
      { subcategoriaId: 'w', fecha: dia('2026-12-02') },
    ];
    expect(categoriasFrecuentes(movs, permitidos, hoy)).toEqual(['w']);
  });

  it('respeta el límite', () => {
    const movs = ['x', 'y', 'z', 'w'].map(id => ({ subcategoriaId: id, fecha: dia('2026-12-01') }));
    expect(categoriasFrecuentes(movs, permitidos, hoy, 2)).toHaveLength(2);
  });
});

describe('agruparCategorias', () => {
  it('agrupa por categoría con grupos y subcategorías en orden alfabético', () => {
    const grupos = agruparCategorias([
      cat('1', 'Transporte', 'Gasolina'),
      cat('2', 'Casa', 'Luz'),
      cat('3', 'Transporte', 'Casetas'),
      cat('4', 'Casa', 'Agua'),
    ]);
    expect(grupos.map(g => g.categoria)).toEqual(['Casa', 'Transporte']);
    expect(grupos[0].subcategorias.map(c => c.subcategoria)).toEqual(['Agua', 'Luz']);
    expect(grupos[1].subcategorias.map(c => c.subcategoria)).toEqual(['Casetas', 'Gasolina']);
  });
});
