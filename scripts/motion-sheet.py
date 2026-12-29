# Close-up of the figure from scripts/motion.mjs: two idle stills, one mid-scroll, one with the hood up.
from PIL import Image
sheet = Image.new('RGB', (1840, 1360))
for i, name in enumerate(['motion-0', 'motion-2', 'motion-3', 'hood-up']):
    sheet.paste(Image.open(f'screenshots/{name}.png').crop((410, 130, 1030, 588)).resize((920, 680), Image.LANCZOS), (i % 2 * 920, i // 2 * 680))
sheet.save('screenshots/motion.png')
