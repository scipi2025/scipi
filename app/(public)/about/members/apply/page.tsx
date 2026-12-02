"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, Send, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/lib/language-context";
import { countries } from "@/lib/countries";

export default function MembershipApplicationPage() {
  const { t, language } = useLanguage();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    country: "",
    professionalGrade: "",
    otherProfessionalGrade: "",
    medicalSpecialty: "",
    academicDegree: "",
    institutionalAffiliation: "",
    membershipType: "",
    researchInterests: "",
    gdprConsent: false,
    feeConsent: false,
    newsletterConsent: false,
  });


  const professionalGrades = [
    { value: "medic_rezident", label: t("form.residentPhysician") },
    { value: "medic_specialist", label: t("form.specialistPhysician") },
    { value: "medic_primar", label: t("form.seniorPhysician") },
    { value: "student_medicina", label: t("form.medicalStudent") },
    { value: "doctorand", label: t("form.phdStudent") },
    { value: "asistent_medical", label: t("form.nurse") },
    { value: "alta", label: t("form.otherCategory") },
  ];

  const membershipTypes = [
    { value: "membru_activ", label: t("form.activeMember") },
    { value: "membru_asociat", label: t("form.associateMember") },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!formData.membershipType) {
      setError(language === "en" ? "Please select a membership type." : "Vă rugăm să selectați tipul de membru.");
      return;
    }

    if (!formData.gdprConsent || !formData.feeConsent) {
      setError(language === "en" ? "You must agree to the mandatory agreements." : "Acordurile obligatorii trebuie bifate.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/membership", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || (language === "en" ? "Error submitting application" : "Eroare la trimiterea cererii"));
      }

      setIsSuccess(true);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : (language === "en" ? "An error occurred. Please try again." : "A apărut o eroare. Vă rugăm să încercați din nou.");
      setError(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" asChild>
          <Link href="/about/members">
            <ArrowLeft className="mr-2 size-4" />
            {language === "en" ? "Back to Members" : "Înapoi la Membri"}
          </Link>
        </Button>

        <Card className="border-green-200 bg-green-50 dark:bg-green-950/20">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="flex size-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900">
                <CheckCircle2 className="size-10 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold">
                {language === "en" ? "Application Submitted Successfully!" : "Cerere Trimisă cu Succes!"}
              </h2>
              <p className="text-muted-foreground">
                {language === "en" 
                  ? "Thank you for your interest in SRIID. Your application has been registered." 
                  : "Vă mulțumim pentru interesul manifestat față de SCIPI. Cererea dumneavoastră a fost înregistrată."}
              </p>

              <Button asChild className="mt-4">
                <Link href="/about/members">
                  {language === "en" ? "Back to Members Page" : "Înapoi la Pagina Membri"}
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" asChild>
        <Link href="/about/members">
          <ArrowLeft className="mr-2 size-4" />
          {language === "en" ? "Back to Members" : "Înapoi la Membri"}
        </Link>
      </Button>

      <div className="space-y-4">
        <h1 className="text-4xl font-bold tracking-tight">
          {t("form.title")}
        </h1>
        <div className="h-1 w-20 bg-primary rounded-full" />
      </div>

      <Card>
        <CardHeader>
          <CardDescription>
            {t("form.intro")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Personal Information */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">{t("form.personalInfo")}</h3>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="firstName">{t("form.firstName")} *</Label>
                  <Input
                    id="firstName"
                    required
                    value={formData.firstName}
                    onChange={(e) =>
                      setFormData({ ...formData, firstName: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="lastName">{t("form.lastName")} *</Label>
                  <Input
                    id="lastName"
                    required
                    value={formData.lastName}
                    onChange={(e) =>
                      setFormData({ ...formData, lastName: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">{t("form.email")} *</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="country">{t("form.country")} *</Label>
                <select
                  id="country"
                  required
                  value={formData.country}
                  onChange={(e) =>
                    setFormData({ ...formData, country: e.target.value })
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="">
                    {language === "en" ? "Select a country" : "Selectează țara"}
                  </option>
                  {[...countries]
                    .sort((a, b) => {
                      const nameA = language === "en" ? a.nameEn : a.nameRo;
                      const nameB = language === "en" ? b.nameEn : b.nameRo;
                      return nameA.localeCompare(nameB);
                    })
                    .map((country) => (
                      <option key={country.code} value={country.code}>
                        {language === "en" ? country.nameEn : country.nameRo}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Professional Information */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">{t("form.professionalInfo")}</h3>

              <div className="space-y-2">
                <Label htmlFor="professionalGrade">{t("form.professionalGrade")} *</Label>
                <div className="space-y-2">
                  {professionalGrades.map((option) => (
                    <div
                      key={option.value}
                      className="flex items-center space-x-2"
                    >
                      <input
                        type="radio"
                        id={option.value}
                        name="professionalGrade"
                        value={option.value}
                        required
                        checked={formData.professionalGrade === option.value}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            professionalGrade: e.target.value,
                          })
                        }
                        className="size-4"
                      />
                      <Label
                        htmlFor={option.value}
                        className="font-normal cursor-pointer"
                      >
                        {option.label}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>

              {formData.professionalGrade === "alta" && (
                <div className="space-y-2">
                  <Label htmlFor="otherProfessionalGrade">
                    {language === "en" ? "Specify category" : "Specificați categoria"} *
                  </Label>
                  <Input
                    id="otherProfessionalGrade"
                    required
                    value={formData.otherProfessionalGrade}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        otherProfessionalGrade: e.target.value,
                      })
                    }
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="medicalSpecialty">
                  {t("form.medicalSpecialty")} *
                </Label>
                <Input
                  id="medicalSpecialty"
                  required
                  value={formData.medicalSpecialty}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      medicalSpecialty: e.target.value,
                    })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="academicDegree">{t("form.academicDegree")}</Label>
                <Input
                  id="academicDegree"
                  placeholder={language === "en" ? "E.g.: Assistant Professor, Associate Professor, Professor" : "Ex: Asistent universitar, Conferențiar, Profesor"}
                  value={formData.academicDegree}
                  onChange={(e) =>
                    setFormData({ ...formData, academicDegree: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="institutionalAffiliation">
                  {t("form.institutionalAffiliation")} *
                </Label>
                <Input
                  id="institutionalAffiliation"
                  required
                  placeholder={language === "en" ? "E.g.: Clinical Hospital of Infectious Diseases" : "Ex: Spitalul Clinic de Boli Infecțioase Cluj-Napoca"}
                  value={formData.institutionalAffiliation}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      institutionalAffiliation: e.target.value,
                    })
                  }
                />
              </div>
            </div>

            {/* Membership Type */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">{t("form.membershipType")}</h3>
              <div className="space-y-2">
                {membershipTypes.map((option) => (
                  <div
                    key={option.value}
                    className="flex items-center space-x-2"
                  >
                    <input
                      type="radio"
                      id={option.value}
                      name="membershipType"
                      value={option.value}
                      required
                      checked={formData.membershipType === option.value}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          membershipType: e.target.value,
                        })
                      }
                      className="size-4"
                    />
                    <Label
                      htmlFor={option.value}
                      className="font-normal cursor-pointer"
                    >
                      {option.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            {/* Research Interests */}
            <div className="space-y-2">
              <Label htmlFor="researchInterests">
                {t("form.whyJoin")} *
              </Label>
              <Textarea
                id="researchInterests"
                required
                rows={6}
                value={formData.researchInterests}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    researchInterests: e.target.value,
                  })
                }
                placeholder={language === "en" ? "Briefly describe your motivation and research interests..." : "Descrieți pe scurt motivația dumneavoastră și interesele de cercetare..."}
              />
            </div>

            {/* Consents */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">
                {t("form.agreements")}
              </h3>

              <div className="flex items-start space-x-2">
                <Checkbox
                  id="gdprConsent"
                  required
                  checked={formData.gdprConsent}
                  onCheckedChange={(checked) =>
                    setFormData({
                      ...formData,
                      gdprConsent: checked as boolean,
                    })
                  }
                />
                <Label
                  htmlFor="gdprConsent"
                  className="font-normal leading-relaxed cursor-pointer"
                >
                  {t("form.gdprConsent")} *
                </Label>
              </div>

              <div className="flex items-start space-x-2">
                <Checkbox
                  id="feeConsent"
                  required
                  checked={formData.feeConsent}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, feeConsent: checked as boolean })
                  }
                />
                <Label
                  htmlFor="feeConsent"
                  className="font-normal leading-relaxed cursor-pointer"
                >
                  {t("form.feeConsent")} *
                </Label>
              </div>

              <div className="space-y-2">
                <h4 className="font-medium">{t("form.optional")}</h4>
                <div className="flex items-start space-x-2">
                  <Checkbox
                    id="newsletterConsent"
                    checked={formData.newsletterConsent}
                    onCheckedChange={(checked) =>
                      setFormData({
                        ...formData,
                        newsletterConsent: checked as boolean,
                      })
                    }
                  />
                  <Label
                    htmlFor="newsletterConsent"
                    className="font-normal leading-relaxed cursor-pointer"
                  >
                    {t("form.newsletterConsent")}
                  </Label>
                </div>
              </div>
            </div>

            {error && (
              <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg">
                <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>{language === "en" ? "Submitting..." : "Trimitere..."}</>
              ) : (
                <>
                  <Send className="mr-2 size-4" />
                  {t("form.submit")}
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
