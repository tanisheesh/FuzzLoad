# Accessibility Statement — FuzzLoad

**FuzzLoad** is committed to providing an accessible experience for all users, including people navigating with keyboards, screen readers, zoom, or reduced-motion preferences.

---

## Conformance Target

We aim to conform to **WCAG 2.1 Level AA** across all core user workflows on [https://fuzzload.tanisheesh.in](https://fuzzload.tanisheesh.in).

---

## Supported Environments

| Category | Supported Targets |
|---|---|
| **Desktop Browsers** | Latest Chromium (Chrome / Edge), Firefox, and Safari (`1280px+`) |
| **Mobile Viewports** | Modern iOS Safari and Android Chrome (`375px+`, zero horizontal scroll) |
| **Input & Navigation** | Full keyboard navigation (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`) with visible `focus-visible` indicators |
| **Assistive Technology** | Semantic HTML landmarks (`<main>`, `<nav>`, `<footer>`), labeled form controls, and ARIA live regions (`aria-live="polite"`) for dynamic status |

---

## Built-In Practices & Testing

- **Semantic structure & contrast:** Text and interactive controls target WCAG AA contrast ratios (≥ 4.5:1 normal text, ≥ 3:1 large text and UI components).
- **Predictable async states:** The prober writes progress and errors to a live log region, and values stay `—` until they are measured.
- **Automated verification:** Playwright + `@axe-core/playwright` scan `/`, `/dashboard`, `/playground`, `/how-it-works`, `/privacy`, and `/terms` at `375px` and `1280px`, and CI fails on critical or serious WCAG violations.

---

## Known Limitations

| Area | Limitation | Planned Mitigation / Workaround |
|---|---|---|
| Dashboard charts (SVG) | Time series and membership curves are not exposed point by point to screen readers | Current values are shown as text in the KPI strip, and the benchmark has an HTML table |
| `/api-docs` | Rendered by the third-party Scalar viewer, which our automated checks do not cover | The raw OpenAPI document is available at `/api/openapi.json` |

---

## Reporting Accessibility Barriers

If you encounter an accessibility barrier on **FuzzLoad**, please let us know so we can fix it:

1. **GitHub Issue:** [Open a bug report](../../issues/new?template=bug_report.yml) mentioning the page URL, browser/assistive tech used, and barrier encountered.
2. **Email:** [hi@tanisheesh.in](mailto:hi@tanisheesh.in) with the subject `Accessibility: FuzzLoad`.

We aim to acknowledge accessibility reports within **5 business days** and prioritize fixes that block core navigation or content access.

---

<div align="center">

<h3>Tanish Poddar</h3>

<a href="https://tanisheesh.in"><img src="https://img.shields.io/badge/Website-tanisheesh.in-111111?style=flat-square&logo=googlechrome&logoColor=white" alt="Website"></a>
<a href="https://linkedin.com/in/tanisheesh"><img src="https://img.shields.io/badge/LinkedIn-tanisheesh-0A66C2?style=flat-square" alt="LinkedIn"></a>
<a href="https://github.com/tanisheesh"><img src="https://img.shields.io/badge/GitHub-tanisheesh-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub"></a>
<a href="mailto:hi@tanisheesh.in"><img src="https://img.shields.io/badge/Email-hi%40tanisheesh.in-EA4335?style=flat-square&logo=gmail&logoColor=white" alt="Email"></a>

</div>
