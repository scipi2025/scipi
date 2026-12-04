import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-guard';
import { buildXlsx, toRomanianTime, type ExcelColumn } from '@/lib/excel-export';
import { countryName } from '@/lib/countries';
import { specialtyLabel } from '@/lib/medical-specialties';
import { MEMBER_TYPES, memberTypeLabel, membershipState } from '@/lib/membership';
import { normalizeEmail } from '@/lib/user-auth';

export const runtime = 'nodejs';

type ExportFile = { name: string; data: Uint8Array<ArrayBuffer> };

// Lookups are Maps rather than plain objects, so odd values (e.g. "constructor") never match Object.prototype keys.
// Platform accounts and membership applications use the same status values.
const STATUS_LABELS = new Map([
  ['pending', 'În așteptare'],
  ['approved', 'Aprobat'],
  ['rejected', 'Respins'],
]);

const PROFESSIONAL_GRADES = new Map([
  ['medic_rezident', 'Medic rezident'],
  ['medic_specialist', 'Medic specialist'],
  ['medic_primar', 'Medic primar'],
  ['student_medicina', 'Student medicină'],
  ['doctorand', 'Doctorand'],
  ['asistent_medical', 'Asistent medical'],
  ['alta', 'Altă categorie'],
]);

// Same filters as the admin users page (and GET /api/users)
const USER_FILTERS = new Map<string, { where: Prisma.UserWhereInput; file: string; sheet: string }>([
  ['pending', { where: { status: 'pending' }, file: 'in-asteptare', sheet: 'Utilizatori în așteptare' }],
  ['approved', { where: { status: 'approved' }, file: 'aprobati', sheet: 'Utilizatori aprobați' }],
  ['rejected', { where: { status: 'rejected' }, file: 'respinsi', sheet: 'Utilizatori respinși' }],
  ['members', { where: { isMember: true }, file: 'membri', sheet: 'Membri SCIPI' }],
  ['all', { where: {}, file: 'toti', sheet: 'Utilizatori' }],
]);

// Same tabs as the admin newsletter page
const NEWSLETTER_FILTERS = new Map<string, { where: Prisma.NewsletterSubscriberWhereInput; file: string }>([
  ['all', { where: {}, file: '' }],
  ['active', { where: { active: true }, file: '-activi' }],
  ['inactive', { where: { active: false }, file: '-inactivi' }],
]);

/** Today in Romania, as yyyy-mm-dd (for file names). */
const today = () => toRomanianTime(new Date()).toISOString().slice(0, 10);

async function exportUsers(status: string): Promise<ExportFile | null> {
  const filter = USER_FILTERS.get(status);
  if (!filter) return null;

  const [users, subscribers] = await Promise.all([
    prisma.user.findMany({
      where: filter.where,
      orderBy: { createdAt: 'desc' },
      select: {
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        institution: true,
        country: true,
        specialty: true,
        specialtyOther: true,
        healthProfessional: true,
        status: true,
        language: true,
        isMember: true,
        memberType: true,
        memberUntil: true,
        reviewedAt: true,
        reviewedBy: true,
        lastLoginAt: true,
        createdAt: true,
      },
    }),
    prisma.newsletterSubscriber.findMany({ where: { active: true }, select: { email: true } }),
  ]);
  const subscribed = new Set(subscribers.map((subscriber) => normalizeEmail(subscriber.email)));

  const memberLabel = { active: 'Da', expired: 'Expirat', none: 'Nu' } as const;

  const columns: ExcelColumn<(typeof users)[number]>[] = [
    { header: 'Prenume', value: (user) => user.firstName },
    { header: 'Nume', value: (user) => user.lastName },
    { header: 'Email', value: (user) => user.email },
    { header: 'Telefon', value: (user) => user.phone },
    { header: 'Instituție', value: (user) => user.institution },
    { header: 'Țara', value: (user) => countryName(user.country, 'ro') },
    { header: 'Specialitate', value: (user) => specialtyLabel(user.specialty, user.specialtyOther, 'ro') },
    { header: 'Profesionist în sănătate', value: (user) => user.healthProfessional },
    { header: 'Status cont', value: (user) => STATUS_LABELS.get(user.status) ?? user.status },
    { header: 'Înregistrat la', value: (user) => user.createdAt },
    { header: 'Verificat la', value: (user) => user.reviewedAt },
    { header: 'Verificat de', value: (user) => user.reviewedBy },
    { header: 'Ultima autentificare', value: (user) => user.lastLoginAt },
    { header: 'Membru SCIPI', value: (user) => memberLabel[membershipState(user)] },
    { header: 'Tip membru', value: (user) => (user.isMember ? memberTypeLabel(user.memberType, 'ro') : null) },
    { header: 'Membru valabil până la', value: (user) => (user.isMember ? user.memberUntil : null), dateOnly: true },
    { header: 'Abonat la newsletter', value: (user) => subscribed.has(normalizeEmail(user.email)) },
    { header: 'Limba e-mailuri', value: (user) => (user.language === 'en' ? 'EN' : 'RO') },
  ];

  return {
    name: `scipi-utilizatori-${filter.file}-${today()}.xlsx`,
    data: await buildXlsx(filter.sheet, columns, users),
  };
}

async function exportNewsletter(status: string): Promise<ExportFile | null> {
  const filter = NEWSLETTER_FILTERS.get(status);
  if (!filter) return null;

  const [subscribers, users] = await Promise.all([
    prisma.newsletterSubscriber.findMany({ where: filter.where, orderBy: { createdAt: 'desc' } }),
    prisma.user.findMany({ select: { email: true, firstName: true, lastName: true } }),
  ]);
  const usersByEmail = new Map(users.map((user) => [normalizeEmail(user.email), user]));

  const columns: ExcelColumn<(typeof subscribers)[number]>[] = [
    { header: 'Email', value: (subscriber) => subscriber.email },
    { header: 'Activ', value: (subscriber) => subscriber.active },
    { header: 'Abonat la', value: (subscriber) => subscriber.createdAt },
    { header: 'Actualizat la', value: (subscriber) => subscriber.updatedAt },
    { header: 'Are cont pe platformă', value: (subscriber) => usersByEmail.has(normalizeEmail(subscriber.email)) },
    {
      header: 'Nume',
      value: (subscriber) => {
        const user = usersByEmail.get(normalizeEmail(subscriber.email));
        return user ? `${user.firstName} ${user.lastName}` : null;
      },
    },
  ];

  return {
    name: `scipi-abonati-newsletter${filter.file}-${today()}.xlsx`,
    data: await buildXlsx('Abonați newsletter', columns, subscribers),
  };
}

async function exportMembershipApplications(): Promise<ExportFile> {
  const applications = await prisma.membershipApplication.findMany({ orderBy: { createdAt: 'desc' } });

  const columns: ExcelColumn<(typeof applications)[number]>[] = [
    { header: 'Prenume', value: (app) => app.firstName },
    { header: 'Nume', value: (app) => app.lastName },
    { header: 'Email', value: (app) => app.email },
    { header: 'Țara', value: (app) => countryName(app.country, 'ro') },
    { header: 'Grad profesional', value: (app) => PROFESSIONAL_GRADES.get(app.professionalGrade) ?? app.professionalGrade },
    { header: 'Altă categorie profesională', value: (app) => app.otherProfessionalGrade },
    { header: 'Specialitate medicală', value: (app) => app.medicalSpecialty },
    { header: 'Grad didactic', value: (app) => app.academicDegree },
    { header: 'Afiliere instituțională', value: (app) => app.institutionalAffiliation },
    {
      header: 'Tip membru',
      value: (app) => MEMBER_TYPES.find((type) => type.value === app.membershipType)?.ro ?? app.membershipType,
    },
    { header: 'Interese de cercetare', value: (app) => app.researchInterests },
    { header: 'Acord GDPR', value: (app) => app.gdprConsent },
    { header: 'Acord plată cotizație', value: (app) => app.feeConsent },
    { header: 'Acord newsletter', value: (app) => app.newsletterConsent },
    { header: 'Status', value: (app) => STATUS_LABELS.get(app.status) ?? app.status },
    { header: 'Trimisă la', value: (app) => app.createdAt },
    { header: 'Revizuită la', value: (app) => app.reviewedAt },
    { header: 'Note de revizuire', value: (app) => app.reviewNotes },
    { header: 'Actualizată la', value: (app) => app.updatedAt },
  ];

  return {
    name: `scipi-cereri-membru-${today()}.xlsx`,
    data: await buildXlsx('Cereri de membru', columns, applications),
  };
}

// GET /api/admin/export/users?status=pending|approved|rejected|members|all
// GET /api/admin/export/newsletter?status=all|active|inactive
// GET /api/admin/export/membership-applications
// Downloads the list as an Excel file (admin only).
export async function GET(request: NextRequest, { params }: { params: Promise<{ list: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { list } = await params;
  const status = new URL(request.url).searchParams.get('status') || 'all';

  try {
    let file: ExportFile | null;
    switch (list) {
      case 'users':
        file = await exportUsers(status);
        break;
      case 'newsletter':
        file = await exportNewsletter(status);
        break;
      case 'membership-applications':
        file = await exportMembershipApplications();
        break;
      default:
        return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }
    if (!file) return NextResponse.json({ error: 'invalid_status' }, { status: 400 });

    return new NextResponse(file.data, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${file.name}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error(`Error exporting ${list}:`, error);
    return NextResponse.json({ error: 'Failed to export' }, { status: 500 });
  }
}
