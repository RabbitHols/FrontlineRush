`tutorial-soldier.png` is a transparent render of our existing
`../soldiers/soldier-blue.glb`, from Quaternius Toon Shooter (CC0).
See `../soldiers/Quaternius-LICENSE.txt`. No extra model is loaded during gameplay.

`frontline-logo.png` is an original emblem generated with the built-in image_gen
tool: a blue cartoon soldier, the bridge over teal water and an advancing red horde.
The original and generation prompt are retained in `resources/branding/` in
the private source workspace. The 512px logo, 180px Apple touch icon and 32px
favicon preserve transparency and use the same artwork:

```sh
magick resources/branding/frontline-logo-horde-source.png -resize 512x512 -background none -gravity center -extent 512x512 public/assets/ui/frontline-logo.png
magick public/assets/ui/frontline-logo.png -resize 180x180 public/assets/ui/frontline-logo-180.png
magick public/assets/ui/frontline-logo.png -resize 32x32 public/assets/ui/frontline-logo-32.png
```
