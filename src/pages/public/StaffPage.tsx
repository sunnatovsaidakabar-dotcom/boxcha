import { Helmet } from 'react-helmet-async';
import { Award, GraduationCap, Users } from 'lucide-react';
import { usePublicSiteData } from '@/hooks/usePublicSiteData';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { PublishedImage } from '@/components/shared/PublishedImage';
import { EmptyState } from '@/components/shared/EmptyState';

export default function StaffPage() {
  const { data } = usePublicSiteData();
  const { settings, employees } = data;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <Helmet>
        <title>{`Pedagoglar va tarbiyachilar | ${settings.name}`}</title>
        <meta
          name="description"
          content={`${settings.name} bog'chasining tajribali pedagoglari va tarbiyachilari jamoasi`}
        />
      </Helmet>

      <div className="space-y-2 max-w-2xl">
        <Badge variant="default">Jamoamiz</Badge>
        <h1 className="text-3xl font-extrabold">Pedagoglar va tarbiyachilar</h1>
        <p className="text-muted-foreground">
          Bolajonlarga mehr bilan ta'lim va tarbiya beruvchi malakali mutaxassislarimiz
        </p>
      </div>

      {employees.length === 0 ? (
        <EmptyState
          title="Xodimlar ro'yxati hali chop etilmagan"
          description="Admin paneldagi Ishchilar bo'limida 'Saytda ko'rsatish' belgisini yoqing."
          icon={<Users className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {employees.map((emp) => (
            <Card key={emp.id} className="rounded-3xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow">
              <PublishedImage
                src={emp.imagePath}
                alt={emp.fullName}
                className="h-64 w-full object-top"
              />
              <CardContent className="p-6 space-y-3">
                <div>
                  <Badge variant="secondary" className="mb-2">
                    {emp.position}
                  </Badge>
                  <h3 className="text-xl font-extrabold">{emp.fullName}</h3>
                </div>

                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-amber-500" />
                    Tajriba: {emp.experienceYears} yil
                  </span>
                  {emp.education && (
                    <span className="inline-flex items-center gap-1">
                      <GraduationCap className="h-3.5 w-3.5 text-sky-500" />
                      {emp.education}
                    </span>
                  )}
                </div>

                {emp.bio && (
                  <p className="text-sm text-muted-foreground leading-relaxed">{emp.bio}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
