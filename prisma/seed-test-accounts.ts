/**
 * LOCAL TESTING ONLY – creates one test admin and one test platform user.
 * Do not run against production.
 *
 *   npm run db:seed:test
 *
 * Re-running resets the test user back to "pending" so the approval flow can be tried again.
 */
import { prisma } from '@/lib/db';
import { hashPassword } from '@/lib/auth';

const TEST_ADMIN = {
  email: 'admin.test@scipi.local',
  password: '1qaz!QAZ',
  name: 'Admin Test',
};

const TEST_USER = {
  email: 'utilizator.test@scipi.local',
  password: '1qaz!QAZ',
  firstName: 'Utilizator',
  lastName: 'Test',
  institution: 'Spital Test',
  country: 'RO',
  specialty: 'boli_infectioase',
};

async function main() {
  // Test accounts have known passwords: only ever create them in a local database
  const dbHost = (() => {
    try {
      return new URL(process.env.DATABASE_URL || '').hostname;
    } catch {
      return '';
    }
  })();
  if (process.env.NODE_ENV === 'production' || !['localhost', '127.0.0.1', '::1'].includes(dbHost)) {
    throw new Error(`Refusing to create test accounts on a non-local database (${dbHost || 'unknown host'})`);
  }

  const admin = await prisma.admin.upsert({
    where: { email: TEST_ADMIN.email },
    update: { passwordHash: await hashPassword(TEST_ADMIN.password), name: TEST_ADMIN.name },
    create: {
      email: TEST_ADMIN.email,
      passwordHash: await hashPassword(TEST_ADMIN.password),
      name: TEST_ADMIN.name,
    },
  });

  const userData = {
    passwordHash: await hashPassword(TEST_USER.password),
    firstName: TEST_USER.firstName,
    lastName: TEST_USER.lastName,
    institution: TEST_USER.institution,
    country: TEST_USER.country,
    specialty: TEST_USER.specialty,
    healthProfessional: true,
    gdprConsent: true,
    termsAcceptedAt: new Date(),
    status: 'pending',
    reviewedAt: null,
    reviewedBy: null,
  };

  const user = await prisma.user.upsert({
    where: { email: TEST_USER.email },
    update: userData,
    create: { email: TEST_USER.email, ...userData },
  });
  await prisma.userSession.deleteMany({ where: { userId: user.id } });

  console.log('✅ Test admin  :', admin.email, '→ login at /login');
  console.log('✅ Test user   :', user.email, '(status: pending) → login at /login after approval');
  console.log('   Passwords are defined at the top of prisma/seed-test-accounts.ts');
}

main()
  .catch((e) => {
    console.error('❌ Error creating test accounts:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
