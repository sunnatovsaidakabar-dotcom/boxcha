import * as React from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Plus, Users, Pencil, Trash2, ArrowRight, CalendarCheck } from 'lucide-react';
import { db } from '@/db/dexie';
import { groupSchema } from '@/db/validation';
import { createGroup, softDeleteGroup, updateGroup } from '@/services/groups';
import { formatMoney, todayDateStr } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import type { Group } from '@/types';

type GroupFormValues = z.infer<typeof groupSchema>;

const GROUP_COLORS = ['#0EA5E9', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#14B8A6'];

export default function GroupsPage() {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Group | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Group | null>(null);

  const today = todayDateStr();
  const groups = useLiveQuery(() => db.groups.filter((g) => !g.deletedAt).toArray(), []);
  const children = useLiveQuery(
    () => db.children.filter((c) => !c.deletedAt && c.status === 'ACTIVE').toArray(),
    []
  );
  const employees = useLiveQuery(
    () => db.employees.filter((e) => !e.deletedAt && e.isActive).toArray(),
    []
  );
  const todayAtt = useLiveQuery(
    () => db.attendance.filter((a) => !a.deletedAt && a.date === today).toArray(),
    [today]
  );

  const form = useForm<GroupFormValues>({
    resolver: zodResolver(groupSchema),
    defaultValues: {
      name: '',
      ageRange: '3-4 yosh',
      minAge: 3,
      maxAge: 4,
      capacity: 18,
      room: '101-xona',
      monthlyFee: 1800000,
      color: '#0EA5E9',
      description: '',
      teacherId: '',
      assistantId: '',
      isActive: true,
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: '',
      ageRange: '3-4 yosh',
      minAge: 3,
      maxAge: 4,
      capacity: 18,
      room: '',
      monthlyFee: 1800000,
      color: '#0EA5E9',
      description: '',
      teacherId: '',
      assistantId: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (g: Group) => {
    setEditing(g);
    form.reset({
      name: g.name,
      ageRange: g.ageRange,
      minAge: g.minAge,
      maxAge: g.maxAge,
      capacity: g.capacity,
      room: g.room || '',
      monthlyFee: g.monthlyFee,
      color: g.color,
      description: g.description || '',
      teacherId: g.teacherId || '',
      assistantId: g.assistantId || '',
      isActive: g.isActive,
    });
    setModalOpen(true);
  };

  const onSubmit = async (values: GroupFormValues) => {
    try {
      const payload = {
        ...values,
        teacherId: values.teacherId || null,
        assistantId: values.assistantId || null,
      };
      if (editing) {
        await updateGroup(editing.id, payload);
        toast.success('Guruh yangilandi');
      } else {
        await createGroup(payload);
        toast.success('Yangi guruh yaratildi');
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const empMap = React.useMemo(
    () => new Map((employees || []).map((e) => [e.id, e.fullName])),
    [employees]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Guruhlar</h1>
          <p className="text-sm text-muted-foreground">
            Yosh guruhlari, sig'im, biriktirilgan tarbiyachilar va oylik to'lov stavkalari
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Guruh yaratish
        </Button>
      </div>

      {groups && groups.length === 0 ? (
        <EmptyState
          title="Hozircha guruhlar yo'q"
          description="Birinchi guruhni yarating (masalan: Kichkintoy, Yulduzcha, Bilimdon)."
          action={<Button onClick={openCreate}>Guruh yaratish</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(groups || []).map((g) => {
            const count = (children || []).filter((c) => c.groupId === g.id).length;
            const presentCount = (todayAtt || []).filter(
              (a) => a.groupId === g.id && (a.status === 'PRESENT' || a.status === 'LATE')
            ).length;
            const fillPct = g.capacity > 0 ? Math.min(100, Math.round((count / g.capacity) * 100)) : 0;

            return (
              <Card key={g.id} className="overflow-hidden">
                <div className="h-2 w-full" style={{ backgroundColor: g.color }} />
                <CardHeader className="pb-3 flex flex-row items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">{g.name}</CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">
                      {g.ageRange} {g.room ? `• ${g.room}` : ''}
                    </p>
                  </div>
                  <Badge variant="default">{formatMoney(g.monthlyFee)}</Badge>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" /> Bolalar: {count} / {g.capacity}
                      </span>
                      <span>{fillPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${fillPct}%`, backgroundColor: g.color }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-3 text-xs">
                    <div>
                      <p className="text-muted-foreground">Tarbiyachi</p>
                      <p className="font-semibold truncate">
                        {g.teacherId ? empMap.get(g.teacherId) || '—' : 'Biriktirilmagan'}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Yordamchi</p>
                      <p className="font-semibold truncate">
                        {g.assistantId ? empMap.get(g.assistantId) || '—' : '—'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CalendarCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Bugungi davomat: {presentCount} / {count}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t">
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(g)} title="Tahrirlash">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteTarget(g)}
                        title="O'chirish"
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                    <Link to={`/admin/guruhlar/${g.id}`}>
                      <Button size="sm" variant="outline">
                        Batafsil
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? 'Guruhni tahrirlash' : 'Yangi guruh yaratish'}
      >
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Guruh nomi *</Label>
              <Input {...form.register('name')} placeholder="Kichkintoy" />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label>Yosh oralig'i *</Label>
              <Input {...form.register('ageRange')} placeholder="3-4 yosh" />
            </div>
            <div className="space-y-1">
              <Label>Sig'im (bola soni)</Label>
              <Input type="number" {...form.register('capacity')} />
            </div>
            <div className="space-y-1">
              <Label>Xona</Label>
              <Input {...form.register('room')} placeholder="101-xona" />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Standart oylik to'lov (so'm)</Label>
              <Input type="number" {...form.register('monthlyFee')} />
            </div>
            <div className="space-y-1">
              <Label>Tarbiyachi</Label>
              <Select {...form.register('teacherId')}>
                <option value="">Tanlanmagan</option>
                {(employees || []).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} ({e.position})
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Yordamchi</Label>
              <Select {...form.register('assistantId')}>
                <option value="">Tanlanmagan</option>
                {(employees || []).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.fullName} ({e.position})
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label>Rang</Label>
            <div className="flex gap-2">
              {GROUP_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => form.setValue('color', c)}
                  className={`h-8 w-8 rounded-full border-2 transition-transform ${
                    form.watch('color') === c ? 'scale-110 border-foreground' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <Label>Tavsif</Label>
            <Textarea {...form.register('description')} placeholder="Guruh haqida qisqa ma'lumot..." />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Guruhni o'chirish"
        description={`${deleteTarget?.name} guruhi o'chiriladi va bolalar guruhsiz holatga o'tadi.`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await softDeleteGroup(deleteTarget.id);
          toast.success("Guruh o'chirildi");
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
