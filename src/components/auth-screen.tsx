"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Brand } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AuthMode = "sign-in" | "sign-up" | "forgot-password";

export function AuthScreen({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [complete, setComplete] = useState(false);

  const heading = mode === "sign-in" ? "Welcome back" : mode === "sign-up" ? "Make room for good work" : "Reset your password";
  const description = mode === "sign-in" ? "Sign in to your Daymark workspace." : mode === "sign-up" ? "Create an account to start a calmer cadence." : "Enter the email address associated with your account.";
  const validateEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (mode === "sign-up" && name.trim().length < 2) next.name = "Enter your name.";
    if (!validateEmail.test(email.trim())) next.email = "Enter a valid email address.";
    if (mode !== "forgot-password" && password.length < 8) next.password = "Use at least 8 characters.";
    setErrors(next);
    if (Object.keys(next).length) { toast.error("Check your details", { description: "This demo does not send or save login information." }); return; }
    if (mode === "forgot-password") {
      setComplete(true);
      toast.success("Request preview ready", { description: "No email was sent. This is a simulated authentication flow." });
      return;
    }
    toast.success(mode === "sign-in" ? "Demo workspace opened" : "Demo account preview created", { description: "No credentials were sent or saved." });
    router.push("/dashboard/");
  };

  return <main className="auth-shell">
    <aside className="auth-aside"><div className="relative z-10"><Brand /><div className="mt-24 max-w-[420px]"><div className="mb-4 text-[10px] font-semibold uppercase tracking-[.18em] text-[#aac9b7]">The Daymark way</div><h1 className="text-4xl font-semibold leading-tight tracking-[-.06em]">Move the work.<br />Keep your balance.</h1><p className="mt-5 max-w-[330px] text-sm leading-6 text-[#c6d8ce]">One steady place for plans, people, and meaningful progress.</p><div className="mt-9 space-y-4 text-xs text-[#dce9e1]">{["See what is moving, at a glance", "Give good ideas somewhere to land", "Make room for the next right thing"].map((item) => <div key={item} className="flex items-center gap-2.5"><span className="grid size-4 place-items-center rounded-full bg-white/10"><ShieldCheck className="size-2.5" /></span>{item}</div>)}</div></div></div><div className="relative z-10 flex items-center justify-between text-[10px] text-[#bbd0c4]"><span>© 2026 Daymark</span><span>Interactive frontend preview</span></div><div className="pointer-events-none absolute -bottom-32 -right-28 size-[420px] rounded-full border border-white/10" /><div className="pointer-events-none absolute -bottom-16 -right-12 size-[300px] rounded-full border border-white/10" /></aside>
    <section className="auth-form-panel"><div className="auth-form">
      <div className="mb-10 flex items-center justify-between md:hidden"><Brand /><span className="rounded border border-border px-2 py-1 text-[9px] text-muted-foreground">DEMO</span></div>
      <Link href={mode === "forgot-password" ? "/sign-in/" : "/"} className="mb-8 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />{mode === "forgot-password" ? "Back to sign in" : "Back to Daymark"}</Link>
      <div className="eyebrow">Daymark workspace</div><h2 className="mt-2 text-2xl font-semibold tracking-[-.045em]">{complete ? "Check your inbox" : heading}</h2><p className="mt-2 text-xs leading-5 text-muted-foreground">{complete ? `If this were connected, a reset link would be sent to ${email}. No email has been sent in this demo.` : description}</p>
      {!complete && <form className="mt-7 space-y-4" onSubmit={submit} noValidate>
        {mode === "sign-up" && <div><Label htmlFor="auth-name" className="field-label">Full name</Label><Input id="auth-name" autoComplete="name" placeholder="Your name" value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(errors.name)} />{errors.name && <p className="field-error" role="alert">{errors.name}</p>}</div>}
        <div><Label htmlFor="auth-email" className="field-label">Email address</Label><div className="relative"><Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input id="auth-email" type="email" autoComplete="email" placeholder="you@company.com" className="pl-9" value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={Boolean(errors.email)} />{errors.email && <p className="field-error" role="alert">{errors.email}</p>}</div></div>
        {mode !== "forgot-password" && <div><div className="mb-1.5 flex items-center justify-between"><Label htmlFor="auth-password" className="field-label mb-0">Password</Label>{mode === "sign-in" && <Link href="/forgot-password/" className="text-[10px] text-[var(--primary)] hover:underline">Forgot password?</Link>}</div><div className="relative"><LockKeyhole className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input id="auth-password" type={visible ? "text" : "password"} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} placeholder="At least 8 characters" className="pl-9 pr-10" value={password} onChange={(event) => setPassword(event.target.value)} aria-invalid={Boolean(errors.password)} /><Button type="button" variant="ghost" size="icon-sm" className="absolute right-1 top-1/2 -translate-y-1/2" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible((current) => !current)}>{visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</Button></div>{errors.password && <p className="field-error" role="alert">{errors.password}</p>}</div>}
        <Button type="submit" className="mt-2 w-full">{mode === "sign-in" ? "Open demo workspace" : mode === "sign-up" ? "Create demo account" : "Preview password reset"}<ArrowRight className="size-3.5" /></Button>
      </form>}
      {complete && <Button className="mt-7 w-full" variant="outline" asChild><Link href="/sign-in/">Return to sign in</Link></Button>}
      <p className="mt-6 rounded-lg border border-border bg-muted/50 px-3 py-2.5 text-[10px] leading-5 text-muted-foreground">Demo only. Authentication is not connected. Information typed here is not sent to a server or stored.</p>
      {mode !== "forgot-password" && <p className="mt-6 text-center text-[11px] text-muted-foreground">{mode === "sign-in" ? "New to Daymark?" : "Already have an account?"} <Link href={mode === "sign-in" ? "/sign-up/" : "/sign-in/"} className="font-semibold text-[var(--primary)] hover:underline">{mode === "sign-in" ? "Create a demo account" : "Sign in"}</Link></p>}
    </div></section>
  </main>;
}
