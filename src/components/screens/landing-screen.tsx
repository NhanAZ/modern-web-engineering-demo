"use client";

import { ArrowRight, Check, CircleCheck, Layers2, ListTodo, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { LocalizedLink } from "@/components/localized-link";
import { LandingFooter, PublicHeader } from "@/components/app-shell";
import { StatusBadge } from "@/components/ui-kit";
import { useWorkspaceData } from "@/components/providers";

function ProductPreview() {
  const t = useTranslations("landing");
  const common = useTranslations("common");
  const { tasks, projects } = useWorkspaceData();
  const activeTasks = tasks.filter((task) => task.status !== "Done").slice(0, 3);
  return (
    <section className="workspace-preview" aria-label={t("previewTitle")}>
      <div className="preview-toolbar"><div><p>{t("previewLabel")}</p><strong>{t("previewTitle")}</strong></div><CircleCheck data-geometry="preview-status-icon" className="size-4 text-muted-foreground" aria-hidden="true" /></div>
      <div className="preview-metrics">
        <div className="preview-metric"><span>{common("projects")}</span><strong>{projects.filter((project) => project.status !== "Complete").length}</strong></div>
        <div className="preview-metric"><span>{common("tasks")}</span><strong>{tasks.filter((task) => task.status !== "Done").length}</strong></div>
        <div className="preview-metric"><span>{t("completedTasks")}</span><strong>{tasks.filter((task) => task.status === "Done").length}</strong></div>
      </div>
      <div className="preview-list-heading">{common("tasks")}</div>
      {activeTasks.map((task) => (
        <div className="preview-task" key={task.id}>
          <span data-geometry="preview-task-icon-container" className="preview-task-icon"><ListTodo data-geometry="row-icon" className="size-4 text-muted-foreground" aria-hidden="true" /></span>
          <div><strong>{task.title}</strong><span>{task.project} · {task.assignee}</span></div>
          <StatusBadge status={task.status} />
        </div>
      ))}
      <div className="preview-footnote">{t("previewFootnote")}</div>
    </section>
  );
}

export function LandingScreen() {
  const t = useTranslations("landing");
  return (
    <div className="public-page">
      <PublicHeader>
        <nav aria-label={t("product")} className="public-nav">
          <a href="#product">{t("product")}</a>
          <a href="#features">{t("whyDaymark")}</a>
          <a href="#pricing">{t("pricing")}</a>
        </nav>
        <div className="public-header-auth"><LocalizedLink href="/sign-in/" className="text-sm text-muted-foreground hover:text-foreground">{t("signIn")}</LocalizedLink><Button size="lg" asChild><LocalizedLink href="/dashboard/">{t("openWorkspace")}</LocalizedLink></Button></div>
      </PublicHeader>

      <main>
        <section className="landing-container landing-hero" id="product">
          <div className="hero-copy">
            <p className="hero-eyebrow">{t("eyebrow")}</p>
            <h1>{t("headline")}</h1>
            <p>{t("intro")}</p>
            <div className="hero-actions"><Button size="lg" asChild><LocalizedLink href="/dashboard/">{t("explore")}<ArrowRight aria-hidden="true" /></LocalizedLink></Button><Button size="lg" variant="outline" asChild><a href="#features">{t("seeProduct")}</a></Button></div>
          </div>
          <ProductPreview />
        </section>

        <section className="landing-section" id="features">
          <div className="landing-container">
            <div className="section-intro"><h2>{t("featuresTitle")}</h2><p>{t("featuresIntro")}</p></div>
            <div className="feature-grid">
              <article className="feature-item"><Layers2 aria-hidden="true" /><h3>{t("featureOneTitle")}</h3><p>{t("featureOneBody")}</p></article>
              <article className="feature-item"><ListTodo aria-hidden="true" /><h3>{t("featureTwoTitle")}</h3><p>{t("featureTwoBody")}</p></article>
              <article className="feature-item"><Users aria-hidden="true" /><h3>{t("featureThreeTitle")}</h3><p>{t("featureThreeBody")}</p></article>
            </div>
          </div>
        </section>

        <section className="landing-section" id="pricing">
          <div className="landing-container pricing-layout">
            <div className="section-intro"><p className="hero-eyebrow">{t("pricingEyebrow")}</p><h2>{t("pricingTitle")}</h2><p>{t("pricingBody")}</p></div>
            <section className="surface pricing-panel" aria-label={t("pricingTitle")}>
              <div><h3 className="section-title">Daymark Team</h3><div className="pricing-price">$8<span>{t("perMember")}</span></div><p className="pricing-note">{t("pricingNote")}</p></div>
              <div className="pricing-list"><div className="pricing-list-title">{t("included")}</div>{[t("pricingItemOne"), t("pricingItemTwo"), t("pricingItemThree")].map((item) => <div className="pricing-list-item" key={item}><Check aria-hidden="true" />{item}</div>)}</div>
              <div className="pricing-panel-footer"><Button asChild><LocalizedLink href="/sign-up/">{t("tryDemo")}<ArrowRight aria-hidden="true" /></LocalizedLink></Button><span>{t("pricingCtaNote")}</span></div>
            </section>
          </div>
        </section>

        <section className="landing-section" id="faq">
          <div className="landing-container">
            <div className="section-intro"><h2>{t("faqTitle")}</h2></div>
            <Accordion type="single" collapsible className="faq-list">
              <AccordionItem value="account"><AccordionTrigger>{t("faqOneQuestion")}</AccordionTrigger><AccordionContent>{t("faqOneAnswer")}</AccordionContent></AccordionItem>
              <AccordionItem value="payment"><AccordionTrigger>{t("faqTwoQuestion")}</AccordionTrigger><AccordionContent>{t("faqTwoAnswer")}</AccordionContent></AccordionItem>
              <AccordionItem value="sharing"><AccordionTrigger>{t("faqThreeQuestion")}</AccordionTrigger><AccordionContent>{t("faqThreeAnswer")}</AccordionContent></AccordionItem>
            </Accordion>
          </div>
        </section>

        <section className="landing-container cta-band">
          <div><h2>{t("ctaTitle")}</h2><p>{t("ctaBody")}</p></div>
          <Button size="lg" asChild><LocalizedLink href="/dashboard/">{t("explore")}<ArrowRight aria-hidden="true" /></LocalizedLink></Button>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
