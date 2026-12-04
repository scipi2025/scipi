/**
 * Creates the two admin accounts (only if they don't exist yet) and some sample content.
 *
 *   SEED_ADMIN_PASSWORD='...' SEED_ADMIN2_PASSWORD='...' npm run db:seed
 *
 * Admin passwords are never kept in the code (the repository is public). When a variable is
 * not set, a strong random password is generated and printed once: save it in a password
 * manager. Run the seed in your own terminal, not in CI or a build, so the password stays out of logs.
 * An admin that already exists is left untouched: re-running the seed never changes its password.
 * Passwords are changed from the admin panel: "Schimbă parola" at the bottom of the sidebar.
 */
import { randomBytes } from 'crypto';
import { prisma } from '@/lib/db';
import { hashPassword } from '@/lib/auth';

// Same minimum as "Schimbă parola" in the admin panel
const MIN_PASSWORD_LENGTH = 10;

const ADMINS = [
  { email: 'admin@scipi.ro', name: 'SCIPI Admin', passwordEnv: 'SEED_ADMIN_PASSWORD' },
  { email: 'web.scipi@yahoo.com', name: 'SCIPI Web Admin', passwordEnv: 'SEED_ADMIN2_PASSWORD' },
];

async function seedAdmin({ email, name, passwordEnv }: (typeof ADMINS)[number]) {
  const existing = await prisma.admin.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    console.log(`ℹ️  Admin ${email} already exists: password left unchanged.`);
    return;
  }

  const fromEnv = process.env[passwordEnv] || undefined; // empty counts as not set
  if (fromEnv && fromEnv.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`${passwordEnv} must have at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  // 18 random bytes = 24 URL-safe characters
  const password = fromEnv ?? randomBytes(18).toString('base64url');

  await prisma.admin.create({
    data: { email, name, passwordHash: await hashPassword(password) },
  });

  if (fromEnv) {
    console.log(`✅ Created admin ${email} with the password from ${passwordEnv}.`);
  } else {
    console.log(`✅ Created admin ${email}. ${passwordEnv} is not set, generated password (shown only now):`);
    console.log(`   ${password}`);
  }
}

async function main() {
  console.log('🌱 Seeding database...');

  for (const admin of ADMINS) {
    await seedAdmin(admin);
  }

  // Create some sample partners
  const partners = await Promise.all([
    prisma.partner.upsert({
      where: { id: 'sample-institutional-1' },
      update: {},
      create: {
        id: 'sample-institutional-1',
        name: 'Sample Institutional Partner',
        logoUrl: '/placeholder-logo.png',
        type: 'institutional',
        websiteUrl: 'https://example.com',
        displayOrder: 1,
        isActive: true,
      },
    }),
    prisma.partner.upsert({
      where: { id: 'sample-supporting-1' },
      update: {},
      create: {
        id: 'sample-supporting-1',
        name: 'Sample Supporting Partner',
        logoUrl: '/placeholder-logo.png',
        type: 'supporting',
        websiteUrl: 'https://example.com',
        displayOrder: 2,
        isActive: true,
      },
    }),
  ]);

  console.log(`✅ Created ${partners.length} sample partners`);

  // Create a sample project
  const project = await prisma.project.upsert({
    where: { id: 'sample-project-1' },
    update: {},
    create: {
      id: 'sample-project-1',
      title: 'Sample Research Project',
      slug: 'sample-research-project',
      shortDescription: 'This is a sample research project short description for the card view.',
      detailedDescription: '<p>This is a sample research project detailed description. Replace with actual project details.</p>',
      status: 'ongoing',
      startDate: new Date('2024-01-01'),
      isActive: true,
    },
  });

  console.log('✅ Created sample project:', project.title);

  // Create a sample event
  const event = await prisma.event.upsert({
    where: { id: 'sample-event-1' },
    update: {},
    create: {
      id: 'sample-event-1',
      title: 'Sample Medical Conference',
      slug: 'sample-medical-conference',
      type: 'conference',
      shortDescription: 'This is a sample event short description for the card view.',
      detailedDescription: '<p>This is a sample event detailed description. Replace with actual event details including committees, program, location, etc.</p>',
      imageUrl: null,
      eventDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
      isActive: true,
    },
  });

  console.log('✅ Created sample event:', event.title);

  // Create a sample resource
  const resource = await prisma.resource.upsert({
    where: { id: 'sample-resource-1' },
    update: {},
    create: {
      id: 'sample-resource-1',
      title: 'Sample Medical Guide',
      slug: 'sample-medical-guide',
      description: 'This is a sample resource description. Replace with actual resource details.',
      url: 'https://example.com/guide.pdf',
      type: 'guide',
      isActive: true,
    },
  });

  console.log('✅ Created sample resource:', resource.title);

  console.log('\n🎉 Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
