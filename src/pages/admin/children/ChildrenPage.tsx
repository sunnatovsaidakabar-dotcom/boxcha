import * as React from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ColumnDef } from '@tanstack/react-table';
import { toast } from 'sonner';
import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  FileSpreadsheet,
  Upload,
  ArrowRightLeft,
  UserX,
  Download,
} from 'lucide-react';
import { db } from '@/db/dexie';
import { changeChildStatus, importChildrenFromExcel, softDeleteChild } from '@/services/children';
import { moveChildToGroup } from '@/services/groups';
import { exportToExcel, parseExcelFile } from '@/lib/excel';
import { formatDate, formatMoney, getAgeText, getEffectiveMonthlyFee, todayDateStr } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog } from '@/components/ui/dialog';
import { DataTable } from '@/components/tables/DataTable';
import { MediaImage } from '@/components/shared/MediaImage';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ChildFormModal } from './ChildFormModal';
import type { Child, ChildStatus, Parent } from '@/types';

interface ChildRow extends Child {
  fullName: string;
  groupName: string;
  parentPhone: string;
  effectiveFee: number;
  debt: number;
}

export default function ChildrenPage() {
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<{ child: Child; parent?: Parent } | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Child | null>(null);
  const [transferTarget, setTransferTarget] = React.useState<Child | null>(null);
  const [transferGroupId, setTransferGroupId] = React.useState('');
  const [statusTarget, setStatusTarget] = React.useState<Child | null>(null);
  const [newStatus, setNewStatus] = React.useState<ChildStatus>('INACTIVE');
  const [leaveReason, setLeaveReason] = React.useState('');

  const [groupFilter, setGroupFilter] = React.useState('ALL');
  const [statusFilter, setStatusFilter] = React.useState('ALL');
  const [debtFilter, setDebtFilter] = React.useState('ALL');

  const children = useLiveQuery(() => db.children.filter((c) => !c.deletedAt).toArray(), []);
  const parents = useLiveQuery(() => db.parents.filter((p) => !p.deletedAt).toArray(), []);
  const groups = useLiveQuery(() => db.groups.filter((g) => !g.deletedAt).toArray(), []);
  const charges = useLiveQuery(() => db.monthlyCharges.filter((m) => !m.deletedAt).toArray(), []);

  const parentMap = React.useMemo(() => new Map((parents || []).map((p) => [p.id, p])), [parents]);
  const groupMap = React.useMemo(() => new Map((groups || []).map((g) => [g.id, g])), [groups]);

  const debtByChild = React.useMemo(() => {
    const map = new Map<string, number>();
    (charges || []).forEach((ch) => {
      const rem = Math.max(0, ch.finalAmount - ch.paidAmount);
      map.set(ch.childId, (map.get(ch.childId) || 0) + rem);
    });
    return map;
  }, [charges]);

  const rows = React.useMemo<ChildRow[]>(() => {
    return (children || [])
      .map((c) => {
        const p = parentMap.get(c.parentId);
        const g = c.groupId ? groupMap.get(c.groupId) : undefined;
        const calc = getEffectiveMonthlyFee(c.monthlyFee, c.discountType, c.discountValue);
        const debt = debtByChild.get(c.id) || 0;
        return {
          ...c,
          fullName: `${c.lastName} ${c.firstName} ${c.middleName || ''}`.trim(),
          groupName: g?.name || 'Guruhsiz',
          parentPhone: p?.motherPhone || p?.fatherPhone || p?.extraPhone || '—',
          effectiveFee: calc.finalAmount,
          debt,
        };
      })
      .filter((r) => {
        if (groupFilter !== 'ALL' && r.groupId !== groupFilter) return false;
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        if (debtFilter === 'DEBTOR' && r.debt <= 0) return false;
        if (debtFilter === 'PAID' && r.debt > 0) return false;
        return true;
      });
  }, [children, parentMap, groupMap, debtByChild, groupFilter, statusFilter, debtFilter]);

  const columns = React.useMemo<ColumnDef<ChildRow>[]>(
    () => [
      {
        accessorKey: 'fullName',
        header: 'F.I.O.',
        cell: ({ row }) => {
          const c = row.original;
          return (
            <div className="flex items-center gap-3">
              <MediaImage mediaId={c.photoId} alt={c.fullName} className="h-10 w-10 rounded-full shrink-0" />
              <div>
                <Link to={`/admin/bolalar/${c.id}`} className="font-semibold hover:text-primary">
                  {c.fullName}
                </Link>
                <p className="text-xs text-muted-foreground">{formatDate(c.birthDate)}</p>
              </div>
            </div>
          );
        },
      },
      {
        id: 'age',
        header: 'Yoshi',
        accessorFn: (r) => r.birthDate,
        cell: ({ row }) => getAgeText(row.original.birthDate),
      },
      {
        accessorKey: 'groupName',
        header: 'Guruh',
        cell: ({ row }) => <Badge variant="outline">{row.original.groupName}</Badge>,
      },
      {
        accessorKey: 'parentPhone',
        header: 'Ota-ona telefoni',
      },
      {
        accessorKey: 'status',
        header: 'Holat',
        cell: ({ row }) => {
          const s = row.original.status;
          return (
            <Badge variant={s === 'ACTIVE' ? 'success' : s === 'INACTIVE' ? 'warning' : 'outline'}>
              {s === 'ACTIVE' ? 'Faol' : s === 'INACTIVE' ? 'Nofaol' : 'Chiqib ketgan'}
            </Badge>
          );
        },
      },
      {
        accessorKey: 'effectiveFee',
        header: "Oylik to'lov",
        cell: ({ row }) => formatMoney(row.original.effectiveFee),
      },
      {
        accessorKey: 'debt',
        header: 'Qarz',
        cell: ({ row }) =>
          row.original.debt > 0 ? (
            <span className="font-bold text-destructive">{formatMoney(row.original.debt)}</span>
          ) : (
            <span className="text-emerald-600 font-medium">0 so'm</span>
          ),
      },
      {
        id: 'actions',
        header: 'Amallar',
        cell: ({ row }) => {
          const c = row.original;
          return (
            <div className="flex items-center gap-1">
              <Link to={`/admin/bolalar/${c.id}`}>
                <Button variant="ghost" size="icon" title="Profil">
                  <Eye className="h-4 w-4" />
                </Button>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                title="Tahrirlash"
                onClick={() => {
                  setEditing({ child: c, parent: parentMap.get(c.parentId) });
                  setFormOpen(true);
                }}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="Guruhni almashtirish"
                onClick={() => {
                  setTransferTarget(c);
                  setTransferGroupId(c.groupId || '');
                }}
              >
                <ArrowRightLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="Holatni o'zgartirish"
                onClick={() => {
                  setStatusTarget(c);
                  setNewStatus(c.status === 'ACTIVE' ? 'GRADUATED' : 'ACTIVE');
                  setLeaveReason(c.leaveReason || '');
                }}
              >
                <UserX className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                title="O'chirish"
                onClick={() => setDeleteTarget(c)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          );
        },
      },
    ],
    [parentMap]
  );

  const handleExportExcel = () => {
    const excelRows = rows.map((r, i) => ({
      '#': i + 1,
      Familiya: r.lastName,
      Ism: r.firstName,
      'Otasining ismi': r.middleName || '',
      "Tug'ilgan sana": r.birthDate,
      Jinsi: r.gender === 'BOY' ? "O'g'il" : 'Qiz',
      Guruh: r.groupName,
      'Ota-ona telefoni': r.parentPhone,
      "Oylik to'lov": r.effectiveFee,
      Qarz: r.debt,
      Holat: r.status,
    }));
    exportToExcel(excelRows, `bolalar-${todayDateStr()}`, 'Bolalar');
  };

  const handleDownloadTemplate = () => {
    exportToExcel(
      [
        {
          Familiya: 'Karimov',
          Ism: 'Amirbek',
          'Otasining ismi': "Dilshod o'g'li",
          "Tug'ilgan sana": '2022-04-15',
          Jinsi: "O'g'il",
          Guruh: groups?.[0]?.name || 'Kichkintoy',
          "Oylik to'lov": 1800000,
          'Ota F.I.O.': 'Dilshod Karimov',
          'Ota telefoni': '+998901112233',
          'Ona F.I.O.': 'Nigora Karimova',
          'Ona telefoni': '+998904445566',
          Manzil: 'Toshkent, Yunusobod',
        },
      ],
      'bolalar-import-shablon',
      'Shablon'
    );
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseExcelFile(file);
      const res = await importChildrenFromExcel(parsed);
      toast.success(`${res.imported} ta bola import qilindi (${res.skipped} ta o'tkazib yuborildi)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Excel importda xatolik');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Bolalar ro'yxati</h1>
          <p className="text-sm text-muted-foreground">
            Tarbiyalanuvchilar, ota-onalar kontaktlari, chegirmalar va qarzdorlik nazorati
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleDownloadTemplate}>
            <Download className="h-4 w-4" />
            Shablon
          </Button>
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-input bg-background px-3 text-xs font-semibold shadow-sm hover:bg-muted">
            <Upload className="h-4 w-4" />
            Excel import
            <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleImportExcel} />
          </label>
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            <FileSpreadsheet className="h-4 w-4" />
            Excel eksport
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Bola qo'shish
          </Button>
        </div>
      </div>

      <DataTable
        data={rows}
        columns={columns}
        searchPlaceholder="Ism, familiya yoki telefon..."
        toolbarExtra={
          <div className="flex flex-wrap gap-2">
            <Select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="w-40"
            >
              <option value="ALL">Barcha guruhlar</option>
              {(groups || []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-36"
            >
              <option value="ALL">Barcha holatlar</option>
              <option value="ACTIVE">Faol</option>
              <option value="INACTIVE">Nofaol</option>
              <option value="GRADUATED">Chiqib ketgan</option>
            </Select>
            <Select
              value={debtFilter}
              onChange={(e) => setDebtFilter(e.target.value)}
              className="w-36"
            >
              <option value="ALL">Hammasi</option>
              <option value="DEBTOR">Qarzdorlar</option>
              <option value="PAID">Qarzsizlar</option>
            </Select>
          </div>
        }
      />

      <ChildFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        editingChild={editing?.child}
        editingParent={editing?.parent}
      />

      {/* Transfer Group Dialog */}
      <Dialog
        open={Boolean(transferTarget)}
        onOpenChange={(o) => !o && setTransferTarget(null)}
        title={`Guruhni almashtirish: ${transferTarget?.lastName} ${transferTarget?.firstName}`}
      >
        <div className="space-y-4">
          <Select value={transferGroupId} onChange={(e) => setTransferGroupId(e.target.value)}>
            <option value="">Guruhsiz</option>
            {(groups || []).map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} ({g.ageRange})
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setTransferTarget(null)}>
              Bekor qilish
            </Button>
            <Button
              onClick={async () => {
                if (!transferTarget) return;
                await moveChildToGroup(transferTarget.id, transferGroupId || null);
                toast.success('Guruh almashtirildi');
                setTransferTarget(null);
              }}
            >
              Saqlash
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Status Change Dialog */}
      <Dialog
        open={Boolean(statusTarget)}
        onOpenChange={(o) => !o && setStatusTarget(null)}
        title={`Holatni o'zgartirish: ${statusTarget?.lastName} ${statusTarget?.firstName}`}
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Yangi holat</Label>
            <Select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as ChildStatus)}
            >
              <option value="ACTIVE">Faol</option>
              <option value="INACTIVE">Vaqtincha nofaol</option>
              <option value="GRADUATED">Bog'chadan chiqarish</option>
            </Select>
          </div>
          <div className="space-y-1">
            <Label>Sabab / Izoh</Label>
            <Input
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              placeholder="Masalan: Maktabga chiqdi yoki ko'chib ketdi"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setStatusTarget(null)}>
              Bekor qilish
            </Button>
            <Button
              onClick={async () => {
                if (!statusTarget) return;
                await changeChildStatus(statusTarget.id, newStatus, leaveReason);
                toast.success('Bola holati yangilandi');
                setStatusTarget(null);
              }}
            >
              Saqlash
            </Button>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Bolani o'chirish"
        description={`${deleteTarget?.lastName} ${deleteTarget?.firstName} ro'yxatdan o'chiriladi (soft-delete).`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await softDeleteChild(deleteTarget.id);
          toast.success("Bola o'chirildi");
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
