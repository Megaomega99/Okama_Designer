import React, { useEffect, useState } from 'react';
import { Check, Package, Plus, Trash2, X } from 'lucide-react';
import type { BeadBoxItem } from '../types/pattern';
import {
  deleteBeadBoxItem,
  listBeadBoxItems,
  saveBeadBoxItem,
  toggleBeadBoxStock,
} from '../modules/storage/db';
import {
  DEFAULT_ARTISAN_PALETTE,
  EXTRA_BEAD_COLORS,
  getContrastTextColor,
} from '../modules/palette/PaletteAndMetricsService';
import { BEAD_PROFILES } from '../modules/geometry/beadProfiles';

interface BeadBoxModalProps {
  onClose: () => void;
  /** Optional callback when opened from the Editor to load in-stock colors into current project */
  onApplyToDesign?: (items: BeadBoxItem[]) => void;
}

/**
 * "Mi Caja de Mostacillas": Visual inventory stored in IndexedDB so artisans
 * can save the exact bead colors they actually own on their craft table.
 */
export const BeadBoxModal: React.FC<BeadBoxModalProps> = ({
  onClose,
  onApplyToDesign,
}) => {
  const [items, setItems] = useState<BeadBoxItem[]>([]);
  const [newName, setNewName] = useState('');
  const [newHex, setNewHex] = useState('#2AA198');
  const [newFinish, setNewFinish] = useState<'glossy' | 'matte' | 'metallic'>('glossy');
  const [newProfileId, setNewProfileId] = useState(BEAD_PROFILES[0].id);

  const reload = async () => {
    const list = await listBeadBoxItems();
    setItems(list);
  };

  useEffect(() => {
    void reload();
  }, []);

  const inStockCount = items.filter((i) => i.inStock).length;

  const handleToggleStock = async (item: BeadBoxItem) => {
    await toggleBeadBoxStock(item.id, !item.inStock);
    await reload();
  };

  const handleDelete = async (id: string) => {
    await deleteBeadBoxItem(id);
    await reload();
  };

  const handleQuickAdd = async (color: { name: string; hex: string; finish?: 'matte' | 'glossy' | 'metallic' }) => {
    const exists = items.some((i) => i.hex.toLowerCase() === color.hex.toLowerCase());
    if (exists) return;
    await saveBeadBoxItem({
      id: `box-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: color.name,
      hex: color.hex,
      finish: color.finish ?? 'glossy',
      beadProfileId: newProfileId,
      inStock: true,
      addedAt: Date.now(),
    });
    await reload();
  };

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveBeadBoxItem({
      id: `box-${Date.now()}`,
      name: newName.trim() || 'Mi color',
      hex: newHex,
      finish: newFinish,
      beadProfileId: newProfileId,
      inStock: true,
      addedAt: Date.now(),
    });
    setNewName('');
    await reload();
  };

  const quickSuggestions = [...DEFAULT_ARTISAN_PALETTE, ...EXTRA_BEAD_COLORS].filter(
    (c) => !items.some((i) => i.hex.toLowerCase() === c.hex.toLowerCase())
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mi Caja de Mostacillas"
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-[#FFFDF9] border border-[#E4D8C8] rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-[#EFE6DA] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#E3F2EE] text-[#2F7A6D]">
              <Package className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#2B211B]">
                Mi Caja de Mostacillas
              </h2>
              <p className="text-sm text-[#6B5A4E]">
                Guarda los colores que tienes en tu mesa ({inStockCount} disponibles ahora)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#F4ECE1] text-[#3B2E26] font-bold hover:bg-[#E7DAC9] cursor-pointer"
          >
            <X className="w-5 h-5" />
            <span>Cerrar</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Existing Bead Box grid */}
          <div>
            <div className="text-sm font-extrabold text-[#2B211B] mb-2.5">
              Tus colores guardados (toca el botón verde para marcar si tienes o se agotó)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl border-2 transition-colors ${
                    item.inStock
                      ? 'border-[#D5E9E3] bg-white'
                      : 'border-[#ECE4D9] bg-[#F7F3ED] opacity-70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-9 rounded-xl border border-black/15 shrink-0 shadow-inner"
                      style={{ backgroundColor: item.hex }}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#2B211B] truncate">
                        {item.name}
                      </div>
                      <div className="text-xs text-[#7D6A5B]">
                        {item.finish === 'metallic'
                          ? 'Metálica'
                          : item.finish === 'matte'
                            ? 'Mate'
                            : 'Brillante'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleStock(item)}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        item.inStock
                          ? 'bg-[#E3F2EE] text-[#1F5C51]'
                          : 'bg-[#ECE4D9] text-[#7D6A5B]'
                      }`}
                    >
                      {item.inStock && <Check className="w-3.5 h-3.5" />}
                      <span>{item.inStock ? 'Tengo' : 'Agotado'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      className="p-1.5 rounded-xl text-[#9B897A] hover:text-[#B4322A] hover:bg-[#FDECEC] cursor-pointer"
                      title="Quitar de Mi Caja"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick-add popular workshop colors */}
          {quickSuggestions.length > 0 && (
            <div>
              <div className="text-sm font-extrabold text-[#2B211B] mb-2">
                Agregar colores rápidos a Mi Caja
              </div>
              <div className="flex flex-wrap gap-2">
                {quickSuggestions.slice(0, 10).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => void handleQuickAdd(c)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#E2D5C3] hover:border-[#8C4A2F] text-sm font-semibold text-[#3B2E26] cursor-pointer"
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/15"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span>+ {c.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Add custom bead color */}
          <form
            onSubmit={handleAddCustom}
            className="p-4 rounded-2xl bg-[#F7F1E7] border border-[#E5D8C6] space-y-3"
          >
            <div className="text-sm font-extrabold text-[#2B211B]">
              Agregar un color nuevo de tu mesa
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex items-center gap-2 sm:col-span-2">
                <input
                  type="color"
                  value={newHex}
                  onChange={(e) => setNewHex(e.target.value)}
                  className="w-14 h-11 rounded-xl border-2 border-[#D8C9B6] bg-white p-1 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej. Azul Rey Brillo"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#D8C9B6] bg-white text-base"
                />
              </div>

              <select
                value={newFinish}
                onChange={(e) =>
                  setNewFinish(e.target.value as 'glossy' | 'matte' | 'metallic')
                }
                className="px-3 py-2.5 rounded-xl border border-[#D8C9B6] bg-white text-base font-semibold"
              >
                <option value="glossy">Brillante</option>
                <option value="matte">Mate</option>
                <option value="metallic">Metálica</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={newProfileId}
                onChange={(e) => setNewProfileId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#D8C9B6] bg-white text-sm font-semibold"
              >
                {BEAD_PROFILES.map((bp) => (
                  <option key={bp.id} value={bp.id}>
                    {bp.name}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-2xl font-bold shadow-sm cursor-pointer"
                style={{
                  backgroundColor: newHex,
                  color: getContrastTextColor(newHex),
                }}
              >
                <Plus className="w-5 h-5" />
                <span>Guardar en Mi Caja</span>
              </button>
            </div>
          </form>
        </div>

        {/* Footer CTA when opened from Editor */}
        {onApplyToDesign && (
          <div className="p-4 border-t border-[#EFE6DA] bg-[#FBF6EE] flex items-center justify-between gap-3">
            <span className="text-sm text-[#6B5A4E]">
              Carga tus {inStockCount} colores disponibles directamente en la paleta de este diseño.
            </span>
            <button
              type="button"
              disabled={inStockCount === 0}
              onClick={() => {
                onApplyToDesign(items);
                onClose();
              }}
              className="px-5 py-3 rounded-2xl bg-[#2F7A6D] text-white font-bold hover:bg-[#246157] disabled:opacity-50 cursor-pointer shrink-0"
            >
              Usar Mi Caja en este diseño
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
