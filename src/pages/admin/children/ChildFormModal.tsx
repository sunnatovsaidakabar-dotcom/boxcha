import * as React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Upload } from 'lucide-react';
import { db } from '@/db/dexie';
import { childSchema } from '@/db/validation';
import { createChildWithParent, updateChildWithParent } from '@/services/children';
import { saveCompressedMedia } from '@/lib/image';
import { todayDateStr } from '@/lib/format';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { MediaImage } from '@/components/shared/MediaImage';
import type { Child, Parent } from '@/types';

type ChildFormValues = z.infer<typeof childSchema>;

interface ChildFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingChild?: Child | null;
  editingParent?: Parent | null;
}

export function ChildFormModal({
  open,
  onOpenChange,
  editingChild,
  editingParent,
}: ChildFormModalProps) {
  const [photoId, setPhotoId] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);

  const groups = useLiveQuery(() => db.groups.filter((g) => !g.deletedAt && g.isActive).toArray(), []);

  const form = useForm<ChildFormValues>({
    resolver: zodResolver(childSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      middleName: '',
      birthDate: '2022-05-10',
      gender: 'BOY',
      photoId: null,
      groupId: '',
      enrolledAt: todayDateStr(),
      monthlyFee: 1800000,
      discountType: 'NONE',
      discountValue: 0,
      status: 'ACTIVE',
      leaveReason: '',
      address: '',
      allergies: '',
      healthNotes: '',
      notes: '',
      telegramId: '',
      fatherName: '',
      fatherPhone: '',
      fatherWorkplace: '',
      motherName: '',
      motherPhone: '',
      motherWorkplace: '',
      extraPhone: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    if (editingChild) {
      setPhotoId(editingChild.photoId ?? null);
      form.reset({
        firstName: editingChild.firstName,
        lastName: editingChild.lastName,
        middleName: editingChild.middleName || '',
        birthDate: editingChild.birthDate,
        gender: editingChild.gender,
        photoId: editingChild.photoId ?? null,
        groupId: editingChild.groupId || '',
        enrolledAt: editingChild.enrolledAt,
        monthlyFee: editingChild.monthlyFee,
        discountType: editingChild.discountType,
        discountValue: editingChild.discountValue,
        status: editingChild.status,
        leaveReason: editingChild.leaveReason || '',
        address: editingChild.address || editingParent?.address || '',
        allergies: editingChild.allergies || '',
        healthNotes: editingChild.healthNotes || '',
        notes: editingChild.notes || '',
        telegramId: editingChild.telegramId || editingParent?.telegramChatId || '',
        fatherName: editingParent?.fatherName || '',
        fatherPhone: editingParent?.fatherPhone || '',
        fatherWorkplace: editingParent?.fatherWorkplace || '',
        motherName: editingParent?.motherName || '',
        motherPhone: editingParent?.motherPhone || '',
        motherWorkplace: editingParent?.motherWorkplace || '',
        extraPhone: editingParent?.extraPhone || '',
      });
    } else {
      setPhotoId(null);
      form.reset({
        firstName: '',
        lastName: '',
        middleName: '',
        birthDate: '2022-05-10',
        gender: 'BOY',
        photoId: null,
        groupId: groups?.[0]?.id || '',
        enrolledAt: todayDateStr(),
        monthlyFee: groups?.[0]?.monthlyFee ?? 1800000,
        discountType: 'NONE',
        discountValue: 0,
        status: 'ACTIVE',
        leaveReason: '',
        address: '',
        allergies: '',
        healthNotes: '',
        notes: '',
        telegramId: '',
        fatherName: '',
        fatherPhone: '+998 ',
        fatherWorkplace: '',
        motherName: '',
        motherPhone: '+998 ',
        motherWorkplace: '',
        extraPhone: '',
      });
    }
  }, [open, editingChild, editingParent, form, groups]);

  const handleGroupChange = (groupId: string) => {
    form.setValue('groupId', groupId);
    if (!editingChild) {
      const grp = groups?.find((g) => g.id === groupId);
      if (grp) form.setValue('monthlyFee', grp.monthlyFee);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const id = await saveCompressedMedia(file, 800);
      setPhotoId(id);
      form.setValue('photoId', id);
      toast.success('Rasm yuklandi');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Rasm yuklashda xatolik');
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (values: ChildFormValues) => {
    try {
      const payload = {
        ...values,
        photoId,
        groupId: values.groupId || null,
      };
      if (editingChild) {
        await updateChildWithParent(editingChild.id, payload);
        toast.success("Bola ma'lumotlari yangilandi");
      } else {
        await createChildWithParent(payload);
        toast.success("Yangi bola qabul qilindi");
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Saqlashda xatolik');
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editingChild ? "Bolani tahrirlash" : "Yangi bola qo'shish"}
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        <div className="flex items-center gap-4">
          <MediaImage
            mediaId={photoId}
            alt={form.watch('firstName') || 'Bola'}
            className="h-16 w-16 rounded-2xl border"
          />
          <div>
            <Label className="block mb-1.5">Bola rasmi</Label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold hover:bg-muted">
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Yuklanmoqda...' : 'Rasm tanlash'}
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Shaxsiy ma'lumotlar
          </h4>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Familiya *</Label>
              <Input {...form.register('lastName')} placeholder="Alimov" />
              {form.formState.errors.lastName && (
                <p className="text-xs text-destructive">{form.formState.errors.lastName.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label>Ism *</Label>
              <Input {...form.register('firstName')} placeholder="Jasur" />
              {form.formState.errors.firstName && (
                <p className="text-xs text-destructive">{form.formState.errors.firstName.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label>Otasining ismi</Label>
              <Input {...form.register('middleName')} placeholder="Sardor o'g'li" />
            </div>
            <div className="space-y-1">
              <Label>Tug'ilgan sana *</Label>
              <Input type="date" {...form.register('birthDate')} />
            </div>
            <div className="space-y-1">
              <Label>Jinsi</Label>
              <Select {...form.register('gender')}>
                <option value="BOY">O'g'il bola</option>
                <option value="GIRL">Qiz bola</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Qabul sanasi *</Label>
              <Input type="date" {...form.register('enrolledAt')} />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Guruh va to'lov
          </h4>
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label>Guruh</Label>
              <Select
                value={form.watch('groupId') || ''}
                onChange={(e) => handleGroupChange(e.target.value)}
              >
                <option value="">Guruhsiz</option>
                {(groups || []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.ageRange})
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Oylik to'lov (so'm)</Label>
              <Input type="number" {...form.register('monthlyFee')} />
            </div>
            <div className="space-y-1">
              <Label>Chegirma turi</Label>
              <Select {...form.register('discountType')}>
                <option value="NONE">Chegirmasiz</option>
                <option value="PERCENT">Foiz (%)</option>
                <option value="AMOUNT">Summa (so'm)</option>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Chegirma qiymati</Label>
              <Input type="number" {...form.register('discountValue')} />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Ota-ona ma'lumotlari
          </h4>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label>Otasining F.I.O.</Label>
              <Input {...form.register('fatherName')} />
            </div>
            <div className="space-y-1">
              <Label>Otasi telefoni</Label>
              <Input {...form.register('fatherPhone')} />
            </div>
            <div className="space-y-1">
              <Label>Otasi ish joyi</Label>
              <Input {...form.register('fatherWorkplace')} />
            </div>
            <div className="space-y-1">
              <Label>Onasining F.I.O.</Label>
              <Input {...form.register('motherName')} />
            </div>
            <div className="space-y-1">
              <Label>Onasi telefoni</Label>
              <Input {...form.register('motherPhone')} />
            </div>
            <div className="space-y-1">
              <Label>Onasi ish joyi</Label>
              <Input {...form.register('motherWorkplace')} />
            </div>
            <div className="space-y-1">
              <Label>Qo'shimcha telefon</Label>
              <Input {...form.register('extraPhone')} />
            </div>
            <div className="space-y-1">
              <Label>Telegram Chat ID</Label>
              <Input {...form.register('telegramId')} placeholder="Masalan: 123456789" />
            </div>
            <div className="space-y-1">
              <Label>Manzil</Label>
              <Input {...form.register('address')} />
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Allergiya / tibbiy ogohlantirish</Label>
            <Input {...form.register('allergies')} placeholder="Masalan: Asalga allergiya yo'q" />
          </div>
          <div className="space-y-1">
            <Label>Holat</Label>
            <Select {...form.register('status')}>
              <option value="ACTIVE">Faol</option>
              <option value="INACTIVE">Nofaol</option>
              <option value="GRADUATED">Chiqib ketgan / Bitirgan</option>
            </Select>
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Sog'liq va qo'shimcha izoh</Label>
            <Textarea {...form.register('healthNotes')} rows={2} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Bekor qilish
          </Button>
          <Button type="submit">Saqlash</Button>
        </div>
      </form>
    </Dialog>
  );
}
