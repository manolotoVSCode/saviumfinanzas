import { useState, useMemo, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Transaction, Account, Category } from '@/types/finance';
import { Plus, Edit, Trash2, Calendar, ArrowUpDown, ArrowUp, ArrowDown, Check, ChevronsUpDown, Copy, HandCoins, SlidersHorizontal, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import { usePendings } from '@/hooks/usePendings';
import { parseFechaLocal, toFechaISO } from '@/lib/finance/fechas';
import { toast } from '@/hooks/use-toast';
import { agruparCategorias, categoriasFrecuentes, ordenarCuentasPorUso } from '@/lib/finance/selectoresFormulario';
import { PERIODOS, enPeriodo, etiquetaPeriodo } from '@/lib/finance/filtrosMovimientos';


interface TransactionsManagerProps {
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  onAddTransaction: (transaction: Omit<Transaction, 'id' | 'monto'>, autoContribution?: { targetAccountId: string; targetAccountType: 'Aportación' | 'Retiro' }) => void;
  onUpdateTransaction: (id: string, updates: Partial<Transaction>, autoContribution?: { targetAccountId: string; targetAccountType: 'Aportación' | 'Retiro' }) => void;
  onDeleteTransaction: (id: string) => void;
  onClearAllTransactions: () => void;
  /** Lectora: solo consulta, sin alta, edición, selección ni acciones en grupo. */
  soloLectura?: boolean;
}

const FILTROS_VACIOS = {
  cuentaId: 'all', mes: 'all', categoriaId: 'all', tipo: 'all', divisa: 'all', comentario: '', minAmount: '', maxAmount: '',
  importadas: 'all', montos: 'all', reembolsos: 'all', tarjetahabiente: 'all',
};

const FORMATO_MONTO = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type SortField = 'fecha' | 'cuenta' | 'categoria' | 'comentario' | 'monto' | 'divisa' | 'tipo';
type SortDirection = 'asc' | 'desc' | null;

export const TransactionsManager = ({
  transactions,
  accounts,
  categories,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onClearAllTransactions,
  soloLectura = false
}: TransactionsManagerProps) => {
  const [isAddingTransaction, setIsAddingTransaction] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const { pendings, addPending } = usePendings();

  const pendingByTxId = useMemo(() => {
    const m = new Map<string, typeof pendings[number]>();
    for (const p of pendings) if (p.transaccion_id) m.set(p.transaccion_id, p);
    return m;
  }, [pendings]);

  // Cuentas por uso, la más usada primero
  const cuentasPorUso = useMemo(() => ordenarCuentasPorUso(accounts, transactions), [accounts, transactions]);

  const handleCreatePendingFromTx = async (tx: Transaction) => {
    const monto = tx.gasto || tx.ingreso || 0;
    if (monto <= 0) return;
    const existing = pendingByTxId.get(tx.id);
    if (existing) {
      toast({ title: 'Ya existe', description: 'Esta transacción ya tiene un pendiente vinculado.' });
      return;
    }
    const tipo = tx.gasto > 0 ? 'reembolso_gasto' : 'ingreso_esperado';
    await addPending({
      transaccion_id: tx.id,
      tipo,
      monto_esperado: monto,
      divisa: tx.divisa,
      fecha_esperada: toFechaISO(new Date()),
      concepto: tx.comentario || (tipo === 'reembolso_gasto' ? 'Reembolso esperado' : 'Ingreso esperado'),
      notas: null,
    });
  };

  
  // Estados para ordenamiento
  const [sortField, setSortField] = useState<SortField>('fecha');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  
  // Estados para selección múltiple
  const [selectedTransactions, setSelectedTransactions] = useState<Set<string>>(new Set());
  const [isEditingBulk, setIsEditingBulk] = useState(false);
  const [bulkCategoryId, setBulkCategoryId] = useState('');
  const [bulkIsReimbursement, setBulkIsReimbursement] = useState(false);
  const [bulkFilters, setBulkFilters] = useState({
    tipo: 'all',
    busqueda: ''
  });
  
  // Estados para cambio de mes masivo
  const [isEditingBulkDate, setIsEditingBulkDate] = useState(false);
  const [bulkDate, setBulkDate] = useState('');
  
  // Estados para duplicar transacciones
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [duplicateDate, setDuplicateDate] = useState('');
  // Comentario de cada copia, por id del movimiento original
  const [duplicateComments, setDuplicateComments] = useState<Record<string, string>>({});
  const [duplicateChangeDate, setDuplicateChangeDate] = useState(false);
  const [duplicateChangeComment, setDuplicateChangeComment] = useState(false);
  
  // Estado para el filtro de categorías con búsqueda
  const [categoryFilterOpen, setCategoryFilterOpen] = useState(false);
  const [accountFilterOpen, setAccountFilterOpen] = useState(false);
  
  // Estado para el selector de categorías en el formulario
  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  
  // Estado para el selector de cuentas en el formulario
  const [accountFormOpen, setAccountFormOpen] = useState(false);
  const [envioIncompleto, setEnvioIncompleto] = useState(false);
  
  // Estado para el selector de categorías en cambio masivo
  const [bulkCategoryOpen, setBulkCategoryOpen] = useState(false);
  
  // Filtros
  const [filters, setFilters] = useState(() => {
    const base = { ...FILTROS_VACIOS };
    try {
      const stored = localStorage.getItem('transactions_filters_v2');
      // «Tipo de monto» desapareció: lo cubre el filtro de tipo
      if (stored) return { ...base, ...JSON.parse(stored), montos: 'all' };
    } catch (e) {
      // ignore parsing errors
    }
    return base;
  });
  const [masFiltros, setMasFiltros] = useState(false);
  const [porPagina, setPorPagina] = useState<number>(() => {
    try {
      const n = Number(localStorage.getItem('transactions_por_pagina') ?? 50);
      return [0, 25, 50, 100, 250].includes(n) ? n : 50;
    } catch {
      return 50;
    }
  });
  const [pagina, setPagina] = useState(1);

  // Filtro: solo cuentas con movimientos y sin archivar (salvo la que está filtrada)
  const usadas = useMemo(() => new Set(transactions.map(t => t.cuentaId)), [transactions]);
  const cuentasFiltro = cuentasPorUso.filter(a => usadas.has(a.id) && (!a.archivada || a.id === filters.cuentaId));

  // Filtro de categoría: frecuentes, grupos alfabéticos y las archivadas aparte (sirven para mirar el historial)
  const [busquedaFiltroCategoria, setBusquedaFiltroCategoria] = useState('');
  const esSinAsignar = (c: Category) => c.categoria.trim().toLowerCase() === 'sin asignar' && c.subcategoria.trim().toLowerCase() === 'sin asignar';
  const { gruposFiltro, archivadasFiltro, frecuentesFiltro } = useMemo(() => {
    const normales = categories.filter(c => !esSinAsignar(c));
    const activas = normales.filter(c => !c.archivada);
    const porId = new Map(activas.map(c => [c.id, c]));
    return {
      gruposFiltro: agruparCategorias(activas),
      archivadasFiltro: agruparCategorias(normales.filter(c => c.archivada)).flatMap(g => g.subcategorias),
      frecuentesFiltro: categoriasFrecuentes(transactions, new Set(porId.keys()), new Date())
        .map(id => porId.get(id)).filter((c): c is Category => !!c),
    };
  }, [categories, transactions]);
  const elegirCategoriaFiltro = (id: string) => {
    setFilters(prev => ({ ...prev, categoriaId: id }));
    setCategoryFilterOpen(false);
    setBusquedaFiltroCategoria('');
  };
  const categoriaFiltrada = categories.find(c => c.id === filters.categoriaId);
  const nombreCategoriaFiltro = filters.categoriaId === 'all' ? 'Todas las categorías'
    : filters.categoriaId === 'sin-asignar' ? 'SIN ASIGNAR'
    : categoriaFiltrada ? `${categoriaFiltrada.categoria} - ${categoriaFiltrada.subcategoria}` : 'Todas las categorías';

  // Filtros activos como etiquetas, para que un filtro guardado no esconda movimientos sin que se note
  const quitar = (cambios: Partial<typeof FILTROS_VACIOS>) => () => setFilters(prev => ({ ...prev, ...cambios }));
  const filtrosActivos: { clave: string; texto: string; quitar: () => void; oculto?: boolean }[] = [];
  if (filters.comentario.trim().length >= 2) filtrosActivos.push({ clave: 'comentario', texto: `«${filters.comentario.trim()}»`, quitar: quitar({ comentario: '' }) });
  if (filters.cuentaId !== 'all') filtrosActivos.push({ clave: 'cuenta', texto: accounts.find(a => a.id === filters.cuentaId)?.nombre ?? 'Cuenta', quitar: quitar({ cuentaId: 'all', tarjetahabiente: 'all' }) });
  if (filters.mes !== 'all') filtrosActivos.push({ clave: 'mes', texto: etiquetaPeriodo(filters.mes), quitar: quitar({ mes: 'all' }) });
  if (filters.categoriaId !== 'all') filtrosActivos.push({ clave: 'categoria', texto: nombreCategoriaFiltro, quitar: quitar({ categoriaId: 'all' }) });
  if (filters.tarjetahabiente !== 'all') filtrosActivos.push({ clave: 'tarjetahabiente', texto: filters.tarjetahabiente, quitar: quitar({ tarjetahabiente: 'all' }), oculto: true });
  if (filters.tipo !== 'all') filtrosActivos.push({ clave: 'tipo', texto: filters.tipo, quitar: quitar({ tipo: 'all' }), oculto: true });
  if (filters.minAmount || filters.maxAmount) {
    const texto = filters.minAmount && filters.maxAmount ? `Monto ${filters.minAmount}–${filters.maxAmount}`
      : filters.minAmount ? `Monto desde ${filters.minAmount}` : `Monto hasta ${filters.maxAmount}`;
    filtrosActivos.push({ clave: 'monto', texto, quitar: quitar({ minAmount: '', maxAmount: '' }), oculto: true });
  }
  if (filters.divisa !== 'all') filtrosActivos.push({ clave: 'divisa', texto: filters.divisa, quitar: quitar({ divisa: 'all' }), oculto: true });
  if (filters.importadas !== 'all') filtrosActivos.push({ clave: 'importadas', texto: filters.importadas === 'hoy' ? 'Importadas hoy' : 'Importadas antes de hoy', quitar: quitar({ importadas: 'all' }), oculto: true });
  if (filters.reembolsos !== 'all') filtrosActivos.push({ clave: 'reembolsos', texto: filters.reembolsos === 'solo' ? 'Solo reembolsos' : 'Sin reembolsos', quitar: quitar({ reembolsos: 'all' }), oculto: true });
  const filtrosOcultosActivos = filtrosActivos.filter(f => f.oculto).length;

  // Persistir filtros para mantenerlos tras recargas/refetch
  useEffect(() => {
    try {
      localStorage.setItem('transactions_filters_v2', JSON.stringify(filters));
    } catch (e) {
      // ignore storage errors
    }
  }, [filters]);

  const [formData, setFormData] = useState({
    cuentaId: '',
    fecha: toFechaISO(new Date()),
    comentario: '',
    ingreso: 0,
    gasto: 0,
    subcategoriaId: '',
    divisa: 'MXN' as 'MXN' | 'USD' | 'EUR'
  });

  const [autoContribution, setAutoContribution] = useState({
    enabled: false,
    targetAccountId: '',
    targetAccountType: 'Aportación' as 'Aportación' | 'Retiro'
  });

  const [categoryTypeFilter, setCategoryTypeFilter] = useState<string>('all');
  const [busquedaCategoria, setBusquedaCategoria] = useState('');

  // Selector de categorías como en la app iOS: frecuentes de 90 días arriba y luego por categoría
  const categoriasDelTipo = useMemo(
    () => categories.filter(c =>
      (categoryTypeFilter === 'all' || c.tipo === categoryTypeFilter) &&
      // Las archivadas no se ofrecen, salvo la que ya tiene el movimiento que se edita
      (!c.archivada || c.id === formData.subcategoriaId)),
    [categories, categoryTypeFilter, formData.subcategoriaId],
  );
  const gruposCategorias = useMemo(() => agruparCategorias(categoriasDelTipo), [categoriasDelTipo]);
  const frecuentesCategorias = useMemo(() => {
    const porId = new Map(categoriasDelTipo.map(c => [c.id, c]));
    return categoriasFrecuentes(transactions, new Set(porId.keys()), new Date())
      .map(id => porId.get(id))
      .filter((c): c is Category => !!c);
  }, [categoriasDelTipo, transactions]);
  
  // Estado para marcar transacción como reembolso (ingreso asociado a categoría de gasto)
  const [isReimbursement, setIsReimbursement] = useState(false);


  // Aplicar filtros a las transacciones
  // Memo: el filtro y el orden no deben repetirse en cada tecla del formulario.
  const filteredTransactions = useMemo(() => { const hoyFiltro = new Date(); return transactions.filter(transaction => {
    if (filters.cuentaId && filters.cuentaId !== 'all' && transaction.cuentaId !== filters.cuentaId) return false;
    
    // Filtro por transacciones de hoy
    if (filters.importadas && filters.importadas !== 'all') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const createdAt = transaction.created_at;
      const isToday = createdAt && createdAt >= today && createdAt < tomorrow;
      
      if (filters.importadas === 'hoy' && !isToday) return false;
      if (filters.importadas === 'anteriores' && isToday) return false;
    }
    
    // Para filtro de categoría, también incluir transacciones sin categoría válida
    if (filters.categoriaId && filters.categoriaId !== 'all') {
      const category = categories.find(c => c.id === transaction.subcategoriaId);
      const categoryExists = !!category;
      
      if (filters.categoriaId === 'sin-asignar') {
        // Mostrar transacciones sin categoría válida O con categoría "SIN ASIGNAR"
        const isSinAsignarCategory = category && 
          category.categoria.trim().toLowerCase() === 'sin asignar' && 
          category.subcategoria.trim().toLowerCase() === 'sin asignar';
        
        if (!(!categoryExists || isSinAsignarCategory)) return false;
      } else {
        // Filtro por categoría específica
        if (!categoryExists || transaction.subcategoriaId !== filters.categoriaId) return false;
      }
    }
    
    if (filters.tipo && filters.tipo !== 'all' && transaction.tipo !== filters.tipo) return false;
    if (filters.divisa && filters.divisa !== 'all' && transaction.divisa !== filters.divisa) return false;
    if (filters.mes && filters.mes !== 'all' && !enPeriodo(transaction.fecha, filters.mes, hoyFiltro)) return false;
    
    // Filtro por comentario (mínimo 2 caracteres, tolerante: palabras en cualquier orden y sin acentos)
    if (filters.comentario && filters.comentario.trim().length >= 2) {
      const normalize = (s: string) =>
        s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();
      const haystack = normalize(transaction.comentario);
      const terms = normalize(filters.comentario).split(' ').filter(Boolean);
      if (!terms.every(term => haystack.includes(term))) return false;
    }

    
    // Filtro por monto mínimo
    if (filters.minAmount && filters.minAmount !== '') {
      const minAmount = parseFloat(filters.minAmount);
      if (!isNaN(minAmount) && Math.abs(transaction.monto) < minAmount) return false;
    }
    
    // Filtro por monto máximo
    if (filters.maxAmount && filters.maxAmount !== '') {
      const maxAmount = parseFloat(filters.maxAmount);
      if (!isNaN(maxAmount) && Math.abs(transaction.monto) > maxAmount) return false;
    }
    
    // Filtro por montos positivos/negativos
    if (filters.montos && filters.montos !== 'all') {
      if (filters.montos === 'positivos' && transaction.monto < 0) return false;
      if (filters.montos === 'negativos' && transaction.monto >= 0) return false;
    }
    
    // Filtro por reembolsos (ingreso > 0 asociado a categoría tipo 'Gastos')
    if (filters.reembolsos && filters.reembolsos !== 'all') {
      const category = categories.find(c => c.id === transaction.subcategoriaId);
      const isReembolso = transaction.ingreso > 0 && category?.tipo === 'Gastos';
      
      if (filters.reembolsos === 'solo' && !isReembolso) return false;
      if (filters.reembolsos === 'excluir' && isReembolso) return false;
    }
    // Filtro por tarjetahabiente
    if (filters.tarjetahabiente && filters.tarjetahabiente !== 'all') {
      if ((transaction.tarjetahabiente || '') !== filters.tarjetahabiente) return false;
    }
    
    return true;
  }); }, [transactions, filters, categories]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  const resetFilters = () => {
    setFilters({ ...FILTROS_VACIOS });
  };

  const resetForm = () => {
    setEnvioIncompleto(false);
    setFormData({
      cuentaId: '',
      fecha: toFechaISO(new Date()),
      comentario: '',
      ingreso: 0,
      gasto: 0,
      subcategoriaId: '',
      divisa: 'MXN' as 'MXN' | 'USD' | 'EUR'
    });
    setAutoContribution({
      enabled: false,
      targetAccountId: '',
      targetAccountType: 'Aportación'
    });
    setCategoryTypeFilter('all');
    setIsReimbursement(false);
    setEditingTransaction(null);
    // Mantener los filtros para conservar la vista del usuario
  };

  const openNewTransaction = () => {
    setEditingTransaction(null);
    setCategoryTypeFilter('all');
    setIsReimbursement(false);
    setAutoContribution({ enabled: false, targetAccountId: '', targetAccountType: 'Aportación' });
    setFormData({
      cuentaId: '',
      fecha: toFechaISO(new Date()),
      comentario: '',
      ingreso: 0,
      gasto: 0,
      subcategoriaId: '',
      divisa: 'MXN'
    });
    setIsAddingTransaction(true);
  };

  const handleDialogOpenChange = (open: boolean) => {
    setIsAddingTransaction(open);
    if (!open) {
      resetForm();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const faltan = [!formData.cuentaId && 'cuenta', !formData.subcategoriaId && 'categoría'].filter(Boolean);
    if (faltan.length > 0) {
      setEnvioIncompleto(true);
      toast({ title: 'Faltan datos', description: `Selecciona: ${faltan.join(' y ')}.`, variant: 'destructive' });
      return;
    }

    // Validar que si el checkbox está marcado, haya una cuenta destino seleccionada
    if (autoContribution.enabled && !autoContribution.targetAccountId) {
      alert('Debes seleccionar una cuenta destino para la aportación automática');
      return;
    }

    const transactionData = {
      ...formData,
      fecha: parseFechaLocal(formData.fecha)
    };

    if (editingTransaction) {
      const autoContrib = autoContribution.enabled && autoContribution.targetAccountId 
        ? { targetAccountId: autoContribution.targetAccountId, targetAccountType: autoContribution.targetAccountType }
        : undefined;
      onUpdateTransaction(editingTransaction.id, transactionData, autoContrib);
    } else {
      const autoContrib = autoContribution.enabled && autoContribution.targetAccountId 
        ? { targetAccountId: autoContribution.targetAccountId, targetAccountType: autoContribution.targetAccountType }
        : undefined;
      onAddTransaction(transactionData, autoContrib);
    }
    
    // Cerrar el diálogo pero NO resetear los filtros para mantener la vista actual
    setIsAddingTransaction(false);
    resetForm(); // Solo resetear el formulario, no los filtros
  };

  const handleEdit = (transaction: Transaction) => {
    // Verificar si la categoría aún existe
    const categoryExists = categories.some(c => c.id === transaction.subcategoriaId);
    
    setFormData({
      cuentaId: transaction.cuentaId,
      fecha: toFechaISO(transaction.fecha),
      comentario: transaction.comentario,
      ingreso: transaction.ingreso,
      gasto: transaction.gasto,
      subcategoriaId: categoryExists ? transaction.subcategoriaId : '',
      divisa: transaction.divisa || 'MXN'
    });
    
    // Resetear aportación automática al editar
    setAutoContribution({
      enabled: false,
      targetAccountId: '',
      targetAccountType: 'Aportación'
    });
    
    setEditingTransaction(transaction);
    setIsAddingTransaction(true);
  };

  const elegirCategoria = (category: Category) => {
    setFormData(prev => ({
      ...prev,
      subcategoriaId: category.id,
      // Si es reembolso, mantener ingreso y gasto=0
      ingreso: isReimbursement ? prev.ingreso : (category.tipo === 'Ingreso' || category.tipo === 'Aportación' ? prev.ingreso : 0),
      gasto: isReimbursement ? 0 : (category.tipo === 'Gastos' || category.tipo === 'Retiro' ? prev.gasto : 0),
    }));
    setCategoryFormOpen(false);
    setBusquedaCategoria('');
  };

  const getAccountName = (cuentaId: string) => {
    return accounts.find(acc => acc.id === cuentaId)?.nombre || 'Cuenta desconocida';
  };

  const getTypeBadgeVariant = (tipo?: string) => {
    switch (tipo) {
      case 'Ingreso': return 'default';
      case 'Gastos': return 'destructive';
      case 'Aportación': return 'secondary';
      case 'Retiro': return 'outline';
      default: return 'outline';
    }
  };

  // Función para manejar el ordenamiento
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      // Si es el mismo campo, cambiar dirección
      setSortDirection(sortDirection === 'asc' ? 'desc' : sortDirection === 'desc' ? null : 'asc');
    } else {
      // Si es un campo diferente, empezar con ascendente
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Función para obtener el icono de ordenamiento
  const getSortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown className="h-4 w-4" />;
    if (sortDirection === 'asc') return <ArrowUp className="h-4 w-4" />;
    if (sortDirection === 'desc') return <ArrowDown className="h-4 w-4" />;
    return <ArrowUpDown className="h-4 w-4" />;
  };

  // Ordenar transacciones filtradas
  const sortedTransactions = useMemo(() => {
    const getAccountName = (cuentaId: string) => accounts.find(acc => acc.id === cuentaId)?.nombre || 'Cuenta desconocida';
    const sorted = [...filteredTransactions];
    
    if (sortDirection && sortField) {
      sorted.sort((a, b) => {
        let valueA: any;
        let valueB: any;
        
        switch (sortField) {
          case 'fecha':
            valueA = a.fecha.getTime();
            valueB = b.fecha.getTime();
            break;
          case 'cuenta':
            valueA = getAccountName(a.cuentaId).toLowerCase();
            valueB = getAccountName(b.cuentaId).toLowerCase();
            break;
          case 'categoria': {
            const catA = categories.find(c => c.id === a.subcategoriaId);
            const catB = categories.find(c => c.id === b.subcategoriaId);
            valueA = catA ? `${catA.categoria} - ${catA.subcategoria}`.toLowerCase() : 'zzz';
            valueB = catB ? `${catB.categoria} - ${catB.subcategoria}`.toLowerCase() : 'zzz';
            break;
          }
          case 'comentario':
            valueA = a.comentario.toLowerCase();
            valueB = b.comentario.toLowerCase();
            break;
          case 'monto':
            valueA = Math.abs(a.monto);
            valueB = Math.abs(b.monto);
            break;
          case 'divisa':
            valueA = a.divisa || 'MXN';
            valueB = b.divisa || 'MXN';
            break;
          case 'tipo':
            valueA = a.tipo || '';
            valueB = b.tipo || '';
            break;
          default:
            return 0;
        }
        
        if (valueA < valueB) return sortDirection === 'asc' ? -1 : 1;
        if (valueA > valueB) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    } else {
      // Ordenamiento por defecto: fecha descendente
      sorted.sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
    }
    
    return sorted;
  }, [filteredTransactions, sortField, sortDirection, accounts, categories]);

  // Funciones para selección múltiple
  const handleSelectTransaction = (transactionId: string, checked: boolean) => {
    const newSelected = new Set(selectedTransactions);
    if (checked) {
      newSelected.add(transactionId);
    } else {
      newSelected.delete(transactionId);
    }
    setSelectedTransactions(newSelected);
  };

  // «Seleccionar todas» actúa sobre la página visible: nunca toca filas que no se ven
  const handleSelectAll = (checked: boolean) => {
    setSelectedTransactions(prev => {
      const next = new Set(prev);
      for (const t of visibles) { if (checked) next.add(t.id); else next.delete(t.id); }
      return next;
    });
  };

  const handleBulkDelete = async () => {
    for (const transactionId of selectedTransactions) {
      onDeleteTransaction(transactionId);
    }
    setSelectedTransactions(new Set());
  };

  const handleBulkCategoryChange = async () => {
    for (const transactionId of selectedTransactions) {
      const transaction = transactions.find(t => t.id === transactionId);
      if (!transaction) continue;

      const updates: Partial<Transaction> = { subcategoriaId: bulkCategoryId };
      
      // Si es reembolso, convertir el gasto a ingreso
      if (bulkIsReimbursement && transaction.gasto > 0) {
        updates.ingreso = transaction.gasto;
        updates.gasto = 0;
      }
      
      onUpdateTransaction(transactionId, updates);
    }
    setSelectedTransactions(new Set());
    setIsEditingBulk(false);
    setBulkCategoryId('');
    setBulkIsReimbursement(false);
  };

  const handleBulkDateChange = async () => {
    for (const transactionId of selectedTransactions) {
      onUpdateTransaction(transactionId, { fecha: parseFechaLocal(bulkDate) });
    }
    setSelectedTransactions(new Set());
    setIsEditingBulkDate(false);
    setBulkDate('');
  };

  // Lo que se duplica, en el orden de la tabla: la misma lista para los campos, la validación y el guardado
  const seleccionadasDuplicar = sortedTransactions.filter(t => selectedTransactions.has(t.id));
  const handleBulkDuplicate = async () => {
    for (const original of seleccionadasDuplicar) {
      const newTransaction: Omit<Transaction, 'id' | 'monto'> = {
        cuentaId: original.cuentaId,
        fecha: duplicateChangeDate && duplicateDate ? parseFechaLocal(duplicateDate) : original.fecha,
        comentario: duplicateChangeComment && duplicateComments[original.id]?.trim() ? duplicateComments[original.id].trim() : original.comentario,
        ingreso: original.ingreso,
        gasto: original.gasto,
        tipo: original.tipo,
        subcategoriaId: original.subcategoriaId,
        divisa: original.divisa,
      };
      onAddTransaction(newTransaction);
    }
    setSelectedTransactions(new Set());
    setIsDuplicating(false);
    setDuplicateDate('');
    setDuplicateComments({});
    setDuplicateChangeDate(false);
    setDuplicateChangeComment(false);
  };

  // Las filas solo se recalculan cuando cambian sus datos, no con cada tecla del formulario
  // de alta y edición. Los manejadores se leen de un ref para no invalidar el memo.
  const acciones = useRef({ seleccionar: handleSelectTransaction, editar: handleEdit, crearPendiente: handleCreatePendingFromTx, eliminar: onDeleteTransaction });
  acciones.current = { seleccionar: handleSelectTransaction, editar: handleEdit, crearPendiente: handleCreatePendingFromTx, eliminar: onDeleteTransaction };
  const categoriaPorId = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);
  const cuentaPorId = useMemo(() => new Map(accounts.map(a => [a.id, a])), [accounts]);
  // Paginación: 0 = todas
  useEffect(() => { setPagina(1); }, [filters, sortField, sortDirection, porPagina]);
  useEffect(() => { setSelectedTransactions(new Set()); }, [filters]);
  useEffect(() => {
    const existentes = new Set(transactions.map(t => t.id));
    setSelectedTransactions(prev => ([...prev].every(id => existentes.has(id)) ? prev : new Set([...prev].filter(id => existentes.has(id)))));
  }, [transactions]);
  // Un filtro guardado que apunta a una cuenta o categoría borrada vuelve a «Todas»
  useEffect(() => {
    setFilters(prev => {
      const cuentaRota = accounts.length > 0 && prev.cuentaId !== 'all' && !accounts.some(a => a.id === prev.cuentaId);
      const categoriaRota = categories.length > 0 && !['all', 'sin-asignar'].includes(prev.categoriaId) && !categories.some(c => c.id === prev.categoriaId);
      if (!cuentaRota && !categoriaRota) return prev;
      return { ...prev, ...(cuentaRota ? { cuentaId: 'all', tarjetahabiente: 'all' } : {}), ...(categoriaRota ? { categoriaId: 'all' } : {}) };
    });
  }, [accounts, categories]);
  useEffect(() => {
    try { localStorage.setItem('transactions_por_pagina', String(porPagina)); } catch { /* ignore */ }
  }, [porPagina]);
  const totalPaginas = porPagina > 0 ? Math.max(1, Math.ceil(sortedTransactions.length / porPagina)) : 1;
  const paginaActual = Math.min(pagina, totalPaginas);
  const visibles = useMemo(
    () => (porPagina > 0 ? sortedTransactions.slice((paginaActual - 1) * porPagina, paginaActual * porPagina) : sortedTransactions),
    [sortedTransactions, porPagina, paginaActual],
  );

  const filasTabla = useMemo(() => visibles.map((transaction) => (
                <TableRow key={transaction.id}>
                  {!soloLectura && <TableCell>
                    <Checkbox
                      checked={selectedTransactions.has(transaction.id)}
                      onCheckedChange={(checked) => acciones.current.seleccionar(transaction.id, checked as boolean)}
                      aria-label={`Seleccionar transacción ${transaction.comentario}`}
                    />
                  </TableCell>}
                  <TableCell>
                    <div className="flex items-center space-x-2">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span>{transaction.fecha.toLocaleDateString('es-MX')}</span>
                    </div>
                  </TableCell>
                  <TableCell>{cuentaPorId.get(transaction.cuentaId)?.nombre || 'Cuenta desconocida'}</TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      {(() => {
                        const category = categoriaPorId.get(transaction.subcategoriaId);
                        if (category) {
                          return (
                             <>
                               <div className="font-medium">{category.subcategoria}</div>
                               <div className="text-sm text-muted-foreground">{category.categoria}</div>
                             </>
                          );
                        } else {
                          return (
                            <>
                              <div className="font-medium text-destructive">SIN ASIGNAR</div>
                              <div className="text-sm text-muted-foreground">Sin clasificar</div>
                            </>
                          );
                        }
                      })()}
                    </div>
                  </TableCell>
                  <TableCell className="max-w-xs truncate">{transaction.comentario}</TableCell>
                  <TableCell className={transaction.monto >= 0 ? 'text-green-600' : 'text-red-600'}>
                    {FORMATO_MONTO.format(Math.abs(transaction.monto))}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {transaction.divisa || 'MXN'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant={getTypeBadgeVariant(transaction.tipo)}>
                        {transaction.tipo}
                      </Badge>
                      {(() => {
                        const category = categoriaPorId.get(transaction.subcategoriaId);
                        const isReimbursement = transaction.ingreso > 0 && category?.tipo === 'Gastos';
                        if (isReimbursement) {
                          return (
                            <Badge variant="outline" className="bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900 dark:text-amber-200 dark:border-amber-700">
                              Reembolso
                            </Badge>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  </TableCell>
                  {!soloLectura && <TableCell>
                    <div className="flex space-x-2">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => acciones.current.editar(transaction)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      {(transaction.gasto > 0 || transaction.ingreso > 0) && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => acciones.current.crearPendiente(transaction)}
                          title={pendingByTxId.get(transaction.id) ? 'Pendiente ya creado' : 'Crear pendiente de cobro'}
                          disabled={!!pendingByTxId.get(transaction.id)}
                        >
                          <HandCoins className="h-4 w-4" />
                        </Button>
                      )}

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button 
                            variant="destructive" 
                            size="sm"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>¿Eliminar transacción?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Esta acción eliminará permanentemente esta transacción. Esta acción no se puede deshacer.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction 
                              onClick={() => acciones.current.eliminar(transaction.id)}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              Eliminar
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </TableCell>}
                </TableRow>
  )), [visibles, selectedTransactions, categoriaPorId, cuentaPorId, pendingByTxId, soloLectura]);

  return (
    <div className="space-y-6">
      {!soloLectura && <>
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div />
        <div className="flex gap-2">
          <Dialog open={isAddingTransaction} onOpenChange={handleDialogOpenChange}>
            <DialogTrigger asChild>
              <Button onClick={openNewTransaction}>
                <Plus className="h-4 w-4 mr-2" />
                Nueva Transacción
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingTransaction ? 'Editar Transacción' : 'Nueva Transacción'}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} method="post" className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="cuentaId">Cuenta</Label>
                    <Popover modal={true} open={accountFormOpen} onOpenChange={setAccountFormOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          aria-expanded={accountFormOpen}
                          className="w-full justify-between"
                        >
                          {formData.cuentaId
                            ? accounts.find((account) => account.id === formData.cuentaId)?.nombre + 
                              " (" + accounts.find((account) => account.id === formData.cuentaId)?.divisa + ")"
                            : "Selecciona una cuenta"}
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-full p-0">
                        <Command>
                          <CommandInput placeholder="Buscar cuenta..." />
                          <CommandList>
                            <CommandEmpty>No se encontró la cuenta.</CommandEmpty>
                            <CommandGroup>
                              {cuentasPorUso.filter(a => !a.archivada || a.id === formData.cuentaId).map((account) => (
                                <CommandItem
                                  key={account.id}
                                  value={`${account.nombre} ${account.divisa}`}
                                  onSelect={() => {
                                    setFormData({ 
                                      ...formData, 
                                      cuentaId: account.id,
                                      divisa: account.divisa || 'MXN'
                                    });
                                    setAccountFormOpen(false);
                                  }}
                                >
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      formData.cuentaId === account.id ? "opacity-100" : "opacity-0"
                                    )}
                                  />
                                  {account.nombre} ({account.divisa})
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    {envioIncompleto && !formData.cuentaId && (
                      <p className="text-xs text-destructive mt-1">Selecciona una cuenta</p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="fecha">Fecha</Label>
                    <Input
                      id="fecha"
                      type="date"
                      value={formData.fecha}
                      onChange={(e) => setFormData(prev => ({ ...prev, fecha: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                {/* Checkbox para marcar como reembolso */}
                <div className="flex items-center space-x-2 p-3 bg-muted/50 rounded-lg border">
                  <Checkbox
                    id="isReimbursement"
                    checked={isReimbursement}
                    onCheckedChange={(checked) => {
                      setIsReimbursement(checked as boolean);
                      if (checked) {
                        setCategoryTypeFilter('Gastos');
                        const currentGasto = formData.gasto || 0;
                        const currentIngreso = formData.ingreso || 0;
                        // Mantener la categoría si ya es tipo Gastos
                        const currentCat = categories.find(c => c.id === formData.subcategoriaId);
                        const keepCategory = currentCat?.tipo === 'Gastos';
                        setFormData({ 
                          ...formData, 
                          subcategoriaId: keepCategory ? formData.subcategoriaId : '', 
                          ingreso: currentGasto > 0 ? currentGasto : currentIngreso,
                          gasto: 0 
                        });
                      } else {
                        setCategoryTypeFilter('all');
                      }
                    }}
                  />
                  <div className="flex flex-col">
                    <Label htmlFor="isReimbursement" className="cursor-pointer font-medium">
                      Es un reembolso
                    </Label>
                    <span className="text-xs text-muted-foreground">
                      Registrar un ingreso asociado a una categoría de gasto
                    </span>
                  </div>
                </div>

                {/* Filtro de categorías por tipo - después de cuenta y fecha */}
                <div>
                  <Label htmlFor="tipo-categoria">Filtrar categorías por tipo</Label>
                  <Select 
                    value={categoryTypeFilter} 
                    onValueChange={(value) => {
                      setCategoryTypeFilter(value);
                      // Limpiar la categoría seleccionada cuando se cambia el filtro
                      setFormData(prev => ({ ...prev, subcategoriaId: '' }));
                    }}
                    disabled={isReimbursement} // Deshabilitar si es reembolso
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Filtrar por tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todas las categorías</SelectItem>
                      <SelectItem value="Ingreso">Solo Ingresos</SelectItem>
                      <SelectItem value="Gastos">Solo Gastos</SelectItem>
                      <SelectItem value="Aportación">Solo Aportaciones</SelectItem>
                      <SelectItem value="Retiro">Solo Retiros</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="subcategoriaId">Categoría</Label>
                  <Popover modal={true} open={categoryFormOpen} onOpenChange={(abierto) => { setCategoryFormOpen(abierto); if (!abierto) setBusquedaCategoria(''); }}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        role="combobox"
                        aria-expanded={categoryFormOpen}
                        className="w-full justify-between"
                      >
                        {formData.subcategoriaId 
                          ? categories.find(cat => cat.id === formData.subcategoriaId)
                              ? `${categories.find(cat => cat.id === formData.subcategoriaId)?.categoria} - ${categories.find(cat => cat.id === formData.subcategoriaId)?.subcategoria}`
                              : 'Selecciona una categoría'
                          : 'Selecciona una categoría'
                        }
                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full p-0 bg-background">
                      <Command>
                        <CommandInput placeholder="Buscar categoría..." value={busquedaCategoria} onValueChange={setBusquedaCategoria} />
                        <CommandList>
                          <CommandEmpty>No se encontraron categorías.</CommandEmpty>
                          {!busquedaCategoria && frecuentesCategorias.length > 0 && (
                            <CommandGroup heading="Frecuentes">
                              {frecuentesCategorias.map((category) => (
                                <CommandItem key={`frecuente-${category.id}`} value={`frecuente ${category.id}`} onSelect={() => elegirCategoria(category)}>
                                  <Check className={cn("mr-2 h-4 w-4", formData.subcategoriaId === category.id ? "opacity-100" : "opacity-0")} />
                                  {category.categoria} - {category.subcategoria}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          )}
                          {gruposCategorias.map((grupo) => (
                            <CommandGroup key={grupo.categoria} heading={grupo.categoria}>
                              {grupo.subcategorias.map((category) => (
                                <CommandItem key={category.id} value={`${category.categoria} ${category.subcategoria}`} onSelect={() => elegirCategoria(category)}>
                                  <Check className={cn("mr-2 h-4 w-4", formData.subcategoriaId === category.id ? "opacity-100" : "opacity-0")} />
                                  {category.subcategoria}
                                  {categoryTypeFilter === 'all' && (
                                    <span className="ml-auto text-xs text-muted-foreground">{category.tipo}</span>
                                  )}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          ))}
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  {envioIncompleto && !formData.subcategoriaId && (
                    <p className="text-xs text-destructive mt-1">Selecciona una categoría</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="comentario">Comentario</Label>
                  <Textarea
                    id="comentario"
                    value={formData.comentario}
                    onChange={(e) => setFormData(prev => ({ ...prev, comentario: e.target.value }))}
                    placeholder="Descripción de la transacción"
                    required
                  />
                </div>

                {/* Campos de ingreso/gasto con lógica de bloqueo */}
                <div className="grid grid-cols-3 gap-4">
                  {(() => {
                    const selectedCategory = categories.find(cat => cat.id === formData.subcategoriaId);
                    // Si es reembolso, permitir ingreso aunque sea categoría de gasto
                    const isIngresoType = isReimbursement || selectedCategory?.tipo === 'Ingreso' || selectedCategory?.tipo === 'Aportación';
                    // Si es reembolso, bloquear gasto
                    const isGastoType = !isReimbursement && (selectedCategory?.tipo === 'Gastos' || selectedCategory?.tipo === 'Retiro');
                    
                    return (
                      <>
                        <div>
                          <Label htmlFor="ingreso">
                            {isReimbursement ? 'Monto del reembolso' : 'Ingreso'}
                          </Label>
                          <Input
                            id="ingreso"
                            type="number"
                            step="0.01"
                            min="0"
                            value={formData.ingreso || ''}
                            onChange={(e) => setFormData(prev => ({ ...prev, ingreso: parseFloat(e.target.value) || 0 }))}
                            disabled={selectedCategory && !isIngresoType}
                            placeholder={selectedCategory && !isIngresoType ? "Bloqueado para este tipo" : "0.00"}
                          />
                        </div>

                        <div>
                          <Label htmlFor="gasto">Gasto</Label>
                          <Input
                            id="gasto"
                            type="number"
                            step="0.01"
                            min="0"
                            value={formData.gasto || ''}
                            onChange={(e) => setFormData(prev => ({ ...prev, gasto: parseFloat(e.target.value) || 0 }))}
                            disabled={isReimbursement || (selectedCategory && !isGastoType)}
                            placeholder={isReimbursement ? "Deshabilitado (es reembolso)" : (selectedCategory && !isGastoType ? "Bloqueado para este tipo" : "0.00")}
                          />
                        </div>

                        <div>
                          <Label htmlFor="divisa">Divisa</Label>
                          <Select 
                            value={formData.divisa} 
                            onValueChange={(value: 'MXN' | 'USD' | 'EUR') => setFormData(prev => ({ ...prev, divisa: value }))}
                            disabled={!!formData.cuentaId} // Deshabilitado si ya se seleccionó una cuenta
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="MXN">MXN</SelectItem>
                              <SelectItem value="USD">USD</SelectItem>
                              <SelectItem value="EUR">EUR</SelectItem>
                            </SelectContent>
                          </Select>
                          {formData.cuentaId && (
                            <p className="text-xs text-muted-foreground mt-1">
                              Divisa automática basada en la cuenta seleccionada
                            </p>
                          )}
                        </div>
                      </>
                    );
                  })()}
            </div>



                {/* Aportación automática disponible para crear y editar */}
                <div className="border-t pt-4">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="autoContribution"
                      checked={autoContribution.enabled}
                      onCheckedChange={(checked) => 
                        setAutoContribution({ ...autoContribution, enabled: checked as boolean })
                      }
                    />
                    <Label htmlFor="autoContribution">
                      Generar aportación automática a otra cuenta
                    </Label>
                  </div>

                  {autoContribution.enabled && (
                    <div className="mt-2 space-y-2">
                      <div>
                        <Label htmlFor="targetAccountType">Tipo de transacción en cuenta destino</Label>
                        <Select 
                          value={autoContribution.targetAccountType} 
                          onValueChange={(value: 'Aportación' | 'Retiro') => 
                            setAutoContribution({ ...autoContribution, targetAccountType: value })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Aportación">Aportación</SelectItem>
                            <SelectItem value="Retiro">Retiro</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="targetAccount">Cuenta destino</Label>
                        <Select 
                          value={autoContribution.targetAccountId} 
                          onValueChange={(value) => 
                            setAutoContribution({ ...autoContribution, targetAccountId: value })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Selecciona cuenta destino" />
                          </SelectTrigger>
                          <SelectContent>
                            {cuentasPorUso
                              .filter(account => account.id !== formData.cuentaId && !account.archivada)
                              .map((account) => (
                              <SelectItem key={account.id} value={account.id}>
                                {account.nombre} ({account.divisa})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {editingTransaction && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Al editar, se creará una nueva transacción automática adicional
                          </p>
                        )}
                      </div>
                      
                      {/* Preview de la transacción automática */}
                      {autoContribution.targetAccountId && (formData.ingreso > 0 || formData.gasto > 0) && (
                        <div className="mt-4 p-3 bg-muted/50 rounded-lg border border-dashed">
                          <p className="text-sm font-medium mb-2 text-muted-foreground">
                            📋 Resumen de transacción automática:
                          </p>
                          {(() => {
                            const isGasto = formData.gasto > 0;
                            const originalAmount = isGasto ? formData.gasto : formData.ingreso;
                            const targetAccount = accounts.find(a => a.id === autoContribution.targetAccountId);
                            
                            let autoTipo: string;
                            let autoMonto: string;
                            let badgeClass: string;
                            
                            if (autoContribution.targetAccountType === 'Aportación') {
                              autoTipo = 'Aportación (Ingreso)';
                              autoMonto = `+${formatCurrency(originalAmount)}`;
                              badgeClass = 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
                            } else if (autoContribution.targetAccountType === 'Retiro') {
                              autoTipo = 'Retiro (Gasto)';
                              autoMonto = `-${formatCurrency(originalAmount)}`;
                              badgeClass = 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
                            } else if (isGasto) {
                              autoTipo = 'Ingreso';
                              autoMonto = `+${formatCurrency(originalAmount)}`;
                              badgeClass = 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
                            } else {
                              autoTipo = 'Gasto';
                              autoMonto = `-${formatCurrency(originalAmount)}`;
                              badgeClass = 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
                            }
                            
                            return (
                              <div className="space-y-1 text-sm">
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Cuenta destino:</span>
                                  <span className="font-medium">{targetAccount?.nombre || 'No seleccionada'}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Tipo:</span>
                                  <Badge className={badgeClass}>{autoTipo}</Badge>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Monto:</span>
                                  <span className={`font-bold ${autoMonto.startsWith('+') ? 'text-green-600' : 'text-red-600'}`}>
                                    {autoMonto}
                                  </span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-muted-foreground">Comentario:</span>
                                  <span className="text-xs truncate max-w-[200px]">
                                    Automática ({autoTipo}): {formData.comentario || '...'}
                                  </span>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setIsAddingTransaction(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit">
                    {editingTransaction ? 'Actualizar' : 'Crear'} Transacción
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* BOTONES DE ACCIONES EN GRUPO - FIJOS */}
      <div className="flex flex-wrap gap-3 items-center">
        {selectedTransactions.size > 0 && (
          <div className="flex items-center gap-2 px-3 py-2 bg-primary/10 rounded-lg">
            <span className="text-sm font-medium">
              {selectedTransactions.size} seleccionada{selectedTransactions.size > 1 ? 's' : ''}
            </span>
          </div>
        )}
        
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button 
              variant="destructive" 
              size="sm"
              disabled={selectedTransactions.size === 0}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Eliminar Seleccionadas {selectedTransactions.size > 0 && `(${selectedTransactions.size})`}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>¿Eliminar transacciones seleccionadas?</AlertDialogTitle>
              <AlertDialogDescription>
                Se eliminarán {selectedTransactions.size} transacciones permanentemente. Esta acción no se puede deshacer.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction onClick={handleBulkDelete} className="bg-red-600 hover:bg-red-700">
                Eliminar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={isEditingBulk} onOpenChange={setIsEditingBulk}>
          <DialogTrigger asChild>
            <Button 
              variant="outline" 
              size="sm"
              disabled={selectedTransactions.size === 0}
            >
              <Edit className="h-4 w-4 mr-2" />
              Cambiar Categoría
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cambiar Categoría de {selectedTransactions.size} Transacciones</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="bulk-tipo">Filtrar por tipo</Label>
                  <Select value={bulkFilters.tipo} onValueChange={(value) => setBulkFilters(prev => ({ ...prev, tipo: value }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Todos los tipos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos los tipos</SelectItem>
                      <SelectItem value="Ingreso">Ingreso</SelectItem>
                      <SelectItem value="Gastos">Gastos</SelectItem>
                      <SelectItem value="Aportación">Aportación</SelectItem>
                      <SelectItem value="Retiro">Retiro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="bulk-busqueda">Buscar categoría</Label>
                  <Input
                    id="bulk-busqueda"
                    value={bulkFilters.busqueda}
                    onChange={(e) => setBulkFilters(prev => ({ ...prev, busqueda: e.target.value }))}
                    placeholder="Buscar... (mín. 3 letras)"
                  />
                  {bulkFilters.busqueda.length > 0 && bulkFilters.busqueda.length < 3 && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Mínimo 3 caracteres para buscar
                    </p>
                  )}
                </div>
              </div>
              {/* Checkbox de Reembolso */}
              <div className="flex items-center space-x-2 p-3 rounded-lg border bg-amber-50 dark:bg-amber-950/30">
                <Checkbox
                  id="bulk-reimbursement"
                  checked={bulkIsReimbursement}
                  onCheckedChange={(checked) => {
                    setBulkIsReimbursement(checked as boolean);
                    if (checked) {
                      // Forzar filtro a categorías de gasto
                      setBulkFilters(prev => ({ ...prev, tipo: 'Gastos' }));
                    }
                  }}
                />
                <div className="space-y-0.5">
                  <Label htmlFor="bulk-reimbursement" className="text-sm font-medium cursor-pointer">
                    Marcar como reembolso
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Convierte el gasto en ingreso y lo asocia a la categoría de gasto seleccionada
                  </p>
                </div>
              </div>

              <div>
                <Label htmlFor="bulk-categoria">Nueva Categoría</Label>
                <Popover modal={true} open={bulkCategoryOpen} onOpenChange={setBulkCategoryOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      role="combobox"
                      aria-expanded={bulkCategoryOpen}
                      className="w-full justify-between"
                    >
                      {bulkCategoryId
                        ? (() => {
                            const cat = categories.find(c => c.id === bulkCategoryId);
                            return cat ? `${cat.categoria} - ${cat.subcategoria}` : 'Selecciona una categoría';
                          })()
                        : 'Selecciona una categoría'}
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-full p-0 bg-background z-50" align="start">
                    <Command>
                      <CommandInput placeholder="Buscar categoría..." />
                      <CommandList>
                        <CommandEmpty>No se encontró categoría.</CommandEmpty>
                        <CommandGroup>
                          {(() => {
                            let filteredCategories = categories.filter(cat => !cat.archivada);
                            
                            // Filtrar por tipo (forzar Gastos si es reembolso)
                            const effectiveTypeFilter = bulkIsReimbursement ? 'Gastos' : bulkFilters.tipo;
                            if (effectiveTypeFilter !== 'all') {
                              filteredCategories = filteredCategories.filter(cat => cat.tipo === effectiveTypeFilter);
                            }
                            
                            // Filtrar por búsqueda externa (solo si tiene 3+ caracteres)
                            if (bulkFilters.busqueda.length >= 3) {
                              const searchTerm = bulkFilters.busqueda.toLowerCase();
                              filteredCategories = filteredCategories.filter(cat => 
                                cat.categoria.toLowerCase().includes(searchTerm) ||
                                cat.subcategoria.toLowerCase().includes(searchTerm)
                              );
                            }
                            
                            return filteredCategories.map((category) => (
                              <CommandItem
                                key={category.id}
                                value={`${category.categoria} ${category.subcategoria}`}
                                onSelect={() => {
                                  setBulkCategoryId(category.id);
                                  setBulkCategoryOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    bulkCategoryId === category.id ? "opacity-100" : "opacity-0"
                                  )}
                                />
                                <span className="font-bold">{category.categoria}</span> - <span className="font-normal">{category.subcategoria}</span>
                              </CommandItem>
                            ));
                          })()}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsEditingBulk(false)}>
                  Cancelar
                </Button>
                <Button onClick={handleBulkCategoryChange} disabled={!bulkCategoryId}>
                  Aplicar Cambios
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={isEditingBulkDate} onOpenChange={setIsEditingBulkDate}>
          <DialogTrigger asChild>
            <Button 
              variant="outline" 
              size="sm"
              disabled={selectedTransactions.size === 0}
            >
              <Calendar className="h-4 w-4 mr-2" />
              Cambiar Fecha
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cambiar Fecha de {selectedTransactions.size} Transacciones</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="bulk-date">Nueva Fecha</Label>
                <Input
                  id="bulk-date"
                  type="date"
                  value={bulkDate}
                  onChange={(e) => setBulkDate(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsEditingBulkDate(false)}>
                  Cancelar
                </Button>
                <Button onClick={handleBulkDateChange} disabled={!bulkDate}>
                  Aplicar Cambios
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={isDuplicating} onOpenChange={(open) => {
          setIsDuplicating(open);
          if (!open) {
            setDuplicateDate('');
            setDuplicateComments({});
            setDuplicateChangeDate(false);
            setDuplicateChangeComment(false);
          }
        }}>
          <DialogTrigger asChild>
            <Button 
              variant="outline" 
              size="sm"
              disabled={selectedTransactions.size === 0}
            >
              <Copy className="h-4 w-4 mr-2" />
              Duplicar {selectedTransactions.size > 0 && `(${selectedTransactions.size})`}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Duplicar {selectedTransactions.size} Transacciones</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Se crearán copias de las transacciones seleccionadas. Opcionalmente puedes cambiar la fecha y/o el comentario.
              </p>
              
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="duplicate-change-date"
                    checked={duplicateChangeDate}
                    onCheckedChange={(checked) => setDuplicateChangeDate(checked as boolean)}
                  />
                  <Label htmlFor="duplicate-change-date" className="cursor-pointer">Cambiar fecha</Label>
                </div>
                {duplicateChangeDate && (
                  <div>
                    <Input
                      id="duplicate-date"
                      type="date"
                      value={duplicateDate}
                      onChange={(e) => setDuplicateDate(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="duplicate-change-comment"
                    checked={duplicateChangeComment}
                    onCheckedChange={(checked) => {
                      setDuplicateChangeComment(checked as boolean);
                      // Cada copia empieza con el comentario de su original, para cambiar solo lo necesario
                      if (checked) setDuplicateComments(Object.fromEntries(
                        transactions.filter(t => selectedTransactions.has(t.id)).map(t => [t.id, t.comentario]),
                      ));
                    }}
                  />
                  <Label htmlFor="duplicate-change-comment" className="cursor-pointer">Cambiar comentario</Label>
                </div>
                {duplicateChangeComment && (
                  <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1">
                    {seleccionadasDuplicar.map(t => (
                      <div key={t.id} className="space-y-1">
                        <Label htmlFor={`duplicate-comment-${t.id}`} className="text-xs text-muted-foreground font-normal">
                          {t.fecha.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })} · {cuentaPorId.get(t.cuentaId)?.nombre ?? ''} · {FORMATO_MONTO.format(t.ingreso > 0 ? t.ingreso : t.gasto)} {t.divisa}
                        </Label>
                        <Input
                          id={`duplicate-comment-${t.id}`}
                          value={duplicateComments[t.id] ?? ''}
                          onChange={(e) => { const v = e.target.value; setDuplicateComments(prev => ({ ...prev, [t.id]: v })); }}
                          placeholder={t.comentario}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsDuplicating(false)}>
                  Cancelar
                </Button>
                <Button 
                  onClick={handleBulkDuplicate} 
                  disabled={(duplicateChangeDate && !duplicateDate) || (duplicateChangeComment && seleccionadasDuplicar.some(t => !duplicateComments[t.id]?.trim()))}
                >
                  Duplicar Transacciones
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      </>}

      {/* Filtros */}
      <Card>
        <CardContent className="pt-6 space-y-4">
          <Collapsible open={masFiltros} onOpenChange={setMasFiltros}>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <div>
              <Label htmlFor="filter-comentario">Buscar</Label>
              <Input
                id="filter-comentario"
                type="text"
                placeholder="Buscar por comentario (min. 2 letras)"
                value={filters.comentario}
                onChange={(e) => setFilters(prev => ({ ...prev, comentario: e.target.value }))}
              />
              {filters.comentario.trim().length > 0 && filters.comentario.trim().length < 2 && (
                <p className="text-xs text-muted-foreground mt-1">
                  Mínimo 2 caracteres para filtrar
                </p>
              )}
            </div>
            
            <div>
              <Label htmlFor="filter-cuenta">Cuenta</Label>
              <Popover open={accountFilterOpen} onOpenChange={setAccountFilterOpen}>
                <PopoverTrigger asChild>
                  <Button id="filter-cuenta" variant="outline" role="combobox" aria-expanded={accountFilterOpen} className="w-full justify-between font-normal">
                    <span className="truncate">{filters.cuentaId === 'all' ? 'Todas las cuentas' : accounts.find(a => a.id === filters.cuentaId)?.nombre ?? 'Todas las cuentas'}</span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-full p-0 bg-background z-50" align="start">
                  <Command>
                    <CommandInput placeholder="Buscar cuenta..." />
                    <CommandList>
                      <CommandEmpty>No se encontró la cuenta.</CommandEmpty>
                      <CommandGroup>
                        {[{ id: 'all', nombre: 'Todas las cuentas' }, ...cuentasFiltro].map(account => (
                          <CommandItem
                            key={account.id}
                            value={account.id}
                            keywords={[account.nombre]}
                            onSelect={() => {
                              setFilters(prev => ({ ...prev, cuentaId: account.id, tarjetahabiente: 'all' }));
                              setAccountFilterOpen(false);
                            }}
                          >
                            <Check className={cn('mr-2 h-4 w-4', filters.cuentaId === account.id ? 'opacity-100' : 'opacity-0')} />
                            {account.nombre}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <div>
              <Label htmlFor="filter-mes">Periodo</Label>
              <Select value={filters.mes} onValueChange={(value) => setFilters(prev => ({ ...prev, mes: value }))}>
                <SelectTrigger id="filter-mes">
                  <SelectValue>{etiquetaPeriodo(filters.mes)}</SelectValue>
                </SelectTrigger>
                <SelectContent className="bg-background z-50">
                  {PERIODOS.map(([valor, texto]) => <SelectItem key={valor} value={valor}>{texto}</SelectItem>)}
                  {Array.from({ length: 13 }, (_, i) => {
                    const now = new Date();
                    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
                    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                    return <SelectItem key={value} value={value}>{etiquetaPeriodo(value)}</SelectItem>;
                  })}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="filter-categoria">Categoría</Label>
              <Popover open={categoryFilterOpen} onOpenChange={(abierto) => { setCategoryFilterOpen(abierto); if (!abierto) setBusquedaFiltroCategoria(''); }}>
                <PopoverTrigger asChild>
                  <Button id="filter-categoria" variant="outline" role="combobox" aria-expanded={categoryFilterOpen} className="w-full justify-between font-normal">
                    <span className="truncate">{nombreCategoriaFiltro}</span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-full p-0 bg-background" align="start">
                  <Command>
                    <CommandInput placeholder="Buscar categoría..." value={busquedaFiltroCategoria} onValueChange={setBusquedaFiltroCategoria} />
                    <CommandList>
                      <CommandEmpty>No se encontraron categorías.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem value="Todas las categorías" onSelect={() => elegirCategoriaFiltro('all')}>
                          <Check className={cn('mr-2 h-4 w-4', filters.categoriaId === 'all' ? 'opacity-100' : 'opacity-0')} />
                          Todas las categorías
                        </CommandItem>
                        <CommandItem value="Sin asignar" onSelect={() => elegirCategoriaFiltro('sin-asignar')}>
                          <Check className={cn('mr-2 h-4 w-4', filters.categoriaId === 'sin-asignar' ? 'opacity-100' : 'opacity-0')} />
                          <span className="text-destructive font-semibold">SIN ASIGNAR</span>
                        </CommandItem>
                      </CommandGroup>
                      {!busquedaFiltroCategoria && frecuentesFiltro.length > 0 && (
                        <CommandGroup heading="Frecuentes">
                          {frecuentesFiltro.map(c => (
                            <CommandItem key={`frecuente-${c.id}`} value={`frecuente ${c.id}`} onSelect={() => elegirCategoriaFiltro(c.id)}>
                              <Check className={cn('mr-2 h-4 w-4', filters.categoriaId === c.id ? 'opacity-100' : 'opacity-0')} />
                              {c.categoria} - {c.subcategoria}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      )}
                      {gruposFiltro.map(g => (
                        <CommandGroup key={g.categoria} heading={g.categoria}>
                          {g.subcategorias.map(c => (
                            <CommandItem key={c.id} value={`${c.categoria} ${c.subcategoria}`} onSelect={() => elegirCategoriaFiltro(c.id)}>
                              <Check className={cn('mr-2 h-4 w-4', filters.categoriaId === c.id ? 'opacity-100' : 'opacity-0')} />
                              {c.subcategoria}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      ))}
                      {archivadasFiltro.length > 0 && (
                        <CommandGroup heading="Archivadas">
                          {archivadasFiltro.map(c => (
                            <CommandItem key={c.id} value={`${c.categoria} ${c.subcategoria} archivada`} onSelect={() => elegirCategoriaFiltro(c.id)}>
                              <Check className={cn('mr-2 h-4 w-4', filters.categoriaId === c.id ? 'opacity-100' : 'opacity-0')} />
                              <span className="text-muted-foreground">{c.categoria} - {c.subcategoria}</span>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      )}
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-4">
            <CollapsibleTrigger asChild>
              <Button variant="outline" size="sm">
                <SlidersHorizontal className="h-4 w-4 mr-2" />
                Más filtros{filtrosOcultosActivos > 0 ? ` (${filtrosOcultosActivos})` : ''}
              </Button>
            </CollapsibleTrigger>
            {filtrosActivos.map(f => (
              <Badge key={f.clave} variant="secondary" className="gap-1 pr-1 font-normal">
                {f.texto}
                <button type="button" onClick={f.quitar} className="rounded-sm p-0.5 hover:bg-muted-foreground/20" aria-label={`Quitar filtro ${f.texto}`}>
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
            {filtrosActivos.length > 1 && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>Limpiar todo</Button>
            )}
          </div>

          <CollapsibleContent>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 border-t pt-4 mt-4">
            {(() => {
              const selectedFilterAccount = accounts.find(a => a.id === filters.cuentaId);
              const isCreditCardSelected = selectedFilterAccount?.tipo === 'Tarjeta de Crédito';
              
              const tarjetahabientes = isCreditCardSelected ? Array.from(new Set(
                transactions
                  .filter(t => t.cuentaId === filters.cuentaId && t.tarjetahabiente)
                  .map(t => t.tarjetahabiente!)
              )).sort() : [];
              
              const isDisabled = !isCreditCardSelected || tarjetahabientes.length === 0;
              
              return (
                <div>
                  <Label htmlFor="filter-tarjetahabiente">Tarjetahabiente</Label>
                  <Select 
                    value={isCreditCardSelected ? filters.tarjetahabiente : 'all'} 
                    onValueChange={(value) => setFilters(prev => ({ ...prev, tarjetahabiente: value }))}
                    disabled={isDisabled}
                  >
                    <SelectTrigger className={!isCreditCardSelected ? 'opacity-50' : ''}>
                      <SelectValue placeholder={!isCreditCardSelected ? "Selecciona TDC" : tarjetahabientes.length === 0 ? "Sin datos" : "Todos"} />
                    </SelectTrigger>
                    <SelectContent className="bg-background z-50">
                      <SelectItem value="all">Todos</SelectItem>
                      {tarjetahabientes.map((name) => (
                        <SelectItem key={name} value={name}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              );
            })()}

            <div>
              <Label htmlFor="filter-tipo">Tipo</Label>
              <Select 
                value={filters.tipo} 
                onValueChange={(value) => setFilters(prev => ({ ...prev, tipo: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos los tipos" />
                </SelectTrigger>
                <SelectContent className="bg-background z-50">
                  <SelectItem value="all">Todos los tipos</SelectItem>
                  <SelectItem value="Ingreso">Ingreso</SelectItem>
                  <SelectItem value="Gastos">Gastos</SelectItem>
                  <SelectItem value="Aportación">Aportación</SelectItem>
                  <SelectItem value="Retiro">Retiro</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="filter-min-amount">Monto</Label>
              <div className="flex items-center gap-2">
                <Input id="filter-min-amount" type="number" step="0.01" min="0" placeholder="Desde" value={filters.minAmount}
                  onChange={(e) => setFilters(prev => ({ ...prev, minAmount: e.target.value }))} />
                <span className="text-muted-foreground">–</span>
                <Input id="filter-max-amount" type="number" step="0.01" min="0" placeholder="Hasta" aria-label="Monto hasta" value={filters.maxAmount}
                  onChange={(e) => setFilters(prev => ({ ...prev, maxAmount: e.target.value }))} />
              </div>
            </div>
            <div>
              <Label htmlFor="filter-divisa">Divisa</Label>
              <Select 
                value={filters.divisa} 
                onValueChange={(value) => setFilters(prev => ({ ...prev, divisa: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todas las divisas" />
                </SelectTrigger>
                <SelectContent className="bg-background z-50">
                  <SelectItem value="all">Todas las divisas</SelectItem>
                  <SelectItem value="MXN">MXN</SelectItem>
                  <SelectItem value="USD">USD</SelectItem>
                  <SelectItem value="EUR">EUR</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="filter-importadas">Importadas</Label>
              <Select 
                value={filters.importadas} 
                onValueChange={(value) => setFilters(prev => ({ ...prev, importadas: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todas" />
                </SelectTrigger>
                <SelectContent className="bg-background z-50">
                  <SelectItem value="all">Todas</SelectItem>
                  <SelectItem value="hoy">De Hoy</SelectItem>
                  <SelectItem value="anteriores">Anteriores</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="filter-reembolsos">Reembolsos</Label>
              <Select 
                value={filters.reembolsos} 
                onValueChange={(value) => setFilters(prev => ({ ...prev, reembolsos: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent className="bg-background z-50">
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="solo">Solo Reembolsos</SelectItem>
                  <SelectItem value="excluir">Excluir Reembolsos</SelectItem>
                </SelectContent>
              </Select>
            </div>
            </div>
          </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>

      {/* Resumen financiero de transacciones filtradas */}
      {filteredTransactions.length > 0 && filteredTransactions.length !== transactions.length && (
        (() => {
          const totalIngresos = filteredTransactions
            .filter(t => t.ingreso > 0 && t.tipo !== 'Gastos')
            .reduce((sum, t) => sum + t.ingreso, 0);
          const totalGastos = filteredTransactions
            .filter(t => t.gasto > 0)
            .reduce((sum, t) => sum + t.gasto, 0);
          const reembolsos = filteredTransactions
            .filter(t => {
              const cat = categories.find(c => c.id === t.subcategoriaId);
              return t.ingreso > 0 && cat?.tipo === 'Gastos';
            })
            .reduce((sum, t) => sum + t.ingreso, 0);
          const gastoNeto = totalGastos - reembolsos;
          const balance = totalIngresos - gastoNeto;

          return (
            <Card className="border-dashed">
              <CardContent className="pt-4 pb-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm">
                  <div className="p-2 rounded-lg bg-green-50 dark:bg-green-950 text-center">
                    <p className="text-muted-foreground text-xs">Ingresos</p>
                    <p className="font-bold text-green-600">${formatCurrency(totalIngresos)}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950 text-center">
                    <p className="text-muted-foreground text-xs">Gastos</p>
                    <p className="font-bold text-red-600">${formatCurrency(totalGastos)}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950 text-center">
                    <p className="text-muted-foreground text-xs">Reembolsos</p>
                    <p className="font-bold text-amber-600">${formatCurrency(reembolsos)}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-orange-50 dark:bg-orange-950 text-center">
                    <p className="text-muted-foreground text-xs">Gasto Neto</p>
                    <p className="font-bold text-orange-600">${formatCurrency(gastoNeto)}</p>
                  </div>
                  <div className={`p-2 rounded-lg text-center ${balance >= 0 ? 'bg-blue-50 dark:bg-blue-950' : 'bg-red-50 dark:bg-red-950'}`}>
                    <p className="text-muted-foreground text-xs">Balance</p>
                    <p className={`font-bold ${balance >= 0 ? 'text-blue-600' : 'text-red-600'}`}>${formatCurrency(balance)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })()
      )}

      <Card>
        <CardHeader>
          <CardTitle>
            Transacciones ({filteredTransactions.length} 
            {filteredTransactions.length !== transactions.length && 
              ` de ${transactions.length} total`})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                {!soloLectura && <TableHead className="w-12">
                  <Checkbox
                    checked={visibles.length > 0 && visibles.every(t => selectedTransactions.has(t.id))}
                    onCheckedChange={handleSelectAll}
                    aria-label="Seleccionar todas"
                  />
                </TableHead>}
                <TableHead>
                  <Button
                    variant="ghost"
                    className="h-auto p-0 font-semibold hover:bg-transparent"
                    onClick={() => handleSort('fecha')}
                  >
                    <div className="flex items-center gap-2">
                      Fecha
                      {getSortIcon('fecha')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead>
                  <Button
                    variant="ghost"
                    className="h-auto p-0 font-semibold hover:bg-transparent"
                    onClick={() => handleSort('cuenta')}
                  >
                    <div className="flex items-center gap-2">
                      Cuenta
                      {getSortIcon('cuenta')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead>
                  <Button
                    variant="ghost"
                    className="h-auto p-0 font-semibold hover:bg-transparent"
                    onClick={() => handleSort('categoria')}
                  >
                    <div className="flex items-center gap-2">
                      Categoría
                      {getSortIcon('categoria')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead>
                  <Button
                    variant="ghost"
                    className="h-auto p-0 font-semibold hover:bg-transparent"
                    onClick={() => handleSort('comentario')}
                  >
                    <div className="flex items-center gap-2">
                      Comentario
                      {getSortIcon('comentario')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead>
                  <Button
                    variant="ghost"
                    className="h-auto p-0 font-semibold hover:bg-transparent"
                    onClick={() => handleSort('monto')}
                  >
                    <div className="flex items-center gap-2">
                      Monto
                      {getSortIcon('monto')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead>
                  <Button
                    variant="ghost"
                    className="h-auto p-0 font-semibold hover:bg-transparent"
                    onClick={() => handleSort('divisa')}
                  >
                    <div className="flex items-center gap-2">
                      Divisa
                      {getSortIcon('divisa')}
                    </div>
                  </Button>
                </TableHead>
                <TableHead>
                  <Button
                    variant="ghost"
                    className="h-auto p-0 font-semibold hover:bg-transparent"
                    onClick={() => handleSort('tipo')}
                  >
                    <div className="flex items-center gap-2">
                      Tipo
                      {getSortIcon('tipo')}
                    </div>
                  </Button>
                </TableHead>
                {!soloLectura && <TableHead>Acciones</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filasTabla}
            </TableBody>
          </Table>
          {sortedTransactions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 mt-2 text-sm">
              <p className="text-muted-foreground tabular-nums">
                {porPagina > 0
                  ? `${(paginaActual - 1) * porPagina + 1}–${Math.min(paginaActual * porPagina, sortedTransactions.length)} de ${sortedTransactions.length}`
                  : `${sortedTransactions.length} de ${sortedTransactions.length}`}
              </p>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">Por página</span>
                <Select value={String(porPagina)} onValueChange={v => setPorPagina(Number(v))}>
                  <SelectTrigger className="h-8 w-[90px]"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-background z-50">
                    {[25, 50, 100, 250].map(n => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}
                    <SelectItem value="0">Todas</SelectItem>
                  </SelectContent>
                </Select>
                {porPagina > 0 && totalPaginas > 1 && (
                  <>
                    <Button variant="outline" size="sm" className="h-8 w-8 p-0" disabled={paginaActual <= 1} onClick={() => setPagina(paginaActual - 1)} aria-label="Página anterior">
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="tabular-nums">{paginaActual} / {totalPaginas}</span>
                    <Button variant="outline" size="sm" className="h-8 w-8 p-0" disabled={paginaActual >= totalPaginas} onClick={() => setPagina(paginaActual + 1)} aria-label="Página siguiente">
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};