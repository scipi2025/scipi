// Medical specialties offered at account registration. "other" lets the user type their own.
export interface MedicalSpecialty {
  code: string;
  ro: string;
  en: string;
}

export const OTHER_SPECIALTY = 'other';

export const medicalSpecialties: MedicalSpecialty[] = [
  { code: 'boli_infectioase', ro: 'Boli infecțioase', en: 'Infectious diseases' },
  { code: 'gastroenterologie', ro: 'Gastroenterologie', en: 'Gastroenterology' },
  { code: 'medicina_interna', ro: 'Medicină internă', en: 'Internal medicine' },
  { code: 'medicina_familie', ro: 'Medicină de familie', en: 'Family medicine' },
  { code: 'pediatrie', ro: 'Pediatrie', en: 'Paediatrics' },
  { code: 'microbiologie', ro: 'Microbiologie medicală', en: 'Medical microbiology' },
  { code: 'medicina_laborator', ro: 'Medicină de laborator', en: 'Laboratory medicine' },
  { code: 'epidemiologie', ro: 'Epidemiologie', en: 'Epidemiology' },
  { code: 'sanatate_publica', ro: 'Sănătate publică și management', en: 'Public health and management' },
  { code: 'pneumologie', ro: 'Pneumologie', en: 'Pulmonology' },
  { code: 'dermatovenerologie', ro: 'Dermatovenerologie', en: 'Dermatovenereology' },
  { code: 'obstetrica_ginecologie', ro: 'Obstetrică-ginecologie', en: 'Obstetrics and gynaecology' },
  { code: 'ati', ro: 'Anestezie și terapie intensivă', en: 'Anaesthesia and intensive care' },
  { code: 'medicina_urgenta', ro: 'Medicină de urgență', en: 'Emergency medicine' },
  { code: 'hematologie', ro: 'Hematologie', en: 'Haematology' },
  { code: 'oncologie', ro: 'Oncologie medicală', en: 'Medical oncology' },
  { code: 'nefrologie', ro: 'Nefrologie', en: 'Nephrology' },
  { code: 'cardiologie', ro: 'Cardiologie', en: 'Cardiology' },
  { code: 'neurologie', ro: 'Neurologie', en: 'Neurology' },
  { code: 'chirurgie', ro: 'Chirurgie generală', en: 'General surgery' },
  { code: 'radiologie', ro: 'Radiologie și imagistică medicală', en: 'Radiology and medical imaging' },
  { code: 'anatomie_patologica', ro: 'Anatomie patologică', en: 'Pathology' },
  { code: 'farmacologie_clinica', ro: 'Farmacologie clinică', en: 'Clinical pharmacology' },
  { code: 'farmacie', ro: 'Farmacie', en: 'Pharmacy' },
  { code: 'asistenta_medicala', ro: 'Asistență medicală (asistent medical)', en: 'Nursing' },
  { code: 'medicina_dentara', ro: 'Medicină dentară', en: 'Dentistry' },
];

export const specialtyCodes = new Set([...medicalSpecialties.map((s) => s.code), OTHER_SPECIALTY]);

export function sortedSpecialties(language: 'ro' | 'en') {
  return [...medicalSpecialties].sort((a, b) => a[language].localeCompare(b[language], language));
}

/** Human-readable specialty: the list label, or the free text typed for "other". */
export function specialtyLabel(
  code: string | null | undefined,
  other: string | null | undefined,
  language: 'ro' | 'en'
) {
  if (!code) return '';
  if (code === OTHER_SPECIALTY) return other || (language === 'en' ? 'Other' : 'Altă specialitate');
  return medicalSpecialties.find((s) => s.code === code)?.[language] ?? code;
}
