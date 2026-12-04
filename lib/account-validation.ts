import { z } from 'zod';
import { countryCodes } from './countries';
import { OTHER_SPECIALTY, specialtyCodes } from './medical-specialties';

// Profile fields shared by sign-up and "Date personale" editing
const profileShape = {
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(40).optional().nullable(),
  institution: z.string().trim().min(2).max(200),
  country: z.string().refine((code) => countryCodes.has(code)),
  specialty: z.string().refine((code) => specialtyCodes.has(code)),
  specialtyOther: z.string().trim().max(150).optional().nullable(),
};

const otherSpecialtyFilled = (data: { specialty: string; specialtyOther?: string | null }) =>
  data.specialty !== OTHER_SPECIALTY || !!data.specialtyOther?.trim();

export const profileSchema = z
  .object(profileShape)
  .refine(otherSpecialtyFilled, { path: ['specialtyOther'] });

export const registerSchema = z
  .object({
    ...profileShape,
    email: z.string().trim().email().max(200),
    password: z.string().min(8).max(200),
    healthProfessional: z.literal(true),
    termsAccepted: z.literal(true),
    // site language at sign-up: the language of the e-mails sent to the user
    language: z.enum(['ro', 'en']).default('ro'),
  })
  .refine(otherSpecialtyFilled, { path: ['specialtyOther'] });

export type ProfileInput = z.infer<typeof profileSchema>;
