<div align="center">
  <img src="icon.png" width="140" alt="">
  <h1>K2 Boot Screen Maker</h1>
  <p>React app to create your own startup animation and sound for the Creality K2, on Mac, Windows or in a browser.</p>
</div>

![Creality K2](photo.png)

![UI](screenshot.png)

## What you can change

- **Color:** eight themes, or any main and background color
- **Center icon:** 16 built-in icons, up to three letters, or your own image
- **Text:** a main line and a smaller line below it
- **Startup sound:** any audio file your system can read, trimmed to 10 seconds or less

Download the build executable [here](https://github.com/AldersTech/K2-Boot-Screen-Creator/releases)

## Before you start

You need:

- A Printer with Klipper and **root SSH access** and its password
- The printer and your computer on the same network

> [!WARNING]
> Backup your stock boot screen if you want to switch back.
> This replaces files on your printer's system partition. The installer saves the current boot screen first, but you use it at your own risk.

### What has been tested

The file format was checked against a Creality K2 (F021, board CR0CN200400C10, firmware 1.1.8.3). Installing and restoring were tested on a copy of that printer's boot folder. 
The Windows app and scripts were built on a Mac and have not been run on Windows yet.

## Get the app

Finished builds, once published, are on the [Releases page](https://github.com/AldersTech/Spice-Custom-Creality-K2-Firmware-w-CFS-/releases). You can also [build it yourself](#build-it-yourself).

The apps are not signed with a paid certificate, so your system may warn you the first time:

- **Windows:** choose **More info**, then **Run anyway**.
- **Mac:** open **System Settings > Privacy & Security** and choose **Open Anyway**.

## Put a boot screen on the printer

Design it, then click **Download boot screen**. Make sure nothing is printing before you install.
- Follow the instructions at the bottom of the app to install.

### Mac and Linux

Unzip the download. Then run the command the app shows you, which looks like this:

```bash
sh ~/Downloads/k2-bootscreen-1225120000/install.sh 192.168.1.50
```

### Windows

1. Right-click the zip file and choose **Extract All**.
2. Double-click `install.cmd` in the extracted folder.
3. Enter the printer's address and password.

The new boot screen appears the next time the printer starts.

### Go back to the old one

The first install saves the boot screen that was there before. To put it back:

- **Mac and Linux:** add `restore` to the end of the install command.
- **Windows:** double-click `restore.cmd`.

A firmware update may replace your boot screen. If it does, install it again.

## Build it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer. Run these from the `bootscreen-maker` folder.

**In a browser**

```bash
npm install
npm run dev
```

**Mac app** (needs macOS 14 or newer and Xcode's command line tools)

```bash
npm install
sh mac/build.sh
```

The app is saved in `mac/build`.

**Windows app** (can also be built on a Mac)

```bash
npm install
npm --prefix windows install
npm --prefix windows run dist
```

The setup and portable `.exe` files are saved in `windows/build`.

## How it works

The K2 plays a folder of pictures, `/usr/res/boot-play`, while it starts:

| File | Contents |
|---|---|
| `desc.txt` | Picture size, speed (30 per second) and play order |
| `part0/` | The intro, played once |
| `part1/` | The loop, repeated until the touchscreen is ready |
| `boot.mp3` | The startup sound |

The pictures are 480 × 800 JPGs turned a quarter turn clockwise, because the panel is mounted sideways. The sound is a 128 kbps, 44.1 kHz stereo MP3.

| Path | What it does |
|---|---|
| [`src/render.ts`](src/render.ts) | Draws every frame, for the preview and the export |
| [`src/badge.tsx`](src/badge.tsx) | Center icon, letters and uploaded images |
| [`src/audio.ts`](src/audio.ts) | Trims and converts the sound |
| [`src/export.ts`](src/export.ts) | Builds the zip file |
| [`src/installer/`](src/installer) | The install and restore scripts that go in the zip |
| [`mac/`](mac) and [`windows/`](windows) | The desktop apps |

## Credits

- The look is inspired by the boot animation in [K2-OpenKlipper](https://github.com/grant0013/K2-OpenKlipper) by Hark Tech.
- Built with [React](https://react.dev), [Vite](https://vite.dev), [Lucide](https://lucide.dev) icons, [fflate](https://github.com/101arrowz/fflate), [lamejs](https://www.npmjs.com/package/@breezystack/lamejs) and the [Chakra Petch](https://fontsource.org/fonts/chakra-petch) font. The Windows app uses [Electron](https://www.electronjs.org).

This is an unofficial project and is not affiliated with Creality.
