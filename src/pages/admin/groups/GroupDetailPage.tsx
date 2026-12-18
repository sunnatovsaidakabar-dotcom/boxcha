import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, ArrowRightLeft, FileSpreadsheet, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/db/dexie';
import { moveChildToGroup } from '@/services/groups';
import { formatDate, formatMoney, getAgeText, todayDateStr } from '@/lib/format';
import { exportToExcel } from '@/lib/excel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { MediaImage } from '@/components/shared/MediaImage';
import type { Child } from '@/types';

export default function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [transferChild, setTransferChild] = React.useState<Child | null>(null);
  const [targetGroupId, setTargetGroupId] = React.useState('');
  const [addModalOpen, setAddModalOpen] = React.useState(false);
  const [childToAddId, setChildToAddId] = React.useState('');

  const group = useLiveQuery(() => (id ? db.groups.get(id) : undefined), [id]);
  const allGroups = useLiveQuery(() => db.groups.filter((g) => !g.deletedAt).toArray(), []);
  const allChildren = useLiveQuery(
    () => db.children.filter((c) => !c.deletedAt && c.status === 'ACTIVE').toArray(),
    []
  );
  const parents = useLiveQuery(() => db.parents.filter((p) => !p.deletedAt).toArray(), []);
  const employees = useLiveQuery(() => db.employees.filter((e) => !e.deletedAt).toArray(), []);

  if (group === undefined) {
    return <div className="p-8 text-center text-muted-foreground">Yuklanmoqda...</div>;
  }
  if (!group || group.deletedAt) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="font-bold">Guruh topilmadi</p>
        <Link to="/admin/guruhlar">
          <Button variant="outline">Orqaga</Button>
        </Link>
      </div>
    );
  }

  const groupChildren = (allChildren || []).filter((c) => c.groupId === group.id);
  const otherChildren = (allChildren || []).filter((c) => c.groupId !== group.id);
  const parentMap = new Map((parents || []).map((p) => [p.id, p]));
  const teacher = employees?.find((e) => e.id === group.teacherId);
  const assistant = employees?.find((e) => e.id === group.assistantId);

  const handleExport = () => {
    const rows = groupChildren.map((c, idx) => {
      const p = parentMap.get(c.parentId);
      return {
        '#': idx + 1,
        'F.I.O.': `${c.lastName} ${c.firstName} ${c.middleName || ''}`.trim(),
        Yoshi: getAgeText(c.birthDate),
        "Tug'ilgan sana": formatDate(c.birthDate),
        "Ota-ona telefoni": p?.motherPhone || p?.fatherPhone || '—',
        "Oylik to'lov": c.monthlyFee,
      };
    });
    exportToExcel(rows, `guruh-${group.name}-${todayDateStr()}`, group.name);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/admin/guruhlar">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2">
              <span className="h-4 w-4 rounded-full" style={{ backgroundColor: group.color }} />
              {group.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              {group.ageRange} • {group.room || 'Xona kiritilmagan'} • {formatMoney(group.monthlyFee)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExport}>
            <FileSpreadsheet className="h-4 w-4" />
            Excel eksport
          </Button>
          <Button onClick={() => setAddModalOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Guruhga bola qo'shish
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Bolalar soni / Sig'im</p>
            <p className="text-2xl font-extrabold mt-1">
              {groupChildren.length} / {group.capacity}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Tarbiyachi</p>
            <p className="text-base font-bold mt-1">{teacher?.fullName || 'Biriktirilmagan'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Yordamchi</p>
            <p className="text-base font-bold mt-1">{assistant?.fullName || 'Biriktirilmagan'}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Guruhdagi bolalar ro'yxati ({groupChildren.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Bola</th>
                <th className="px-4 py-3">Yoshi</th>
                <th className="px-4 py-3">Ota-ona telefoni</th>
                <th className="px-4 py-3">Oylik to'lov</th>
                <th className="px-4 py-3">Amal</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {groupChildren.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-muted-foreground">
                    Bu guruhda hozircha bolalar yo'q
                  </td>
                </tr>
              ) : (
                groupChildren.map((c) => {
                  const p = parentMap.get(c.parentId);
                  return (
                    <tr key={c.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <MediaImage
                            mediaId={c.photoId}
                            alt={`${c.firstName} ${c.lastName}`}
                            className="h-9 w-9 rounded-full"
                          />
                          <Link to={`/admin/bolalar/${c.id}`} className="font-semibold hover:text-primary">
                            {c.lastName} {c.firstName}
                          </Link>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{getAgeText(c.birthDate)}</Badge>
                      </td>
                      <td className="px-4 py-3">{p?.motherPhone || p?.fatherPhone || '—'}</td>
                      <td className="px-4 py-3 font-medium">{formatMoney(c.monthlyFee)}</td>
                      <td className="px-4 py-3">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setTransferChild(c);
                            setTargetGroupId('');
                          }}
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                          Ko'chirish
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Transfer Child Dialog */}
      <Dialog
        open={Boolean(transferChild)}
        onOpenChange={(o) => !o && setTransferChild(null)}
        title={`Guruhni almashtirish: ${transferChild?.lastName} ${transferChild?.firstName}`}
      >
        <div className="space-y-4">
          <Select value={targetGroupId} onChange={(e) => setTargetGroupId(e.target.value)}>
            <option value="">Yangi guruhni tanlang...</option>
            {(allGroups || [])
              .filter((g) => g.id !== group.id)
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.ageRange})
                </option>
              ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setTransferChild(null)}>
              Bekor qilish
            </Button>
            <Button
              disabled={!targetGroupId}
              onClick={async () => {
                if (!transferChild || !targetGroupId) return;
                await moveChildToGroup(transferChild.id, targetGroupId);
                toast.success('Bola boshqa guruhga ko‘chirildi');
                setTransferChild(null);
              }}
            >
              Ko'chirish
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Add Existing Child to Group Dialog */}
      <Dialog
        open={addModalOpen}
        onOpenChange={setAddModalOpen}
        title="Mavjud bolani guruhga qo'shish"
      >
        <div className="space-y-4">
          <Select value={childToAddId} onChange={(e) => setChildToAddId(e.target.value)}>
            <option value="">Bolani tanlang...</option>
            {otherChildren.map((c) => (
              <option key={c.id} value={c.id}>
                {c.lastName} {c.firstName} ({getAgeText(c.birthDate)})
              </option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddModalOpen(false)}>
              Bekor qilish
            </Button>
            <Button
              disabled={!childToAddId}
              onClick={async () => {
                if (!childToAddId) return;
                await moveChildToGroup(childToAddId, group.id);
                toast.success('Bola guruhga qo‘shildi');
                setChildToAddId('');
                setAddModalOpen(false);
              }}
            >
              Qo'shish
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
