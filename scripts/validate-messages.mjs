import { readFileSync } from "node:fs";

const locales = ["en", "vi"];

function readLocale(locale) {
  const url = new URL(`../src/messages/${locale}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8"));
}

function flattenMessages(value, prefix = "", output = new Map()) {
  if (typeof value === "string") {
    output.set(prefix, value);
    return output;
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`Message at ${prefix || "<root>"} must be a string or nested object.`);
  }

  for (const [key, child] of Object.entries(value)) {
    flattenMessages(child, prefix ? `${prefix}.${key}` : key, output);
  }

  return output;
}

function placeholders(message) {
  return [...message.matchAll(/\{[^{}]+\}/g)].map(([placeholder]) => placeholder).sort();
}

const messages = Object.fromEntries(locales.map((locale) => [locale, flattenMessages(readLocale(locale))]));
const [referenceLocale, ...translatedLocales] = locales;
const reference = messages[referenceLocale];

for (const locale of translatedLocales) {
  const translated = messages[locale];
  const missing = [...reference.keys()].filter((key) => !translated.has(key));
  const extra = [...translated.keys()].filter((key) => !reference.has(key));

  if (missing.length || extra.length) {
    throw new Error(`${locale} message keys differ from ${referenceLocale}. Missing: ${missing.join(", ") || "none"}. Extra: ${extra.join(", ") || "none"}.`);
  }

  const mismatched = [...reference.keys()].filter((key) => JSON.stringify(placeholders(reference.get(key))) !== JSON.stringify(placeholders(translated.get(key))));

  if (mismatched.length) {
    throw new Error(`${locale} placeholder contracts differ from ${referenceLocale}: ${mismatched.join(", ")}`);
  }
}

console.log(`Validated ${reference.size} message keys and placeholders across ${locales.join(" and ")}.`);
