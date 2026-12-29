import fs from 'node:fs'
import path from 'node:path'

// Keep the original export intact, including its theme and navigation.
export function renderCourse() {
  // Keep the filesystem root literal so the route tracer only follows course files.
  const COURSES_DIR = path.join(process.cwd(), 'PowerBI-Zero-to-Expert')
  let htmlPath = path.join(COURSES_DIR, 'PowerBI_Course_App.html')

  // Pick the highest-versioned PowerBI_Course_App_v*.html file.
  // This ignores diagnostic.html and any other stray files — only
  // files matching the pattern PowerBI_Course_App_v<number>.html are considered.
  if (fs.existsSync(COURSES_DIR)) {
    const versionedFiles = fs.readdirSync(COURSES_DIR)
      .filter(f => /^PowerBI_Course_App_v(\d+)\.html$/i.test(f))
      .sort((a, b) => {
        const verA = parseInt(a.match(/(\d+)\.html$/)?.[1] ?? '0', 10)
        const verB = parseInt(b.match(/(\d+)\.html$/)?.[1] ?? '0', 10)
        return verB - verA // highest version first
      })
    if (versionedFiles.length > 0) {
      htmlPath = path.join(COURSES_DIR, versionedFiles[0])
    }
    // else fall back to PowerBI_Course_App.html (already set above)
  }

  if (!fs.existsSync(htmlPath)) {
    return null
  }

  let htmlContent = fs.readFileSync(htmlPath, 'utf-8')
  // The course app has hundreds of radio-selected lesson sections. Keep
  // each lesson heading, style, anchor and original HTML file intact.
  // Scope semantic rewriting to HTML outside scripts/styles; source code
  // examples and lesson identifiers remain unchanged.
  htmlContent=htmlContent.split(/(<script\b[\s\S]*?<\/script\s*>|<style\b[\s\S]*?<\/style\s*>)/gi).map(part=>{
    if(/^<script\b/i.test(part))return part;
    if(/^<style\b/i.test(part))return part.replace(/(?<![\w#-])h1(?=[\s:{.,>+~\[]|$)/g,'.course-lesson-heading');
    return part.replace(/<h1\b([^>]*)>/gi,(_,attrs)=>'<h2'+(/\bclass=["']/i.test(attrs)?attrs.replace(/(\bclass=["'])/i,'$1course-lesson-heading '):attrs+' class="course-lesson-heading"')+'>').replace(/<\/h1>/gi,'</h2>');
  }).join('');
  htmlContent=htmlContent.replace(/<body\b[^>]*>/i,tag=>tag+'<h1 class="site-course-title">Kunwar Analytics Skill Academy</h1>').replace('</head>','<style>.site-course-title{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important;border:0!important}</style></head>');
  // This established public URL is a standalone HTML course, so Next metadata
  // does not run here. Keep one canonical and useful, accurate search snippets.
  const courseTitle = 'Free Skill Academy: Power BI, Excel, SQL & Finance | Kunwar Analytics';
  const courseDescription = 'Learn Power BI, Excel, SQL, finance and business analytics through structured lessons, examples and practice. Browse courses, choose a track and study at your own pace.';
  htmlContent = htmlContent.replace(/<title[^>]*>[\s\S]*?<\/title>/i,`<title>${courseTitle}</title>`)
    .replace(/<meta\b[^>]*name=["']description["'][^>]*>/gi,'')
    .replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi,'');
  const courseSchema = {'@context':'https://schema.org','@type':'WebPage',name:courseTitle,description:courseDescription,url:'https://kunwaranalytics.in/study/courses',isPartOf:{'@type':'WebSite',name:'Kunwar Analytics',url:'https://kunwaranalytics.in'}};
  const courseMeta = `<meta name="description" content="${courseDescription}"><link rel="canonical" href="https://kunwaranalytics.in/study/courses"><meta property="og:title" content="${courseTitle}"><meta property="og:description" content="${courseDescription}"><meta property="og:type" content="website"><meta property="og:url" content="https://kunwaranalytics.in/study/courses"><meta property="og:image" content="https://kunwaranalytics.in/og/default.png"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${courseTitle}"><meta name="twitter:description" content="${courseDescription}"><script type="application/ld+json">${JSON.stringify(courseSchema)}</script>`;
  htmlContent = htmlContent.replace('</head>',courseMeta+'</head>');

  // 1. Inject a styled "← Learning Dashboard" button into the header for easy navigation back to the main site
  const backBtnHtml = `<a href="/learning-dashboard" class="hbtn" style="text-decoration:none;display:inline-flex;align-items:center;gap:6px;font-size:0.85rem;font-weight:700;margin-right:2px;color:var(--ink);background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:6px 12px;transition:0.2s;white-space:nowrap;" title="Return to Learning Dashboard" onmouseover="this.style.borderColor='var(--acc)'" onmouseout="this.style.borderColor='var(--line)'">← Study Hub</a>`

  if (htmlContent.includes('<div class="brand">')) {
    htmlContent = htmlContent.replace('<div class="brand">', `${backBtnHtml}\n <div class="brand">`)
  } else if (htmlContent.includes('<header>')) {
    htmlContent = htmlContent.replace('<header>', `<header>\n ${backBtnHtml}`)
  }

  // Keep the built-in theme control, and share its state with the site's next-themes preference.
  htmlContent = htmlContent.replace(
    '<button class="hbtn" id="theme">◐</button>',
    '<button class="hbtn" id="theme" type="button" title="Switch theme" aria-label="Switch theme" aria-pressed="false">◐</button>'
  )

  // 2. Inject custom CSS to make the sidebar collapsible on ALL screen sizes with dynamic layout adjustment
  const customSidebarStyle = `
<style id="custom-responsive-sidebar">
/* Always display the burger toggle button in the header on all screen sizes */
header .burger, .hbtn.burger {
  display: inline-flex !important;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  user-select: none;
  z-index: 50;
  margin-right: 2px;
}
/* Smooth transition for sidebar and main content layout adjustments */
aside {
  transition: transform 0.28s cubic-bezier(.2,.7,.3,1), box-shadow 0.28s !important;
}
main {
  transition: margin-left 0.28s cubic-bezier(.2,.7,.3,1), width 0.28s cubic-bezier(.2,.7,.3,1) !important;
}
/* Desktop / Laptop screens (>900px): allow sidebar closing & dynamic main content adjustment */
@media (min-width: 901px) {
  aside {
    transform: translateX(0) !important;
    width: 288px !important;
  }
  main {
    margin-left: 288px !important;
  }
  /* When burger button is clicked (navchk checked), slide sidebar out and expand main content */
  .navchk:checked ~ aside,
  body:has(.navchk:checked) aside {
    transform: translateX(-100%) !important;
    box-shadow: none !important;
  }
  .navchk:checked ~ main,
  body:has(.navchk:checked) main {
    margin-left: 0 !important;
  }
}
/* Mobile / Tablet screens (<=900px): standard overlay drawer */
@media (max-width: 900px) {
  aside {
    transform: translateX(-100%) !important;
  }
  .navchk:checked ~ aside,
  body:has(.navchk:checked) aside {
    transform: translateX(0) !important;
    box-shadow: 0 0 50px rgba(0,0,0,.65) !important;
  }
}
</style>`

  const siteThemeStyle = `
<style id="site-theme-palette">
:root {
  color-scheme: dark;
  --acc: #4ec9bd;
  --acc2: #54d4e3;
  --good: #6bd59b;
  --bad: #ff8792;
}
body.lite {
  color-scheme: light;
  --acc: #0d6e6e;
  --acc2: #087e8b;
  --good: #1a5c3a;
  --bad: #9b2335;
  --glow: 0 12px 34px rgba(15, 23, 42, .10);
}
body.lite .hero { background: linear-gradient(135deg, #ffffff, #eaf5f3); }
body.lite .hero .course-lesson-heading span { background-image: linear-gradient(90deg, var(--acc), #855600, var(--acc2)); }
body.lite .qopt.right .k { color: #ffffff; }
body.lite .flame, body.lite .fnum { color: #873b12; }
body.lite .ddcount { color: #263b33; background: #e6eee9; }
:where(a, button, input, select, textarea, summary, [tabindex]):focus-visible {
  outline: 2px solid var(--acc2);
  outline-offset: 3px;
}
</style>`

  if (htmlContent.includes('</head>')) {
    htmlContent = htmlContent.replace('</head>', `${customSidebarStyle}\n${siteThemeStyle}\n</head>`)
  }

  // Apply the site's saved theme before course content paints; the course still works standalone.
  const themeInitScript = `<script id="site-theme-init">(function(){try{var pref=localStorage.getItem('theme')||'system';var media=window.matchMedia?window.matchMedia('(prefers-color-scheme: dark)'):null;var light=pref==='light'||(pref!=='dark'&&!!(media&&!media.matches));document.documentElement.dataset.siteTheme=light?'light':'dark';document.body.classList.toggle('lite',light);}catch(e){}})();</script>`
  if (htmlContent.includes('<body>')) {
    htmlContent = htmlContent.replace('<body>', `<body>\n${themeInitScript}`)
  }

  // Keep the existing course toggle, but initialize from and persist to the shared site key.
  htmlContent = htmlContent.replace(
    "if(ls('pbi2-theme')==='lite')document.body.classList.add('lite');",
    "document.body.classList.toggle('lite',document.documentElement.dataset.siteTheme==='light');"
  )

  const themeSyncScript = `<script id="site-theme-sync">(function(){var root=document.documentElement;var button=document.getElementById('theme');var media=window.matchMedia?window.matchMedia('(prefers-color-scheme: dark)'):null;function apply(pref){var light=pref==='light'||(pref!=='dark'&&!!(media&&!media.matches));document.body.classList.toggle('lite',light);root.dataset.siteTheme=light?'light':'dark';updateButton(light);}function updateButton(light){if(button){button.setAttribute('aria-pressed',String(light));button.setAttribute('aria-label',light?'Switch to dark theme':'Switch to light theme');button.title=light?'Switch to dark theme':'Switch to light theme';button.textContent=light?'☼':'◐';}}try{updateButton(document.body.classList.contains('lite'));}catch(e){}if(button){button.addEventListener('click',function(){var light=document.body.classList.contains('lite');var pref=light?'light':'dark';try{localStorage.setItem('theme',pref);}catch(e){}root.dataset.siteTheme=pref;updateButton(light);});}window.addEventListener('storage',function(event){if(event.key==='theme')apply(event.newValue||'system');});if(media){var onSystemChange=function(){try{var pref=localStorage.getItem('theme');if(!pref||pref==='system')apply('system');}catch(e){apply('system');}};if(media.addEventListener)media.addEventListener('change',onSystemChange);else if(media.addListener)media.addListener(onSystemChange);}})();</script>`
  if (htmlContent.includes('</body>')) {
    htmlContent = htmlContent.replace('</body>', `${themeSyncScript}\n</body>`)
  }

  // 3. Ensure navigating between sections on desktop does NOT reset/override the user's open/closed sidebar preference
  htmlContent = htmlContent.replace(
    'if(_nc)_nc.checked=false;',
    'if(_nc && window.innerWidth <= 900)_nc.checked=false;'
  )

  return htmlContent
}
