# تغيير اسم وأيقونة الموقع

## تغيير الاسم
1. افتح الملف: `BRANDING_CONFIG.json`
2. غيّر القيمتين:
   - `appName`
   - `shortName`
3. شغّل الأمر:

```cmd
npm.cmd run apply-branding
```

سيتم تحديث:
- `index.html`
- `public/manifest.json`
- `src/config/branding.js`

## تغيير الأيقونة
استبدل الملف التالي بصورة أو SVG جديد، مع الحفاظ على نفس الاسم والمسار:

```txt
public/icons/icon.svg
```

إذا أردت صورة PNG بدل SVG، ضعها بنفس المسار والاسم المناسب ثم حدّث `BRANDING_CONFIG.json` وشغّل `npm.cmd run apply-branding`.
