"""Builds the site's HTML page shells (header, head tags, page sections).

Content is NOT here; it lives in content/content.json and is filled in by
assets/js/site.js. Re-run this after changing page layout, adding a page or game,
or editing CSS/JS (it stamps a version on asset links so browsers refresh):

    python tools/build_pages.py
"""
import glob
import hashlib
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SITE = "https://danielpthomas300-hub.github.io/SteelSurge/"

_h = hashlib.sha1()
for f in sorted(glob.glob(os.path.join(OUT, "assets", "**", "*.*"), recursive=True)):
    if f.endswith((".css", ".js")):
        _h.update(open(f, "rb").read().replace(b"\r\n", b"\n"))  # same hash on Windows and Linux checkouts
V = _h.hexdigest()[:8]

I = lambda d, extra="": f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" {extra}>{d}</svg>'
A = I('<path d="M5 12h14M13 6l6 6-6 6"/>')
ICO_CHECK = I('<path d="M20 6 9 17l-5-5"/>')
T = " · Steel Surge FTC 27254"


def og_image(page):
    """A page's own link-preview image (tools/make_og.py) if it has one, else the site-wide card."""
    key = "arcade" if page.startswith("game-") else page
    return f"assets/img/og/{key}.jpg" if os.path.exists(os.path.join(OUT, "assets", "img", "og", f"{key}.jpg")) else "assets/img/og-image.jpg"


def head(title, desc, page, root=".", noindex=False, path="", css=(), js=(), jsonld="", extra_head=""):
    r = root
    robots = '\n  <meta name="robots" content="noindex">' if noindex else ""
    canon = "" if noindex else f'\n  <link rel="canonical" href="{SITE}{path}">\n  <meta property="og:url" content="{SITE}{path}">'
    extra_css = "".join(f'\n  <link rel="stylesheet" href="{r}/assets/css/{c}?v={V}">' for c in css)
    extra_js = "".join(f'\n  <script src="{r}/assets/js/{j}?v={V}" defer></script>' for j in js)
    ld = f'\n  <script type="application/ld+json">{jsonld}</script>' if jsonld else ""
    # Pages whose sections fill in from data: keep those sections invisible (space kept) until
    # site.js has drawn them, so the page doesn't jump while loading. Safety net: 4 seconds.
    pending = ('document.documentElement.classList.add("ss-pending");setTimeout(function(){document.documentElement.classList.remove("ss-pending")},4000);'
               if page in ("team", "media", "ftc", "sponsors") else "")
    return f'''<!doctype html>
<html lang="en" data-root="{r}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{desc}">
  <meta name="theme-color" content="#090c11" media="(prefers-color-scheme: dark)">
  <meta name="theme-color" content="#f6f8fb" media="(prefers-color-scheme: light)">{robots}{canon}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Steel Surge FTC 27254">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{desc}">
  <meta property="og:image" content="{SITE}{og_image(page)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="{r}/assets/img/favicon.png" type="image/png">
  <link rel="apple-touch-icon" href="{r}/assets/img/icon-180.png">
  <link rel="manifest" href="{r}/manifest.webmanifest">
  <link rel="preload" href="{r}/assets/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="{r}/assets/fonts/space-grotesk-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="{r}/assets/css/site.css?v={V}">{extra_css}
  <script>{pending}try{{var t=JSON.parse(localStorage.getItem("ss-theme"));if(!t){{var d=localStorage.getItem("ss-theme-default");t=d==="light"||(d==="system"&&matchMedia("(prefers-color-scheme: light)").matches)?"light":"dark"}}document.documentElement.dataset.theme=t==="light"?"light":"dark";var l=localStorage.getItem("ss-look-css");if(l){{var st=document.createElement("style");st.id="ss-look";st.textContent=l;document.head.appendChild(st)}}if(localStorage.getItem("ss-no-motion")==="1")document.documentElement.classList.add("no-motion");var a=JSON.parse(localStorage.getItem("ss-a11y")||"{{}}"),h=document.documentElement;if(a.text)h.classList.add("a11y-text-"+a.text);["contrast","read","links","focus","cb","calm"].forEach(function(k){{if(a[k])h.classList.add("a11y-"+k)}});if(a.calm)h.classList.add("no-motion")}}catch(e){{document.documentElement.dataset.theme="dark"}}</script>
  <script src="{r}/assets/js/site.js?v={V}" defer></script>
  <script src="{r}/assets/js/trophies.js?v={V}" defer></script>
{extra_js}{ld}{extra_head}
</head>
<body data-page="{page}">
  <noscript><div class="noscript">This site needs JavaScript for live stats and games. You can still reach us at <a href="mailto:surgesteel1@gmail.com">surgesteel1@gmail.com</a>.</div></noscript>
'''


def shell(title, desc, page, body, **kw):
    return head(title, desc, page, **kw) + f'''  <a class="skip-link" href="#main">Skip to content</a>
  <header id="site-header"></header>
  <main id="main">
{body}  </main>
  <footer id="site-footer"></footer>
</body>
</html>
'''


def page_hero(eyebrow, h1, lead, lead_id=""):
    lid = f' id="{lead_id}"' if lead_id else ""
    return f'''    <section class="page-hero">
      <div class="wrap">
        <span class="eyebrow">{eyebrow}</span>
        <h1>{h1}</h1>
        <p class="lead"{lid}>{lead}</p>
      </div>
    </section>
'''


def section(inner, cls="section", attrs=""):
    return f'''    <section class="{cls}"{attrs}>
      <div class="wrap">
{inner}
      </div>
    </section>
'''


def head_block(eyebrow, h2, p="", link=""):
    pp = f"<p>{p}</p>" if p else ""
    return f'        <div class="section-head"><div><span class="eyebrow">{eyebrow}</span><h2>{h2}</h2>{pp}</div>{link}</div>'


pages = {}
JSONLD = '{"@context":"https://schema.org","@type":"SportsTeam","name":"Steel Surge","alternateName":"FTC Team 27254","sport":"Robotics","url":"' + SITE + '","logo":"' + SITE + 'assets/img/icon-512.png","email":"surgesteel1@gmail.com","location":{"@type":"Place","address":{"@type":"PostalAddress","addressLocality":"Kennett Square","addressRegion":"PA","addressCountry":"US"}},"memberOf":{"@type":"SportsOrganization","name":"FIRST Tech Challenge"}}'

pages["index.html"] = shell("Steel Surge — FTC Robotics Team 27254", "Steel Surge is FIRST Tech Challenge team 27254 from Kennett Square, PA. Meet the team, follow our season live, and play our robot arcade.", "home", f'''    <section class="hero">
      <canvas class="hero-canvas" aria-hidden="true"></canvas>
      <div class="wrap">
        <div class="hero-emblem" aria-hidden="true"><div class="emblem-stage"><div class="emblem-rings"><i></i><i></i><i></i><i></i></div><img class="hero-logo" src="assets/img/logo-hero.webp" alt="" width="560" height="560" fetchpriority="high"></div></div>
        <span class="hero-badge" id="hero-badge"><b>FTC #27254</b> Kennett Square, PA</span>
        <h1>Steel<br><span class="surge-text">Surge</span></h1>
        <p class="lead" id="hero-lead"></p>
        <div class="hero-actions">
          <a class="btn primary" href="team.html">Meet the team {A}</a>
          <a class="btn" href="ftc.html">What is FTC?</a>
          <a class="btn ghost" href="arcade.html">Play the arcade</a>
        </div>
        <dl class="hero-meta" id="hero-meta"></dl>
      </div>
    </section>
''' + '    <section class="season-strip" id="home-season-wrap" hidden><div class="wrap"><div id="home-season"></div></div></section>\n'
  + section(head_block("Our journey so far", "By the numbers", "Updated automatically from FTCScout after every event.", f'<a class="link-arrow" href="https://ftcscout.org/teams/27254" target="_blank" rel="noopener">See every event on FTCScout {A}</a>') + '\n        <div id="home-stats"></div>')
  + section(head_block("What we do", "Three crews, one robot") + '\n        <div class="grid cols-3" id="pillars"></div>')
  + section(head_block("How we build", "From kickoff to competition", "Every season starts from scratch. Here's how a new robot comes together.") + '\n        <ol class="steps" id="build-steps"></ol>', cls="section alt")
  + section(head_block("Watch", "Latest from our channel", "Builds, matches, and moments from the build room. New videos appear here as soon as we post them.", f'<a class="link-arrow" href="media.html">All videos {A}</a>') + '\n        <div class="latest-videos" id="latest-videos"></div>')
  + section(head_block("Steel Surge Arcade", "Games built by a robotics team", "Fifteen original games you can play in your browser, on a computer or phone. Here are three to start, and every game has trophies to earn.", f'<a class="link-arrow" href="arcade.html">Open the arcade {A}</a>') + '\n        <div class="grid cols-3" id="home-games"></div>')
  + section(f'''        <div class="cta-band reveal codelab-band">
          <div><span class="eyebrow">Code Lab</span><h2>Learn to program a robot</h2><p>Free FTC programming practice in your browser: short lessons, real-code bug hunts, coding drills, and a simulated robot you program and drive yourself.</p></div>
          <div class="actions"><a class="btn primary" href="codelab.html">Open the Code Lab {A}</a><a class="btn" href="codelab.html#drive">Drive the robot</a></div>
        </div>
        <a class="quiz-strip reveal" href="team.html#quiz">
          <span class="quiz-strip-dots" aria-hidden="true"><i style="--c:#ff8a3d"></i><i style="--c:#9b7bff"></i><i style="--c:#34d399"></i><i style="--c:#ff5c7a"></i><i style="--c:#ffb547"></i><i style="--c:#38c8e8"></i></span>
          <span><b>Which subteam are you?</b><small>Builder, Coder, Driver, or Storyteller? Take our 2-minute quiz and compare with a friend.</small></span>
          <span class="quiz-strip-go">Take the quiz {A}</span>
        </a>''')
  + section(f'''        <div id="home-sponsors" style="margin-bottom:40px"></div>
        <div class="cta-band reveal" id="home-cta">
          <div><h2>Power the surge</h2><p>Sponsors keep our robot running and our outreach growing. Every tier comes with real visibility for your business.</p></div>
          <div class="actions"><a class="btn primary" href="sponsors.html">See sponsor tiers {A}</a><a class="btn" href="contact.html">Get in touch</a></div>
        </div>'''), jsonld=JSONLD, js=("ics.js", "pages/calendar.js", "pages/home.js"))

pages["team.html"] = shell("Team" + T, "Meet the students behind Steel Surge, FTC team 27254: mechanical, programming, and outreach.", "team",
  page_hero("The team", "Meet the crew", "Students who design, build, code, and promote our robot every season.", "team-lead")
  + section('        <h2 class="sr-only">Team members</h2>\n        <div class="filter-bar" id="team-filter" role="group" aria-label="Filter by department"></div>\n        <div class="team-grid" id="team-grid"></div>')
  + section(head_block("Find your fit", "Which subteam are you?", "Twelve quick questions about how you like to work. There are no wrong answers, and plenty of us help out on more than one subteam.") + '\n        <div class="sq" id="subteam-quiz" aria-live="polite"></div>', cls="section alt", attrs=' id="quiz" hidden')
  + section(head_block("How we work", "What Steel Surge stands for") + '\n        <div class="values-grid" id="values-grid"></div>', attrs=' id="values" hidden')
  + section(head_block("Made by Steel Surge", "Designed by our team", "Beyond the robot, we design our own merch, 3D-printed team gear, and shop tools.") + '\n        <div class="projects-grid" id="projects-grid"></div>', attrs=' id="projects" hidden')
  + section(head_block("Giving back", "Outreach log", "Every event where we shared robotics with our community, newest first.") + '\n        <div class="outreach-summary" id="outreach-summary"></div>\n        <div class="outreach-list" id="outreach-list"></div>', attrs=' id="outreach" hidden')
  + section(head_block("Mentors", "The people who guide us") + '\n        <div class="grid cols-3" id="mentor-grid"></div>', attrs=' id="mentors" hidden')
  + section(head_block("What's coming up", "Season calendar", "Competitions appear here automatically as soon as we register. Add any event to your own calendar.", '<button class="btn sm" type="button" id="calendar-all" hidden>Add all to my calendar (.ics)</button>') + '\n        <div class="events" id="calendar-list"></div>', cls="section alt", attrs=' id="calendar"')
  + section(head_block("Our story", "Milestones and awards", "Official awards appear here automatically from FTCScout.", f'<a class="link-arrow" id="results-link" href="https://ftcscout.org/teams/27254" target="_blank" rel="noopener">Every event and match on FTCScout {A}</a>') + '\n        <div class="timeline" id="timeline"></div>', attrs=' id="milestones"')
  + section(f'''        <div class="cta-band reveal">
          <div><h2>Want to join Steel Surge?</h2><p>Builders, coders, designers, and storytellers welcome. No experience needed, just curiosity and commitment.</p></div>
          <div class="actions"><a class="btn primary" id="join-link" href="#" target="_blank" rel="noopener">Fill out the interest form {A}</a><a class="btn" href="#quiz">Not sure where you fit? Take the quiz</a></div>
        </div>'''), path="team.html", js=("ics.js", "pages/calendar.js", "pages/subteam-quiz.js", "pages/team.js"))

# The old Competition page now forwards to the team's story on the Team page
pages["achievements.html"] = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Moved · Steel Surge</title>
<meta http-equiv="refresh" content="0; url=team.html#milestones"><link rel="canonical" href="{SITE}team.html">
<script>location.replace("team.html#milestones")</script></head>
<body><p>This page moved to <a href="team.html#milestones">our Team page</a>.</p></body></html>
'''

pages["media.html"] = shell("Media" + T, "Videos, highlights, and social media from Steel Surge, FTC team 27254.", "media",
  page_hero("Media", "Videos &amp; updates", "Our YouTube channel, team favorites, and where to follow along. New videos appear here automatically.")
  + section(f'''        <div id="media-video" class="reveal"></div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:20px">
          <a class="btn primary" id="yt-link" href="#" target="_blank" rel="noopener">Subscribe on YouTube {A}</a>
          <span id="ig-link"></span>
        </div>''')
  + section(head_block("Latest uploads", "Recent videos", "Updated automatically every day from our channel.") + '\n        <div class="video-grid" id="video-grid"></div>')
  + section(head_block("Team favorites", "Our picks", "Hand-picked videos from the team.") + '\n        <div class="video-grid" id="fav-grid"></div>', attrs=' id="favorites" hidden')
  + section(head_block("Build log", "Team updates") + '\n        <div class="grid cols-2" id="updates"></div>')
  + section(head_block("Follow along", "Find us online") + '\n        <div class="grid cols-3" id="socials"></div>'), path="media.html", js=("pages/media.js",))

pages["arcade.html"] = shell("Arcade" + T, "Fifteen original browser games from Steel Surge, FTC team 27254, each with trophies to earn.", "arcade",
  page_hero("Steel Surge Arcade", "Play something we built", 'Fifteen original robot games starring Surge, our mascot. They run in your browser on a computer or phone, remember your best scores on this device, and award <a href="trophies.html">trophies</a> as you play.')
  + section('        <div id="weekly-challenge"></div>\n        <h2 class="sr-only">Games</h2>\n        <div id="arcade-progress"></div>\n        <div class="grid cols-3" id="arcade-games"></div>'), path="arcade.html", js=("pages/arcade.js",))

WHY = [
    ("Reach local families", "Your name travels with us to events, outreach demos, and our online channels all season."),
    ("Build tomorrow's workforce", "You help students learn engineering, programming, and teamwork through hands-on experience."),
    ("Show community spirit", "Sponsoring a student robotics team shows you invest in your community and in STEM education."),
]
USES = [
    ("Robot parts", "Motors, sensors, structural kits, and replacement parts for every new game."),
    ("Competition fees", "Season registration and entry fees for qualifiers and championships."),
    ("Tools and 3D printing", "Filament, hand tools, and shop equipment for building and prototyping."),
    ("Outreach and travel", "Demos, STEM events in our community, and getting the team to competitions."),
]
pages["sponsors.html"] = shell("Sponsors" + T, "Sponsor Steel Surge, FTC team 27254. See sponsorship tiers, what your support funds, and the partners who power our season.", "sponsors",
  f'''    <section class="page-hero sponsor-hero">
      <div class="wrap">
        <span class="eyebrow">Sponsorship</span>
        <h1>Power the surge</h1>
        <p class="lead" id="pitch"></p>
        <div class="hero-actions" id="sponsor-cta"></div>
      </div>
    </section>
''' + section(head_block("Why sponsor", "Good for students, good for your business") + '\n        <div class="grid cols-3">' + "".join(f'<div class="card reveal"><div class="card-icon">{ICO_CHECK}</div><h3>{t}</h3><p>{d}</p></div>' for t, d in WHY) + '</div>')
  + section(head_block("Your impact", "What your support builds") + '\n        <div id="impact"></div>')
  + section(head_block("Where it goes", "How we use sponsorships", "Every dollar goes straight into the program.") + '\n        <div class="grid cols-4">' + "".join(f'<div class="use-card reveal"><b>{t}</b><p>{d}</p></div>' for t, d in USES) + '</div>', cls="section alt")
  + section(head_block("Tiers", "Sponsorship levels", "Pick a tier, or talk to us about an in-kind or custom sponsorship. Parts, tools, and machining time help just as much.") + '\n        <div class="tiers" id="tiers"></div>')
  + section(head_block("Thank you", "Our sponsors &amp; partners") + '\n        <div class="sponsor-wall" id="sponsor-wall"></div>')
  + section(head_block("Questions", "Sponsor FAQ") + '''
        <div class="faq">
          <details><summary>How do I become a sponsor?</summary><p>Send us a message through the contact page or email the team. We'll answer your questions, share details, and handle the paperwork with our school and mentors.</p></details>
          <details><summary>Can I donate parts, tools, or services instead of money?</summary><p>Yes. In-kind support like parts, tools, machining, printing, or a place to build is incredibly helpful. We'll recognize it just like a financial sponsorship.</p></details>
          <details><summary>How will my business be recognized?</summary><p>Each tier lists its benefits, such as recognition on social media, logo placement on team shirts, and features on this website. We're happy to talk about what works best for you.</p></details>
          <details><summary>Does a sponsorship last all season?</summary><p>Yes. Sponsorships cover a full FTC season, from the September kickoff through our last event in the spring.</p></details>
        </div>''')
  + section(f'''        <div class="cta-band reveal">
          <div><h2>Let's talk</h2><p>Questions about sponsoring, or want our sponsor packet? Send us a note and we'll get back to you.</p></div>
          <div class="actions"><a class="btn primary" href="contact.html?reason=Sponsorship">Contact us about sponsoring {A}</a></div>
        </div>'''), path="sponsors.html", js=("pages/sponsors.js",))

MAIL = I('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>')
USERS = I('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>')
COPY = I('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>')
TOPICS = [
    ("Sponsorship", "Sponsor the team", "Support our season with funding, parts, or services.", "heart", ""),
    ("Joining the team", "Join Steel Surge", "Students in grades 7–12 who want to build, code, or design.", "users", ""),
    ("Outreach event / demo", "Book a demo", "Invite our robot to your school, library, or community event.", "bolt", "Hi Steel Surge! We'd love to have your team at our event. Here are the details:\n\nEvent:\nDate:\nLocation:\n"),
    ("Mentoring", "Become a mentor", "Engineers, programmers, and makers who want to share their skills.", "star", ""),
]
TI = {"heart": I('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/>'), "users": USERS, "bolt": I('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'), "star": I('<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>')}
pages["contact.html"] = shell("Contact" + T, "Contact Steel Surge, FTC team 27254, about sponsorship, joining the team, outreach events, or mentoring.", "contact",
  page_hero("Contact", "Get in touch", "Sponsorship, joining the team, a demo at your event, or just a question. Every message goes straight to our team inbox.")
  + section('        <div class="topic-grid">' + "".join(f'<a class="topic-card reveal" href="#contact-form" data-topic="{r}" data-prefill="{pre}"><div class="card-icon">{TI[ic]}</div><b>{t}</b><span>{d}</span></a>' for r, t, d, ic, pre in TOPICS) + '</div>')
  + f'''    <section class="section">
      <div class="wrap contact-layout">
        <form class="card form" id="contact-form" novalidate>
          <div class="form-head"><h2>Send us a message</h2><p class="muted">Fields marked * are required. <span id="reply-note">We usually reply within a few days.</span></p></div>
          <div class="field">
            <span id="reason-label" style="font-weight:600;font-size:14px">What's this about?</span>
            <div class="reason-chips" id="reason-chips" role="radiogroup" aria-labelledby="reason-label"></div>
          </div>
          <div class="form-row">
            <div class="field"><label for="name">Your name *</label><input class="input" id="name" name="name" autocomplete="name" required maxlength="100"><span class="field-error" id="name-err" aria-live="polite"></span></div>
            <div class="field"><label for="email">Email *</label><input class="input" id="email" name="email" type="email" autocomplete="email" required maxlength="160"><span class="field-error" id="email-err" aria-live="polite"></span></div>
          </div>
          <div class="form-row">
            <div class="field"><label for="org">Company or school <span class="hint">(optional)</span></label><input class="input" id="org" name="org" autocomplete="organization" maxlength="120"></div>
            <div class="field"><label for="heard">How did you hear about us? <span class="hint">(optional)</span></label><select class="select input" id="heard" name="heard"><option value="">Choose one</option><option>At a competition</option><option>At an outreach event</option><option>School or a friend</option><option>YouTube or social media</option><option>Search engine</option><option>Other</option></select></div>
          </div>
          <div class="field"><label for="message">Message *</label><textarea class="textarea" id="message" name="message" required maxlength="2000"></textarea><div class="field-foot"><span class="field-error" id="message-err" aria-live="polite"></span><span class="hint" id="msg-count">0 / 2000</span></div></div>
          <input type="text" name="_honey" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true" aria-label="Leave this field empty">
          <div class="form-status" id="form-status" tabindex="-1" role="status"></div>
          <div class="form-actions"><button class="btn primary" id="send-btn" type="submit">Send message {A}</button><span class="hint">We never share your information.</span></div>
        </form>
        <aside class="contact-aside">
          <div class="contact-method">
            <div class="card-icon">{MAIL}</div>
            <div><b>Email the team</b><a id="email-link" href="#"><span id="email-text"></span></a></div>
            <button class="icon-btn copy-btn" id="copy-email" type="button" aria-label="Copy email address">{COPY}</button>
          </div>
          <a class="contact-method" id="join-contact" href="#" target="_blank" rel="noopener">
            <div class="card-icon">{USERS}</div>
            <div><b>Want to join?</b><span>Fill out our student interest form.</span></div>
          </a>
          <div class="card" style="padding:22px">
            <h3 style="font-size:17px">Where we're based</h3>
            <p style="font-size:14.5px">Kennett Square, Pennsylvania, with students from Unionville High School and Charles F. Patton Middle School.</p>
          </div>
          <div class="card" style="padding:22px">
            <h3 style="font-size:17px">Follow us</h3>
            <div class="social-pills" id="contact-social"></div>
          </div>
        </aside>
      </div>
    </section>
''' + section(head_block("FAQ", "Before you write") + '''
        <div class="faq">
          <details><summary>How quickly will you reply?</summary><p>We're a student team, so replies usually come within a few days, a little longer during busy competition weekends. Team leads answer with mentor oversight.</p></details>
          <details><summary>Can our robot visit my school or event?</summary><p>We love doing demos. Choose "Book a demo" above and tell us the date, location, and what kind of event it is.</p></details>
          <details><summary>Who can join Steel Surge?</summary><p>Students in grades 7–12 in our area. No experience is needed. Fill out the interest form or send us a message. Not sure what you'd do? Take the <a href="team.html#quiz">Which subteam are you?</a> quiz.</p></details>
          <details><summary>What is FTC?</summary><p>FIRST Tech Challenge is a robotics program for grades 7–12. Our <a href="ftc.html">FTC page</a> explains everything, including every recent game.</p></details>
        </div>'''), path="contact.html", js=("pages/contact.js",))

def this_season_card(body):
    """Fill the FTC page's "This season" card at build time (same markup ftc.js draws), so the
    page doesn't jump when seasons.json arrives. ftc.js still redraws it with live dates."""
    import datetime, html, json
    seasons = json.load(open(os.path.join(OUT, "content", "seasons.json"), encoding="utf-8"))["seasons"]
    today = datetime.date.today()
    cur = today.year if today.month >= 9 else today.year - 1
    s = next((x for x in sorted(seasons, key=lambda x: -x["year"]) if x["year"] == cur), max(seasons, key=lambda x: x["year"]))
    label = f'{s["year"]}\u2013{str(s["year"] + 1)[2:]}'
    behind = s["year"] != cur
    tag = f'<span class="tag">Most recent game in our library \u00b7 {label}</span>' if behind else f'<span class="tag ok">This season \u00b7 {label}</span>'
    pres = f' <small>{html.escape(s["presenter"])}</small>' if s.get("presenter") else ""
    arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
    card = (f'{tag}<h3>{html.escape(s["name"])}{pres}</h3><p>{html.escape(s["summary"])}</p>'
            f'<a class="link-arrow" href="#games">Explore this season\'s game and 3D field {arrow}</a>')
    empty = '<div class="next-event" id="this-season" style="margin-top:28px"></div>'
    assert empty in body
    return body.replace(empty, empty.replace("></div>", f">{card}</div>"))


def glossary(body):
    """The word list on the FTC page comes from content/glossary.json, which Steel AI reads too."""
    import html, json
    G = json.load(open(os.path.join(OUT, "content", "glossary.json"), encoding="utf-8"))
    e = html.escape
    rows = []
    for w in sorted(G["words"], key=lambda w: w["t"].lower()):
        to = f' <a href="{e(w["to"][0])}">{e(w["to"][1])}</a>' if w.get("to") else ""
        also = f' data-also="{e(", ".join(w["also"]))}"' if w.get("also") else ""
        rows.append(f'<div data-g="{w["g"]}"{also}><dt>{e(w["t"])}</dt><dd>{e(w["x"])}{to}</dd></div>')
    groups = e(json.dumps(G["groups"], ensure_ascii=False))
    mark = "<!-- glossary -->"
    assert mark in body
    return body.replace(mark, f'<dl class="glossary" data-groups="{groups}">\n          ' + "\n          ".join(rows) + "\n        </dl>")


pages["ftc.html"] = shell("What is FTC?" + T, "New to FIRST Tech Challenge? How FTC seasons and matches work, every game in 3D, a rule finder, team and event lookup, judged awards, and how to get involved.", "ftc",
  glossary(this_season_card(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "ftc_page.html"), encoding="utf-8").read())), path="ftc.html",
  extra_head='\n  <script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>\n  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>', css=("ftc.css",), js=("calc-data.js", "ftc-model.js", "pages/ftc-tools.js", "pages/ftc.js"))


def tool_guide(what, steps, good_for, terms=()):
    """A closed "How to use this" box at the top of a tool: what it is, steps, uses, and words to know."""
    li = lambda xs: "".join(f"<li>{x}</li>" for x in xs)
    t = f'<div><p class="tg-h">Words to know</p><dl>{"".join(f"<dt>{a}</dt><dd>{b}</dd>" for a, b in terms)}</dl></div>' if terms else ""
    return (f'<details class="tool-guide"><summary><span class="tg-q">?</span><span><b>How to use this</b><small>{what}</small></span></summary>'
            f'<div class="tg-body"><div><p class="tg-h">Steps</p><ol>{li(steps)}</ol></div><div><p class="tg-h">Good for</p><ul>{li(good_for)}</ul></div>{t}</div></details>')

GUIDE_CALC = tool_guide("Work out an FTC match score, point by point.",
  ["Pick the season (this year's game is chosen for you).", "In each period (autonomous, driver-controlled, endgame), tap or type what your alliance did.", "Watch the total and breakdown update. Tap <b>Other alliance</b> to score them too and see who wins, or just type their score.", "Set a <b>Goal score</b> under <b>What would it take?</b> to see the quickest ways to reach it, win, or earn each ranking point.", "Press <b>Share this score</b> to send a link that opens with the same numbers, or <b>Save to practice log</b> to track runs."],
  ["Planning which tasks are worth the most points.", "Timing practice runs and tracking whether you're improving.", "Double-checking a score after a match (referees still have the final say)."],
  [("Auto", "The first 30 seconds, when the robot runs on its own code."), ("TeleOp", "Driver-controlled period, about 2 minutes."), ("Endgame", "The last part of TeleOp, with extra scoring tasks. How long it is depends on the game."), ("RP", "Ranking points: how teams are sorted during qualification matches.")])
GUIDE_TIME = tool_guide("Practice with the same clock and timing as a real match.",
  ["Choose the season and what to run: a full match, only autonomous, only TeleOp, or just the endgame.", "Press <b>Start</b> (or the space bar). You get a countdown, then the sounds and voice of a real match, with lines for the season you picked. Pick a recorded voice or your device's own under <b>Speaker</b>, and open <b>What you'll hear</b> to read and play the lines.", "Tap <b>Cycle</b> (or press C) each time the robot finishes scoring.", "When time is up, type the score or press <b>Count the score</b> to add it up, and say who drove.", "Look at the <b>Practice log</b> below to see if you're improving from week to week.", "For a practice match against other robots, turn on <b>Scrimmage mode</b>. It adds red and blue scores, and helpers in your team room can add points from their phones."],
  ["Driver practice with real match pressure.", "Finding out whether a change to the robot made cycles faster.", "Running a scrimmage: go full screen so the whole room can see the clock and the score."],
  [("Cycle", "One trip to pick up and score."), ("Transition", "8 seconds between autonomous and TeleOp to pick up the controllers."), ("Endgame", "The last part of TeleOp. How long it is depends on the game.")])
GUIDE_DAY = tool_guide("Everything you need between matches, on one screen.",
  ["Pick the event you're at. This page remembers it.", "See your next match, how long you have, and who you're with and against.", "Press <b>Notes</b> on a team to read or add what your scouts found out.", "Go through the <b>Pre-match checklist</b> before every match, then press <b>Reset for the next match</b>.", "Press <b>Edit the list</b> to make the checklist fit your robot.", "Look at <b>From the pit</b>, above your next match, for the battery to use and anything that's still broken. It shows up once you use the Pit.", "Open <b>Pit</b> to see which battery to grab next, and to write down what broke and how you fixed it.", "Go through <b>Inspection</b> before the event, so nothing surprises you at the inspector's table.", "When qualifications end, open <b>Playoffs</b>. It shows the bracket, and where a win or a loss sends you."],
  ["Knowing when to leave the pit.", "Planning with your partner while you wait in the queue.", "Not losing a match to a loose wire, a low battery, or the wrong autonomous.", "Getting repair notes you can use in your engineering portfolio."],
  [("Queue", "The line where teams wait for their match."), ("OpMode", "A program you choose on the Driver Station."), ("INIT", "The button that gets the chosen program ready to start."), ("Double elimination", "A playoff where an alliance is out after its second loss, not its first.")])
GUIDE_SCOUT = tool_guide("Learn about every team at an event before alliance selection.",
  ["Pick one of Steel Surge's events, or type an event code from ftcscout.org/events.", "Browse every team's stats. Tap a team for its matches, history, and your notes.", "Add notes: how reliable a team looked, and whether you want or want to avoid them.", "Open <b>Pick list</b>. It ranks teams from their stats and your notes, and you can change how much each one counts.", "During the event, <b>Next match</b> and <b>Projection</b> update from FTCScout as results come in."],
  ["Deciding who to pick (or say yes to) at alliance selection.", "Knowing your partners and opponents before each match.", "Remembering what you saw: notes stay on your phone, even offline."],
  [("OPR", "Offensive Power Rating: about how many points a team adds to its alliance each match."), ("npOPR", "OPR without penalty points the other alliance gave away."), ("Alliance selection", "After qualifications, top-ranked teams pick partners for the playoffs.")])
GUIDE_SHEET = tool_guide("Fill in a scouting sheet for any season, and sketch each robot's autonomous.",
  ["Pick the season. The questions and points come from that game.", "Connect your event if it has a code. Team numbers then fill in from the match schedule.", "Press <b>Start match</b> and tap as the robot scores. The sheet moves to TeleOp and endgame by itself.", "Draw the robot's autonomous on the field map with a finger, pen, or mouse.", "Open <b>Results</b> to compare teams, and <b>Share and print</b> to combine everyone's sheets with a QR code. With internet, start a <b>Team room</b> above and they combine by themselves.", "Let <b>Pick list</b> rank possible partners, and use <b>Match plan</b> before each match.", "Open <b>Check our data</b> during the event to fix mistakes and see who still needs scouting.", "Use <b>Customize</b> to switch questions on or off, reorder them, or add your own."],
  ["Seeing what one robot does, which official alliance scores can't show.", "Checking that your autonomous and a partner's won't collide.", "Scouting at events with no Wi-Fi.", "Planning your own autonomous: it warns you about crashes and writes starter code for Pedro Pathing or Road Runner."],
  [("Match sheet", "One robot in one match."), ("Pit sheet", "What a team tells you when you visit their pit."), ("Cycle", "One trip to pick up and score. Faster cycles mean more points."), ("Pedro Pathing and Road Runner", "Popular libraries for driving paths in autonomous."), ("Team room", "A 6-letter code that connects your team's phones, so everyone sees the same sheets, notes, and checklist.")])
GUIDE_PORT = tool_guide("Check your engineering portfolio before judging. Nothing is uploaded.",
  ["Export your portfolio as a PDF (from Google Docs, Word, or Canva), or open the sample report to see how it works.", "Enter your team number and drop the PDF in. It's read on this device only.", "Work through <b>Fix these first</b>, then open each award you're aiming for.", "Practice the judges' questions, then check your next draft to see what improved."],
  ["Catching rule problems: page count, cover, paper size, tiny text, links, and full names.", "Seeing which required award topics are missing from your pages.", "Finding claims that need a number behind them."],
  [("Required and encouraged", "Required criteria must be met to win an award. Encouraged ones help judges choose between teams."), ("Evidence score", "How much of what judges look for shows up in your text. It can't tell how good the writing or the robot is."), ("Inspire Award", "FTC's top award. It needs a portfolio and strength in three award groups.")])
GUIDE_BOT = tool_guide("Quick physics for building and programming the robot.",
  ["Not sure which motor you need? Start with <b>Find a motor</b>. Otherwise, choose the calculator for the part you're building.", "Pick your motor and add any extra gears, belts, or sprockets after it.", "Fill in the robot's numbers (wheel size, weight, arm length). Switch between inches and mm at the top.", "Read the results and copy the ready-made Java into your code.", "Save the whole robot under <b>My robots</b>, then try a new idea and compare. <b>Copy results</b> gives you text for your engineering notebook."],
  ["Choosing a motor and gear ratio before you buy parts.", "Turning inches or degrees into encoder ticks for autonomous.", "Checking an arm, lift, or servo can hold its load without stalling.", "Seeing if your autonomous fits in 30 seconds, and if one battery can run everything.", "Finding how far apart to drill holes for a belt, chain, or gears.", "Seeing how mecanum wheels combine to drive, strafe, and turn.", "Finding the flywheel speed that scores from any distance, and how fast it spins up."],
  [("Gear ratio", "How much slower and stronger the output turns than the motor. 3:1 = a third the speed, three times the torque."), ("Stall torque", "The most twisting force a motor makes, when it's held still."), ("Encoder ticks", "Counts from the motor's sensor. More ticks per turn = finer control."), ("kG", "The motor power that just holds an arm up against gravity.")])

pages["calculator.html"] = shell("Score calculator and scouting" + T, "Free FTC match tools: a score calculator for every FIRST Tech Challenge game since 2017–18, a match timer with a practice log, an event day page with a pre-match checklist, an event scouting tool with live FTCScout stats and rank projections, scouting sheets with an autonomous sketcher, an engineering portfolio check, and robot calculators.", "calculator",
  page_hero("Match tools", "Score calculator and scouting", "Score any FTC match since 2017–18 with point values from the official manuals, or scout an event with live stats, a pick list, and a scouting sheet for every season where you can sketch each robot's autonomous. You can also practice with a real match clock, keep track of your day at an event, check your engineering portfolio before judging, and work out gear ratios, encoder ticks, arm torque, and shooter speeds.")
  + section(f"""        <div class="mt-tabs" role="tablist" aria-label="Match tools">
          <button type="button" role="tab" class="mt-tab" id="mt-tab-calc" aria-controls="mt-calc" aria-selected="true" data-mt="calc">{I('<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h8"/>')}<span><b>Score calculator</b><small>Tap what an alliance scored</small></span></button>
          <button type="button" role="tab" class="mt-tab" id="mt-tab-time" aria-controls="mt-time" aria-selected="false" data-mt="time">{I('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6M19 5l1.5 1.5"/>')}<span><b>Match timer</b><small>Real match clock and practice log</small></span></button>
          <button type="button" role="tab" class="mt-tab" id="mt-tab-day" aria-controls="mt-day" aria-selected="false" data-mt="day">{I('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15.5l2 2 4-4"/>')}<span><b>Event day</b><small>Next match, pit, and playoffs</small></span></button>
          <button type="button" role="tab" class="mt-tab" id="mt-tab-scout" aria-controls="mt-scout" aria-selected="false" data-mt="scout">{I('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M8 11h6M11 8v6"/>')}<span><b>Event scouting</b><small>Stats, notes, and pick list</small></span></button>
          <button type="button" role="tab" class="mt-tab" id="mt-tab-sheet" aria-controls="mt-sheet" aria-selected="false" data-mt="sheet">{I('<path d="M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="m8 13 1.5 1.5L12 12M8 18l1.5 1.5L12 17M15 13h2M15 18h2"/>')}<span><b>Scouting sheets</b><small>Count, sketch autos, compare</small></span></button>
          <button type="button" role="tab" class="mt-tab" id="mt-tab-port" aria-controls="mt-port" aria-selected="false" data-mt="port">{I('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 14l2 2 4-4"/>')}<span><b>Portfolio check</b><small>Get ready for judging</small></span></button>
          <button type="button" role="tab" class="mt-tab" id="mt-tab-bot" aria-controls="mt-bot" aria-selected="false" data-mt="bot">{I('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>')}<span><b>Robot calculators</b><small>Motors, servos, battery, auto time</small></span></button>
        </div>
        <p class="mt-hint"><span class="by-mouse">Point at a tool or button to see what it does.</span><span class="by-touch">Press and hold a tool or button to see what it does.</span></p>
        <section id="teamroom" class="tr" aria-label="Team room"></section>
        <div id="mt-time" role="tabpanel" aria-labelledby="mt-tab-time" hidden>{GUIDE_TIME}<div id="matchtimer"><noscript><p>The match timer needs JavaScript.</p></noscript></div></div>
        <div id="mt-day" role="tabpanel" aria-labelledby="mt-tab-day" hidden>{GUIDE_DAY}<div id="eventday"><noscript><p>Event day needs JavaScript.</p></noscript></div></div>
        <div id="mt-scout" role="tabpanel" aria-labelledby="mt-tab-scout" hidden>{GUIDE_SCOUT}<div id="scout"><noscript><p>Scouting needs JavaScript.</p></noscript></div></div>
        <div id="mt-sheet" role="tabpanel" aria-labelledby="mt-tab-sheet" hidden>{GUIDE_SHEET}<div id="sheets"><noscript><p>Scouting sheets need JavaScript.</p></noscript></div></div>
        <div id="mt-port" role="tabpanel" aria-labelledby="mt-tab-port" hidden>{GUIDE_PORT}<div id="portfolio"><noscript><p>The portfolio check needs JavaScript.</p></noscript></div></div>
        <div id="mt-bot" role="tabpanel" aria-labelledby="mt-tab-bot" hidden>{GUIDE_BOT}<div id="robotcalc"><noscript><p>The robot calculators need JavaScript.</p></noscript></div></div>
        <div id="mt-calc" role="tabpanel" aria-labelledby="mt-tab-calc">
        {GUIDE_CALC}
        <div class="calc">
          <div class="calc-pick">
            <label class="calc-pick-label" for="calc-select">Season</label>
            <select id="calc-select" class="input calc-select"></select>
            <div class="calc-chips" id="calc-chips" aria-label="Seasons"></div>
          </div>
          <div class="calc-layout">
            <div id="calc-periods" class="calc-periods"><p class="muted">Loading the calculator…</p></div>
            <aside class="calc-summary" id="calc-summary" aria-label="Score summary">
              <div class="calc-card">
                <span class="calc-season" id="calc-season-name"></span>
                <div class="calc-total" aria-live="polite"><b id="calc-total">0</b><span>points</span></div>
                <p class="calc-result" id="calc-result" role="status" hidden></p>
                <div class="calc-bar" id="calc-bar" aria-hidden="true"></div>
                <ul class="calc-breakdown" id="calc-breakdown"></ul>
                <div class="calc-rp" id="calc-rp" hidden>
                  <div class="calc-rp-head"><h3>Ranking points</h3><b id="calc-rp-total">0 RP</b></div>
                  <ul class="calc-rp-list" id="calc-rp-list"></ul>
                  <label class="calc-opp"><span>Other alliance's score</span><input id="calc-opp" class="input" type="number" min="0" inputmode="numeric" placeholder="Optional"></label>
                  <p class="fine" id="calc-rp-note"></p>
                </div>
                <details class="calc-coach" id="calc-coach" open><summary><h3>What would it take?</h3></summary>
                  <label class="calc-goal"><span>Goal score</span><input id="calc-goal" class="input" type="number" min="0" max="9999" inputmode="numeric" placeholder="e.g. 150"></label>
                  <div id="calc-coach-body"></div>
                </details>
                <div class="calc-actions"><button class="btn primary" type="button" id="calc-share">Share this score</button><button class="btn ghost" type="button" id="calc-undo" disabled>Undo</button><button class="btn ghost" type="button" id="calc-reset">Reset</button></div>
                <div class="calc-log" id="calc-log">
                  <div class="calc-log-head"><h3>Practice log</h3><small>Saved on this device</small></div>
                  <form class="calc-log-save" id="calc-log-form"><input class="input" id="calc-log-label" maxlength="40" placeholder="Label (optional), e.g. Auto v3" aria-label="Label for this run"><button class="btn sm" type="submit">Save to practice log</button></form>
                  <div id="calc-log-body"></div>
                </div>
                <p class="fine">Point values come from each season's official game manual. Referees always have the final say. <a id="calc-learn" href="ftc.html#games">How this game works {A}</a></p>
              </div>
            </aside>
          </div>
        </div>
        <div class="calc-mobile-bar"><span>Total</span><b id="calc-bar-total">0</b><button class="btn sm" type="button" id="calc-jump">Breakdown</button></div>
        </div>"""), path="calculator.html", css=("scouting.css", "sheets.css", "portfolio.css", "robot.css"), js=("saved.js", "calc-data.js", "match-model.js", "match-voice.js", "calculator.js", "scout-model.js", "sheet-model.js", "sheet-insight.js", "qr.js", "connect.js", "room-model.js", "team-room.js", "path-model.js", "field-solids.js", "auto-sketch.js", "scouting.js", "sheets.js", "portfolio-rules.js", "portfolio.js", "robot-math.js", "robot-tools.js", "robot-calc.js", "match-timer.js", "event-day.js", "pit-model.js", "pit-crew.js", "scrimmage.js", "tips.js"))

GUIDE_CODELAB = tool_guide("Short practice lessons in FTC Java, plus CAD and outreach.",
  ["Pick a track. Start with the first lesson if you're new to Java.", "Read each step, then change the code in the <b>Try it</b> box and watch what the robot does.", "Answer the three quick questions to finish the lesson. Then practice: find bugs, write code, and drive. Hints are there if you get stuck.", "In the robot lessons, watch your code drive a simulated robot. Export it as a .java file for the real robot when it works.", "Have code from your real robot already? Open <b>Drive it</b>, choose <b>Your own code</b>, and paste it in to see it drive."],
  ["New programmers learning how FTC code is put together.", "Practising before build season, with no Android Studio or robot needed.", "Mechanical and outreach members learning the basics of CAD and running events."],
  [("OpMode", "One program the driver picks on the Driver Station, like an autonomous or TeleOp."), ("TeleOp", "Code that reads the gamepads while drivers control the robot."), ("hardwareMap", "How code finds the motors and sensors by the names set on the robot.")])

pages["codelab.html"] = shell("Code Lab" + T, "Practice FTC Java programming in your browser: find bugs in real robot code, write methods that are checked instantly, and program a simulated robot's autonomous.", "codelab",
  page_hero("Code Lab", "Practice FTC programming", "Learn the Java that runs FTC robots, right in your browser: find bugs in real robot code, write methods that get checked instantly, then program a robot and drive it. Plus short CAD and outreach lessons for the whole team. No setup and no account needed.")
  + section(f'        {GUIDE_CODELAB}\n' + '        <div id="codelab"><noscript><p>The Code Lab needs JavaScript to run code in your browser.</p></noscript></div>\n        <p class="fine" style="margin-top:22px">The Code Lab runs a simplified Java in your browser, so it doesn\'t need Android Studio. It follows the FTC SDK\'s names and rules, but real robots use the full SDK: see <a href="https://ftc-docs.firstinspires.org/" target="_blank" rel="noopener">FTC Docs</a> and <a href="https://gm0.org/" target="_blank" rel="noopener">Game Manual 0</a> when you\'re ready. Your progress is saved in this browser.</p>', cls="section codelab-section"),
  path="codelab.html", css=("codelab.css",), js=("saved.js", "minijava.js", "codelab-sim.js", "codelab-data.js", "codelab-lessons.js", "codelab-extras.js", "codelab.js"))

pages["trophies.html"] = shell("Trophies" + T, "Your Steel Surge trophy case: earn bronze, silver, gold, and platinum trophies by exploring the site and playing the arcade.", "trophies",
  page_hero("Trophy case", "Your trophies", "Earn bronze, silver, gold, and platinum trophies by exploring the site and playing the arcade. Collect every one to unlock the platinum trophy.")
  + section('        <div id="trophy-case"></div>'), path="trophies.html")

# 404 is served at any path by GitHub Pages, so it sets a <base> pointing at the site root
# (works at danielpthomas300-hub.github.io/SteelSurge/ and on a custom domain).
BASE = '<script>document.write(\'<base href="\'+(/^\\/SteelSurge(\\/|$)/i.test(location.pathname)?"/SteelSurge/":"/")+\'">\')</script>\n  <meta charset="utf-8">'
SURGE = '''<svg class="lost-bot" viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(-12 60 60)"><rect x="22" y="30" width="76" height="62" rx="18" fill="#1b2633" stroke="#3ba8ff" stroke-width="5"/><rect x="36" y="48" width="48" height="22" rx="11" fill="#0a0f15"/><path d="M46 55l6 6m0-6-6 6M68 55l6 6m0-6-6 6" stroke="#3ba8ff" stroke-width="3" stroke-linecap="round"/><path d="M60 30V16" stroke="#4a5b70" stroke-width="4"/><circle cx="60" cy="13" r="5" fill="#ffb547"/></g></svg>'''
pages["404.html"] = shell("Page not found" + T, "This page doesn't exist.", "404", f'''    <section class="wrap notfound">
      <div>
        {SURGE}
        <span class="eyebrow">Error 404</span>
        <h1>Lost<span style="color:var(--surge)">.</span></h1>
        <p>Surge drove off the field. The page you're looking for doesn't exist or has moved.</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn primary" href="index.html">Back to home {A}</a><a class="btn" href="arcade/signal.html">Play Signal Lost instead</a></div>
      </div>
    </section>
''', noindex=True).replace('<meta charset="utf-8">', BASE, 1)

# ---------------- Game pages ----------------
ICO = {
    "pause": I('<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>', 'class="i-pause"') + I('<path d="M7 4.5v15l12.5-7.5z"/>', 'class="i-play"'),
    "sound": I('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>', 'class="i-on"') + I('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>', 'class="i-off"'),
    "full": I('<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>'),
    "undo": I('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>'),
    "restart": I('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'),
    "grid": I('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
    "rewind": I('<path d="M11 19 2 12l9-7z"/><path d="M22 19l-9-7 9-7z"/>'),
    "hint": I('<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>'),
    "decoy": I('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
    "ping": I('<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/>'),
    "U": I('<path d="m6 15 6-6 6 6"/>'), "D": I('<path d="m6 9 6 6 6-6"/>'), "L": I('<path d="m15 6-6 6 6 6"/>'), "R": I('<path d="m9 6 6 6-6 6"/>'),
}
ALL_GAMES = [("overclock", "Overclock"), ("gridlock", "Gridlock"), ("echo", "Echo"), ("pitcrew", "Pit Crew"), ("autonomous", "Autonomous"), ("signal", "Signal Lost"), ("flywheel", "Flywheel"), ("mecanum", "Mecanum Rush"), ("wireup", "Wire Up"), ("stackup", "Stack Up"), ("balance", "Balance"), ("odometry", "Odometry"), ("kilovolt", "Kilovolt"), ("mergelab", "Merge Lab"), ("surgedash", "Surge Dash")]


# Games with "Play with friends" (assets/js/arcade/online.js). Puzzle games race: same puzzles for everyone, points for each one solved.
PUZZLE_RACES = ("autonomous", "echo", "gridlock", "mecanum", "wireup")
ONLINE_GAMES = ("kilovolt", "balance", "flywheel", "mergelab", "odometry", "overclock", "pitcrew", "signal", "stackup", "surgedash", *PUZZLE_RACES)
def game_page(gid, title, genre, desc, stats, buttons, howto, controls, touch, aria, extra_js=()):
    hud = "".join(f'<div class="hud-stat"><span>{lab}</span><b data-hud="{key}">{val}</b></div>' for key, lab, val in stats)
    btns = "".join(f'<button class="icon-btn" type="button" data-act="{act}" aria-label="{lab}" title="{lab}">{ICO[ic]}</button>' for act, ic, lab in buttons)
    if gid in PUZZLE_RACES: howto = [*howto, "<b>Play with friends:</b> make a room and share its code. Up to eight people race through the same puzzles on their own devices, and each one solved scores points, with extra for speed."]
    elif gid in ONLINE_GAMES: howto = [*howto, "<b>Play with friends:</b> make a room, share its code, and up to eight people play the same match on their own devices."]
    how = "".join(f"<li>{h}</li>" for h in howto)
    ctr = "".join(f'<li><span>{a}</span><span>{"".join(f"<span class=kbd>{k}</span> " for k in ks)}</span></li>' for a, ks in controls)
    others = "".join(f'<a class="btn sm" href="{g}.html">{n}</a>' for g, n in ALL_GAMES if g != gid)
    body = f'''    <div class="wrap game-page">
      <div class="game-top">
        <div class="game-title"><h1>{title}</h1><span>{genre}</span></div>
        <a class="back" href="../arcade.html">{A} All games</a>
      </div>
      <div id="game">
        <div class="hud">
          {hud}
          <div class="hud-stat"><span>Best</span><b data-hud="best">—</b></div>
          <div class="hud-spacer"></div>
          {btns}
          <button class="icon-btn" type="button" data-act="mute" aria-label="Mute sound" title="Sound (M)">{ICO["sound"]}</button>
          <button class="icon-btn" type="button" data-act="fullscreen" aria-label="Fullscreen" title="Fullscreen">{ICO["full"]}</button>
        </div>
        <p class="game-msg" data-msg aria-live="polite"></p>
        <div class="stage"><canvas role="img" aria-label="{aria}"></canvas><div class="overlay" hidden></div></div>
        {touch}
      </div>
      <div class="game-info">
        <div class="card"><h2>How to play</h2><ul>{how}</ul></div>
        <div class="card"><h2>Controls</h2><ul class="controls-list">{ctr}</ul><h2 style="margin-top:22px;font-size:16px">More games</h2><div class="more-games">{others}</div></div>
      </div>
    </div>
'''
    return shell(f"{title} · Steel Surge Arcade", desc, f"game-{gid}", body, root="..", path=f"arcade/{gid}.html", css=("game.css",), js=("arcade/kit.js", *(("connect.js", "arcade/profile.js", "arcade/online.js", "tips.js") if gid in ONLINE_GAMES else ()), *extra_js, f"arcade/{gid}.js"))


def dpad(center=False):
    c = '<button type="button" data-dir="W" aria-label="Wait">WAIT</button>' if center else ""
    return '<div class="dpad">' + "".join(f'<button type="button" data-dir="{d}" aria-label="{n}">{ICO[d]}</button>' for d, n in [("U", "Up"), ("L", "Left"), ("R", "Right"), ("D", "Down")]) + c + "</div>"


pages["arcade/overclock.html"] = game_page(
    "overclock", "Overclock", "Action · Endless", "Overclock: a one-button robot runner from Steel Surge, FTC team 27254. Boost through crushers and lasers without overheating.",
    [("score", "Score", "0"), ("dist", "Distance", "0 m")], [("pause", "pause", "Pause (Esc)")],
    ["Hold to overclock: your robot speeds up, but heat builds fast.", "Let go to cruise slowly and cool down. At 100% heat you stall for a moment.", "Crushers slam on a rhythm; lasers blink on and off. Time your speed to slip through.", "Blue coolant vents cool you quickly. Orange furnaces heat you up, so push through them.", "Pass a hazard just before it fires for a <b>close call</b> bonus.", "<b>No Fans</b> is a second way to play: letting go no longer cools you down, so only the blue vents do. Pick it under Ways to play on the game's menu."],
    [("Boost (hold)", ["Space", "↑", "→"]), ("Boost on touch", ["Tap &amp; hold"]), ("Pause", ["Esc", "P"]), ("Mute", ["M"])],
    "", "Overclock game: a robot drives through a factory past crushers and lasers")

pages["arcade/gridlock.html"] = game_page(
    "gridlock", "Gridlock", "Puzzle · 40 levels", "Gridlock: a sliding robot puzzle from Steel Surge, FTC team 27254. Every robot moves at once.",
    [("level", "Level", "1/40"), ("moves", "Moves", "0"), ("par", "Par", "—")],
    [("hint", "hint", "Hint (H)"), ("undo", "undo", "Undo (Z)"), ("restart", "restart", "Restart level (R)"), ("levels", "grid", "Levels (L)")],
    ["Every robot moves in the same direction at the same time.", "Robots slide until they hit a wall, the edge, or another robot. Use each other as stoppers.", "Get every robot onto the pad that matches its color.", "Finish in <b>par</b> moves for 3 stars. Par is the true minimum; a computer checked every level.", "The <b>Daily board</b> is the same for everyone and changes each day. Solve it every day to build a streak.", "<b>Random board</b> makes a new puzzle every time, sized to your difficulty. Every one can be solved."],
    [("Move", ["←", "↑", "↓", "→"]), ("Move on touch", ["Swipe"]), ("Undo", ["Z"]), ("Restart", ["R"]), ("Hint", ["H"]), ("Level select", ["L"])],
    f'<div class="touch-pad">{dpad()}</div>', "Gridlock puzzle board with sliding robots and charging pads")

pages["arcade/echo.html"] = game_page(
    "echo", "Echo", "Puzzle · 18 levels", "Echo: a time-loop puzzle from Steel Surge, FTC team 27254. Team up with recordings of yourself.",
    [("level", "Level", "1/18"), ("loop", "Loop", "1"), ("echoes", "Echoes", "0/1")],
    [("undo", "undo", "Undo step (Z)"), ("rewind", "rewind", "Rewind and record echo (R)"), ("restart", "restart", "Restart level (Shift+R)"), ("levels", "grid", "Levels (L)")],
    ["Each loop has a battery: a limited number of ticks. Every move or wait uses one.", "Press <b>Rewind</b> and your loop becomes an <b>echo</b>, a ghost that replays exactly what you did, step for step.", "Plates open doors of the same color while anyone (you or an echo) stands on them.", "Red striped barriers do the opposite: they <b>close</b> while their plate is pressed.", "Reach the green exit. Each level limits how many echoes you can keep."],
    [("Move", ["←", "↑", "↓", "→"]), ("Wait one tick", ["Space"]), ("Rewind (record echo)", ["R"]), ("Undo a step", ["Z"]), ("Restart level", ["Shift", "R"])],
    f'<div class="touch-pad">{dpad(True)}<div class="pad-col"><button class="pad-btn" type="button" data-act="rewind">{ICO["rewind"]}Rewind</button><button class="pad-btn" type="button" data-act="undo">{ICO["undo"]}Undo</button></div></div>',
    "Echo puzzle grid with plates, doors, and ghost robots")

pages["arcade/pitcrew.html"] = game_page(
    "pitcrew", "Pit Crew", "Arcade · Reflex", "Pit Crew: a fast repair game from Steel Surge, FTC team 27254. Fix robots between matches before the queue runs out.",
    [("score", "Score", "0"), ("fixed", "Robots", "0"), ("combo", "Combo", "×1")], [("pause", "pause", "Pause (Esc)")],
    ["Robots roll into the pit with broken parts. Each fault shows the tool it needs.", "Pick the right tool to fix the glowing fault. Fix everything to send the robot back out.", "Wrong tool? You lose time. Fix faults back to back for a combo multiplier.", "If a robot's match timer runs out, you get a strike. Three strikes and the pit closes.", "Robots come faster as you go. Watch for golden robots: double points.", "In <b>Checklist</b>, every fault has a number and you have to fix them in order."],
    [("Wrench", ["1"]), ("Battery", ["2"]), ("Wire", ["3"]), ("Laptop", ["4"]), ("Tools on touch", ["Tap"]), ("Pause", ["Esc"])],
    '<div class="tool-tray" id="tool-tray"></div>', "Pit Crew: a robot on a repair stand with faults to fix")

pages["arcade/autonomous.html"] = game_page(
    "autonomous", "Autonomous", "Puzzle · Coding", "Autonomous: a coding puzzle from Steel Surge, FTC team 27254. Program a robot with command blocks to score every sample.",
    [("level", "Level", "1/30"), ("blocks", "Blocks", "0"), ("par", "Par", "—")],
    [("hint", "hint", "Hint (H)"), ("restart", "restart", "Clear program (R)"), ("levels", "grid", "Levels (L)")],
    ["In FTC, the first 30 seconds of a match are <b>autonomous</b>: the robot runs code with no driver.", "Build a program from command blocks, then press <b>Run</b> to watch your robot follow it exactly.", "Drive onto a yellow sample and <b>Grab</b> it. Carry it to the green basket and <b>Score</b>. The robot holds one sample at a time.", "Score every sample to clear the level. Use as few blocks as par for 3 stars.", "Later levels add a <b>Repeat</b> block: it runs the block after it 2 or 3 times."],
    [("Add a block", ["Click", "Tap"]), ("Remove a block", ["Click it in the program"]), ("Run / stop", ["Enter"]), ("Undo last block", ["Backspace"]), ("Hint", ["H"])],
    '<div class="code-ui" id="code-ui"></div>', "Autonomous field grid with a robot, samples, and a scoring basket", extra_js=("arcade/autonomous-levels.js",))

pages["arcade/signal.html"] = game_page(
    "signal", "Signal Lost", "Stealth · Endless", "Signal Lost: a stealth maze game from Steel Surge, FTC team 27254. Ping to see, but drones are listening.",
    [("floor", "Floor", "1"), ("cores", "Cores", "0/3"), ("decoys", "Decoys", "2"), ("score", "Score", "0")], [("pause", "pause", "Pause (Esc)")],
    ["You're lost in a dark factory. Your robot can only see right around itself.", "Press <b>Ping</b> to send out a pulse that briefly lights up the walls around you.", "Every ping can be heard: security drones nearby turn and hunt the spot you pinged from.", "Collect all the data cores, then reach the glowing exit to go down a floor.", "In a tight spot? Drop a <b>decoy</b>. It beeps after a moment and pulls nearby drones toward it. You get 2 per floor.", "Mazes get bigger and drones get faster. Getting caught ends the run.", "<b>Low Battery</b> gives you only 4 pings per floor. Grabbing a data core gives you 1 more, and you get an extra decoy."],
    [("Move", ["←", "↑", "↓", "→"]), ("Ping", ["Space"]), ("Move on touch", ["Drag on the game"]), ("Ping on touch", ["Tap"]), ("Drop a decoy", ["E"]), ("Pause", ["Esc"])],
    f'<div class="touch-pad"><button class="pad-btn" type="button" data-act="ping">{ICO["ping"]}Ping</button><button class="pad-btn" type="button" data-act="decoy">{ICO["decoy"]}Decoy</button></div>', "Signal Lost: a dark maze with drones and data cores")

pages["arcade/flywheel.html"] = game_page(
    "flywheel", "Flywheel", "Arcade · Aim", "Flywheel: a shooting game from Steel Surge, FTC team 27254. Tune your hood angle and flywheel speed to score pollen.",
    [("score", "Score", "0"), ("streak", "Streak", "0"), ("balls", "Pollen", "10")], [("pause", "pause", "Pause (Esc)")],
    ["Just like our real robot, you launch balls with a spinning flywheel and an adjustable hood. Building a real one? The <a href=\"../calculator.html#robot-shooter\">Shooter calculator</a> works out the speed you need.", "Set the <b>hood angle</b> and <b>flywheel speed</b>, then fire. Watch the wind meter: wind pushes your shot.", "Land pollen in the hive to score. The glowing center ring is worth more.", "Score shots in a row to build a streak multiplier. Each round gives you 10 pollen.", "Targets start moving and the wind gets stronger as your score climbs.", "<b>Quick Fire</b> gives you 60 seconds and all the pollen you want. Perfect shots add 2 seconds."],
    [("Hood angle", ["↑", "↓"]), ("Flywheel speed", ["←", "→"]), ("Fire", ["Space"]), ("Aim on touch", ["Sliders"]), ("Pause", ["Esc"])],
    '<div class="aim-ui" id="aim-ui"></div>', "Flywheel: a robot launching pollen balls at a hive target")

pages["arcade/mecanum.html"] = game_page(
    "mecanum", "Mecanum Rush", "Racing · Time trial", "Mecanum Rush: a top-down time trial from Steel Surge, FTC team 27254. Drive, strafe, and spin through the gates.",
    [("course", "Course", "1/12"), ("time", "Time", "0.00"), ("gates", "Gates", "0/0")], [("pause", "pause", "Pause (Esc)"), ("restart", "restart", "Restart course (R)")],
    ["Mecanum wheels let a robot drive in any direction, including sideways, without turning.", "Drive through every gate in order, then cross the finish line. The next gate glows.", "Touching a cone adds a 1-second penalty.", "Beat the gold time for a gold medal. Your best run races alongside you as a ghost."],
    [("Drive", ["W", "A", "S", "D"]), ("Turn", ["←", "→"]), ("Switch drive mode", ["V"]), ("Restart", ["R"]), ("Drive on touch", ["Drag"]), ("Turn on touch", ["Buttons"])],
    '<div class="touch-pad"><div class="pad-col" style="grid-auto-flow:column"><button class="pad-btn" type="button" data-turn="-1" aria-label="Turn left">⟲ Turn</button><button class="pad-btn" type="button" data-turn="1" aria-label="Turn right">Turn ⟳</button></div></div>',
    "Mecanum Rush: a top-down course with gates and cones")

pages["arcade/wireup.html"] = game_page(
    "wireup", "Wire Up", "Puzzle · Endless", "Wire Up: a wiring puzzle from Steel Surge, FTC team 27254. Rotate the tiles to power every motor.",
    [("solved", "Solved", "0"), ("moves", "Moves", "0"), ("size", "Board", "Easy")], [("restart", "restart", "New circuit (N)")],
    ["Every robot needs wiring. Connect the battery to every motor and sensor on the board.", "Click or tap a tile to rotate it. Powered wires light up blue.", "The puzzle is solved when every part has power. Every circuit is guaranteed to have a solution.", "The difficulty setting picks the board size, from 4×4 on Super Easy to 11×11 on Extreme. On Hard and Extreme, wires can wrap around the edges.", "The <b>Daily circuit</b> is the same for everyone and changes each day. Solve it every day to build a streak."],
    [("Rotate a tile", ["Click", "Tap"]), ("Rotate backward", ["Right-click"]), ("Keyboard cursor", ["←", "↑", "↓", "→"]), ("Rotate at cursor", ["Space", "X"]), ("New circuit", ["N"])],
    '<div class="diff-pick" id="diff-pick"></div>', "Wire Up: a grid of wire tiles connecting a battery to motors")

pages["arcade/stackup.html"] = game_page(
    "stackup", "Stack Up", "Timing · Endless", "Stack Up: a timing game from Steel Surge, FTC team 27254. Drop game pieces from a linear slide and build the tallest tower.",
    [("height", "Height", "0"), ("combo", "Perfect", "0"), ("width", "Width", "100%")], [("pause", "pause", "Pause (Esc)")],
    ["Your robot's linear slide sweeps a game piece back and forth above the stack.", "Drop it at the right moment. Anything hanging over the edge of the piece below gets trimmed off, so the tower gets narrower.", "Line it up almost exactly for a <b>perfect drop</b>: nothing is trimmed, and perfect drops in a row build a combo.", "The slide speeds up as the tower grows. Miss the stack completely and the run is over.", "<b>Blitz</b> gives you 60 seconds. A miss costs 5 seconds instead of ending the run, and perfect drops in a row add time."],
    [("Drop", ["Space", "↓"]), ("Drop on touch", ["Tap"]), ("Pause", ["Esc", "P"]), ("Mute", ["M"])],
    "", "Stack Up: a tower of game pieces built on top of a robot")

pages["arcade/balance.html"] = game_page(
    "balance", "Balance", "Physics · Survival", "Balance: a physics game from Steel Surge, FTC team 27254. Keep the balancing platform level while game pieces rain down.",
    [("score", "Score", "0"), ("time", "Time", "0s"), ("lost", "Dropped", "0/3")], [("pause", "pause", "Pause (Esc)")],
    ["Your robot sits on a balancing platform that tips toward whichever side is heavier.", "Game pieces fall onto the platform. A warning arrow shows where each one will land.", "Drive over pieces to collect them. Heavier pieces (marked ×2 and ×3) tip the platform more but score more.", "Use your robot's own weight to keep the platform level. You earn bonus points every second it stays level.", "Tip too far for too long, or let 3 pieces slide off the ends, and the run is over.", "In <b>Delivery</b>, you carry up to 3 pieces and drop them at the green pad, which switches ends each time. A full load scores the most, but it makes your robot heavier and slower."],
    [("Drive", ["←", "→"]), ("Drive on touch", ["Drag", "Buttons"]), ("Pause", ["Esc", "P"]), ("Mute", ["M"])],
    '<div class="touch-pad"><div class="pad-col" id="bal-pad" style="grid-auto-flow:column"></div></div>', "Balance: a robot on a tilting platform collecting falling game pieces")

pages["arcade/odometry.html"] = game_page(
    "odometry", "Odometry", "Memory · Endless", "Odometry: a memory game from Steel Surge, FTC team 27254. Watch the robot's route, then drive it from memory.",
    [("route", "Route", "0"), ("score", "Steps", "0"), ("strikes", "Strikes", "0/3")], [("replay", "rewind", "Watch again (Q)")],
    ["Real robots use <b>odometry pods</b>, small tracking wheels, to know exactly where they've driven.", "Watch the robot drive a route across the field. The route is drawn in orange.", "Then it's your turn: drive the same route from the start pad, one tile at a time.", "A wrong turn is a strike, and the route plays again. Run out of strikes and the game ends.", "Each route you finish is one step longer. How long a route can you remember?", "In <b>Return Trip</b>, the robot drives out and you drive it home: the same route, backwards."],
    [("Drive", ["←", "↑", "↓", "→"]), ("Drive on touch", ["Swipe", "Pad"]), ("Watch again", ["Q"])],
    f'<div class="touch-pad">{dpad()}<div class="pad-col"><button class="pad-btn" type="button" data-act="replay">{ICO["rewind"]}Replay</button></div></div>', "Odometry: a robot on a 6 by 6 field following a route")

pages["arcade/kilovolt.html"] = game_page(
    "kilovolt", "Kilovolt", "Trivia · Daily", "Kilovolt: a daily trivia game from Steel Surge, FTC team 27254. Name FTC teams, robot parts, planets, countries, animals, and more; the rarer the answer, the bigger the charge.",
    [("round", "Prompt", "1/7"), ("charge", "Charge", "0 V"), ("streak", "Streak", "0")], [],
    ["Each round has 7 prompts. Three ask for a team, like “Name an FTC team from Ohio.” One asks about an FTC game, like “Name a game element from SKYSTONE,” one about FTC in general (awards, robot parts, sensors, code), one about engineering, science, math, or famous people, and one about anything else, like “Name a country in Africa” or “Name a musical instrument.”", "For team prompts, type the <b>name</b> of a real FTC team that fits. Capitals, spaces, and plurals don't matter, and one typo is forgiven (two in long names) as long as the first letter is right. You get one answer per prompt, and the clock is running.", "Any correct answer charges you up, but the less famous the team, the more it's worth: <b>Spark</b> (100 V), Static, Current, Voltage, Overload, and <b>Full Surge</b> (1,000 V).", "Team fame is based on each team's awards, seasons, and events, using official data from FTCScout, and covers every FTC team since 2019–20. On the other prompts, the less obvious answers are worth more.", "Everyone gets the same <b>Daily Charge</b>, once a day. Want more? Play <b>Unlimited</b> rounds as often as you like.", "<b>Round settings</b> shape Unlimited rounds: 5 to 15 prompts or <b>Endless</b> (keep going until your third miss), teams only, FTC knowledge only, science and engineering only, or general knowledge only, the topics you want, prompts that match your difficulty, no timer, and no repeats. Custom rounds don't count toward your best score.", "<b>List Rush</b> gives you one list and one clock. Name as many as you can, like every planet or every coding language. Wrong answers only cost time, and it saves your best on each list.", "<b>Short Circuit</b> shows four answers. Three fit the list and one doesn't. Tap the odd one out before time runs out. Three misses end the game. There's no typing, so it's easy on a phone.", "<b>A to Z</b> gives you one list and the whole alphabet. Name one thing for as many letters as you can, in any order.", "<b>Pass and Play</b> is for 2 to 6 people sharing one device, with or without internet. Take turns naming things from one list. Run out of time twice and you're out, and the last player left wins.", "<b>Practice</b> has no timer and no score, and shows every answer after each prompt, so it's a good way to study.", "<b>My stats</b> shows your Daily Charge history: streaks, best and average days, the last 30 days, how your answers spread across the tiers, which topics you know best, and how many different answers you've collected from the lists."],
    [("Submit an answer", ["Enter"]), ("Next prompt", ["Enter"]), ("Skip", ["Click Skip"])],
    "", "Kilovolt: a trivia game about FTC, science, and the world", extra_js=("arcade/kilovolt-match.js", "arcade/kilovolt-facts.js", "arcade/kilovolt-more.js", "arcade/kilovolt-modes.js"))

pages["arcade/mergelab.html"] = game_page(
    "mergelab", "Merge Lab", "Puzzle · Merge", "Merge Lab: a puzzle game from Steel Surge, FTC team 27254. Slide robot parts together to build your way up from a screw to a whole robot.",
    [("score", "Score", "0"), ("part", "Best part", "—"), ("undo", "Pit stops", "0")], [("undo", "undo", "Pit stop: undo a move (U)")],
    ["Every part on the bench slides at once, as far as it can go.", "When two of the same part touch, they merge into the next part in the build: screw, bracket, channel, wheel, motor, gearbox, drivetrain, lift, claw, Control Hub, and finally a whole <b>robot</b>.", "Each merge scores the new part's value. The build list on the right shows what comes next.", "<b>Surge Bolts</b> upgrade any part they touch by one step.", "A new screw (or bracket) arrives after every move. When the bench is full and nothing can merge, the game ends. <b>Pit stops</b> undo a move.", "<b>Work Orders</b> gives you two orders at a time. Make each part before its moves run out and it ships off the board for bonus points. Three late orders end the game."],
    [("Slide", ["←", "↑", "↓", "→"]), ("Slide on touch", ["Swipe"]), ("Pit stop (undo)", ["U"]), ("Mute", ["M"])],
    f'<div class="touch-pad">{dpad()}<div class="pad-col"><button class="pad-btn" type="button" data-act="undo">{ICO["undo"]}Pit stop</button></div></div>', "Merge Lab: a grid of robot parts and the build list from screw to robot")

pages["arcade/surgedash.html"] = game_page(
    "surgedash", "Surge Dash", "Runner · Endless", "Surge Dash: a runner game from Steel Surge, FTC team 27254. Race across the field, dodge obstacles, and grab batteries before the charge runs out.",
    [("dist", "Tiles", "0"), ("charge", "Battery", "100%"), ("shields", "Shields", "0")], [("pause", "pause", "Pause (Esc)")],
    ["Our robot races across the field on its own. Each field tile is 2 feet.", "Jump over crates and stacks. Press jump again in the air for a <b>double jump</b>.", "<b>Duck</b> under trusses (an orange warning shows on easier levels). Drones fly at different heights: jump them or duck them.", "The battery drains every second. Grab green batteries for +25% charge. If it hits 0%, the run is over.", "Shields absorb a crash. The robot speeds up the farther you go.", "<b>Sprint</b> gives you 60 seconds with no battery to worry about. Batteries give a speed boost, and hitting something slows you way down."],
    [("Jump / double jump", ["Space", "↑"]), ("Duck", ["↓"]), ("On touch", ["Tap", "Tap low to duck"]), ("Pause", ["Esc", "P"])],
    f'<div class="touch-pad"><div class="pad-col" style="grid-auto-flow:column;gap:10px"><button class="pad-btn" type="button" data-pad="duck">{ICO["D"]}Duck</button><button class="pad-btn" type="button" data-pad="jump">{ICO["U"]}Jump</button></div></div>', "Surge Dash: a robot driving across a field past crates, trusses and batteries")


pages["editor.html"] = head("Team editor · Steel Surge", "Team-only content editor.", "editor", noindex=True, css=("editor.css",), js=("sweep.js", "editor.js")) + '''  <div id="app"><div class="ed-lock"><p class="muted">Loading editor…</p></div></div>
</body>
</html>
'''

def home_prefill(page):
    """Put the home hero's badge and intro in the HTML (home.js draws the same thing), so the
    buttons under them don't jump down when content.json arrives. Search engines see it too."""
    import datetime, html, json
    c = json.load(open(os.path.join(OUT, "content", "content.json"), encoding="utf-8"))
    t = c["team"]; today = datetime.date.today()
    y = today.year if today.month >= 9 else today.year - 1
    badge = f'<b>FTC #{html.escape(str(t["number"]))}</b> {y}\u2013{str(y + 1)[2:]} season \u00b7 {html.escape(t["location"])}'
    old_badge = '<span class="hero-badge" id="hero-badge"><b>FTC #27254</b> Kennett Square, PA</span>'
    old_lead = '<p class="lead" id="hero-lead"></p>'
    assert old_badge in page and old_lead in page
    return (page.replace(old_badge, f'<span class="hero-badge" id="hero-badge">{badge}</span>')
                .replace(old_lead, f'<p class="lead" id="hero-lead">{html.escape(t.get("intro", ""))}</p>'))


pages["index.html"] = home_prefill(pages["index.html"])

for name, html in pages.items():
    os.makedirs(os.path.dirname(os.path.join(OUT, name)) or OUT, exist_ok=True)
    with open(os.path.join(OUT, name), "w", encoding="utf-8", newline="\n") as f:
        f.write(html)

# Offline support: a service worker that keeps every page and the files they use, so the
# site (scouting, the calculator, the Code Lab, the arcade) works at venues with bad Wi-Fi.
# Rebuilt with each version, so publishing refreshes everyone's offline copy.
import re as _re
_core = {"./"} | {n for n in pages if n != "editor.html"}
for _n, _html in pages.items():
    if _n == "editor.html":
        continue
    for _ref in _re.findall(r'(?:src|href)="(?:\.\.?/)?(assets/[^"#]+)"', _html):
        _core.add(_ref)
_core |= {"content/content.json", "content/seasons.json", "content/glossary.json", "content/videos.json", "content/ftc.json", "manifest.webmanifest", "assets/img/icon-192.png"}
_core |= {"content/teams.json", "assets/img/logo-mark.png", "assets/img/brands/ftcscout.svg", f"assets/js/steel-ai.js?v={V}"} | {f"assets/fonts/{f}-latin.woff2" for f in ("inter", "jetbrains-mono", "space-grotesk")}  # loaded by scripts and styles, so the pages above don't name them
_core |= {f"assets/img/fields/{f}?v={V}" for f in os.listdir(os.path.join(OUT, "assets/img/fields")) if f.endswith(".webp")}  # field maps for scouting sheets
SW_JS = """/* Steel Surge offline support (generated by tools/build_pages.py, don't edit).
   Pages: fresh from the network when online, saved copy when offline.
   Versioned files (?v=): saved copy first (the version changes when they do).
   Content data: fresh first, saved copy offline. Other site files: saved copy, refreshed in the background. */
const VERSION = "%(V)s", CORE = "ss-core-" + VERSION, RUNTIME = "ss-runtime";
const FILES = %(FILES)s;
// Saves one file. A bad connection can drop a file or two, so it tries three times before giving up.
const add = async (c, f) => { for (let i = 0; i < 3; i++) { try { return await c.add(new Request(f, { cache: "reload" })); } catch { await new Promise((ok) => setTimeout(ok, 500 * (i + 1))); } } };
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CORE).then((c) => Promise.all(FILES.map((f) => add(c, f)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("ss-core-") && k !== CORE) await caches.delete(k);
    // Pages and files kept while browsing the last version would ask for styles and scripts that are gone now
    const core = await caches.open(CORE), run = await caches.open(RUNTIME);
    for (const r of await run.keys()) {
      const v = new URL(r.url).searchParams.get("v");
      if ((v && v !== VERSION && !r.url.includes("/content/")) || (await core.match(r, { ignoreSearch: !v }))) await run.delete(r);
    }
    await self.clients.claim();
  })());
});
// The Arcade page asks whether everything is saved, and can have anything missing fetched again
self.addEventListener("message", (e) => {
  if (e.data?.t !== "saved?" || !e.ports[0]) return;
  e.waitUntil((async () => {
    const c = await caches.open(CORE), missing = async () => { const has = new Set((await c.keys()).map((r) => r.url)); return FILES.filter((f) => !has.has(new URL(f, self.registration.scope).href)); };
    let left = await missing(); if (left.length && e.data.save) { await Promise.all(left.map((f) => add(c, f))); left = await missing(); }
    e.ports[0].postMessage({ missing: left.length });
  })());
});
const keep = (req, res) => { if (res && res.ok && res.type === "basic") { const copy = res.clone(); caches.open(RUNTIME).then((c) => c.put(req, copy)); } return res; };
// The newest saved copy: what was seen last while browsing, then the copy that came with this version
const saved = async (req) => (await (await caches.open(RUNTIME)).match(req, { ignoreSearch: true })) || caches.match(req, { ignoreSearch: true });
const freshFirst = (req, wait) => { const net = fetch(req).then((r) => keep(req, r)); net.catch(() => {});
  return Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error("slow")), wait))]).catch(async () => (await saved(req)) || net); };
const OFFLINE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · Steel Surge</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#090c11;color:#e9eef4;font:16px/1.6 system-ui,sans-serif;text-align:center;padding:24px">
<div><h1 style="margin:0 0 8px">You're offline</h1><p style="color:#97a4b4;max-width:420px">This page hasn't been saved on this device yet. Pages you've opened before, plus scouting, the score calculator, the Code Lab, and the arcade, still work.</p>
<p><a style="color:#3ba8ff" href="./">Go to the home page</a> · <a style="color:#3ba8ff" href="./calculator.html">Match tools</a></p></div></body>`;
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return; // other sites (FTCScout, YouTube…) go straight to the network
  if (/\\/editor\\.html$/.test(url.pathname)) return; // the editor always needs the live content
  if (req.mode === "navigate") {
    e.respondWith(freshFirst(req, 4000).catch(() => new Response(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" } })));
    return;
  }
  if (url.pathname.includes("/content/")) { e.respondWith(freshFirst(req, 6000).catch(() => Response.error())); return; }
  if (url.search.includes("v=")) { e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => keep(req, r)))); return; }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => { const net = fetch(req).then((r) => keep(req, r)).catch(() => hit); return hit || net; }));
});
"""
import json as _json
with open(os.path.join(OUT, "sw.js"), "w", encoding="utf-8", newline="\n") as f:
    f.write(SW_JS % {"V": V, "FILES": _json.dumps(sorted(_core), indent=0).replace("\n", "")})

# Sitemap + robots
urls = [n for n in pages if n not in ("404.html", "editor.html", "achievements.html")]
with open(os.path.join(OUT, "sitemap.xml"), "w", encoding="utf-8", newline="\n") as f:
    f.write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n')
    for n in urls:
        f.write(f"  <url><loc>{SITE}{'' if n == 'index.html' else n}</loc></url>\n")
    f.write("</urlset>\n")
with open(os.path.join(OUT, "robots.txt"), "w", encoding="utf-8", newline="\n") as f:
    f.write(f"User-agent: *\nAllow: /\nSitemap: {SITE}sitemap.xml\n")
print(f"Built {len(pages)} pages (asset version {V}); offline copy keeps {len(_core)} files.")
