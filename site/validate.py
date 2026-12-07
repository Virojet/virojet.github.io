from __future__ import annotations
import argparse
import json
import re
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

p=argparse.ArgumentParser();p.add_argument('--output',default='dist');args=p.parse_args()
root=Path(args.output).resolve()
catalog=json.loads((Path(__file__).resolve().parent/'catalog.json').read_text(encoding='utf-8-sig'))
class Page(HTMLParser):
    def __init__(self):
        super().__init__();self.ids=[];self.refs=[];self.anchors=[];self.h1s=0;self.lang=None;self.text=[]
        self.better_hud_version=None;self.og_urls=0;self.canonicals=0;self.filters=[];self.groups=Counter()
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if 'id' in a:self.ids.append(a['id'])
        if tag=='html':
            self.lang=a.get('lang')
            self.better_hud_version=a.get('data-better-hud-version')
        if tag=='h1':self.h1s+=1
        if tag=='a' and 'href' in a:self.anchors.append(a)
        if tag=='meta' and a.get('property')=='og:url':self.og_urls+=1
        if tag=='link' and 'canonical' in (a.get('rel') or '').split():self.canonicals+=1
        if tag=='button' and 'data-filter' in a:self.filters.append(a['data-filter'])
        if 'data-mod-card' in a:self.groups[a.get('data-group')]+=1
        if 'src' in a:self.refs.append(a['src'])
        if 'href' in a:self.refs.append(a['href'])
    def handle_data(self,data):self.text.append(data)
errors=[];pages={};local_refs=0
for file in sorted(root.rglob('*.html')):
    page=Page();page.feed(file.read_text(encoding='utf-8-sig'));pages[file]=page
    name=file.relative_to(root).as_posix()
    if page.lang!='en':errors.append(f'{name}: missing language')
    if page.h1s!=1:errors.append(f'{name}: expected one h1, got {page.h1s}')
    if page.og_urls>1:errors.append(f'{name}: {page.og_urls} og:url tags')
    if page.canonicals>1:errors.append(f'{name}: {page.canonicals} canonical links')
    for f in page.filters:
        if f!='all' and not page.groups[f]:errors.append(f'{name}: filter "{f}" has no mods')
    duplicate=[x for x,n in Counter(page.ids).items() if n>1]
    if duplicate:errors.append(f'{name}: duplicate IDs {duplicate}')
    for a in page.anchors:
        if a.get('target')=='_blank' and 'noopener' not in a.get('rel',''):errors.append(f'{name}: unsafe new tab link')
    for ref in page.refs:
        u=urlsplit(ref)
        if u.scheme or u.netloc:continue
        target=(file.parent/unquote(u.path)).resolve() if u.path else file
        if not target.is_relative_to(root):errors.append(f'{name}: link leaves output: {ref}');continue
        if target.is_dir():target=target/'index.html'
        if not target.is_file():errors.append(f'{name}: missing target: {ref}');continue
        local_refs+=1
        if u.fragment and target==file and u.fragment not in page.ids:errors.append(f'{name}: missing fragment: {ref}')
    body=''.join(page.text)
    if 'Violentmonkey' in body and not -1<body.find('Tampermonkey')<body.find('Violentmonkey'):errors.append(f'{name}: Tampermonkey must be the primary manager')
for m in catalog:
    overview=root/f'archive/mods/{m["slug"]}/index.html';install=root/f'archive/mods/{m["slug"]}/install/index.html'
    if overview not in pages or install not in pages:errors.append(f'{m["slug"]}: missing overview/install route');continue
    page=pages[install]
    direct=[a for a in page.anchors if a['href']==m['install']]
    if len(direct)<2:errors.append(f'{m["slug"]}: primary install links missing')
    if not m['install'].startswith('https://raw.githubusercontent.com/Virojet/') or not m['install'].endswith('.user.js'):errors.append(f'{m["slug"]}: invalid install URL')
    text=''.join(page.text)
    if 'Tampermonkey' not in text or m['version'] not in text:errors.append(f'{m["slug"]}: manager/version missing')
for css in root.rglob('*.css'):
    for ref in re.findall(r'url\([\'\"]?([^\)\'\"]+)',css.read_text(encoding='utf-8-sig')):
        if not ref.startswith(('http','data:')) and not (css.parent/ref).is_file():errors.append(f'{css.name}: missing CSS image: {ref}')
# Hashed CSS/JS that no page loads are left over from an older build.
used={Path(unquote(urlsplit(r).path)).name for pg in pages.values() for r in pg.refs}
for f in [*root.rglob('styles-*.css'),*root.rglob('app-*.js')]:
    if f.name not in used:errors.append(f'{f.relative_to(root).as_posix()}: stale build file (no page loads it)')
library = pages.get(root/'archive/mods/index.html')
if library and set(library.filters)-{'all'} != {m['category'] for m in catalog}:
    errors.append(f'Library filters {sorted(set(library.filters)-{"all"})} differ from catalog categories')
archive = root/'archive'
homepage = pages.get(root/'index.html')
better_hud = next(mod for mod in catalog if mod['slug'] == 'better-hud')
if not homepage or 'fan-made mod for Shell Shockers' not in ''.join(homepage.text):
    errors.append('Homepage is missing the BetterHUD showcase')
elif not any(a['href'] == 'archive/' for a in homepage.anchors):
    errors.append('Homepage is missing a link to the mod library archive')
if homepage:
    version = better_hud['version']
    if (homepage.better_hud_version != version or f'v{version}' not in homepage.text
            or f'Better HUD v{version}' not in homepage.text):
        errors.append('Homepage version differs from the Better HUD catalog version')
if not (archive/'index.html').is_file():
    errors.append('Mod library archive homepage is missing')

showcase = better_hud['showcase']
legacy = {showcase: root, 'mods': archive/'mods', 'guide': archive/'guide'}
for mod in catalog:
    path = 'mods/'+mod['slug']
    legacy[path] = archive/path
    legacy[path+'/install'] = archive/path/'install'
for path, destination in legacy.items():
    file = root/path/'index.html'
    redirect = pages.get(file)
    if not redirect or not any((file.parent/a['href']).resolve() == destination for a in redirect.anchors):
        errors.append(f'{path}: missing redirect to {destination.relative_to(root)}')

expected_archive_pages = 2*len(catalog)+3+sum(
    1 for mod in catalog if mod.get('showcase') and mod['showcase'] != showcase
)
expected_pages = expected_archive_pages + 1 + len(legacy)
if len(pages) != expected_pages:
    errors.append(f'Unexpected HTML page count: {len(pages)} (expected {expected_pages})')
if errors:
    raise SystemExit('\n'.join(errors))
print(json.dumps({'result':'passed','pages':len(pages),'mods':len(catalog),'overview_routes':len(catalog),'install_routes':len(catalog),'local_link_and_asset_checks':local_refs,'primary_manager':'Tampermonkey'}))
