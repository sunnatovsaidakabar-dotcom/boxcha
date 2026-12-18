import * as React from 'react';
import { Helmet } from 'react-helmet-async';
import { motion } from 'framer-motion';
import { Clock, CheckCircle2, ChevronDown, BookOpenCheck, ShieldCheck } from 'lucide-react';
import { usePublicSiteData } from '@/hooks/usePublicSiteData';
import { formatMoney } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function AboutPage() {
  const { data } = usePublicSiteData();
  const { settings, groups } = data;
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-16">
      <Helmet>
        <title>{`Bog'cha haqida | ${settings.name}`}</title>
        <meta name="description" content={settings.mission} />
        <meta property="og:title" content={`Bog'cha haqida — ${settings.name}`} />
      </Helmet>

      {/* History & Mission */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid gap-6 lg:grid-cols-2"
      >
        <Card className="rounded-3xl bg-sky-50/70 dark:bg-sky-950/20">
          <CardHeader>
            <Badge className="w-fit mb-2">Tariximiz</Badge>
            <CardTitle className="text-2xl">{settings.name} haqida</CardTitle>
          </CardHeader>
          <CardContent className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            {settings.history}
          </CardContent>
        </Card>

        <Card className="rounded-3xl bg-amber-50/70 dark:bg-amber-950/20">
          <CardHeader>
            <Badge variant="secondary" className="w-fit mb-2">
              Missiyamiz
            </Badge>
            <CardTitle className="text-2xl">Maqsad va qadriyatlar</CardTitle>
          </CardHeader>
          <CardContent className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            {settings.mission}
          </CardContent>
        </Card>
      </motion.section>

      {/* Education Program */}
      <section className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-2xl font-extrabold flex items-center gap-2">
            <BookOpenCheck className="h-6 w-6 text-primary" />
            Ta'lim dasturi
          </h2>
          <p className="text-sm text-muted-foreground">
            Har bir yosh toifasiga mos rivojlantiruvchi mashg'ulotlar
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {settings.programs.map((p, i) => (
            <Card key={i} className="rounded-3xl">
              <CardContent className="p-5 space-y-2">
                <h3 className="font-bold">{p.title}</h3>
                <p className="text-sm text-muted-foreground">{p.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Daily Schedule */}
      <section className="space-y-6">
        <h2 className="text-2xl font-extrabold flex items-center gap-2">
          <Clock className="h-6 w-6 text-emerald-600" />
          Kun tartibi
        </h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {settings.dailySchedule.map((item, i) => (
            <Card key={i} className="rounded-2xl">
              <CardContent className="p-4 flex items-center gap-3">
                <Badge variant="default" className="shrink-0">
                  {item.time}
                </Badge>
                <span className="text-sm font-medium">{item.activity}</span>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Groups */}
      {groups.length > 0 && (
        <section className="space-y-6">
          <h2 className="text-2xl font-extrabold">Yosh guruhlarimiz</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => (
              <Card key={g.id} className="rounded-3xl overflow-hidden">
                <div className="h-2 w-full" style={{ backgroundColor: g.color }} />
                <CardContent className="p-6 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-extrabold">{g.name}</h3>
                    <Badge variant="outline">{g.ageRange}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{g.description || "Qulay va xavfsiz guruh muhiti"}</p>
                  <p className="text-sm font-bold text-primary pt-2">
                    Oylik to'lov: {formatMoney(g.monthlyFee)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Prices */}
      <section className="space-y-6">
        <h2 className="text-2xl font-extrabold">Narxlar va tariflar</h2>
        <div className="grid gap-6 md:grid-cols-3">
          {settings.prices.map((tier, idx) => (
            <Card key={idx} className="rounded-3xl border-2">
              <CardHeader>
                <Badge variant="secondary" className="w-fit">
                  {tier.ageRange}
                </Badge>
                <CardTitle className="text-xl mt-2">{tier.title}</CardTitle>
                <p className="text-2xl font-extrabold text-primary">{tier.price}</p>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {tier.features.map((f, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{f}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Admission Rules */}
      <section>
        <Card className="rounded-3xl bg-emerald-50/70 dark:bg-emerald-950/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-emerald-600" />
              Qabul qoidalari va kerakli hujjatlar
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            {settings.admissionRules}
          </CardContent>
        </Card>
      </section>

      {/* FAQ Accordion */}
      <section className="space-y-6 max-w-3xl mx-auto">
        <h2 className="text-2xl font-extrabold text-center">Ko'p so'raladigan savollar (FAQ)</h2>
        <div className="space-y-3">
          {settings.faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className="rounded-2xl border bg-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between p-4 text-left font-bold text-sm sm:text-base hover:bg-muted/40"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-sm text-muted-foreground border-t pt-3">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
