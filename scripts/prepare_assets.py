"""Optional: rebuild web assets from a local Paper Knights game checkout (Pillow).
Usage: python scripts/prepare_assets.py --game ../
The deployed site has no Python dependency. All resulting assets are checked in.
"""
import argparse, ast, json, re, shutil
from pathlib import Path
from PIL import Image

HERE=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--game',type=Path,required=True);p.add_argument('--badges',type=Path);args=p.parse_args()
GAME=args.game.resolve();OUT=HERE/'assets';OUT.mkdir(exist_ok=True)

def image(source,target,maxsize,trim=False):
    im=Image.open(GAME/source).convert('RGBA')
    if trim and im.getchannel('A').getbbox():im=im.crop(im.getchannel('A').getbbox())
    im.thumbnail(maxsize,Image.Resampling.LANCZOS)
    destination=OUT/target;destination.parent.mkdir(parents=True,exist_ok=True)
    im.save(destination,'WEBP',quality=86,method=6)

image('assets/marketing/steam/library/library_hero.png','hero.webp',(2560,1100))
image('assets/app/logo.png','logo.webp',(720,420),True)
image('assets/app/icon.png','favicon.webp',(128,128))
for locale in ['pt_BR','en_US','es_ES']:
    image(f'assets/flags/{locale}.png',f'flags/{locale}.webp',(96,96))
for icon in ['class_tank','class_melee','class_ranged','book','multiplayer','daily']:
    image(f'assets/icons/{icon}.png',f'icons/{icon}.webp',(128,128),True)
for source,box,name in [
    ('02_creation.png',(160,90,1760,990),'teaser'),
    ('v2_action_0_0.png',(222,0,1686,791),'shot-battle'),
    ('v2_spin_0.png',(178,0,1640,790),'shot-roulette'),
    ('v2_multiplayer.png',(234,48,1754,870),'shot-duel'),
    ('07_compendium.png',(100,78,1820,1008),'shot-compendium'),
]:
    im=Image.open(GAME/'reports/trailer'/source).convert('RGB').crop(box)
    width=1280 if name in ('teaser','shot-roulette') else 1000
    im.resize((width,round(width*im.height/im.width)),Image.Resampling.LANCZOS).save(OUT/f'{name}.webp','WEBP',quality=84,method=6)

for name in ['JACKPOT', 'DAILY_STREAK_10', 'COMPENDIUM_100', 'HOME_TEAM', 'LOCK_EMPTY', 'ALL_ACHIEVEMENTS']:
    im=Image.open(GAME/f'assets/achievements/ACH_{name}_achieved.jpg').convert('RGB').resize((260,260),Image.Resampling.LANCZOS)
    (OUT/'achievements').mkdir(exist_ok=True);im.save(OUT/'achievements'/f'{name.lower()}.webp','WEBP',quality=86,method=6)

def catalog(locale):
    text=(GAME/'localization'/f'{locale}.po').read_text(encoding='utf-8')
    return {ast.literal_eval(k):ast.literal_eval(v) for k,v in re.findall(r'^msgid (".*")\nmsgstr (".*")',text,re.M)}
catalogs={l:catalog(l.replace('-','_')) for l in ['pt-BR','en-US','es-ES']}
domains=json.loads((GAME/'resources/stages/domains.json').read_text(encoding='utf-8'))['domains']
stage_source=(GAME/'resources/stages/stage_catalog.gd').read_text(encoding='utf-8')
campaign_block=stage_source.split('const PLAYABLE_IDS := [',1)[1].split(']',1)[0]
campaign_order=re.findall(r'&"([^"]+)"',campaign_block)
def rect(stage,key):
    # Position of the ribbon/badge slot inside the card, as the game uses it.
    text=(GAME/f'resources/stages/{stage}.tres').read_text(encoding='utf-8')
    return [float(v) for v in re.search(key+r' = Rect2\(([^)]*)\)',text).group(1).split(',')]
realms=[]
for group in sorted(domains,key=lambda g:campaign_order.index(g['id']) if g['id'] in campaign_order else 999):
    id=group['id'];order=group.get('order',999)
    if not group.get('playable',True) or id in ['first_stroke','first_erasure','final_sketch']:continue
    if not (GAME/f'assets/stages/cards/{id}.png').exists():continue
    image(f'assets/stages/cards/{id}.png',f'realms/{id}.webp',(700,600))
    # Framed badges come from scripts/render_badges.gd; pass its folder with --badges.
    if args.badges:
        (OUT/'badges').mkdir(exist_ok=True)
        Image.open(args.badges/f'{id}.png').convert('RGBA').resize((233,250),Image.Resampling.LANCZOS).save(OUT/'badges'/f'{id}.webp','WEBP',quality=90,method=6)
    realms.append({'id':id,'names':{l:cat.get('STAGE_'+id.upper()+'_CARD',group['name'].get('en',id)) for l,cat in catalogs.items()},'title':rect(id,'title_rect'),'badge':rect(id,'badge_rect')})
for index,realm in enumerate(realms):realm['world']=index//12

characters=[]
for domain in ['default','verdant_fields','rising_sun_lands','frozen_lands','unknown_cosmos','wild_call','danse_macabre']:
    for role in ['tank','melee','ranged']:
        id=domain+'_'+role
        sheet=Image.open(GAME/f'assets/characters/sheets/{id}.png').convert('RGBA')
        front=sheet.crop((0,0,sheet.width//4,sheet.height))
        bounds=front.getchannel('A').getbbox()
        if bounds:front=front.crop(bounds)
        front.thumbnail((400,480),Image.Resampling.LANCZOS)
        dest=OUT/'characters'/f'{id}.webp';dest.parent.mkdir(exist_ok=True)
        # The hero trio has a hand-made sticker outline: never overwrite it.
        if domain!='default' or not dest.exists():front.save(dest,'WEBP',quality=88,method=6)
        characters.append({'id':id,'role':role,'names':{l:cat.get('CHAR_'+id.upper(),id) for l,cat in catalogs.items()}})
shutil.copyfile(GAME/'assets/fonts/BreeSerif-Regular.ttf',OUT/'BreeSerif-Regular.ttf')
shutil.copyfile(GAME/'assets/fonts/OFL.txt',OUT/'BreeSerif-OFL.txt')
(HERE/'game-data.js').write_text('export const realms = '+json.dumps(realms,ensure_ascii=False,indent=2)+';\nexport const characters = '+json.dumps(characters,ensure_ascii=False,indent=2)+';\n',encoding='utf-8')
print(f'Prepared {len(realms)} realms and {len(characters)} portraits.')
