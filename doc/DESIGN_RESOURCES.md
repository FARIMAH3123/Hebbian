# Hebbian Design Resources

This file registers immutable UI assets copied from the read-only `RESOURCE DESIGN` folder. Treat every code snippet here as a production asset: copy it verbatim when implementing the same visual element. Do not modify the `RESOURCE DESIGN` folder.

## Typography

```css
body{margin:0;background:#EDE8DF;font-family:'Vazirmatn',sans-serif;-webkit-font-smoothing:antialiased;}
```

Use local `@fontsource/vazirmatn` in the Next.js app. Do not reintroduce runtime Google Fonts.

## Color Tokens

```text
Canvas: #EDE8DF
Ink: #23232B
Ink Panel: #16161D
Primary Red: #D81A3E
Primary Red Deep: #B01030
Danger Red: #A8071F
Learning Green: #4E8C1E
Learning Green Light: #7FD43B
Teacher/Info Blue: #2C6FB5
Gold: #C98A00
Gold Deep: #9A6B00
Card Border: #E8E1D4
Header Border: #E0DACE
Muted Text: #6E6A5E
Secondary Muted Text: #9A9382
Raised Surface: #FBF9F4
Form Surface: #FBFAF6
Student Tint: #FCEAEE
Student Tint Border: #F3CDD5
Teacher Tint: #EDF7DF
Teacher Tint Border: #D2E9B9
```

## UI Components/SVGs

### Hebbian Line-And-Node Mark

```html
<svg width="36" height="29" viewBox="0 0 130 108"><path d="M22 84 L52 60 L80 70 L108 30" stroke="#16161D" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="22" cy="84" r="11" fill="#D81A3E"/><circle cx="52" cy="60" r="11" fill="#4E8C1E"/><circle cx="80" cy="70" r="11" fill="#7FD43B"/><circle cx="108" cy="30" r="13" fill="#D81A3E"/></svg>
```

### Girih Background Pattern

```html
<defs><pattern id="girih" width="78" height="78" patternUnits="userSpaceOnUse"><g fill="none" stroke="#1C5B57" stroke-width="1" opacity="0.09"><polygon points="39,7 71,39 39,71 7,39"/><rect x="16" y="16" width="46" height="46"/></g></pattern></defs>
<rect width="100%" height="100%" fill="url(#girih)"/>
```

### Primary Button Style

```html
style="font:800 16px 'Vazirmatn';background:#D81A3E;color:#fff;padding:15px 30px;border-radius:14px;box-shadow:0 8px 20px -6px rgba(216,26,62,.5);"
```

### White Card Style

```html
style="display:block;background:#fff;border:1px solid #E8E1D4;border-radius:20px;padding:26px;"
```

### Dark Cognitive Panel Style

```html
style="position:relative;background:#16161D;border-radius:24px;padding:50px 44px;text-align:center;color:#F4F1EC;overflow:hidden;"
```

### Login Page Shell

```html
<div dir="rtl" style="min-height:100vh;display:grid;grid-template-columns:1fr 1.05fr;background:#EDE8DF;color:#23232B;">
```

### Login Brand Panel

```html
<div style="position:relative;background:#16161D;color:#F4F1EC;padding:54px 50px;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;">
```

### Login Form Panel

```html
<div style="display:flex;align-items:center;justify-content:center;padding:44px;">
```

### Login Input Style

```html
style="width:100%;font:600 15px 'Vazirmatn';border:1.5px solid #E4DCCE;border-radius:13px;padding:14px 16px;outline:none;background:#FBFAF6;text-align:right;"
```

### Pulse Animation

```css
@keyframes hbp{0%,100%{opacity:.4;transform:scale(1)}50%{opacity:1;transform:scale(1.35)}}
```

### Teacher Journey Shell

```html
<div dir="rtl" style="position:relative;min-height:100vh;background:#EDE8DF;color:#23232B;overflow-x:hidden;">
```

### Teacher Sticky Top Bar

```html
<header style="position:sticky;top:0;z-index:30;background:rgba(237,232,223,.86);backdrop-filter:blur(10px);border-bottom:1px solid #E0DACE;">
```

### Teacher Right Sidebar

```html
<aside style="width:238px;flex:0 0 238px;background:#FBF9F4;border-left:1px solid #E6E0D4;padding:22px 16px;">
```

### Teacher KPI Grid

```html
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:22px;">
```

### Teacher Dark Recommendation Panel

```html
<div style="background:#16161D;border-radius:18px;padding:24px 26px;margin-top:14px;display:flex;align-items:center;gap:22px;flex-wrap:wrap;">
```
