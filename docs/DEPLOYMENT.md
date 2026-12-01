# راهنمای انتشار و میزبانی

این راهنما توضیح می‌دهد پروژه کجا منتشر شده، انتشار چطور کار می‌کند و اگر مشکلی پیش آمد چه کنید.

## نشانی‌ها

| مورد | نشانی |
|---|---|
| مخزن گیت‌هاب | https://github.com/MahdiIranNezhad/coffee_lab |
| سایت آنلاین | https://mahdiirannezhad.github.io/coffee_lab/ |
| کاتالوگ آنلاین | https://mahdiirannezhad.github.io/coffee_lab/data/catalog.json |
| مانیفست به‌روزرسانی | https://mahdiirannezhad.github.io/coffee_lab/updates/manifest.json |
| تنظیمات انتشار سایت | https://github.com/MahdiIranNezhad/coffee_lab/settings/pages |

## انتشار چطور کار می‌کند

- سایت با **GitHub Pages** و مستقیم از شاخهٔ `main` و ریشهٔ مخزن (`/`) ساخته می‌شود.
- مرحلهٔ ساخت جداگانه‌ای روی سرور وجود ندارد. همان فایل‌هایی که push می‌کنید، عیناً منتشر می‌شوند.
- فایل خالی `.nojekyll` در ریشه باعث می‌شود گیت‌هاب فایل‌ها را بدون پردازش Jekyll منتشر کند. این فایل را حذف نکنید.
- همهٔ مسیرهای `index.html` نسبی‌اند، پس سایت در زیرپوشهٔ `/coffee_lab/` درست کار می‌کند. در کد جدید هم مسیر را با `/` شروع نکنید.
- بعد از هر push، ساخت سایت معمولاً یک تا دو دقیقه طول می‌کشد.

## چه چیزهایی منتشر نمی‌شوند

فهرست در فایل `.gitignore` است:

- `dist/` (بسته‌های zip نسخه‌ها)
- `.claude/` (تنظیمات محلی)
- `CoffeeLab_AI_Agent_Build_Spec.md` و `IMPLEMENTATION_REPORT.md`
- `node_modules/`

این فایل‌ها فقط روی رایانهٔ شما می‌مانند. **چون در گیت‌هاب نسخهٔ پشتیبان ندارند، خودتان از آن‌ها پشتیبان بگیرید.**

> مخزن عمومی است. هر فایلی که commit و push شود برای همه قابل مشاهده است. اطلاعات شخصی، رمز یا کلید را هرگز داخل پروژه نگذارید.

## بررسی وضعیت انتشار

وضعیت آخرین ساخت سایت:

```powershell
gh api repos/MahdiIranNezhad/coffee_lab/pages/builds/latest --jq .status
```

مقدار `built` یعنی سایت به‌روز است، `building` یعنی در حال ساخت و `errored` یعنی خطا رخ داده است. همین وضعیت در زبانهٔ **Actions** مخزن هم دیده می‌شود.

## عیب‌یابی

| مشکل | راه‌حل |
|---|---|
| تغییرات در سایت دیده نمی‌شود | یکی دو دقیقه صبر کنید، سپس صفحه را با `Ctrl+F5` تازه کنید. وضعیت ساخت را بررسی کنید. |
| خطای 404 برای یک فایل | بررسی کنید فایل در `.gitignore` نباشد و push شده باشد. بزرگی و کوچکی حروف نام فایل در گیت‌هاب مهم است. |
| سایت کاملاً از دسترس خارج شد | در تنظیمات انتشار سایت بررسی کنید منبع روی `main` و `/ (root)` باشد. |
| `git push` خطای ورود می‌دهد | دستور `gh auth login` را دوباره اجرا کنید. |
| فرمان `gh` شناخته نمی‌شود | پنجرهٔ PowerShell را ببندید و دوباره باز کنید، یا از مسیر کامل `C:\Program Files\GitHub CLI\gh.exe` استفاده کنید. |

## دامنهٔ اختصاصی (اختیاری)

اگر بعداً دامنهٔ شخصی خواستید:

1. در تنظیمات انتشار سایت، دامنه را در بخش **Custom domain** وارد کنید. گیت‌هاب یک فایل `CNAME` به مخزن اضافه می‌کند.
2. در پنل دامنه، یک رکورد `CNAME` به `mahdiirannezhad.github.io` بسازید.
3. گزینهٔ **Enforce HTTPS** را روشن کنید.
4. نشانی `catalogUrl` را به دامنهٔ جدید تغییر دهید (بخش «انتشار کاتالوگ جدید» در [MAINTENANCE.md](MAINTENANCE.md)).

## راه‌اندازی روی رایانهٔ جدید

```powershell
winget install --id GitHub.cli -e
```

```powershell
gh auth login --hostname github.com --git-protocol https --web
```

```powershell
gh repo clone MahdiIranNezhad/coffee_lab CoffeeLab
```

برای اجرای ساخت و آزمون‌ها، Node.js هم لازم است:

```powershell
winget install --id OpenJS.NodeJS.LTS -e
```
