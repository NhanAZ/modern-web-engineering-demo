import { createRequire } from "node:module";
import path from "node:path";
import { readdirSync, readFileSync } from "node:fs";

const THEME_TOKENS = ["background", "foreground", "card", "popover", "primary", "secondary", "muted", "accent", "destructive", "border", "input", "ring"];

/** @param {{ components: any, dependencies: Record<string, string>, globalCss: string, design: string, directPrimitiveImports?: Array<{ module: string, file: string, line: number }> }} input */
export function evaluateFoundationContract({ components, dependencies, globalCss, design, directPrimitiveImports = [] }) {
  const errors = [];
  if (!components?.style) errors.push("components.json must declare the shadcn style used by editable UI source.");
  if (components?.tailwind?.css !== "src/app/globals.css") errors.push("components.json and the application must identify one Tailwind/theme CSS entry point.");
  if (/^radix-/i.test(components?.style ?? "") && !dependencies?.["radix-ui"]) errors.push("Radix shadcn style must match the installed Radix primitive package.");
  if (/^base-/i.test(components?.style ?? "") && !dependencies?.["@base-ui/react"]) errors.push("Base UI shadcn style must match the installed Base UI primitive package.");

  for (const imported of ['@import "tailwindcss";', '@import "shadcn/tailwind.css";']) {
    if (!globalCss.includes(imported)) errors.push(`The global foundation is missing ${imported}`);
  }
  if (!/@theme\s+inline\s*\{/.test(globalCss)) errors.push("Tailwind v4 semantic utility aliases must have one @theme inline owner.");
  if (!/@layer\s+base\s*\{[\s\S]*?@apply\s+border-border\s+outline-ring\/50/.test(globalCss)) errors.push("The semantic border and outline defaults must be applied in the global base layer.");

  const themeBlock = (selector) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return globalCss.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
  };
  const light = themeBlock(":root");
  const dark = themeBlock(".dark");
  const aliases = themeBlock("@theme inline");
  for (const token of THEME_TOKENS) {
    if (!new RegExp(`--${token}\\s*:`).test(light)) errors.push(`Semantic token --${token} has no light-theme value in :root.`);
    if (!new RegExp(`--color-${token}\\s*:\\s*var\\(--${token}\\)`).test(aliases)) errors.push(`Tailwind token --color-${token} must map to semantic token --${token}.`);
    if (!new RegExp(`--${token}\\s*:`).test(dark)) errors.push(`Semantic token --${token} has no dark-theme value in .dark.`);
  }
  if (/(?:#[\da-f]{3,8}\b|(?:oklch|rgb|hsl)a?\s*\()/i.test(design)) errors.push("DESIGN.md duplicates literal color values; keep runtime values in the global semantic token source.");
  if (!design.includes("## Decision ownership")) errors.push("DESIGN.md must identify the owner for design decisions and runtime values.");
  for (const imported of directPrimitiveImports) errors.push(`Primitive import bypasses src/components/ui: ${imported.file}:${imported.line} (${imported.module}).`);

  return {
    errors,
    summary: {
      shadcnStyle: components?.style ?? "missing",
      primitivePackage: dependencies?.["radix-ui"] ? "radix-ui" : dependencies?.["@base-ui/react"] ? "@base-ui/react" : "unresolved",
      semanticTokensChecked: THEME_TOKENS.length,
      directPrimitiveImports: directPrimitiveImports.length,
    },
  };
}

function listSourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) return listSourceFiles(file);
    return /\.(?:tsx?|jsx?)$/.test(entry.name) ? [file] : [];
  });
}

export function auditProjectFoundation(root = process.cwd()) {
  root = path.resolve(root);
  const requireFromProject = createRequire(path.join(root, "package.json"));
  const ts = requireFromProject("typescript");
  const directPrimitiveImports = [];
  for (const file of listSourceFiles(path.join(root, "src"))) {
    const relative = path.relative(root, file).replaceAll("\\", "/");
    if (relative.startsWith("src/components/ui/")) continue;
    const content = readFileSync(file, "utf8");
    const kind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : file.endsWith(".jsx") ? ts.ScriptKind.JSX : file.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS;
    const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, kind);
    const visit = (node) => {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && /^(?:radix-ui|@radix-ui\/)/.test(node.moduleSpecifier.text)) {
        directPrimitiveImports.push({ module: node.moduleSpecifier.text, file: relative, line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1 });
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  const components = JSON.parse(readFileSync(path.join(root, "components.json"), "utf8"));
  const manifest = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
  const result = evaluateFoundationContract({
    components,
    dependencies: { ...manifest.dependencies, ...manifest.devDependencies },
    globalCss: readFileSync(path.join(root, components.tailwind.css), "utf8"),
    design: readFileSync(path.join(root, "DESIGN.md"), "utf8"),
    directPrimitiveImports,
  });
  return { ...result, sourcePrimitiveImports: directPrimitiveImports };
}
