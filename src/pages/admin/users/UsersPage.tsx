import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { Plus, KeyRound, Trash2, Info } from 'lucide-react';
import { db } from '@/db/dexie';
import { createUser, softDeleteUser, updateUser } from '@/services/auth';
import { ROLE_LABELS } from '@/lib/permissions';
import { formatDateTime } from '@/lib/format';
import { useAuthStore } from '@/store/useAuthStore';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import type { User, UserRole } from '@/types';

export default function UsersPage() {
  const currentSession = useAuthStore((s) => s.user);
  const [tab, setTab] = React.useState('users');
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<User | null>(null);

  const [username, setUsername] = React.useState('');
  const [fullName, setFullName] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [role, setRole] = React.useState<UserRole>('TARBIYACHI');
  const [employeeId, setEmployeeId] = React.useState('');
  const [isActive, setIsActive] = React.useState(true);

  const [auditSearch, setAuditSearch] = React.useState('');

  const users = useLiveQuery(() => db.users.filter((u) => !u.deletedAt).toArray(), []);
  const employees = useLiveQuery(
    () => db.employees.filter((e) => !e.deletedAt && e.isActive).toArray(),
    []
  );
  const auditLogs = useLiveQuery(
    () => db.auditLog.filter((l) => !l.deletedAt).reverse().sortBy('createdAt'),
    []
  );

  const empMap = React.useMemo(
    () => new Map((employees || []).map((e) => [e.id, e.fullName])),
    [employees]
  );

  const openCreate = () => {
    setEditing(null);
    setUsername('');
    setFullName('');
    setPassword('');
    setRole('TARBIYACHI');
    setEmployeeId('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditing(u);
    setUsername(u.username);
    setFullName(u.fullName);
    setPassword('');
    setRole(u.role);
    setEmployeeId(u.employeeId || '');
    setIsActive(u.isActive);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await updateUser(editing.id, {
          fullName,
          role,
          employeeId: employeeId || null,
          isActive,
          newPassword: password || undefined,
        });
        toast.success('Foydalanuvchi yangilandi');
      } else {
        await createUser({
          username,
          fullName,
          password,
          role,
          employeeId: employeeId || null,
          isActive,
        });
        toast.success('Yangi foydalanuvchi yaratildi');
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Xatolik');
    }
  };

  const filteredLogs = React.useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return (auditLogs || []).slice(0, 150);
    return (auditLogs || [])
      .filter(
        (l) =>
          l.description.toLowerCase().includes(q) ||
          l.userName.toLowerCase().includes(q) ||
          l.entity.toLowerCase().includes(q)
      )
      .slice(0, 150);
  }, [auditLogs, auditSearch]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Foydalanuvchilar va Audit Log</h1>
          <p className="text-sm text-muted-foreground">
            Rollar (Admin, Buxgalter, Tarbiyachi), parollar va tizimdagi o'zgarishlar tarixi
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Foydalanuvchi yaratish
        </Button>
      </div>

      <Card className="border-amber-200 bg-amber-50/60 dark:bg-amber-950/20">
        <CardContent className="p-3.5 flex gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Parollar brauzerda WebCrypto SHA-256 + salt bilan hash qilinadi. Bu klient tomonidagi qulaylik
            himoyasi bo'lib, IndexedDB ma'lumotlariga brauzer DevTools orqali kirish mumkin.
          </span>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="users">Foydalanuvchilar ({users?.length || 0})</TabsTrigger>
          <TabsTrigger value="audit">Audit Log ({auditLogs?.length || 0})</TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">F.I.O.</th>
                    <th className="px-4 py-3">Login</th>
                    <th className="px-4 py-3">Rol</th>
                    <th className="px-4 py-3">Xodim</th>
                    <th className="px-4 py-3">Holat</th>
                    <th className="px-4 py-3">Oxirgi kirish</th>
                    <th className="px-4 py-3">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(users || []).map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3 font-semibold">{u.fullName}</td>
                      <td className="px-4 py-3 font-mono text-xs">{u.username}</td>
                      <td className="px-4 py-3">
                        <Badge variant="default">{ROLE_LABELS[u.role]}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {u.employeeId ? empMap.get(u.employeeId) || '—' : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={u.isActive ? 'success' : 'destructive'}>
                          {u.isActive ? 'Faol' : 'Nofaol'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {formatDateTime(u.lastLoginAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <Button size="sm" variant="outline" onClick={() => openEdit(u)}>
                            <KeyRound className="h-3.5 w-3.5" />
                            Tahrirlash / Parol
                          </Button>
                          {u.id !== currentSession?.id && (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => setDeleteTarget(u)}
                              title="O'chirish"
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="space-y-4">
          <Input
            value={auditSearch}
            onChange={(e) => setAuditSearch(e.target.value)}
            placeholder="Audit logdan qidirish (ism, amal, modul)..."
            className="max-w-sm"
          />
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Vaqt</th>
                    <th className="px-4 py-3">Kim</th>
                    <th className="px-4 py-3">Amal</th>
                    <th className="px-4 py-3">Tavsif</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateTime(l.createdAt)}
                      </td>
                      <td className="px-4 py-3 font-medium">{l.userName}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{l.action}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs">{l.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? `Tahrirlash: ${editing.username}` : 'Yangi foydalanuvchi'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editing && (
            <div className="space-y-1">
              <Label>Login *</Label>
              <Input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="buxgalter1"
              />
            </div>
          )}
          <div className="space-y-1">
            <Label>To'liq ism *</Label>
            <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Rol *</Label>
              <Select value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                <option value="ADMIN">Administrator (hammasi)</option>
                <option value="BUXGALTER">Buxgalter (moliya va sklad)</option>
                <option value="TARBIYACHI">Tarbiyachi (davomat, menyu, jadval)</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Xodimga bog'lash (Tarbiyachi guruhi uchun)</Label>
              <Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
                <option value="">Bog'lanmagan</option>
                {(employees || []).map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.position})
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label>{editing ? 'Yangi parol (almashtirish uchun kiriting)' : 'Parol *'}</Label>
            <Input
              type="password"
              required={!editing}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Kamida 4 ta belgi"
            />
          </div>
          <div className="flex items-center gap-2.5">
            <Switch checked={isActive} onCheckedChange={setIsActive} />
            <Label>Faol hisob</Label>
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
        title="Foydalanuvchini o'chirish"
        description={`${deleteTarget?.fullName} (${deleteTarget?.username}) o'chiriladi.`}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await softDeleteUser(deleteTarget.id);
          toast.success("Foydalanuvchi o'chirildi");
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
