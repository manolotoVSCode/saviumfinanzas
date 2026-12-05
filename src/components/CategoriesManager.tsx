import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Category, TransactionType, Transaction } from '@/types/finance';
import { toast } from 'sonner';
import { Plus, Edit, Trash2, Check, X, ArrowUpDown, ArrowUp, ArrowDown, Calendar, Search, Archive, ArchiveRestore } from 'lucide-react';

interface CategoriesManagerProps {
  categories: Category[];
  transactions: Transaction[];
  onAddCategory: (category: Omit<Category, 'id'>) => void;
  onUpdateCategory: (id: string, updates: Partial<Category>) => void | Promise<boolean>;
  onDeleteCategory: (id: string) => void;
}

const transactionTypes: TransactionType[] = ['Ingreso', 'Gastos', 'Aportación', 'Retiro'];

export const CategoriesManager = ({
  categories,
  transactions,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory
}: CategoriesManagerProps) => {
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [selectedType, setSelectedType] = useState<TransactionType | 'all'>('all');
  const [sortConfig, setSortConfig] = useState<{
    key: keyof Category | null;
    direction: 'asc' | 'desc';
  }>({ key: null, direction: 'asc' });
  const [searchQuery, setSearchQuery] = useState('');
  const [usageFilter, setUsageFilter] = useState<'all' | 'in-use' | 'unused' | 'archived'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [formData, setFormData] = useState({
    subcategoria: '',
    categoria: '',
    tipo: 'Gastos' as TransactionType
  });

  const resetForm = () => {
    setFormData({ subcategoria: '', categoria: '', tipo: selectedType === 'all' ? 'Gastos' : selectedType });
    setEditingCategory(null);
    setIsAddingCategory(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.subcategoria || !formData.categoria || !formData.tipo) return;

    if (editingCategory) {
      onUpdateCategory(editingCategory.id, formData);
    } else {
      onAddCategory(formData);
    }
    resetForm();
  };

  const handleEdit = (category: Category) => {
    setFormData({
      subcategoria: category.subcategoria,
      categoria: category.categoria,
      tipo: category.tipo
    });
    setEditingCategory(category);
    setIsAddingCategory(true);
  };

  // Movimientos por subcategoría
  const usos = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of transactions) m.set(t.subcategoriaId, (m.get(t.subcategoriaId) ?? 0) + 1);
    return m;
  }, [transactions]);

  // Verificar si una categoría está en uso
  const isCategoryInUse = (categoryId: string) => (usos.get(categoryId) ?? 0) > 0;

  const archivadas = categories.filter(c => c.archivada).length;

  const alternarArchivo = async (category: Category) => {
    const archivar = !category.archivada;
    // Si falla, el propio guardado ya avisa del error
    if ((await onUpdateCategory(category.id, { archivada: archivar })) === false) return;
    toast.success(archivar
      ? 'Categoría archivada: ya no se ofrece al crear movimientos; el historial la conserva'
      : 'Categoría recuperada');
  };

  // Obtener categorías únicas (nombres de grupo)
  const uniqueCategories = [...new Set(categories.map(c => c.categoria))].sort();

  // Filtrar categorías por tipo seleccionado
  const filteredCategories = categories.filter(category => {
    if (selectedType !== 'all' && category.tipo !== selectedType) return false;
    if (selectedCategory !== 'all' && category.categoria !== selectedCategory) return false;
    // Las archivadas solo se ven con el filtro «Archivadas»
    if ((usageFilter === 'archived') !== !!category.archivada) return false;
    if (usageFilter === 'in-use' && !isCategoryInUse(category.id)) return false;
    if (usageFilter === 'unused' && isCategoryInUse(category.id)) return false;
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      return category.subcategoria.toLowerCase().includes(query) || 
             category.categoria.toLowerCase().includes(query);
    }
    return true;
  });

  // Función para togglear el seguimiento de pago
  const togglePaymentTracking = (categoryId: string, currentValue: boolean) => {
    onUpdateCategory(categoryId, { seguimiento_pago: !currentValue });
  };

  // Función para cambiar la frecuencia de seguimiento
  const updateTrackingFrequency = (categoryId: string, frecuencia: 'mensual' | 'anual' | null) => {
    onUpdateCategory(categoryId, { frecuencia_seguimiento: frecuencia });
  };

  const handleSort = (key: keyof Category) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const getSortIcon = (columnKey: keyof Category) => {
    if (sortConfig.key !== columnKey) {
      return <ArrowUpDown className="h-4 w-4" />;
    }
    return sortConfig.direction === 'asc' ? 
      <ArrowUp className="h-4 w-4" /> : 
      <ArrowDown className="h-4 w-4" />;
  };

  // Filtrar y ordenar categorías
  const filteredAndSortedCategories = filteredCategories.sort((a, b) => {
    if (!sortConfig.key) return 0;
    
    const aValue = a[sortConfig.key];
    const bValue = b[sortConfig.key];
    
    if (aValue === null || aValue === undefined) return 1;
    if (bValue === null || bValue === undefined) return -1;
    
    if (typeof aValue === 'string' && typeof bValue === 'string') {
      const comparison = aValue.localeCompare(bValue);
      return sortConfig.direction === 'asc' ? comparison : -comparison;
    }
    
    return 0;
  });

  const getTypeBadgeVariant = (tipo: TransactionType) => {
    switch (tipo) {
      case 'Ingreso': return 'default';
      case 'Gastos': return 'destructive';
      case 'Aportación': return 'secondary';
      case 'Retiro': return 'outline';
      default: return 'outline';
    }
  };

  const handleNewCategory = () => {
    setFormData({ subcategoria: '', categoria: '', tipo: selectedType === 'all' ? 'Gastos' : selectedType });
    setIsAddingCategory(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 flex-wrap">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Tipo</Label>
            <Select value={selectedType} onValueChange={(value: TransactionType | 'all') => setSelectedType(value)}>
              <SelectTrigger className="w-full sm:w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {transactionTypes.map((tipo) => (
                  <SelectItem key={tipo} value={tipo}>{tipo}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Categoría</Label>
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {uniqueCategories.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Estado</Label>
            <Select value={usageFilter} onValueChange={(value: 'all' | 'in-use' | 'unused' | 'archived') => setUsageFilter(value)}>
              <SelectTrigger className="w-full sm:w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="in-use">En uso</SelectItem>
                <SelectItem value="unused">Sin usar</SelectItem>
                <SelectItem value="archived">Archivadas{archivadas > 0 ? ` (${archivadas})` : ''}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Buscar</Label>
            <div className="relative w-full sm:w-[200px]">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </div>
        <div className="flex justify-end">
        
          <Dialog open={isAddingCategory} onOpenChange={setIsAddingCategory}>
            <DialogTrigger asChild>
              <Button onClick={handleNewCategory} className="w-full sm:w-auto">
                <Plus className="h-4 w-4 mr-2" />
                Nueva Categoría
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingCategory ? 'Editar Categoría' : 'Nueva Categoría'}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} method="post" className="space-y-4">
                <div>
                  <Label htmlFor="categoria">Categoría</Label>
                  <Input
                    id="categoria"
                    value={formData.categoria}
                    onChange={(e) => setFormData(prev => ({ ...prev, categoria: e.target.value }))}
                    placeholder="Ej: Alimentación, Transporte"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="subcategoria">Subcategoría</Label>
                  <Input
                    id="subcategoria"
                    value={formData.subcategoria}
                    onChange={(e) => setFormData(prev => ({ ...prev, subcategoria: e.target.value }))}
                    placeholder="Ej: Supermercado, Gasolina"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="tipo">Tipo</Label>
                  <Select 
                    value={formData.tipo} 
                    onValueChange={(value) => setFormData(prev => ({ ...prev, tipo: value as TransactionType }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecciona un tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      {transactionTypes.map((tipo) => (
                        <SelectItem key={tipo} value={tipo}>{tipo}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancelar
                  </Button>
                  <Button type="submit">
                    {editingCategory ? 'Actualizar' : 'Crear'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {selectedType === 'all' ? 'Todas las categorías' : <Badge variant={getTypeBadgeVariant(selectedType)}>{selectedType}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <Button variant="ghost" onClick={() => handleSort('subcategoria')} className="h-auto p-0 font-medium hover:bg-transparent">
                    <span className="flex items-center gap-1">
                      Subcategoría
                      {getSortIcon('subcategoria')}
                    </span>
                  </Button>
                </TableHead>
                <TableHead>
                  <Button variant="ghost" onClick={() => handleSort('categoria')} className="h-auto p-0 font-medium hover:bg-transparent">
                    <span className="flex items-center gap-1">
                      Categoría
                      {getSortIcon('categoria')}
                    </span>
                  </Button>
                </TableHead>
                <TableHead>En Uso</TableHead>
                <TableHead>Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAndSortedCategories.length > 0 ? (
                filteredAndSortedCategories.map((category) => {
                  const inUse = isCategoryInUse(category.id);
                  const sinAsignar = category.subcategoria.toUpperCase() === 'SIN ASIGNAR' || category.categoria.toUpperCase() === 'SIN ASIGNAR';
                  return (
                    <TableRow key={category.id}>
                      <TableCell className={sinAsignar ? 'font-medium text-destructive' : 'font-medium'}>
                        <span>{category.subcategoria}</span>
                        <span className={sinAsignar ? 'ml-1 tabular-nums' : 'ml-1 text-muted-foreground tabular-nums'}>({usos.get(category.id) ?? 0})</span>
                      </TableCell>
                      <TableCell className={sinAsignar ? 'text-destructive' : undefined}>{category.categoria}</TableCell>
                      <TableCell>
                        <div className="flex items-center">
                          {category.archivada ? (
                            <Badge variant="outline" className="flex items-center gap-1">
                              <Archive className="h-3 w-3" />
                              Archivada
                            </Badge>
                          ) : inUse ? (
                            <Badge variant="default" className="flex items-center gap-1">
                              <Check className="h-3 w-3" />
                              En uso
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="flex items-center gap-1">
                              <X className="h-3 w-3" />
                              Sin usar
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex space-x-2">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => handleEdit(category)}
                            disabled={category.subcategoria.toUpperCase() === 'SIN ASIGNAR'}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            title={category.archivada ? 'Recuperar categoría' : 'Archivar categoría'}
                            aria-label={category.archivada ? 'Recuperar categoría' : 'Archivar categoría'}
                            onClick={() => alternarArchivo(category)}
                            disabled={category.subcategoria.toUpperCase() === 'SIN ASIGNAR'}
                          >
                            {category.archivada ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                          </Button>
                          <Dialog>
                            <DialogTrigger asChild>
                          <Button 
                                variant="destructive" 
                                size="sm"
                                disabled={inUse || category.subcategoria.toUpperCase() === 'SIN ASIGNAR'}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Confirmar eliminación</DialogTitle>
                              </DialogHeader>
                              <p>¿Estás seguro de que quieres eliminar la categoría "{category.subcategoria} - {category.categoria}"?</p>
                              <div className="flex justify-end space-x-2 mt-4">
                                <DialogClose asChild>
                                  <Button variant="outline">Cancelar</Button>
                                </DialogClose>
                                <DialogClose asChild>
                                  <Button 
                                    variant="destructive"
                                    onClick={() => onDeleteCategory(category.id)}
                                  >
                                    Eliminar
                                  </Button>
                                </DialogClose>
                              </div>
                            </DialogContent>
                          </Dialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={4} className="text-center text-muted-foreground">
                    No hay categorías de tipo {selectedType}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};