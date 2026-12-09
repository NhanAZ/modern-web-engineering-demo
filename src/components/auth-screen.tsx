"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Brand } from "@/components/app-shell";
import { LocalizedLink } from "@/components/localized-link";
import { LocaleSwitcher, ThemeMenu } from "@/components/theme-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { localizePath, type AppLocale } from "@/lib/locales";

type AuthMode = "sign-in" | "sign-up" | "forgot-password";

export function AuthScreen({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("auth");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [complete, setComplete] = useState(false);
  const title = mode === "sign-in" ? t("signInTitle") : mode === "sign-up" ? t("signUpTitle") : t("forgotTitle");
  const description = mode === "sign-in" ? t("signInDescription") : mode === "sign-up" ? t("signUpDescription") : t("forgotDescription");

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (mode === "sign-up" && name.trim().length < 2) next.name = t("invalidName");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = t("invalidEmail");
    if (mode !== "forgot-password" && password.length < 8) next.password = t("invalidPassword");
    setErrors(next);
    if (Object.keys(next).length) {
      toast.error(t("checkDetails"), { description: t("noCredentials") });
      return;
    }
    if (mode === "forgot-password") {
      setComplete(true);
      toast.success(t("resetPreview"), { description: t("noEmail") });
      return;
    }
    toast.success(mode === "sign-in" ? t("demoOpened") : t("accountPreview"), { description: mode === "sign-in" ? t("noCredentials") : t("noAccount") });
    router.push(localizePath("/dashboard/", locale as AppLocale));
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-topline"><Brand /><div className="auth-topline-actions"><LocaleSwitcher className="w-[138px]" /><ThemeMenu /></div></div>
        <LocalizedLink href={mode === "forgot-password" ? "/sign-in/" : "/"} className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft aria-hidden="true" />{mode === "forgot-password" ? t("backToSignIn") : t("backToDaymark")}</LocalizedLink>
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("previewLabel")}</p>
        <h1 id="auth-title">{complete ? t("checkInbox") : title}</h1>
        <p>{complete ? `${t("noEmailSent")} (${email})` : description}</p>

        {!complete && <form className="auth-form" onSubmit={submit} noValidate>
          {mode === "sign-up" && <div className="field"><Label htmlFor="auth-name">{t("name")}</Label><Input id="auth-name" autoComplete="name" placeholder={t("namePlaceholder")} value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(errors.name)} />{errors.name && <p className="field-error" role="alert">{errors.name}</p>}</div>}
          <div className="field"><Label htmlFor="auth-email">{t("email")}</Label><Input id="auth-email" type="email" autoComplete="email" placeholder={t("emailPlaceholder")} value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={Boolean(errors.email)} />{errors.email && <p className="field-error" role="alert">{errors.email}</p>}</div>
          {mode !== "forgot-password" && <div className="field"><div className="flex items-center justify-between"><Label htmlFor="auth-password">{t("password")}</Label>{mode === "sign-in" && <LocalizedLink className="text-xs text-muted-foreground underline underline-offset-4" href="/forgot-password/">{t("forgotPassword")}</LocalizedLink>}</div><div className="relative"><Input id="auth-password" type={visible ? "text" : "password"} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} placeholder={t("passwordPlaceholder")} className="pr-11" value={password} onChange={(event) => setPassword(event.target.value)} aria-invalid={Boolean(errors.password)} /><Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1/2 -translate-y-1/2" aria-label={visible ? t("hidePassword") : t("showPassword")} onClick={() => setVisible((current) => !current)}>{visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}</Button></div>{errors.password && <p className="field-error" role="alert">{errors.password}</p>}</div>}
          <Button type="submit" className="mt-1 w-full">{mode === "sign-in" ? t("signInAction") : mode === "sign-up" ? t("signUpAction") : t("resetAction")}<ArrowRight aria-hidden="true" /></Button>
        </form>}

        {complete && <div className="auth-success"><div role="status" className="rounded-md border border-border bg-muted/40 p-4 text-sm leading-6 text-muted-foreground">{t("noEmailSent")}</div><Button variant="outline" asChild><LocalizedLink href="/sign-in/">{t("returnToSignIn")}</LocalizedLink></Button></div>}
        <p className="auth-disclosure">{t("disclosure")}</p>
        {mode !== "forgot-password" && <p className="auth-footer">{mode === "sign-in" ? t("newToDaymark") : t("alreadyHaveAccount")} <LocalizedLink href={mode === "sign-in" ? "/sign-up/" : "/sign-in/"}>{mode === "sign-in" ? t("createDemoAccount") : t("signInLink")}</LocalizedLink></p>}
      </section>
    </main>
  );
}
