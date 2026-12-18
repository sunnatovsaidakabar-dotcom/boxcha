import * as React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import {
  Sparkles,
  HeartHandshake,
  Brain,
  Languages,
  Palette,
  Apple,
  Star,
  Send,
  Phone,
  Copy,
  Check,
  Utensils,
  BookOpen,
  ArrowRight,
  Users,
  Baby,
  Award,
  ShieldCheck,
  Clock,
  Camera,
  Stethoscope,
  Calculator,
  CheckCircle2,
} from 'lucide-react';
import { usePublicSiteData } from '@/hooks/usePublicSiteData';
import { MEAL_TYPE_LABELS } from '@/services/menu';
import { formatMoney, formatPhoneHref, UZ_WEEKDAYS } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { PublishedImage } from '@/components/shared/PublishedImage';

const PROGRAM_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Brain,
  Languages,
  Palette,
  Apple,
};

const applicationSchema = z.object({
  parentName: z.string().trim().min(2, 'Ismingizni kiriting'),
  phone: z.string().trim().min(7, 'Telefon raqamingizni kiriting'),
  childName: z.string().trim().min(2, 'Bolaning ismini kiriting'),
  childAge: z.string().trim().min(1, 'Bolaning yoshini kiriting'),
  note: z.string().optional(),
});

type ApplicationFormValues = z.infer<typeof applicationSchema>;
type ShowcaseTab = 'schedule' | 'menu' | 'lessons' | 'groups';

export default function HomePage() {
  const { data } = usePublicSiteData();
  const { settings, stats, menu, lessons, groups } = data;
  const [preparedMessage, setPreparedMessage] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [showcaseTab, setShowcaseTab] = React.useState<ShowcaseTab>('schedule');

  // Tuition Calculator State
  const [calcAgeTier, setCalcAgeTier] = React.useState<number>(1);
  const [calcChildCount, setCalcChildCount] = React.useState<number>(1);

  const form = useForm<ApplicationFormValues>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      parentName: '',
      phone: '+998 ',
      childName: '',
      childAge: '',
      note: '',
    },
  });

  const onSubmit = (values: ApplicationFormValues) => {
    const text = [
      `Assalomu alaykum! ${settings.name} bog'chasiga ariza:`,
      `Ota-ona: ${values.parentName}`,
      `Telefon: ${values.phone}`,
      `Bola ismi: ${values.childName}`,
      `Yoshi: ${values.childAge}`,
      values.note ? `Izoh: ${values.note}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    setPreparedMessage(text);
    toast.success("Ariza matni tayyorlandi! Telegram orqali yuboring yoki nusxa oling.");
  };

  const handleCopy = async () => {
    if (!preparedMessage) return;
    await navigator.clipboard.writeText(preparedMessage);
    setCopied(true);
    toast.success('Ariza matni nusxalandi');
    setTimeout(() => setCopied(false), 2000);
  };

  const tgUsername = settings.telegramUsername.replace(/^@/, '');
  const tgUrl = preparedMessage
    ? `https://t.me/${tgUsername}?text=${encodeURIComponent(preparedMessage)}`
    : `https://t.me/${tgUsername}`;

  const tierFees = [1600000, 1800000, 2000000];
  const tierLabels = ['Kichik guruh (2–3 yosh)', "O'rta guruh (3–5 yosh)", 'Maktabga tayyorlov (5–7 yosh)'];
  const baseFee = groups[calcAgeTier]?.monthlyFee ?? tierFees[calcAgeTier] ?? 1800000;
  const discountRate = calcChildCount >= 2 ? 0.1 : 0;
  const rawTotal = baseFee * calcChildCount;
  const discountAmt = Math.round(rawTotal * discountRate);
  const finalEstimate = rawTotal - discountAmt;

  const applyCalcToForm = () => {
    const label = groups[calcAgeTier]?.name
      ? `${groups[calcAgeTier].name} (${groups[calcAgeTier].ageRange})`
      : tierLabels[calcAgeTier];
    form.setValue('childAge', label);
    form.setValue(
      'note',
      `Kalkulyator bo'yicha: ${calcChildCount} nafar bola, ${label}, taxminiy oylik: ${formatMoney(finalEstimate)}`
    );
    document.getElementById('ariza-formasi')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="overflow-x-hidden">
      <Helmet>
        <title>{`${settings.name} — Xususiy bog'cha`}</title>
        <meta name="description" content={settings.heroSubtitle} />
        <meta property="og:title" content={`${settings.name} — ${settings.slogan}`} />
        <meta property="og:description" content={settings.heroSubtitle} />
      </Helmet>

      {/* Hero Section */}
      <section className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-20">
        <div className="pointer-events-none absolute -top-20 -left-20 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl dark:bg-sky-500/15" />
        <div className="pointer-events-none absolute top-24 right-0 h-72 w-72 rounded-full bg-amber-300/25 blur-3xl dark:bg-indigo-500/15" />

        <div className="relative grid gap-10 lg:grid-cols-2 lg:items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-6"
          >
            <Badge className="bg-gradient-to-r from-sky-500/15 to-amber-500/20 text-sky-800 dark:text-sky-200 border-sky-300/50 px-3.5 py-1.5 text-xs">
              <Sparkles className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
              {settings.slogan}
            </Badge>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
              {settings.heroTitle}
            </h1>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              {settings.heroSubtitle}
            </p>
            <div className="flex flex-wrap gap-3">
              <a href="#ariza-formasi">
                <Button size="lg" className="rounded-2xl shadow-lg shadow-primary/20">
                  Farzandingizni yozdiring
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </a>
              <Link to="/haqimizda">
                <Button size="lg" variant="outline" className="rounded-2xl">
                  Bog'cha haqida
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap gap-2 pt-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-card/80 px-3 py-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> 24/7 kuzatuv
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-card/80 px-3 py-1.5">
                <Utensils className="h-3.5 w-3.5 text-amber-500" /> 4 mahal ovqat
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-card/80 px-3 py-1.5">
                <Languages className="h-3.5 w-3.5 text-sky-500" /> Ingliz & Rus tili
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="relative"
          >
            <div className="aspect-[4/3] overflow-hidden rounded-3xl border-4 border-white/90 dark:border-slate-800 shadow-2xl bg-gradient-to-br from-sky-100 via-indigo-50 to-amber-100 dark:from-slate-900 dark:via-slate-800 dark:to-indigo-950">
              {settings.heroImageId || settings.heroImageUrl ? (
                <PublishedImage
                  mediaId={settings.heroImageId}
                  src={settings.heroImageUrl}
                  alt={settings.name}
                  className="h-full w-full"
                />
              ) : (
                <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center space-y-4">
                  <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white/90 dark:bg-slate-900/80 shadow-xl text-primary">
                    <HeartHandshake className="h-10 w-10" />
                  </div>
                  <h3 className="text-2xl font-extrabold">{settings.name}</h3>
                  <p className="text-sm text-muted-foreground max-w-xs">
                    Baxtiyor bolalik, zamonaviy ta'lim va mehrli parvarish maskani
                  </p>
                </div>
              )}
            </div>

            <div className="hidden sm:flex absolute -bottom-4 -left-4 rounded-2xl border bg-card/95 backdrop-blur px-4 py-3 shadow-xl items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-extrabold">{settings.experienceYears}+ yil</p>
                <p className="text-[11px] text-muted-foreground">Ishonchli tajriba</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stats */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: 'Tarbiyalanuvchilar',
              value: `${stats.childrenCount > 0 ? stats.childrenCount : 45}+`,
              icon: Baby,
              bg: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
            },
            {
              label: 'Pedagog va tarbiyachilar',
              value: `${stats.employeesCount > 0 ? stats.employeesCount : 12}+`,
              icon: Users,
              bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
            },
            {
              label: 'Yosh guruhlari',
              value: `${stats.groupsCount > 0 ? stats.groupsCount : 3} ta`,
              icon: Sparkles,
              bg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
            },
            {
              label: 'Yillik tajriba',
              value: `${settings.experienceYears} yil`,
              icon: Award,
              bg: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
            },
          ].map((item) => (
            <Card key={item.label} className="rounded-3xl hover:shadow-md transition-shadow">
              <CardContent className="p-6 flex items-center gap-4">
                <div className={`h-14 w-14 rounded-2xl flex items-center justify-center ${item.bg}`}>
                  <item.icon className="h-7 w-7" />
                </div>
                <div>
                  <p className="text-2xl font-extrabold">{item.value}</p>
                  <p className="text-sm text-muted-foreground">{item.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Programs / Advantages */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <Badge variant="default">Afzalliklarimiz</Badge>
          <h2 className="text-3xl font-extrabold">Nega ota-onalar {settings.name}ni tanlashadi?</h2>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {settings.programs.map((prog, idx) => {
            const Icon = PROGRAM_ICONS[prog.icon] || Sparkles;
            const bgs = [
              'bg-sky-50/90 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900',
              'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900',
              'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900',
              'bg-purple-50/90 dark:bg-purple-950/30 border-purple-200 dark:border-purple-900',
            ];
            return (
              <motion.div
                key={idx}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2 }}
              >
                <Card className={`h-full rounded-3xl border ${bgs[idx % bgs.length]}`}>
                  <CardContent className="p-6 space-y-3">
                    <div className="h-12 w-12 rounded-2xl bg-background shadow-sm flex items-center justify-center text-primary">
                      <Icon className="h-6 w-6" />
                    </div>
                    <h3 className="text-lg font-bold">{prog.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{prog.description}</p>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Bento Security & Facilities Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="rounded-3xl bg-gradient-to-br from-sky-500/10 to-indigo-500/10 border-sky-200/60 dark:border-sky-900">
            <CardContent className="p-6 space-y-2">
              <Camera className="h-7 w-7 text-sky-600 dark:text-sky-400" />
              <h3 className="font-bold text-lg">Doimiy xavfsizlik nazorati</h3>
              <p className="text-sm text-muted-foreground">
                Barcha xonalar va hovli hududi kuzatuv kameralari hamda qo'riqlash nazorati ostida.
              </p>
            </CardContent>
          </Card>
          <Card className="rounded-3xl bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border-emerald-200/60 dark:border-emerald-900">
            <CardContent className="p-6 space-y-2">
              <Stethoscope className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-bold text-lg">Kundalik tibbiy ko'rik</h3>
              <p className="text-sm text-muted-foreground">
                Malakali hamshira har kuni ertalab bolalarning sog'lig'ini tekshiradi va filtr nazoratini olib boradi.
              </p>
            </CardContent>
          </Card>
          <Card className="rounded-3xl bg-gradient-to-br from-amber-500/10 to-orange-500/10 border-amber-200/60 dark:border-amber-900">
            <CardContent className="p-6 space-y-2">
              <Clock className="h-7 w-7 text-amber-600 dark:text-amber-400" />
              <h3 className="font-bold text-lg">Qulay ish tartibi</h3>
              <p className="text-sm text-muted-foreground">
                {settings.workingHours} — ishlaydigan ota-onalar uchun moslashtirilgan jadval.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Interactive Showcase Tabs */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge variant="secondary" className="mb-2">Bog'cha hayoti</Badge>
            <h2 className="text-2xl sm:text-3xl font-extrabold">Kun tartibi, menyu va darslar</h2>
          </div>
          <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border bg-card p-1.5">
            {(
              [
                { id: 'schedule', label: 'Kun tartibi', icon: Clock },
                { id: 'menu', label: 'Haftalik menyu', icon: Utensils },
                { id: 'lessons', label: "Mashg'ulotlar", icon: BookOpen },
                { id: 'groups', label: 'Guruhlar', icon: Users },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setShowcaseTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all ${
                  showcaseTab === t.id
                    ? 'bg-primary text-primary-foreground shadow'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                }`}
              >
                <t.icon className="h-4 w-4" />
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <Card className="rounded-3xl">
          <CardContent className="p-6">
            {showcaseTab === 'schedule' && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {settings.dailySchedule.map((item, i) => (
                  <div key={i} className="rounded-2xl border bg-muted/30 p-3.5 flex items-center gap-3">
                    <Badge variant="default" className="shrink-0">{item.time}</Badge>
                    <span className="text-sm font-medium">{item.activity}</span>
                  </div>
                ))}
              </div>
            )}

            {showcaseTab === 'menu' && (
              <div className="grid gap-3 sm:grid-cols-2">
                {menu.length === 0 ? (
                  <p className="text-sm text-muted-foreground col-span-2">
                    Haftalik menyu admin paneldan kiritilganda bu yerda ko'rinadi (Demo ma'lumotlarni yuklang).
                  </p>
                ) : (
                  menu.slice(0, 8).map((m, idx) => (
                    <div key={idx} className="rounded-2xl border bg-muted/30 p-4 space-y-1">
                      <Badge variant="outline">
                        {UZ_WEEKDAYS.find((w) => w.day === m.dayOfWeek)?.label} •{' '}
                        {MEAL_TYPE_LABELS[m.mealType]}
                      </Badge>
                      <p className="font-bold text-sm pt-1">{m.dishName}</p>
                      {m.ingredients && <p className="text-xs text-muted-foreground">{m.ingredients}</p>}
                    </div>
                  ))
                )}
              </div>
            )}

            {showcaseTab === 'lessons' && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {lessons.length === 0 ? (
                  <p className="text-sm text-muted-foreground col-span-3">
                    Ingliz tili, mental arifmetika, rasm, musiqa va logoped mashg'ulotlari jadvali.
                  </p>
                ) : (
                  lessons.slice(0, 9).map((l, idx) => (
                    <div key={idx} className="rounded-2xl border bg-muted/30 p-4 flex items-center justify-between">
                      <div>
                        <p className="font-bold text-sm">{l.subject}</p>
                        <p className="text-xs text-muted-foreground">
                          {l.groupName} • {l.teacherName}
                        </p>
                      </div>
                      <Badge variant="secondary">
                        {UZ_WEEKDAYS.find((w) => w.day === l.dayOfWeek)?.short} {l.startTime}
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            )}

            {showcaseTab === 'groups' && (
              <div className="grid gap-4 sm:grid-cols-3">
                {(groups.length > 0
                  ? groups.map((g) => ({
                      title: g.name,
                      age: g.ageRange,
                      fee: formatMoney(g.monthlyFee),
                      desc: g.description || 'Qulay va xavfsiz muhit',
                      color: g.color,
                    }))
                  : settings.prices.map((p) => ({
                      title: p.title,
                      age: p.ageRange,
                      fee: p.price,
                      desc: p.features.join(' • '),
                      color: '#0EA5E9',
                    }))
                ).map((g, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border p-4 space-y-2"
                    style={{ borderTopWidth: '4px', borderTopColor: g.color }}
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-extrabold">{g.title}</h4>
                      <Badge variant="outline">{g.age}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{g.desc}</p>
                    <p className="text-sm font-bold text-primary pt-1">{g.fee}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Tuition Fee Calculator */}
      <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 lg:px-8">
        <Card className="rounded-3xl border bg-gradient-to-br from-card to-sky-50/50 dark:to-slate-900/60 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <Calculator className="h-5 w-5 text-primary" />
              Oylik to'lov kalkulyatori
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-3 items-center">
            <div className="space-y-1.5">
              <Label>Yosh guruhi</Label>
              <Select
                value={String(calcAgeTier)}
                onChange={(e) => setCalcAgeTier(Number(e.target.value))}
              >
                {(groups.length > 0 ? groups : tierLabels).map((item, idx) => (
                  <option key={idx} value={idx}>
                    {typeof item === 'string' ? item : `${item.name} (${item.ageRange})`}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Bir oiladan bolalar soni</Label>
              <Select
                value={String(calcChildCount)}
                onChange={(e) => setCalcChildCount(Number(e.target.value))}
              >
                <option value="1">1 nafar bola</option>
                <option value="2">2 nafar bola (10% chegirma)</option>
                <option value="3">3 nafar bola (10% chegirma)</option>
              </Select>
            </div>
            <div className="rounded-2xl bg-background border p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Taxminiy oylik to'lov:</span>
                {discountAmt > 0 && (
                  <Badge variant="success">-{formatMoney(discountAmt)} chegirma</Badge>
                )}
              </div>
              <p className="text-2xl font-extrabold text-primary">{formatMoney(finalEstimate)}</p>
              <Button size="sm" variant="outline" className="w-full" onClick={applyCalcToForm}>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Shu hisob bilan ariza yozish
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* Testimonials */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="text-center max-w-xl mx-auto mb-10 space-y-2">
          <Badge variant="secondary">Ota-onalar fikrlari</Badge>
          <h2 className="text-3xl font-extrabold">Biz haqimizda iliq so'zlar</h2>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {settings.testimonials.map((t, idx) => (
            <Card key={idx} className="rounded-3xl">
              <CardContent className="p-6 space-y-4">
                <div className="flex gap-1 text-amber-400">
                  {Array.from({ length: t.rating || 5 }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-current" />
                  ))}
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">“{t.text}”</p>
                <div className="pt-2 border-t">
                  <p className="font-bold text-sm">{t.parentName}</p>
                  <p className="text-xs text-muted-foreground">{t.childGroup}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Application Form */}
      <section id="ariza-formasi" className="mx-auto max-w-4xl px-4 pb-8 sm:px-6 lg:px-8">
        <Card className="rounded-3xl border-2 border-primary/20 shadow-2xl overflow-hidden">
          <div className="bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 p-6 text-white">
            <h2 className="text-2xl font-extrabold">Farzandingizni {settings.name}ga yozdiring</h2>
            <p className="text-sm opacity-90 mt-1">
              Ma'lumotlarni to'ldiring — tayyor ariza matnini darhol Telegramga yuborishingiz yoki
              qo'ng'iroq qilishingiz mumkin.
            </p>
          </div>
          <CardContent className="p-6 space-y-6">
            <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Ota-ona ismi *</Label>
                <Input {...form.register('parentName')} placeholder="Ismingiz" />
                {form.formState.errors.parentName && (
                  <p className="text-xs text-destructive">{form.formState.errors.parentName.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Telefon raqamingiz *</Label>
                <Input {...form.register('phone')} placeholder="+998 90 123 45 67" />
                {form.formState.errors.phone && (
                  <p className="text-xs text-destructive">{form.formState.errors.phone.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Bolaning ismi *</Label>
                <Input {...form.register('childName')} placeholder="Farzandingiz ismi" />
                {form.formState.errors.childName && (
                  <p className="text-xs text-destructive">{form.formState.errors.childName.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Bolaning yoshi / guruhi *</Label>
                <Input {...form.register('childAge')} placeholder="Masalan: 3 yosh" />
                {form.formState.errors.childAge && (
                  <p className="text-xs text-destructive">{form.formState.errors.childAge.message}</p>
                )}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Qo'shimcha izoh (ixtiyoriy)</Label>
                <Textarea
                  {...form.register('note')}
                  rows={2}
                  placeholder="Savolingiz yoki qulay vaqt..."
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-3">
                <Button type="submit" size="lg">
                  Ariza matnini tayyorlash
                </Button>
                <a href={formatPhoneHref(settings.phone)}>
                  <Button type="button" size="lg" variant="outline">
                    <Phone className="h-4 w-4 text-emerald-600" />
                    Qo'ng'iroq qilish ({settings.phone})
                  </Button>
                </a>
              </div>
            </form>

            {preparedMessage && (
              <div className="rounded-2xl border bg-muted/40 p-4 space-y-3">
                <p className="text-xs font-bold uppercase text-muted-foreground">Tayyorlangan ariza matni:</p>
                <pre className="whitespace-pre-wrap text-sm font-sans">{preparedMessage}</pre>
                <div className="flex flex-wrap gap-2">
                  <a href={tgUrl} target="_blank" rel="noreferrer">
                    <Button>
                      <Send className="h-4 w-4" />
                      Telegramda yuborish
                    </Button>
                  </a>
                  <Button type="button" variant="outline" onClick={handleCopy}>
                    {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    {copied ? 'Nusxalandi' : 'Nusxa olish'}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
