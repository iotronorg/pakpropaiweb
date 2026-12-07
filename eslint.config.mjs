import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import designSystem from "./eslint-rules/design-system.cjs";

/**
 * Code already on the design system (FE-FOUND-013). Legacy screens (`/agent`, `/organization`, `/admin`,
 * the landing page, old `components/*`) are not listed: they would fail en masse. Add a path here when
 * its screen is migrated; never remove one.
 */
const MIGRATED = [
  "src/features/**/*.{ts,tsx}",
  "src/components/layout/workspace/**/*.{ts,tsx}",
  "src/components/SessionExpiredDialog.tsx",
  "src/components/ui/{Avatar,Button,Choice,Combobox,DataTable,Dialog,DropdownMenu,EmptyState,ErrorState,Field,Input,MarketInputs,Popover,Select,Sheet,Skeleton,StatTile,StatusBadge,Stepper,Surface,Tabs,Toast,Tooltip}.tsx",
  "src/app/w/**/*.{ts,tsx}",
  "src/app/account/**/*.{ts,tsx}",
  "src/app/{403,login,register,forgot-password,terms,privacy-policy}/**/*.{ts,tsx}",
  // FE-PUB-001 link resolver pages
  "src/app/{leads,appointments,viewings,threads,inbox}/**/*.{ts,tsx}",
  "src/lib/links/**/*.ts",
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: MIGRATED,
    plugins: { "design-system": designSystem },
    rules: {
      "design-system/no-raw-styles": "error",
      // FRONTEND_QA_STRATEGY "Static": API calls go through the shared client (cookies, refresh, tenant header).
      "no-restricted-globals": [
        "error",
        { name: "fetch", message: "Use the shared API client (`@/lib/api`), which handles cookies, refresh and the organization header." },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: "No raw HTML in migrated screens: render text, or sanitise in one reviewed helper.",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
