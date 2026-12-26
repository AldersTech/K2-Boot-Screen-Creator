// A Windows window around the built web app. The pages come from the app
// itself, so it needs no server and no internet connection.
const { app, BrowserWindow, Menu, dialog, protocol, shell } = require('electron')
const { readFile } = require('node:fs/promises')
const path = require('node:path')

const SCHEME = 'k2boot'
const ROOT = path.join(__dirname, 'web')
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff',
}

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

async function serve(request) {
  const file = path.join(ROOT, decodeURIComponent(new URL(request.url).pathname))
  if (!file.startsWith(ROOT + path.sep)) return new Response('Not found', { status: 404 })
  try {
    return new Response(await readFile(file), {
      headers: { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' },
    })
  } catch {
    return new Response('Not found', { status: 404 })
  }
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1240, height: 860, minWidth: 420, minHeight: 480, title: 'K2 Boot Screen Maker',
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())
  // Save into Downloads, then show the file in its folder
  window.webContents.session.on('will-download', (_event, item) => {
    const file = path.join(app.getPath('downloads'), path.basename(item.getFilename()))
    item.setSavePath(file)
    item.once('done', (_e, state) => {
      if (state === 'completed') shell.showItemInFolder(file)
      else dialog.showErrorBox('The boot screen could not be saved', `Could not write ${file}`)
    })
  })
  window.loadURL(`${SCHEME}://app/index.html`)
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows()
    if (window?.isMinimized()) window.restore()
    window?.focus()
  })
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null) // Ctrl+C and Ctrl+V work without one on Windows
    protocol.handle(SCHEME, serve)
    createWindow()
  })
}
