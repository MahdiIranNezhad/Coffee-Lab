# راهنمای نگهداری و توسعه

راهنمای کارهای روزمره: ویرایش، آزمون، ثبت تغییرات، انتشار نسخهٔ جدید و انتشار کاتالوگ. برای میزبانی و عیب‌یابی سایت، [DEPLOYMENT.md](DEPLOYMENT.md) را ببینید.

همهٔ دستورها را در PowerShell و داخل پوشهٔ پروژه اجرا کنید.

## چرخهٔ کار معمول

1. فایل‌ها را ویرایش کنید.
2. اگر چیزی در `data/` تغییر کرد، بستهٔ داده را بسازید و آزمون بگیرید:

   ```powershell
   npm test
   ```

   این دستور اول `js/catalog-data.js` را از روی `data/*.json` می‌سازد و بعد همهٔ آزمون‌ها را اجرا می‌کند.
3. `index.html` را مستقیم باز کنید و تغییر را ببینید.
4. تغییرات را ببینید:

   ```powershell
   git status
   ```

5. ثبت و ارسال:

   ```powershell
   git add -A
   ```

   ```powershell
   git commit -m "Short English description of the change"
   ```

   ```powershell
   git push
   ```

6. یکی دو دقیقه بعد، سایت آنلاین به‌روز است.

> **هرگز `js/catalog-data.js` را دستی ویرایش نکنید.** این فایل خروجی `npm run build` است. اگر `data/` را تغییر دهید و build نکنید، سایت هنوز دادهٔ قبلی را نشان می‌دهد.

## پیام commit

پیام‌ها به انگلیسی، کوتاه و با فعل امری نوشته می‌شوند:

- `Add Kenya AA to catalog`
- `Fix filter panel scroll on mobile`
- `Update roast tips for moka pot`

## انتشار کاتالوگ جدید (به‌روزرسانی آنلاین داخل برنامه)

برنامه در «تنظیمات و داده ← به‌روزرسانی آنلاین» می‌تواند کاتالوگ جدید را از سایت بگیرد. نشانی مانیفست برای کاربران:

```text
https://mahdiirannezhad.github.io/coffee_lab/updates/manifest.json
```

برنامه فقط وقتی کاتالوگ را «جدیدتر» می‌داند که `catalogVersion` آن بزرگ‌تر باشد. مراحل:

1. `data/catalog.json` را ویرایش کنید.
2. مقدار `catalogVersion` در همان فایل را بالا ببرید. قالب: `YYYY.MM.DD-N` (مثلاً `2026.12.05-1`؛ برای انتشار دوم در همان روز `2026.12.05-2`).
3. اگر تاریخ داده‌ها تغییر کرده، `asOf` را هم به‌روز کنید.
4. ساخت، آزمون و به‌روزرسانی مانیفست با یک دستور:

   ```powershell
   npm run release
   ```

   این دستور `updates/manifest.json` را خودکار به‌روز می‌کند: نسخهٔ کاتالوگ، تاریخ انتشار، نشانی کاتالوگ و چک‌سام SHA-256.
5. commit و push کنید (بخش «چرخهٔ کار معمول»).

> **مانیفست را بعد از آخرین تغییر `catalog.json` بسازید.** اگر کاتالوگ بعد از ساخت مانیفست تغییر کند، چک‌سام مطابقت نمی‌کند و برنامه هشدار «با مانیفست مطابق نیست» می‌دهد. در این صورت فقط `npm run manifest` را دوباره اجرا کنید و push کنید.

اگر نشانی سایت عوض شد (مثلاً دامنهٔ اختصاصی)، نشانی جدید را بدهید:

```powershell
node scripts/update-manifest.cjs --url https://example.com/data/catalog.json
```

و مقدار `DEFAULT_URL` در `scripts/update-manifest.cjs` را هم عوض کنید.

## انتشار نسخهٔ جدید برنامه

وقتی ویژگی یا اصلاح مهمی اضافه شد:

1. شمارهٔ نسخه را در `package.json` (فیلد `version`) بالا ببرید:
   - اصلاح خطا: `1.3.0` به `1.3.1`
   - ویژگی جدید: `1.3.0` به `1.4.0`
   - تغییر ناسازگار در ساختار داده: `1.3.0` به `2.0.0`
2. یک بخش جدید در بالای [CHANGELOG.md](../CHANGELOG.md) بنویسید.
3. اجرا کنید:

   ```powershell
   npm run release
   ```

4. commit و push کنید.
5. برای نسخه برچسب (tag) بزنید و آن را در گیت‌هاب ثبت کنید:

   ```powershell
   git tag v1.4.0
   ```

   ```powershell
   git push origin v1.4.0
   ```

   ```powershell
   gh release create v1.4.0 --title "v1.4.0" --notes "See CHANGELOG.md"
   ```

   گیت‌هاب برای هر release یک فایل zip از کد می‌سازد. پس دیگر لازم نیست zip دستی در `dist/` بسازید.

## تغییر ساختار ذخیره‌سازی

اگر شکل دادهٔ ذخیره‌شده در مرورگر کاربر عوض شود:

1. `schemaVersion` را در `data/schema-version.json` یک واحد بالا ببرید.
2. مهاجرت مربوط را در `js/core/storage.js` اضافه کنید تا دادهٔ قدیمی کاربران از بین نرود.
3. برای مهاجرت آزمون بنویسید (`tests/import-export.test.cjs`).

ساختار فیلدهای کاتالوگ در [DATA_SCHEMA.md](DATA_SCHEMA.md) است.

## بازگرداندن اشتباه

| وضعیت | دستور |
|---|---|
| تغییرات یک فایل را قبل از commit دور بریزید | `git restore path/to/file` |
| آخرین commit را قبل از push اصلاح کنید | `git commit --amend` |
| یک commit منتشرشده را خنثی کنید | `git revert <commit-id>` و سپس `git push` |
| فهرست commitها | `git log --oneline` |

> روی شاخهٔ `main` از `git push --force` استفاده نکنید؛ تاریخچه را پاک می‌کند.

## فهرست فایل‌های راهنما

| فایل | محتوا |
|---|---|
| [README.md](../README.md) | معرفی، اجرا، بخش‌ها، داده‌ها و آزمون‌ها |
| [docs/DEPLOYMENT.md](DEPLOYMENT.md) | انتشار روی GitHub Pages، عیب‌یابی، رایانهٔ جدید |
| [docs/MAINTENANCE.md](MAINTENANCE.md) | همین راهنما |
| [docs/DATA_SCHEMA.md](DATA_SCHEMA.md) | ساختار داده‌ها |
| [CHANGELOG.md](../CHANGELOG.md) | تاریخچهٔ نسخه‌ها |
