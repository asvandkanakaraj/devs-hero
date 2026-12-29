# Contact sheet of screenshots/*.png, for checking the whole scroll at a glance.
from PIL import Image
points = [0, 25, 37, 50, 62, 75, 82, 90, 100]
sheet = Image.new('RGB', (2160, 1080))
for i, n in enumerate(points):
    sheet.paste(Image.open(f'screenshots/{n:03}.png').resize((720, 360), Image.LANCZOS), (i % 3 * 720, i // 3 * 360))
sheet.save('screenshots/sheet.png')
